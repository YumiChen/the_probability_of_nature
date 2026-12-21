// Flower species. Every flower stands on y = 0 with its head near y = 1.
import * as THREE from 'three';
import { GeometryBuilder, rgb, mix, smooth } from './builder.js';

const STEM_LOW = rgb('#3f6b3a');
const STEM_HIGH = rgb('#8fb457');
const TAU = Math.PI * 2;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

const lean = (y, amount) => [amount * y * y, y, amount * 0.6 * Math.sin(y * 2.4) * y];

function stem(b, height, radius, amount) {
  b.at(new THREE.Matrix4());
  b.tube(7, 5, (u) => lean(u * height, amount), (u) => radius * (1 - u * 0.35), {
    color: (u) => mix(STEM_LOW, STEM_HIGH, u),
    part: (u) => [0, 0, u],
  });
}

function leaf(b, y, angle, length, width, rise) {
  b.at(new THREE.Matrix4().makeRotationY(angle).setPosition(0, y, 0));
  b.surface(6, 2, (u, w) => {
    const s = w * 2 - 1;
    const half = width * Math.sin(Math.PI * Math.pow(u, 0.75)) + 0.002;
    return [length * u * (0.45 + 0.4 * u), rise * Math.sin(u * 2.2) + Math.abs(s) * half * 0.5, s * half];
  }, { color: (u) => mix(STEM_LOW, STEM_HIGH, 0.3 + u * 0.6), part: [0, 0, y] });
}

function headMatrix(height, amount, tilt, turn = 0) {
  const [x, y, z] = lean(height, amount);
  return new THREE.Matrix4()
    .makeRotationFromEuler(new THREE.Euler(tilt, turn, 0, 'YXZ'))
    .setPosition(x, y, z);
}

const HEAD = [1, 0, 1]; // fully tinted, no glow, moves with the stem tip

export function tulip(variant, detail) {
  const b = new GeometryBuilder(detail);
  const open = [0.0, 0.075][variant];
  const bend = 0.08;
  stem(b, 0.9, 0.014, bend);
  leaf(b, 0.02, 0.4, 0.42, 0.045, 0.5);
  leaf(b, 0.03, 3.3, 0.36, 0.04, 0.42);
  b.at(headMatrix(0.89, bend, 0.08));
  for (let k = 0; k < 6; k++) {
    const inner = k % 2;
    const a0 = (k / 6) * TAU;
    b.pillow(8, 8, (u, s) => {
      const half = 0.72 * Math.pow(Math.max(0, 1 - Math.pow(u, 3.2)), 0.6) * (0.55 + 0.45 * smooth(0, 0.35, u)) + 0.01;
      const r = (0.025 + 0.125 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.72 + 0.06)), 0.8)) * (inner ? 0.88 : 1)
        + open * u * u + 0.012 * (1 - s * s);
      const a = a0 + s * half;
      return [Math.cos(a) * r, u * (inner ? 0.36 : 0.34) - 0.01, Math.sin(a) * r];
    }, (u, s) => [Math.cos(a0 + s * 0.6), 0, Math.sin(a0 + s * 0.6)], 0.009, {
      color: (u, w) => mix([0.30, 0.34, 0.12], mix([0.75, 0.75, 0.75], [1.15, 1.1, 1.0], Math.abs(w * 2 - 1) ** 2), smooth(0, 0.28, u)),
      part: HEAD,
    });
  }
  b.sphere([0, 0.005, 0], [0.05, 0.035, 0.05], { color: STEM_HIGH, part: [0, 0, 1] }, 4, 8); // where the cup sits on the stem
  b.sphere([0, 0.12, 0], [0.018, 0.09, 0.018], { color: rgb('#c9d28a'), part: [0, 0, 1] }, 4, 6);
  return b.build();
}

function rays(b, count, length, width, { cup = 0, droop = 0, inner = 0.06, phase = 0, base, tip, notch = 0, thickness = 0 }) {
  for (let k = 0; k < count; k++) {
    const a = ((k + phase) / count) * TAU;
    const wobble = Math.sin(k * 12.9898 + phase * 7) * 0.5;
    const ca = Math.cos(a), sa = Math.sin(a);
    const L = length * (1 + wobble * 0.14);
    const sheet = (u, s) => {
      const half = width * Math.pow(Math.sin(Math.PI * (0.1 + 0.89 * Math.pow(u, 0.9))), 0.7);
      const r = inner + L * u - notch * s * s * u;
      const y = cup * Math.sin(u * 1.5) - droop * u * u + wobble * 0.03 * u + Math.abs(s) * width * 0.35;
      return [ca * r - sa * s * half, y, sa * r + ca * s * half];
    };
    const paint = { color: (u) => mix(base, tip, smooth(0, 0.7, u)), part: HEAD };
    if (thickness) b.pillow(5, 6, sheet, [0, 1, 0], thickness, paint);
    else b.surface(5, 2, (u, w) => sheet(u, w * 2 - 1), paint);
  }
}

/** The green cup that carries a composite flower: gives the head its depth from the side. */
function calyx(b, radius, depth, sepals) {
  b.surface(5, 14, (u, w) => {
    const a = w * TAU, t = u * Math.PI / 2, r = radius * Math.sin(t) ** 0.8;
    return [Math.cos(a) * r, 0.015 - depth * Math.cos(t), Math.sin(a) * r];
  }, { wrap: true, color: (u) => mix(STEM_LOW, STEM_HIGH, 0.35 + 0.5 * u), part: [0, 0, 1] });
  for (let k = 0; k < sepals; k++) {
    const a = (k / sepals) * TAU, ca = Math.cos(a), sa = Math.sin(a);
    b.surface(3, 2, (u, w) => {
      const q = (w * 2 - 1) * radius * 0.3 * (1 - u) ** 0.7, r = radius * (0.82 + 0.55 * u);
      return [ca * r - sa * q, -depth * 0.35 * (1 - u) - 0.012 * Math.sin(u * 3), sa * r + ca * q];
    }, { color: (u) => mix(STEM_LOW, STEM_HIGH, 0.4 + u * 0.5), part: [0, 0, 1] });
  }
}

/** A domed seed head: the solid dome, then florets standing on it in golden-angle spirals. */
function seedHead(b, { radius, height, count, size, low, high, floret, glow = 0 }) {
  // Steep shoulders and a shallow dimple in the middle, as on a ripe sunflower.
  const top = (r) => 0.012 + height * (Math.sqrt(Math.max(0, 1 - (r / radius) ** 2)) ** 0.75 - 0.22 * Math.exp(-((r / radius / 0.33) ** 2)));
  b.surface(7, 16, (u, w) => {
    const a = -w * TAU, r = radius * Math.sin(u * Math.PI / 2);
    return [Math.cos(a) * r, top(r), Math.sin(a) * r];
  }, { wrap: true, color: (u) => mix(low, high, u), part: [0, glow, 1] });
  for (let i = 0; i < count; i++) {
    const r = radius * 0.95 * Math.sqrt((i + 0.5) / count), a = i * GOLDEN, k = r / radius;
    const out = 0.75 * k * k, x = Math.cos(a), z = Math.sin(a), y = top(r); // florets splay outwards at the rim
    b.surface(2, 4, (u, w) => {
      const t = -w * TAU, q = size * [1, 0.95, 0][Math.round(u * 2)] || 0, rise = size * 1.9 * u;
      return [x * (r + rise * out) + Math.cos(t) * q, y + rise - 0.003, z * (r + rise * out) + Math.sin(t) * q];
    }, { wrap: true, color: mix(floret[0], floret[1], smooth(0.35, 1, k)), part: [0, glow, 1] });
  }
}

export function daisy(variant, detail) {
  const b = new GeometryBuilder(detail);
  const simple = detail < 1;
  const bend = variant ? -0.1 : 0.12;
  stem(b, 0.86, 0.009, bend);
  leaf(b, 0.04, 1.2, 0.2, 0.03, 0.14);
  leaf(b, 0.03, 4.0, 0.22, 0.03, 0.12);
  b.at(headMatrix(0.86, bend, 0.5, variant * 0.9));
  rays(b, simple ? 11 : 19 + variant * 4, 0.19, simple ? 0.036 : 0.022, {
    cup: 0.035, droop: variant ? 0.06 : 0.0, inner: 0.045, base: [0.8, 0.8, 0.72], tip: [1.05, 1.05, 1.05],
  });
  calyx(b, 0.05, 0.05, 0);
  seedHead(b, {
    radius: 0.064, height: 0.05, count: simple ? 0 : 34, size: 0.0065,
    low: rgb('#e0a020'), high: rgb('#c9811a'), floret: [rgb('#f2cf3a'), rgb('#e59a1e')],
  });
  return b.build();
}

export function sunflower(variant, detail) {
  const b = new GeometryBuilder(detail);
  const simple = detail < 1;
  const bend = 0.06;
  stem(b, 0.95, 0.027, bend);
  leaf(b, 0.36, 0.7, 0.34, 0.09, 0.12);
  leaf(b, 0.52, 2.9, 0.3, 0.08, 0.1);
  leaf(b, 0.22, 4.9, 0.32, 0.09, 0.12);
  const head = headMatrix(0.95, bend, 1.08, variant * 0.7 - 0.3); // the heavy head nods
  b.at(head.multiply(new THREE.Matrix4().makeTranslation(0, 0.075, 0)));
  const base = [0.8, 0.42, 0.18], tip = [1.1, 1.05, 0.9];
  rays(b, simple ? 13 : 17, 0.2, simple ? 0.046 : 0.036, { cup: 0.03, inner: 0.12, base, tip, thickness: 0.007 });
  if (!simple) rays(b, 17, 0.17, 0.034, { cup: 0.075, inner: 0.115, phase: 0.5, base, tip, thickness: 0.007 });
  calyx(b, 0.15, 0.1, simple ? 0 : 13);
  seedHead(b, {
    radius: 0.145, height: 0.085, count: simple ? 0 : 130, size: 0.0092,
    low: rgb('#5a3417'), high: rgb('#4a2712'), floret: [rgb('#7d5a24'), rgb('#c98a2c')],
  });
  return b.build();
}

export function wildflower(variant, detail) {
  const b = new GeometryBuilder(detail);
  const simple = detail < 1;
  const bend = variant ? 0.14 : -0.05;
  stem(b, 0.84, 0.008, bend);
  leaf(b, 0.02, 2.2, 0.3, 0.018, 0.26);
  leaf(b, 0.02, 5.1, 0.26, 0.018, 0.3);
  if (variant === 0) { // globe of glowing filaments
    const c = lean(0.86, bend);
    b.at(new THREE.Matrix4().setPosition(...c));
    const n = simple ? 26 : 64;
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n, s = Math.sqrt(1 - y * y), a = i * GOLDEN;
      const d = [Math.cos(a) * s, y, Math.sin(a) * s];
      const side = [-Math.sin(a), 0, Math.cos(a)];
      const len = 0.15 + 0.03 * Math.sin(i * 7.3);
      b.surface(1, 1, (u, w) => {
        const t = (w - 0.5) * 0.004;
        return d.map((q, k) => q * len * u + side[k] * t);
      }, { color: [0.45, 0.5, 0.6], part: [0.8, 0.1, 1] });
      b.sphere(d.map((q) => q * len), simple ? 0.016 : 0.0105, { color: [1.1, 1.1, 1.2], part: [0.75, 0.75, 1] }, 2, 4);
    }
  } else { // recurved petals around a luminous throat
    b.at(headMatrix(0.84, bend, 0.35));
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * TAU;
      b.surface(9, 2, (u, w) => {
        const s = w * 2 - 1, half = 0.036 * Math.sin(Math.PI * (0.12 + 0.86 * u));
        const curl = u * 3.6, r = 0.02 + 0.095 * Math.sin(curl * 0.62) + 0.055 * u;
        const y = 0.15 * Math.sin(curl * 0.8) - 0.06 * u;
        const t = a + u * 0.9;
        return [Math.cos(t) * r - Math.sin(t) * s * half, y, Math.sin(t) * r + Math.cos(t) * s * half];
      }, { color: (u) => mix([1.3, 0.9, 1.2], [0.7, 0.75, 1.1], u), part: (u) => [0.95, 0.5 * (1 - u) ** 2, 1] });
    }
    for (let k = 0; k < 5; k++) {
      const a = k * 1.257;
      b.sphere([Math.cos(a) * 0.03, 0.17, Math.sin(a) * 0.03], 0.009, { color: [1.2, 0.9, 0.5], part: [0, 1, 1] }, 2, 4);
    }
  }
  return b.build();
}

export function grassBlade(detail) {
  const b = new GeometryBuilder(detail);
  b.surface(4, 1, (u, w) => [(w - 0.5) * 0.028 * (1 - u * u * 0.96), u, 0.24 * u * u], {
    color: (u) => mix(rgb('#62863f'), rgb('#a9bd66'), u ** 1.2), part: (u) => [0, 0, u],
  });
  return b.build();
}
