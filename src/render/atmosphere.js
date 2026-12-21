// Scenery shared by the worlds: painted sky domes, floating dust.
// None of this is part of the statistical population.
import * as THREE from 'three';
import { INK_OUTPUT } from './materials.js';
import { PAINT_GLSL, uPaint } from './paper.js';

/** Needed by raw shaders when drawing straight to the screen; does nothing inside the composer. */
export const SCREEN_OUTPUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

/** skyGLSL must define `vec3 sky(vec3 d)`. The dome follows the camera. */
export function createSky(skyGLSL, uniforms = {}) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { ...uniforms, uPaint },
    vertexShader: `varying vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `${INK_OUTPUT} varying vec3 vDir; ${PAINT_GLSL}${skyGLSL}
      void main() { vec3 d = normalize(vDir); vec2 w = skyWash(d);
        gl_FragColor = vec4(dilute(sky(d), 0.9 + (w.x - 0.5) * 0.5 + w.y * 0.16), 1.0); gInk = vec4(0.0); ${SCREEN_OUTPUT} }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), material);
  mesh.renderOrder = -1000;
  mesh.frustumCulled = false;
  mesh.onBeforeRender = (_r, _s, camera) => {
    mesh.position.copy(camera.position);
    mesh.updateMatrixWorld();
    mesh.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);
  };
  return mesh;
}

const SHAPES = {
  soft: 'float a = pow(max(0.0, 1.0 - length(q)), 1.6);',
  // four-pointed glint
  sparkle: 'float a = clamp(0.07 / (abs(q.x * q.y) * 14.0 + 0.05) - 0.12, 0.0, 1.0) * smoothstep(1.0, 0.3, length(q));',
  petal: `float r = vS.z * 6.283 + uTime * (0.4 + vS.y), c = cos(r), s = sin(r); q = mat2(c, s, -s, c) * q;
    q.y *= 1.5 + 0.9 * sin(uTime * (0.8 + vS.x) + vS.y * 9.0);
    float a = 1.0 - smoothstep(0.72, 0.8, length(q) + 0.25 * q.x * q.x * sign(q.x));`,
  bubble: `float d = length(q); float a = smoothstep(0.92, 0.86, d) * smoothstep(0.66, 0.74, d) + 0.14 * step(d, 0.8)
    + smoothstep(0.2, 0.14, length(q - vec2(-0.32, -0.34)));`,
};

/** Floating motes. motion is GLSL that offsets `p` using `t` and `s` (vec3 seed). */
export function createDust({ count, extent, color, size, opacity, uTime, motion, shape = 'soft', twinkle = 0, center = [0, 0, 0] }) {
  const positions = new Float32Array(count * 3), seeds = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i++) {
    positions[i] = center[i % 3] + (Math.random() * 2 - 1) * extent[i % 3];
    seeds[i] = Math.random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
  const painted = shape === 'petal' || shape === 'bubble';
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: painted ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: { uTime, uColor: { value: new THREE.Color(color) }, uSize: { value: size }, uOpacity: { value: opacity } },
    vertexShader: `attribute vec3 aSeed; uniform float uTime, uSize; varying float vA; varying vec3 vS;
      void main() {
        vec3 p = position, s = aSeed; float t = uTime; vS = s;
        ${motion}
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float px = uSize * (0.4 + s.x) * projectionMatrix[1][1] * 420.0 / -mv.z;
        gl_PointSize = clamp(px, 1.0, 64.0);
        vA = smoothstep(1.0, 5.0, -mv.z) * mix(1.0, pow(0.5 + 0.5 * sin(t * (0.6 + s.y) + s.z * 40.0), 3.0), ${twinkle.toFixed(2)});
      }`,
    fragmentShader: `${INK_OUTPUT} uniform vec3 uColor; uniform float uOpacity, uTime; varying float vA; varying vec3 vS;
      void main() {
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        ${SHAPES[shape]}
        gl_FragColor = vec4(uColor, min(1.0, uOpacity * vA * a));
        gInk = vec4(0.0);
        ${SCREEN_OUTPUT}
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

/** Frees every GPU resource reachable from a scene. */
export function disposeScene(scene) {
  const seen = new Set();
  const release = (resource) => {
    if (resource && !seen.has(resource)) { seen.add(resource); resource.dispose(); }
  };
  scene.traverse((node) => {
    release(node.geometry);
    for (const material of [node.material, node.customDepthMaterial].flat()) {
      if (!material) continue;
      for (const value of Object.values(material)) if (value?.isTexture) release(value);
      release(material);
    }
    if (node.isInstancedMesh) node.dispose();
    if (node.isLight) node.dispose?.();
  });
  scene.clear();
}
