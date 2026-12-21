// Ice morphologies. All are rendered with flat, faceted normals.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../stats/rng.js';

const Y_UP_TO_Z = new THREE.Matrix4().makeRotationX(Math.PI / 2);

/** Six-sided solid of revolution from (radius, z) profile points; faces +z. */
function hexLathe(profile) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 6);
  return g.applyMatrix4(Y_UP_TO_Z);
}

/** Closed diamond-section needle from a to b in the xy plane, pointed at both ends. */
function needle(ax, ay, bx, by, width, thick) {
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
  const ux = dx / len, uy = dy / len;
  const ring = (t, s) => {
    const x = ax + dx * t, y = ay + dy * t;
    return [[x - uy * width * s, y + ux * width * s, 0], [x, y, thick * s], [x + uy * width * s, y - ux * width * s, 0], [x, y, -thick * s]];
  };
  const pts = [[ax, ay, 0], ...ring(0.12, 1), ...ring(0.8, 0.8), [bx, by, 0]];
  const index = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    index.push(0, 1 + j, 1 + i, 1 + i, 1 + j, 5 + i, 1 + j, 5 + j, 5 + i, 9, 5 + i, 5 + j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
  g.setIndex(index);
  return g;
}

function finish(parts) {
  const clean = parts.map((g) => {
    const flat = g.index ? g.toNonIndexed() : g;
    if (flat !== g) g.dispose();
    for (const name of Object.keys(flat.attributes)) if (name !== 'position') flat.deleteAttribute(name);
    return flat;
  });
  const merged = mergeGeometries(clean);
  clean.forEach((g) => g.dispose());
  merged.computeVertexNormals();
  return merged;
}

export function dendrite(variant, detail) {
  const simple = detail < 1;
  const rng = createRng('dendrite', variant);
  const parts = [hexLathe([[0, 0.05], [0.1, 0.045], [0.15, 0], [0.1, -0.045], [0, -0.05]])];
  const nodes = simple ? 3 + variant : 6 + variant;
  const branches = [];
  for (let n = 1; n <= nodes; n++) {
    const t = n / (nodes + 1);
    const envelope = variant === 1 ? 0.5 * (1 - t) + 0.08 : 0.52 * Math.sin(Math.PI * Math.pow(t, 0.75));
    branches.push({ t: 0.1 + t * 0.85, len: envelope * (0.7 + rng() * 0.45) });
  }
  const rot = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  const add = (from, to, a, w, h) => parts.push(needle(...rot(from, a), ...rot(to, a), w, h));
  for (let arm = 0; arm < 6; arm++) {
    const a = (arm / 6) * Math.PI * 2;
    add([0, 0], [1, 0], a, simple ? 0.034 : 0.024, 0.03);
    for (const { t, len } of branches) {
      for (const s of [-1, 1]) {
        const dir = [0.5, s * 0.866];
        const end = [t + dir[0] * len, dir[1] * len];
        add([t, 0], end, a, simple ? 0.028 : 0.017, 0.02);
        if (len > 0.24 && !simple) {
          for (const q of [0.45, 0.7]) {
            const p = [t + dir[0] * len * q, dir[1] * len * q];
            const l = len * 0.36 * (1.1 - q);
            add(p, [p[0] + l * 1.4, p[1]], a, 0.01, 0.012);
          }
        }
      }
    }
  }
  return finish(parts);
}

export function hexPlate(variant) {
  const profiles = [
    [[0, 0.05], [0.18, 0.05], [0.22, 0.03], [0.5, 0.03], [0.56, 0.055], [0.86, 0.055], [1, 0]],
    [[0, 0.02], [0.3, 0.02], [0.36, 0.06], [0.44, 0.06], [0.5, 0.025], [0.78, 0.025], [0.84, 0.07], [0.94, 0.06], [1, 0]],
  ][variant];
  const mirrored = profiles.slice(0, -1).reverse().map(([r, y]) => [r, -y]);
  const parts = [hexLathe([...profiles, ...mirrored])];
  for (let i = 0; i < 6; i++) { // ridges running to the corners
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    for (const z of [0.05, -0.05]) {
      const n = needle(Math.cos(a) * 0.12, Math.sin(a) * 0.12, Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0.022, 0.03);
      parts.push(n.translate(0, 0, z));
    }
  }
  return finish(parts);
}

export function column(variant) {
  const h = variant ? 0.7 : 1;
  const shaft = [[0, h * 0.55], [0.2, h * 0.92], [0.26, h], [0.32, h * 0.95], [0.32, -h * 0.95], [0.26, -h], [0.2, -h * 0.92], [0, -h * 0.55]];
  const parts = [hexLathe(shaft)];
  if (variant) {
    for (const s of [-1, 1]) {
      const cap = hexLathe([[0, 0.05], [0.66, 0.05], [0.74, 0], [0.66, -0.05], [0, -0.05]]);
      parts.push(cap.translate(0, 0, s * h));
    }
  }
  return finish(parts);
}

export function fragment(variant) {
  const rng = createRng('fragment', variant);
  const g = new THREE.IcosahedronGeometry(0.6, 0);
  const p = g.attributes.position, moved = new Map();
  const stretch = [0.55 + rng() * 0.3, 1.1 + rng() * 0.5, 0.45 + rng() * 0.3];
  for (let i = 0; i < p.count; i++) { // move shared corners together
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((x) => x.toFixed(3)).join();
    if (!moved.has(key)) moved.set(key, 0.62 + rng() * 0.6);
    const m = moved.get(key);
    p.setXYZ(i, p.getX(i) * m * stretch[0], p.getY(i) * m * stretch[1], p.getZ(i) * m * stretch[2]);
  }
  return finish([g]);
}
