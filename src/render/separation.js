// Keeps drawn objects from passing through each other. Positions drawn by the
// model are independent, so some always overlap; this only nudges what is
// drawn. Counts, categories and the sampled positions are never touched.
//
// Every object is wrapped in an ellipsoid that turns with it: long for a
// fish, thin for an ice plate. Two such shapes are apart as soon as a plane fits
// between them, so a few likely plane directions are tried and the pair is
// pushed along the one that needs the smallest move. Fish therefore slip past
// each other sideways instead of being shoved backwards.

const CELL = 1.25, BUCKETS = 8192, MARGIN = 0.04;
const MAX_PUSH = 3;      // never carry an object far from where it was drawn
const RETURN_RATE = 0.3; // per second: once free, drift back to the sampled place
const MAX_SPEED = 2.5;   // units per second, so crowded scenes flow instead of twitching
const EASE_RATE = 9;     // per second: how closely the drawn position follows

const hash = (x, y, z) => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & (BUCKETS - 1);

export class Separation {
  /** flat: things rooted in the ground, moved only sideways; a flower may stand under a taller one, clear of its stem. */
  constructor({ flat = false } = {}) {
    this.flat = flat;
    this.heads = new Int32Array(BUCKETS);
    this.grow(1024);
  }

  grow(size) {
    this.size = size;
    this.centre = new Float64Array(size * 3); // without the push
    this.at = new Float64Array(size * 3);     // with it
    this.axes = new Float64Array(size * 9);   // three half-axes, scaled and turned
    this.radius = new Float64Array(size);
    this.next = new Int32Array(size);
    this.cells = new Int32Array(size * 3);
  }

  /** Call once per frame. settle: place a fresh sample apart in one go. Slow devices solve crowded scenes less often. */
  update(bodies, dt, settle) {
    if (settle) { this.solve(bodies, dt, 60); this.cost = 0; this.ease(bodies, 1); return; }
    this.owed = (this.owed ?? 0) + dt;
    this.wait = (this.wait ?? 0) - 1;
    if (this.wait < 0) {
      const start = performance.now();
      this.solve(bodies, this.owed, 3);
      this.cost += (performance.now() - start - this.cost) * 0.1;
      this.wait = Math.min(3, Math.floor(this.cost / 5)); // frames to skip
      this.owed = 0;
    }
    this.ease(bodies, 1 - Math.exp(-EASE_RATE * dt), MAX_SPEED * dt);
  }

  ease(bodies, amount, longest = Infinity) {
    for (const { push, shown } of bodies) {
      const step = Math.hypot(push[0] - shown[0], push[1] - shown[1], push[2] - shown[2]) * amount;
      const k = step > longest ? amount * longest / step : amount;
      for (let a = 0; a < 3; a++) shown[a] += (push[a] - shown[a]) * k;
    }
  }

  /**
   * bodies: objects with position, quaternion, scale, shape { half, center } and
   * push / shown (offsets, kept from frame to frame). Updates push.
   */
  solve(bodies, dt, iterations) {
    const n = bodies.length;
    if (n > this.size) this.grow(n * 2);
    this.#place(bodies, Math.exp(-RETURN_RATE * dt));
    const pairs = this.#pairs(n);
    const { at, centre } = this;
    for (let k = 0; k < iterations; k++) {
      let touching = false;
      for (let p = 0; p < pairs.length; p += 2) touching = (this.flat ? this.#partFlat(pairs[p], pairs[p + 1]) : this.#part(pairs[p], pairs[p + 1])) || touching;
      if (!touching) break;
    }
    for (let i = 0; i < n; i++) {
      const { push } = bodies[i];
      for (let a = 0; a < 3; a++) push[a] = at[i * 3 + a] - centre[i * 3 + a];
      const length = Math.hypot(push[0], push[1], push[2]);
      const keep = length > MAX_PUSH ? MAX_PUSH / length : 1;
      for (let a = 0; a < 3; a++) push[a] *= keep;
    }
  }

  #place(bodies, fade) {
    const { centre, at, axes, radius } = this;
    for (let i = 0; i < bodies.length; i++) {
      const { position: p, quaternion: q, scale, shape: { half, center = [0, 0, 0] }, push } = bodies[i];
      const { x, y, z, w } = q;
      const m = [
        1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y),
        2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x),
        2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y),
      ];
      const o = i * 3, base = [p.x, p.y, p.z];
      for (let a = 0; a < 3; a++) {
        centre[o + a] = base[a] + scale * (m[a] * center[0] + m[3 + a] * center[1] + m[6 + a] * center[2]);
        at[o + a] = centre[o + a] + push[a] * fade;
        for (let k = 0; k < 3; k++) axes[i * 9 + k * 3 + a] = m[k * 3 + a] * half[k] * scale;
      }
      radius[i] = Math.max(half[0], half[1], half[2]) * scale;
    }
  }

  /** Pairs near enough to matter, found through a grid from the larger partner. */
  #pairs(n) {
    const { at, cells, heads, next, radius, flat } = this, pairs = [];
    heads.fill(-1);
    for (let i = 0; i < n; i++) {
      for (let a = 0; a < 3; a++) cells[i * 3 + a] = flat && a === 1 ? 0 : Math.floor(at[i * 3 + a] / CELL);
      const h = hash(cells[i * 3], cells[i * 3 + 1], cells[i * 3 + 2]);
      next[i] = heads[h];
      heads[h] = i;
    }
    for (let i = 0; i < n; i++) {
      const reach = 2 * radius[i] + MARGIN * 2, o = i * 3;
      const low = [0, 0, 0], high = [0, 0, 0];
      for (let a = 0; a < 3; a++) if (!(flat && a === 1)) { low[a] = Math.floor((at[o + a] - reach) / CELL); high[a] = Math.floor((at[o + a] + reach) / CELL); }
      for (let x = low[0]; x <= high[0]; x++) for (let y = low[1]; y <= high[1]; y++) for (let z = low[2]; z <= high[2]; z++) {
        for (let j = heads[hash(x, y, z)]; j >= 0; j = next[j]) {
          if (radius[j] > radius[i] || (radius[j] === radius[i] && j >= i)) continue;
          const c = j * 3;
          if (cells[c] !== x || cells[c + 1] !== y || cells[c + 2] !== z) continue;
          const dx = at[c] - at[o], dy = flat ? 0 : at[c + 1] - at[o + 1], dz = at[c + 2] - at[o + 2], sum = radius[i] + radius[j] + MARGIN * 2;
          if (dx * dx + dy * dy + dz * dz < sum * sum) pairs.push(i, j);
        }
      }
    }
    return pairs;
  }

  /** How far body i reaches in the unit direction (x, y, z). */
  #reach(i, x, y, z) {
    const { axes } = this, o = i * 9;
    const a = axes[o] * x + axes[o + 1] * y + axes[o + 2] * z, b = axes[o + 3] * x + axes[o + 4] * y + axes[o + 5] * z, c = axes[o + 6] * x + axes[o + 7] * y + axes[o + 8] * z;
    return Math.sqrt(a * a + b * b + c * c);
  }

  #part(i, j) {
    const { at, axes } = this, p = i * 3, q = j * 3;
    let dx = at[q] - at[p], dy = at[q + 1] - at[p + 1], dz = at[q + 2] - at[p + 2];
    const d = Math.hypot(dx, dy, dz);
    if (d < 1e-6) { dx = Math.sin(i + j); dy = Math.cos(i * 2 + j); dz = Math.sin(j * 3 + 1); }
    let best = Infinity, nx = 0, ny = 0, nz = 0;
    const consider = (x, y, z) => { // false when a plane across this direction already separates the pair
      const l = Math.hypot(x, y, z);
      if (l < 1e-9) return true;
      x /= l; y /= l; z /= l;
      let gap = dx * x + dy * y + dz * z;
      if (gap < 0) { gap = -gap; x = -x; y = -y; z = -z; }
      const need = this.#reach(i, x, y, z) + this.#reach(j, x, y, z) + MARGIN - gap;
      if (need < best) { best = need; nx = x; ny = y; nz = z; }
      return need > 0;
    };
    if (!consider(dx, dy, dz)) return false;
    for (const o of [i * 9, j * 9]) for (let k = o; k < o + 9; k += 3) if (!consider(axes[k], axes[k + 1], axes[k + 2])) return false;
    // the direction the two surfaces face each other, softened towards round
    let sx = 0, sy = 0, sz = 0;
    for (const o of [i * 9, j * 9]) for (let k = o; k < o + 9; k += 3) {
      const x = axes[k], y = axes[k + 1], z = axes[k + 2], w = (x * dx + y * dy + z * dz) / (x * x + y * y + z * z + 1e-9) ** 2;
      sx += x * w; sy += y * w; sz += z * w;
    }
    if (!consider(sx, sy, sz)) return false;
    this.#move(p, q, nx, ny, nz, best);
    return true;
  }

  #partFlat(i, j) {
    const { at, axes, radius } = this, p = i * 3, q = j * 3;
    let dx = at[q] - at[p], dz = at[q + 2] - at[p + 2];
    let d = Math.hypot(dx, dz);
    if (d < 1e-6) { dx = Math.sin(i + j); dz = Math.cos(i + j); d = 1e-6; }
    const tall = Math.abs(axes[i * 9 + 4]) + Math.abs(axes[j * 9 + 4]), dy = at[q + 1] - at[p + 1];
    const stem = 0.05;
    const need = (Math.abs(dy) < tall ? radius[i] + radius[j] : (dy > 0 ? radius[i] : radius[j]) + stem) + MARGIN - d;
    if (need <= 0) return false;
    const l = Math.hypot(dx, dz);
    this.#move(p, q, dx / l, 0, dz / l, need);
    return true;
  }

  /** The smaller one gives way more. */
  #move(p, q, x, y, z, need) {
    const { at, radius } = this, a = radius[p / 3], b = radius[q / 3], share = need * 0.8;
    const i = share * b / (a + b), j = share * a / (a + b);
    at[p] -= x * i; at[p + 1] -= y * i; at[p + 2] -= z * i;
    at[q] += x * j; at[q + 1] += y * j; at[q + 2] += z * j;
  }
}
