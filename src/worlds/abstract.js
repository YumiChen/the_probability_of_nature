import * as THREE from 'three';
import { Field } from '../render/field.js';
import { paintMaterial, ink } from '../render/materials.js';
import { createSky, createDust, disposeScene } from '../render/atmosphere.js';
import { sphere, cube, tetrahedron, torus, organic } from '../geometry/abstract.js';

// Early morning on a still mountain lake: mist between the ranges, everything doubled in the water.
const SUN = [-11, 13, 9];
const SKY = /* glsl */`uniform float uTime;
  vec3 land(vec3 d) {
    float h = d.y;
    vec3 col = mix(${ink('#f4dcc0')}, ${ink('#e3c9c4')}, smoothstep(0.02, 0.16, h));
    col = mix(col, ${ink('#a9bfd3')}, smoothstep(0.12, 0.42, h));
    col = mix(col, ${ink('#6f97c0')}, smoothstep(0.4, 1.0, h));
    vec2 p = d.xz / (h + 0.22) * 0.09 + 0.2;
    float c = 0.65 * washAt(p * vec2(0.8, 1.6)) + 0.35 * washAt(p * vec2(2.2, 4.1));
    col = mix(col, ${ink('#f7efe2')}, smoothstep(0.5, 0.8, c) * smoothstep(0.03, 0.2, h) * 0.6);
    vec3 mist = ${ink('#e6dcd2')};
    float r1 = ridge(d, 0.42, 0.15) * 0.42 - 0.05, r2 = ridge(d, 0.6, 0.55) * 0.28 - 0.04, r3 = ridge(d, 1.0, 0.85) * 0.13 - 0.02;
    col = mix(col, mix(mist, ${ink('#8fa6bd')}, smoothstep(-0.02, 0.16, h) * 0.85), smoothstep(0.0, 0.006, r1 - h));
    col = mix(col, mix(mist, ${ink('#5f7f95')}, smoothstep(-0.01, 0.09, h) * 0.9), smoothstep(0.0, 0.005, r2 - h));
    return mix(col, mix(mist, ${ink('#4b6a64')}, 0.35 + 0.6 * smoothstep(0.0, 0.035, h)), smoothstep(0.0, 0.006, r3 - h));
  }
  vec3 sky(vec3 d) {
    if (d.y > 0.0) return land(d);
    vec2 q = d.xz / (0.02 - d.y);
    float ripple = washAt(q * vec2(0.05, 0.16) + uTime * 0.003) - 0.5;
    vec3 seen = land(normalize(vec3(d.x, -d.y + ripple * 0.09 * smoothstep(0.0, -0.2, d.y), d.z)));
    vec3 col = mix(seen, ${ink('#4f7f8c')}, 0.18 + 0.5 * smoothstep(-0.05, -0.8, d.y));
    return mix(col, ${ink('#f2e6d8')}, 0.35 * smoothstep(0.18, 0.4, ripple) + 0.35 * smoothstep(-0.02, 0.0, d.y));
  }`;

const PALETTES = [
  ['#cf4a3c', '#d9664a', '#e39a6b', '#4a4a72'],
  ['#efe3c8', '#e8cf9f', '#e3c3c0', '#5a6a86'],
  ['#3f6fa8', '#4f8fae', '#7fb0bf'],
  ['#d9a441', '#c98a35', '#e3bd6a'],
  ['#8a64a8', '#a97fb8', '#5f7fb0'],
].map((p) => p.map((c) => new THREE.Color(c)));

// The patterns a sketchbook page is filled with, one kind per shape.
const BLOOM = /* glsl */`{ // wet-in-wet: a second colour dropped into the first
  float drop = smoothstep(0.35, 0.75, texture2D(uPaint, pl.xy * 0.33 + pl.z * 0.27 + vRand.zw * 2.0).g);
  diffuseColor.rgb = mix(diffuseColor.rgb, vTint.gbr * 0.75 + 0.12, drop * 0.6); }`;
const STRIPES = /* glsl */`{ // flat-brush stripes with dry gaps
  vec3 n = abs(vLocal); float across = n.x > n.y && n.x > n.z ? pl.y : pl.x;
  float band = smoothstep(-0.15, 0.15, sin(across * 15.0 + vRand.x * 6.0));
  float dry = smoothstep(0.62, 0.8, water.r * 0.5 + water.g * 0.55);
  diffuseColor.rgb = mix(diffuseColor.rgb, vTint * mix(${ink('#c98f7a')}, ${ink('#7f9fb0')}, step(0.5, vRand.y)), band * (1.0 - dry) * 0.75); }`;
const OMBRE = /* glsl */`{ // graded wash, then splatter
  float fall = smoothstep(-0.6, 0.7, vLocal.y + (water.g - 0.5) * 0.5);
  diffuseColor.rgb = mix(dilute(diffuseColor.rgb, 1.5), mix(diffuseColor.rgb, vec3(0.9, 0.86, 0.78), 0.55), fall);
  diffuseColor.rgb = mix(diffuseColor.rgb, vTint * vTint, splatter((pl.xy + pl.z) * 5.0 + vRand.xy * 9.0) * 0.7); }`;
const DABS = /* glsl */`{ // rows of single brush touches around the ring
  float turn = atan(vLocal.y, vLocal.x), dab = smoothstep(0.1, 0.45, sin(turn * 18.0 + water.g * 1.6) + 0.35 * sin(turn * 5.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vTint * ${ink('#b06a4a')}, dab * 0.7); }`;
const MINGLE = /* glsl */`{ // two pigments meeting on wet paper, with a drying line between them
  float g = texture2D(uPaint, pl.xy * 0.21 + pl.z * 0.33 + vRand.xy).g, meet = smoothstep(0.42, 0.58, g);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(${ink('#5fa39a')}, ${ink('#d98a86')}, step(0.5, vRand.z)), meet * 0.8);
  diffuseColor.rgb = dilute(diffuseColor.rgb, 1.0 + 0.8 * smoothstep(0.05, 0.0, abs(g - 0.46))); }`;

export function createWorld({ uTime, quality }) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#cfd0d2', 0.014);
  scene.add(createSky(SKY, { uTime }));

  const key = new THREE.DirectionalLight('#ffffff', 1);
  key.position.set(...SUN);
  key.castShadow = !quality.simple;
  key.shadow.mapSize.set(quality.shadowMap || 1, quality.shadowMap || 1);
  Object.assign(key.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 45 });
  key.shadow.normalBias = 0.05;
  key.shadow.radius = 3;
  scene.add(key);

  const { detail } = quality, shadows = !quality.simple;
  const material = (options) => paintMaterial(quality, { shade: '#8a93b8', grain: 0.3, sky: '#dfe0ea', ...options });
  const up = new THREE.Vector3(0, 1, 0);
  const euler = new THREE.Euler();
  const field = new Field(scene, {
    extent: [8.2, 7, 8.2],
    species: [
      { geometries: [sphere(0, detail)], shadows, material: material({ surface: BLOOM, gloss: 0.75, glossSize: 0.16 }), solid: { half: [0.62, 0.62, 0.62] } },
      { geometries: [cube(0, detail)], shadows, material: material({ surface: STRIPES }), solid: { half: [0.66, 0.66, 0.66] } },
      { geometries: [tetrahedron()], shadows, material: material({ surface: OMBRE, flatShading: true }), solid: { half: [0.6, 0.6, 0.6] } },
      { geometries: [torus(0, detail), torus(0, detail), torus(1, detail)], shadows, material: material({ surface: DABS }), solid: (e) => ({ half: e.variant === 2 ? [0.8, 0.8, 0.4] : [0.76, 0.76, 0.2] }) },
      { geometries: [organic(0, detail), organic(1, detail), organic(2, detail)], shadows, material: material({ surface: MINGLE, gloss: 0.45, glossSize: 0.2 }), solid: { half: [0.74, 0.74, 0.74] } },
    ],
    describe(e) {
      const t = e.traits, palette = PALETTES[e.category];
      e.tint = palette[Math.floor(t[5] * palette.length)].toArray();
      e.size = 0.42 + 1.5 * t[6] ** 3.2;
    },
    pose(e, base, time, out) {
      const t = e.traits;
      const r = Math.min(1, Math.hypot(base.x / 8.2, base.y / 7, base.z / 8.2) / field.scale);
      // A slow vortex: the core turns a little faster than the rim.
      out.position.copy(base).applyAxisAngle(up, time * 0.05 * (1.35 - r));
      out.position.y += 0.18 * Math.sin(time * 0.25 + t[2] * 6.283);
      // Orientation follows a smooth field over space, so neighbours rhyme.
      euler.set(
        base.y * 0.34 + time * 0.06 * (t[3] - 0.5) + (t[1] - 0.5) * 0.4,
        base.x * 0.3 + base.z * 0.2 + time * 0.1 * (t[4] - 0.5),
        base.z * 0.3 + (t[2] - 0.5) * 0.4,
      );
      out.quaternion.setFromEuler(euler);
      out.scale.setScalar(e.size * (0.45 + 1.35 * (1 - r) ** 0.9));
    },
  });
  scene.add(createDust({
    count: Math.round(150 * quality.scenery), extent: [13, 10, 13], color: '#fff3dc', size: 0.12, opacity: 0.5, uTime, twinkle: 1, shape: 'sparkle',
    motion: 'p += vec3(sin(t * 0.08 + s.x * 40.0), sin(t * 0.06 + s.y * 40.0), cos(t * 0.07 + s.z * 40.0)) * 0.8;',
  }));

  return {
    scene, field,
    look: { bloom: [0.06, 0.6, 0.95], line: '#3a3640', fade: [26, 52] },
    view: { position: [5, 3.5, 21], arriveFrom: [15, 9, 27], target: [0, 0, 0], distance: [6, 36] },
    dispose() { disposeScene(scene); },
  };
}
