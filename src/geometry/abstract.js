import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const n = (segments, detail) => Math.round(segments * detail);
export const sphere = (_v, d) => new THREE.SphereGeometry(0.62, n(40, d), n(28, d));
export const cube = (_v, d) => (d < 1 ? new THREE.BoxGeometry(1, 1, 1) : new RoundedBoxGeometry(1, 1, 1, 3, 0.045));
export const tetrahedron = () => new THREE.TetrahedronGeometry(0.85, 0);

export function torus(variant, d) {
  return variant
    ? new THREE.TorusKnotGeometry(0.46, 0.13, n(110, d), n(12, d), 2, 3)
    : new THREE.TorusGeometry(0.58, 0.16, n(20, d), n(60, d));
}

/** Icosphere displaced by layered, domain-warped waves. */
export function organic(variant, d) {
  const raw = new THREE.IcosahedronGeometry(1, d < 1 ? 5 : n(14, d));
  raw.deleteAttribute('normal');
  raw.deleteAttribute('uv');
  const g = mergeVertices(raw, 1e-4);
  raw.dispose();
  const p = g.attributes.position, v = new THREE.Vector3(), k = variant * 2.7;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const wx = v.x + 0.35 * Math.sin(v.y * 2.6 + k), wy = v.y + 0.35 * Math.sin(v.z * 2.9 + k * 1.7), wz = v.z + 0.35 * Math.sin(v.x * 2.3 + k * 0.6);
    const d = Math.sin(wx * 3.1 + k) * Math.sin(wy * 2.7) * Math.sin(wz * 3.3 + k);
    const ridges = Math.sin((wx + wy * 0.7 + wz * 0.5) * 9 + k) * 0.028;
    v.multiplyScalar(0.62 + 0.3 * d + ridges);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
