import * as THREE from 'three';
import { Field } from '../render/field.js';
import { ink, INK_OUTPUT, NOISE_GLSL } from '../render/materials.js';
import { PAINT_GLSL, uPaint } from '../render/paper.js';
import { createSky, createDust, disposeScene, SCREEN_OUTPUT } from '../render/atmosphere.js';
import { dendrite, hexPlate, column, fragment } from '../geometry/ice.js';

// A polar night over a frozen lake: aurora curtains, moonlit peaks, a small veiled moon.
const SKY = /* glsl */`${NOISE_GLSL} uniform float uTime;
  float curtain(vec3 d, float base, float seed) {
    vec2 a = normalize(d.xz);
    float bend = washAt(a * 0.22 + seed + uTime * 0.0012), rays = washAt(a * vec2(2.3, 2.9) + bend * 0.5 + uTime * 0.002);
    float up = d.y - base - 0.34 * (bend - 0.5);
    return smoothstep(-0.015, 0.03, up) * exp(-max(up, 0.0) * (5.0 + 5.0 * rays)) * (0.35 + 0.9 * rays);
  }
  vec3 heavens(vec3 d) {
    float h = d.y;
    vec3 col = mix(${ink('#3f6180')}, ${ink('#1a3560')}, smoothstep(0.0, 0.22, h));
    col = mix(col, ${ink('#0c1838')}, smoothstep(0.15, 0.8, h));
    col += ${ink('#4fae96')} * curtain(d, 0.12, 0.1) * 0.80 + ${ink('#6a6fae')} * curtain(d, 0.21, 0.6) * 0.42;
    // The salt technique: crystals that push pigment away read as stars
    vec2 g = d.xy / (abs(d.z) + 0.4) * 21.0; vec2 c = floor(g), q = fract(g) - 0.3 - 0.4 * vec2(hash21(c + 3.0), hash21(c + 8.0));
    col += ${ink('#b9cbd6')} * step(0.80, hash21(c)) * smoothstep(0.075, 0.0, length(q)) * 0.55 * smoothstep(0.05, 0.3, h);
    float moon = dot(d, normalize(vec3(0.34, 0.235, -1.0)));
    col += ${ink('#7f9db5')} * (0.16 * smoothstep(0.985, 0.9992, moon) + 0.05 * smoothstep(0.93, 1.0, moon));
    float face = smoothstep(0.99885, 0.99905, moon);
    return mix(col, mix(${ink('#a9b3b5')}, ${ink('#7d8f9c')}, smoothstep(0.35, 0.7, washAt(d.xy * 2.6))), face * 0.9);
  }
  vec3 land(vec3 d) {
    vec3 col = heavens(d);
    float far = ridge(d, 0.55, 0.3) * 0.30 - 0.06, near = ridge(d, 0.8, 0.75) * 0.19 - 0.06;
    // Snow faces and rock run diagonally down from the crest.
    vec2 q = normalize(d.xz);
    float faceA = washAt(q * 1.5 + vec2(1.5, -1.1) * (far - d.y)) - washAt(q * 1.5 + vec2(1.5, -1.1) * (far - d.y) + 0.035);
    float faceB = washAt(q * 2.1 + vec2(-1.7, 1.3) * (near - d.y) + 0.4) - washAt(q * 2.1 + vec2(-1.7, 1.3) * (near - d.y) + 0.435);
    float snow = smoothstep(-0.12, 0.10, d.y);
    vec3 a = mix(${ink('#35527a')}, ${ink('#8fb0c6')}, smoothstep(-0.05, 0.07, faceA) * snow);
    vec3 b = mix(${ink('#1b3354')}, ${ink('#5f86a6')}, smoothstep(-0.03, 0.08, faceB) * snow);
    // night mist pooling over the lake
    a = mix(a, ${ink('#4f7896')}, smoothstep(0.10, -0.02, d.y) * 0.7);
    b = mix(b, ${ink('#3f6a88')}, smoothstep(0.05, -0.02, d.y) * 0.6);
    col = mix(col, a, smoothstep(0.0, 0.004, far - d.y));
    return mix(col, b, smoothstep(0.0, 0.004, near - d.y));
  }
  vec3 landscape(vec3 d) {
    if (d.y > -0.02) return land(d);
    vec2 q = d.xz / -d.y; // the lake: a dull mirror with pressure cracks
    float crack = smoothstep(0.022, 0.0, abs(washAt(q * 0.055) - 0.5)) + 0.6 * smoothstep(0.02, 0.0, abs(washAt(q * 0.13 + 0.3) - 0.45));
    vec3 seen = land(normalize(vec3(d.x, -d.y * 0.8 + 0.02 * washAt(q * 0.2), d.z)));
    vec3 ice = mix(${ink('#1c3a55')}, ${ink('#34607a')}, washAt(q * 0.08 + 0.6));
    vec3 col = mix(ice, seen, 0.42) + ${ink('#7fa5b8')} * crack * 0.20 * smoothstep(-0.02, -0.12, d.y);
    return mix(land(vec3(d.x, 0.0, d.z)), col, smoothstep(-0.02, -0.05, d.y));
  }
  // Deep night: the scenery is only a hint, so the crystals carry the light.
  // What shows is the paint itself: pools of indigo, and the lines they dried with.
  vec3 sky(vec3 d) {
    vec2 broad = skyWash(d * 0.8 + 0.3), small = skyWash(d.zxy * 2.1 + 0.6);
    vec3 night = mix(${ink('#01030a')}, ${ink('#040e22')}, smoothstep(0.38, 0.85, broad.x * 0.7 + small.x * 0.3));
    night *= 1.0 - 0.6 * broad.y;
    night += ${ink('#1b3f63')} * (0.44 * broad.y * smoothstep(0.35, 0.7, small.x) + 0.24 * small.y);
    return night + landscape(d) * vec3(0.012, 0.020, 0.030);
  }`;

const VERTEX = /* glsl */`
  attribute vec3 aTint; attribute vec4 aRand;
  varying vec3 vWorld, vTint, vNormalW, vLocal; varying vec4 vRand;
  void main() {
    vLocal = position;
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorld = wp.xyz; vTint = aTint; vRand = aRand;
    vNormalW = mat3(modelMatrix) * mat3(instanceMatrix) * normal;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;

// Ice in transparent glazes: deep blue where it is thick, thin and pale only
// where a facet catches the moon. White is kept for a few small glints.
const FRAGMENT = /* glsl */`${INK_OUTPUT}${PAINT_GLSL}
  uniform float uClarity, uTime, uPane;
  uniform float uOutlined, uFocus;
  varying vec3 vWorld, vTint, vNormalW, vLocal; varying vec4 vRand;
  void main() {
    vec3 V = normalize(cameraPosition - vWorld), N = normalize(vNormalW), L = normalize(vec3(0.5, 0.75, 0.3));
    if (dot(N, V) < 0.0) N = -N;
    float facing = dot(N, V);
    vec4 water = texture2D(uPaint, vLocal.xy * 0.42 + vLocal.z * 0.3 + vRand.xy * 3.0);
    float light = dot(N, L) * 0.5 + 0.5 + (water.g - 0.5) * 0.22;
    vec3 col = mix(${ink('#1f5590')}, ${ink('#4f9fc6')}, smoothstep(0.2, 0.62, light));
    col = mix(col, ${ink('#a9d6e2')}, smoothstep(0.58, 0.92, light) * 0.85);
    // refracted sky: green aurora from above, violet from below
    col = mix(col, ${ink('#5fae9f')}, 0.35 * smoothstep(0.1, 0.9, refract(-V, N, 0.76).y * 0.5 + N.y * 0.5));
    col = mix(col, ${ink('#7a78b4')}, 0.35 * smoothstep(0.1, 0.9, -N.y));
    col *= vTint;
    float rim = smoothstep(0.55, 0.05, facing);
    // A clear pane shows itself by its border: light travels inside and leaves at the edge.
    vec2 h = abs(vLocal.xy);
    rim = max(rim, uPane * smoothstep(0.84, 0.99, max(h.x, dot(h, vec2(0.5, 0.866))) / 0.866));
    col = mix(col, ${ink('#a9cdd6')}, rim * 0.45);
    float glint = smoothstep(0.985, 0.996, dot(N, normalize(V + L)) + (water.g - 0.5) * 0.01);
    col = mix(col, ${ink('#dfeae8')}, glint * 0.8);
    float pigment = 1.0 + (water.g - 0.5) * 0.7 + water.b * 0.4;
    #ifdef RICH // frost: salt blooms trapped in the glaze
      vec4 fine = texture2D(uPaint, vLocal.yx * 1.3 + vRand.zw * 3.0);
      pigment += fine.b * 0.35 + (fine.g - 0.5) * 0.35;
    #endif
    #ifdef SIMPLE
      pigment -= 0.3 * smoothstep(0.3, 0.1, facing);
    #endif
    col = dilute(col, pigment);
    // Light of their own: held inside the ice, gathered at the rims, slowly breathing. Blue, never white.
    float breath = 0.8 + 0.2 * sin(uTime * 0.7 + vRand.x * 40.0);
    col += ${ink('#4fa8e0')} * vTint * vTint * (0.16 + 0.42 * rim + 0.16 * water.g) * breath;
    float dist = distance(vWorld, cameraPosition);
    col = mix(col, ${ink('#0b1a30')}, (1.0 - exp(-dist * dist * 0.0007)) * 0.75);
    float alpha = clamp(uClarity + rim * (0.3 + 0.35 * uPane) + glint * 0.4 + water.b * 0.15, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha * smoothstep(0.6, 2.5, dist) * mix(0.12, 1.0, uFocus));
    gInk = vec4((viewMatrix * vec4(N, 0.0)).xy * 0.5 + 0.5, 0.05 + 0.95 * fract(vRand.x * 7.13 + vRand.y * 3.71), uOutlined * step(0.5, uFocus));
    ${SCREEN_OUTPUT}
  }`;

const TINTS = [['#cfe6ff', '#e6f4ff'], ['#f4fbff', '#dff4ff'], ['#ddd4ff', '#cfdcff'], ['#c4fff4', '#d6fbff']].map((p) => p.map((c) => new THREE.Color(c)));
const OUTLINES = 0; // 1 brings back the drawn borders around plates, columns and fragments
const SIZES = [[0.38, 0.7], [0.55, 1.15], [0.32, 0.5], [0.22, 0.55]];

export function createWorld({ uTime, quality }) {
  const scene = new THREE.Scene();
  scene.add(createSky(SKY, { uTime }));
  const defines = quality.rich ? { RICH: 1 } : quality.simple ? { SIMPLE: 1 } : {};
  const material = (clarity, { outlined = OUTLINES, pane = 0 } = {}) => new THREE.ShaderMaterial({
    defines: { ...defines },
    vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uPaint, uTime, uFocus: { value: 1 }, uClarity: { value: clarity }, uOutlined: { value: outlined }, uPane: { value: pane } }, transparent: true, side: THREE.DoubleSide,
  });
  const spin = new THREE.Quaternion();
  const field = new Field(scene, {
    extent: [13, 7.5, 12],
    species: [
      { geometries: [hexPlate(0), hexPlate(1)], material: material(0.13, { pane: 1 }), renderOrder: 1 /* clear panes: drawn last, so what is behind shows through */, solid: { half: [0.95, 0.95, 0.1] } },
      { geometries: [dendrite(0, quality.detail), dendrite(1, quality.detail), dendrite(2, quality.detail)], material: material(0.95, { outlined: 0 }) /* arms are thinner than a line */, solid: { half: [0.98, 0.98, 0.08] } },
      { geometries: [column(0), column(1)], material: material(0.6), solid: (e) => ({ half: e.variant ? [0.68, 0.68, 0.85] : [0.33, 0.33, 1.05] }) },
      { geometries: [fragment(0), fragment(1), fragment(2)], material: material(0.55), solid: { half: [0.36, 0.72, 0.42] } },
    ],
    describe(e) {
      const t = e.traits, [low, range] = SIZES[e.category];
      e.tint = TINTS[e.category][t[5] > 0.5 ? 1 : 0].toArray();
      e.size = low + range * t[6] ** 1.8;
      e.orientation = new THREE.Quaternion().setFromEuler(new THREE.Euler((t[1] - 0.5) * 2.2, (t[2] - 0.5) * 2.2, t[3] * 6.283));
      e.axis = new THREE.Vector3(t[4] - 0.5, t[5] - 0.5, 0.6).normalize();
      e.spin = (t[1] - 0.5) * 0.22;
    },
    pose(e, base, time, out) {
      const t = e.traits;
      out.position.set(
        base.x + 0.5 * Math.sin(time * 0.11 + t[2] * 6.283),
        base.y + 0.7 * Math.sin(time * 0.08 + t[3] * 6.283),
        base.z + 0.5 * Math.cos(time * 0.09 + t[4] * 6.283),
      );
      out.quaternion.copy(e.orientation).multiply(spin.setFromAxisAngle(e.axis, time * e.spin));
      out.scale.setScalar(e.size);
    },
  });
  scene.add(createDust({
    count: Math.round(420 * quality.scenery), extent: [17, 11, 17], color: '#b9d3dc', size: 0.13, opacity: 0.6, uTime, twinkle: 1, shape: 'sparkle',
    motion: 'p += vec3(sin(t * 0.09 + s.x * 40.0), sin(t * 0.07 + s.y * 40.0), cos(t * 0.08 + s.z * 40.0)) * 0.9;',
  }));
  return {
    scene, field,
    look: { bloom: [0.24, 0.6, 0.42], line: '#16304c', fade: [18, 40], black: [0.008, 0.012, 0.028], blur: { near: [0, 0.01, 0], far: [1.0, 1.7, 9] } },
    view: { position: [-2, 1, 18], arriveFrom: [-1, 0.5, 8], target: [0, 0, 0], distance: [3, 32] },
    dispose() { disposeScene(scene); },
  };
}
