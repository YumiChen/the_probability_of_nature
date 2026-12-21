// Fish, about one unit long, head towards +x. Bodies are lofted ellipses.
import { GeometryBuilder, mix, smooth } from './builder.js';
import * as THREE from 'three';

/** Rounds a loft off to a closed point at both ends: lips at the snout, a full stop under the tail fin. */
const closed = (u) => {
  const cap = (x) => Math.sqrt(1 - (1 - Math.min(1, Math.max(0, x))) ** 2);
  return cap(u / 0.05) * cap((1 - u) / 0.02);
};

/** height(u), width(u), rise(u) with u = 0 at the snout and 1 at the tail root. */
function body(b, { length = 1, height, width, rise = () => 0, rings = 16, sides = 12, color, part }) {
  b.at(new THREE.Matrix4());
  const along = (u) => (u < 0.3 ? u * u / 0.51 : u - 0.1235 * (1 - u) / 0.7); // more rings around the snout
  b.surface(rings + 5, sides, (t, w) => {
    const u = along(t), a = w * Math.PI * 2, end = closed(u);
    return [length * (0.5 - u), rise(u) + height(u) * end * Math.cos(a), width(u) * end * Math.sin(a)];
  }, { wrap: true, color: (t, w) => color(along(t), Math.cos(w * Math.PI * 2)), part });
}

function fin(b, outline, color, part = [0.8, 0, 0], nu = 5, nw = 4) {
  b.at(new THREE.Matrix4());
  b.surface(nu, nw, outline, { color, part });
}

const unit = (p) => { const l = Math.hypot(...p) || 1; return p.map((x) => x / l); };
const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
const minus = (p, q) => p.map((x, i) => x - q[i]);

/** Point on the +z flank of a body at length u, where c = cosine of the angle from the back. */
const skin = ({ height, width, rise = () => 0 }, u, c) => {
  const end = closed(u);
  return [0.5 - u, rise(u) + height(u) * end * c, width(u) * end * Math.sqrt(Math.max(0, 1 - c * c))];
};

export const EYE = -1; // aPart.x of an eyeball: the shader paints it, aSurf.x runs from the centre (0) to the rim (1)

/** One glassy dome per side, seated on the skin and facing the way the skin faces there. */
function eyes(b, shape, x, y, r) {
  const u = 0.5 - x, e = 1e-3, c = (y - (shape.rise?.(u) ?? 0)) / (shape.height(u) * closed(u));
  const at = skin(shape, u, c), along = unit(minus(skin(shape, u - e, c), at));
  const out = unit(cross(along, unit(minus(skin(shape, u, Math.min(1, c + e)), at)))), up = cross(out, along);
  b.at(new THREE.Matrix4());
  for (const s of [-1, 1]) {
    b.surface(8, 18, (d, w) => {
      const t = d * Math.PI / 2, a = w * Math.PI * 2, i = r * Math.sin(t) * Math.cos(a), j = r * Math.sin(t) * Math.sin(a), k = r * (0.62 * Math.cos(t) - 0.14);
      const p = at.map((v, n) => v + along[n] * i + up[n] * j + out[n] * k);
      return [p[0], p[1], s * p[2]];
    }, { wrap: true, part: [EYE, 0, 0] });
  }
}

/**
 * A closed mouth with two real lips: rounded folds that run from one corner,
 * around the snout, to the other, thinning on the way. Between them the skin
 * turns in and goes dark.
 * reach: distance from snout to corner; droop: how far the corners turn down
 */
function lips(b, shape, { reach, r, line = -0.1, droop = 0.25, color = [0.9, 0.82, 0.8], dark = [0.10, 0.06, 0.07], part = [0.5, 0, 0] }) {
  const mouth = (q) => {
    const [x, y, z] = skin(shape, reach * q * q, line - droop * q * q);
    return [x, y, q < 0 ? -z : z];
  };
  b.at(new THREE.Matrix4());
  for (const s of [1, -1]) {
    b.surface(18, 10, (t, w) => {
      const q = t * 2 - 1, a = w * Math.PI * 2, size = r * (s > 0 ? 1 : 0.88) * (1 - 0.92 * q * q);
      const T = unit(minus(mouth(q + 0.01), mouth(q - 0.01)));
      const O = unit(cross([0, 1, 0], T)), U = cross(T, O);
      const p = mouth(q), i = size * (s * 0.8 + Math.cos(a)), j = size * ((s > 0 ? 0.3 : 0.12) + 1.05 * Math.sin(a));
      return p.map((v, n) => v + U[n] * i + O[n] * j);
    }, { wrap: true, part, color: (t, w) => mix(color, dark, smooth(0.35, 0.85, -s * Math.cos(w * Math.PI * 2))) });
  }
}

const taper = (u, front, back) => Math.pow(Math.sin(Math.PI * Math.pow(u, front)), back);

export function tropicalFish(variant, detail) {
  const b = new GeometryBuilder(detail);
  const H = variant ? 0.27 : 0.33;
  // a tall disc drawn out into a short snout
  const height = (u) => (H * taper(Math.min(1, u * 0.93 + 0.02), 0.72, 0.85) + 0.012) * mix([0.62], [1], smooth(-0.02, 0.15, u))[0];
  const width = (u) => 0.125 * taper(Math.min(1, u * 0.93 + 0.02), 0.62, 0.7) + 0.006;
  body(b, { height, width, color: (u, c) => mix([1, 1, 1], [1.15, 1.1, 0.95], smooth(0.1, -0.8, c)), part: [1, 0, 0] });
  for (const s of [1, -1]) { // long swept dorsal and anal fins
    fin(b, (u, w) => {
      const x0 = 0.22 - u * 0.6;
      const reach = (variant ? 0.16 : 0.3) * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.12)), 1.3);
      return [x0 - w * w * (variant ? 0.14 : 0.32), s * (height(0.5 - x0) * 0.94 + reach * w), 0];
    }, (u, w) => mix([0.9, 0.85, 0.8], [0.75, 0.55, 0.7], w), [0.9, 0, 0], 10, 4);
  }
  fin(b, (u, w) => {
    const s = w * 2 - 1;
    return [-0.47 - u * (0.17 + 0.09 * s * s), s * (0.03 + 0.16 * Math.pow(u, 0.7)), 0];
  }, (u) => mix([1, 1, 0.9], [0.8, 0.65, 0.75], u));
  for (const s of [-1, 1]) fin(b, (u, w) => [0.12 - u * 0.17, -0.05 - (w - 0.4) * 0.13 * u, s * (0.112 + u * 0.09)], [1, 0.95, 0.8], [0.7, 0, 0], 3, 2);
  eyes(b, { height, width }, 0.345, 0.045, 0.042);
  lips(b, { height, width }, { reach: 0.028, r: 0.0125, line: -0.08, droop: 0.08, color: [0.86, 0.80, 0.78], part: [1, 0, 0] });
  return b.build();
}

/**
 * Humuhumunukunukuapuaa, Rhinecanthus rectangulus. Proportions follow the
 * plate in Jordan & Evermann's Hawaiian survey: a deep wedge of a head, the
 * eye far back and high, a trigger spine above it, matching soft fins behind.
 */
export function triggerFish(variant, detail) {
  const b = new GeometryBuilder(detail);
  const height = (u) => 0.03 + 0.215 * smooth(-0.12, 0.5, u) * (1 - 0.86 * smooth(0.5, 0.98, u));
  const width = (u) => 0.022 + 0.085 * smooth(-0.05, 0.42, u) * (1 - 0.9 * smooth(0.45, 1, u));
  const rise = (u) => 0.025 * (1 - smooth(0, 0.4, u));
  body(b, { height, width, rise, rings: 22, sides: 16, color: () => [1, 1, 1], part: [1, 0, 0] });
  const pale = [0.80, 0.84, 0.80], ray = [0.55, 0.66, 0.74];
  for (const s of [1, -1]) { // soft dorsal and anal fins: these do the swimming
    fin(b, (u, w) => {
      const x = -0.10 - u * 0.31, reach = 0.15 * Math.sin(Math.PI * (0.2 + 0.72 * u)) ** 0.8;
      return [x - w * 0.09, s * (height(0.5 - x) * 0.93 + reach * w), 0];
    }, (u, w) => mix(pale, ray, 0.5 + 0.5 * Math.sin(u * 44) * (1 - 0.5 * w)), (u, w) => [0, 0, w], 14, 4);
  }
  // the trigger: a stout spine with a membrane falling away behind it
  fin(b, (u, w) => [0.11 - u * 0.15 - w * 0.075 * (1 - u), 0.205 + 0.19 * w * (1 - u) ** 1.4 + 0.015 * Math.sin(u * 3), 0],
    (u) => mix([0.12, 0.12, 0.17], [0.55, 0.42, 0.28], smooth(0.05, 0.4, u)), [0, 0, 0], 5, 4);
  fin(b, (u, w) => { // rounded fan of a tail
    const s = w * 2 - 1;
    return [-0.475 - u * (0.21 - 0.035 * s * s), s * (0.032 + 0.115 * u ** 0.8), 0];
  }, (u, w) => mix([0.62, 0.64, 0.66], [0.42, 0.44, 0.5], 0.5 + 0.5 * Math.sin(w * 50)), (u) => [0, 0, 0.25 * u], 5, 10);
  for (const s of [-1, 1]) {
    fin(b, (u, w) => [0.045 - u * 0.12, -0.02 - (w - 0.45) * 0.14 * u ** 0.7, s * (0.103 + u * 0.055)], pale, [0, 0, 0.3], 4, 4);
  }
  eyes(b, { height, width, rise }, 0.15, 0.15, 0.029);
  lips(b, { height, width, rise }, { reach: 0.028, r: 0.012, line: -0.05, droop: 0.05, color: [0.24, 0.40, 0.60], part: [0, 0, 0] });
  return b.build();
}

export function schoolingFish(variant, detail) {
  const b = new GeometryBuilder(detail);
  const height = (u) => 0.105 * taper(Math.min(1, u * 0.95 + 0.015), 0.7, 0.85) + 0.007;
  const width = (u) => height(u) * 0.62;
  body(b, {
    height, width, rings: 12, sides: 8,
    color: (u, c) => mix([1.1, 1.12, 1.15], [0.16, 0.42, 0.85], smooth(0.32, 0.42, c)), part: [0.8, 0, 0],
  });
  fin(b, (u, w) => {
    const s = w * 2 - 1;
    return [-0.47 - u * (0.05 + 0.17 * Math.abs(s)), s * (0.012 + 0.13 * u), 0];
  }, [0.6, 0.85, 1], [0.4, 0, 0], 3, 4);
  fin(b, (u, w) => [0.08 - u * 0.16 - w * 0.07, 0.095 + w * 0.07 * (1 - u), 0], [0.4, 0.65, 0.95], [0.4, 0, 0], 3, 1);
  fin(b, (u, w) => [-0.08 - u * 0.15 - w * 0.05, -0.075 + u * 0.02 - w * 0.05 * (1 - u), 0], [0.7, 0.9, 1], [0.4, 0, 0], 3, 1);
  eyes(b, { height, width }, 0.385, 0.016, 0.024);
  lips(b, { height, width }, { reach: 0.026, r: 0.0058, line: 0, droop: 0.1, color: [0.62, 0.70, 0.76], part: [0.4, 0, 0] });
  return b.build();
}

export function longFish(variant, detail) {
  const b = new GeometryBuilder(detail);
  const height = (u) => 0.036 * smooth(-0.04, 0.07, u) * (1 - 0.8 * smooth(0.55, 1, u)) + 0.002;
  const width = (u) => height(u) * 0.62;
  body(b, {
    height, width, rings: 34, sides: 8,
    color: (u, c) => mix([1, 1, 1], [0.6, 0.62, 0.85], smooth(0.3, 0.45, c)), part: [1, 0, 0],
  });
  const crest = variant ? 0.075 : 0.045;
  for (const s of [1, -1]) { // continuous ribbon fins
    fin(b, (u, w) => {
      const x = 0.42 - u * 0.94;
      const reach = (s > 0 ? crest : crest * 0.55) * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.93 + 0.05)), 0.5) * (1 + 0.18 * Math.sin(u * 60));
      return [x - w * 0.03, s * (height(0.5 - x) * 0.9 + reach * w), 0];
    }, (u, w) => mix([0.8, 0.9, 1], [1.5, 0.9, 1.0], w), (u, w) => [0.85, 0.12 * w, 0], 34, 2);
  }
  eyes(b, { height, width }, 0.44, 0.011, 0.0125);
  lips(b, { height, width }, { reach: 0.03, r: 0.0036, line: 0, droop: 0.12, color: [0.85, 0.85, 0.92], part: [1, 0, 0] });
  return b.build();
}

export function glowFish(variant, detail) {
  const b = new GeometryBuilder(detail);
  const height = (u) => 0.17 * taper(Math.min(1, u * 0.96 + 0.02), 0.55, 0.9) + 0.008;
  const width = (u) => height(u) * 0.75, rise = (u) => -0.02 * Math.sin(u * 3);
  body(b, {
    height, width, rise,
    color: (u, c) => mix([0.10, 0.16, 0.42], [0.035, 0.05, 0.2], smooth(-0.6, 0.6, c)), part: [0, 0, 0],
  });
  // lure on a curved rod
  const rod = (u) => [0.24 + 0.36 * u, 0.14 + 0.2 * Math.sin(u * 2.35), 0];
  b.surface(8, 4, (u, w) => {
    const a = w * Math.PI * 2, [x, y] = rod(u), r = 0.0045;
    return [x + Math.cos(a) * r, y + Math.cos(a) * r, Math.sin(a) * r];
  }, { wrap: true, color: [0.1, 0.25, 0.25], part: (u) => [0.6, 0.3 * u, 0] });
  b.sphere(rod(1), 0.027, { color: [1, 1, 1], part: [1, 3.2, 0] }, 6, 8);
  for (const s of [1, -1]) {
    fin(b, (u, w) => [-0.12 - u * 0.26 - w * 0.1, s * (height(0.62 + u * 0.26) * 0.9 + 0.1 * w * Math.sin(Math.PI * (0.15 + 0.8 * u))), 0],
      [0.6, 0.8, 0.95], (u, w) => [0.9, 0.4 * w, 0], 5, 2);
  }
  fin(b, (u, w) => {
    const s = w * 2 - 1;
    return [-0.47 - u * (0.24 - 0.07 * s * s), s * (0.02 + 0.13 * u), 0.01 * Math.sin(w * 20) * u];
  }, [0.65, 0.85, 1], (u) => [0.95, 0.55 * u, 0], 4, 6);
  eyes(b, { height, width, rise }, 0.355, 0.035, 0.036);
  lips(b, { height, width, rise }, { reach: 0.06, r: 0.0105, line: 0, droop: 0.12, color: [0.09, 0.14, 0.36], dark: [0.02, 0.02, 0.05], part: [0, 0, 0] });
  return b.build();
}
