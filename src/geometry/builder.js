// Accumulates parametric parts into one BufferGeometry, so that a whole
// flower or fish is a single instanced draw call.
// aPart = (tint, glow, flex): how strongly a vertex takes the per-instance
// tint, how much it emits, and how far it follows stem growth / bending.
import * as THREE from 'three';

const v = new THREE.Vector3();

export class GeometryBuilder {
  /** detail scales the segment count of every part. */
  constructor(detail = 1) { this.detail = detail; }

  surfaceCoords = [];
  positions = [];
  colors = [];
  parts = [];
  indices = [];
  matrix = new THREE.Matrix4();

  at(matrix) { this.matrix.copy(matrix); return this; }

  /**
   * Adds a (nu × nv)-segment surface. point(u, w) -> [x, y, z] with u, w in [0, 1].
   * color and part may be constants or functions of (u, w).
   */
  surface(nu, nw, point, { color = [1, 1, 1], part = [0, 0, 0], wrap = false, across } = {}) {
    if (this.detail !== 1) {
      nu = Math.max(1, Math.round(nu * this.detail));
      nw = Math.max(wrap ? 3 : 1, Math.round(nw * this.detail));
    }
    const base = this.positions.length / 3;
    const cols = wrap ? nw : nw + 1;
    const at = (f, u, w) => (typeof f === 'function' ? f(u, w) : f);
    for (let i = 0; i <= nu; i++) {
      for (let j = 0; j < cols; j++) {
        const u = i / nu, w = j / nw;
        v.set(...point(u, w)).applyMatrix4(this.matrix);
        this.positions.push(v.x, v.y, v.z);
        this.colors.push(...at(color, u, w));
        this.parts.push(...at(part, u, w));
        this.surfaceCoords.push(u, across ? across(w) : wrap ? 0.5 : w); // closed parts have no side edges to draw
      }
    }
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nw; j++) {
        const a = base + i * cols + j;
        const b = base + i * cols + ((j + 1) % cols);
        const c = a + cols, d = b + cols;
        this.indices.push(a, c, b, b, c, d);
      }
    }
    return this;
  }

  /**
   * A petal with real thickness: sheet(u, s) with s in [-1, 1], swollen along
   * `up` (a direction, or a function of u and s) and closed all the way round.
   */
  pillow(nu, nw, sheet, up, thickness, { color, part }) {
    const side = (w) => Math.cos(w * Math.PI * 2);
    return this.surface(nu, nw, (u, w) => {
      const s = side(w), p = sheet(u, s), n = typeof up === 'function' ? up(u, s) : up;
      const t = thickness * Math.sin(w * Math.PI * 2) * Math.min(1, 3 * (1 - u) + 0.15);
      return p.map((x, i) => x + n[i] * t);
    }, { wrap: true, across: (w) => side(w) * 0.5 + 0.5, color: typeof color === 'function' ? (u, w) => color(u, side(w) * 0.5 + 0.5) : color, part });
  }

  /** Tube along a path(u) -> [x, y, z] with radius(u), for near-vertical paths. */
  tube(nu, nw, path, radius, options) {
    return this.surface(nu, nw, (u, w) => {
      const [x, y, z] = path(u);
      const a = -w * Math.PI * 2, r = radius(u);
      return [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
    }, { ...options, wrap: true });
  }

  sphere(center, radius, options, nu = 6, nw = 8) {
    const [rx, ry, rz] = Array.isArray(radius) ? radius : [radius, radius, radius];
    // Fewer than two rings would collapse the sphere to a line.
    return this.surface(Math.max(nu, 2 / this.detail), nw, (u, w) => {
      const t = u * Math.PI, a = w * Math.PI * 2;
      return [center[0] + rx * Math.sin(t) * Math.cos(a), center[1] + ry * Math.cos(t), center[2] + rz * Math.sin(t) * Math.sin(a)];
    }, { ...options, wrap: true });
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(this.parts, 3));
    g.setAttribute('aSurf', new THREE.Float32BufferAttribute(this.surfaceCoords, 2));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    return g;
  }
}

export const rgb = (hex) => new THREE.Color(hex).toArray(); // linear working space
export const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
export const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
