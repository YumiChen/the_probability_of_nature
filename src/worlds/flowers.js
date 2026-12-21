import * as THREE from 'three';
import { Field } from '../render/field.js';
import { paintMaterial, ink } from '../render/materials.js';
import { createSky, createDust, disposeScene } from '../render/atmosphere.js';
import { tulip, daisy, sunflower, wildflower, grassBlade } from '../geometry/flowers.js';
import { smooth } from '../geometry/builder.js';

// A clear late afternoon: sun high on the left, fair-weather cumulus, hills fading into haze.
const SUN = [-20, 17, 3];
const SKY = /* glsl */`
  float cover(vec2 p) { return 0.60 * washAt(p) + 0.28 * washAt(p * 2.3 + 0.2) + 0.12 * washAt(p * 5.1 + 0.6); }
  vec3 sky(vec3 d) {
    float h = max(d.y, 0.0);
    vec3 col = mix(${ink('#f3e6cd')}, ${ink('#b9d6e6')}, smoothstep(0.0, 0.16, h));
    col = mix(col, ${ink('#77aedb')}, smoothstep(0.10, 0.42, h));
    col = mix(col, ${ink('#3a78bd')}, smoothstep(0.35, 1.0, h));
    float toward = dot(normalize(d.xz), normalize(vec2(${SUN[0]}.0, ${SUN[2]}.0)));
    col = mix(col, ${ink('#ffe9bd')}, 0.45 * smoothstep(0.1, 1.0, toward) * smoothstep(0.5, 0.0, h));
    // Clouds lie on a flat layer overhead, so they shrink towards the horizon.
    vec2 p = d.xz / (h + 0.16) * 0.115 + vec2(0.31, 0.52), s = normalize(vec2(${SUN[0]}.0, ${SUN[2]}.0)) * 0.02;
    float c = cover(p), lit = c - cover(p + s), body = smoothstep(0.50, 0.68, c) * smoothstep(0.01, 0.10, h);
    vec3 cloud = mix(${ink('#a9b4c9')}, ${ink('#fbf6ea')}, smoothstep(-0.10, 0.09, lit) * 0.75 + 0.25 * smoothstep(0.85, 0.55, c));
    col = mix(col, cloud, body * 0.92);
    // Two ranges of hills beyond the meadow
    col = mix(col, ${ink('#a9bfd0')}, smoothstep(0.0, 0.006, ridge(d, 0.32, 0.1) * 0.20 - 0.015 - d.y));
    col = mix(col, ${ink('#8ba9ae')}, smoothstep(0.0, 0.006, ridge(d, 0.45, 0.6) * 0.17 - 0.012 - d.y));
    return col;
  }`;

const WIND = /* glsl */`
  uniform float uTime;
  float gustAt(vec3 p) { return (sin(p.x * 0.16 + p.z * 0.11 - uTime * 0.75) * 0.5 + 0.5) * (0.6 + 0.4 * sin(p.z * 0.31 + uTime * 0.31)); }`;
const BEND = /* glsl */`
  vec3 wind(vec3 p, float flex) {
    float flutter = sin(uTime * 1.9 + p.x * 2.3 + p.z * 1.7) * 0.16;
    float amount = flex * flex * (0.05 + gustAt(p) * 0.30 + flutter * 0.32);
    return vec3(amount, -amount * amount * 0.35, amount * 0.45);
  }`;

// The painted ground, shared by the earth and by everything that grows out of
// it, so that a blade starts in exactly the colour it stands on.
const GROUND = /* glsl */`
  vec4 groundWater(vec2 xz, float y) { return texture2D(uPaint, (vec2(xz.x, y) + xz.y * vec2(0.71, 0.43)) * 0.05 + 1.5); }
  vec3 groundPaint(vec2 xz) {
    float far = smoothstep(18.0, 60.0, length(xz)), patches = smoothstep(0.35, 0.65, texture2D(uPaint, xz * 0.021).g);
    vec3 near = mix(${ink('#56793f')}, ${ink('#6f8c4a')}, smoothstep(0.3, 0.7, texture2D(uPaint, xz * 0.06 + 0.4).g));
    return mix(near, mix(${ink('#7f9d66')}, ${ink('#b3b877')}, patches), far);
  }`;
// `rise` runs from 0 at the soil to 1 where the plant has its own colour.
const ROOT = 'vec3 soil = groundPaint(vWorld.xz); water = mix(groundWater(vWorld.xz, vWorld.y), water, rise);';
const ROOTED = /* glsl */`{
    float bed = dot((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, L) - 0.1 + wobble;
    float bedLit = mix(smoothstep(-0.45, 0.6, bed), smoothstep(-0.03, 0.03, bed), 0.35) * reached;
    cel = mix(mix(soil * ${ink('#a3abd6')} * ${ink('#cfe0f2')} * 1.35, soil * ${ink('#fff3dc')}, bedLit), cel, rise);
  }`;

function terrain(x, z) {
  const r = Math.hypot(x, z);
  return 0.7 * Math.sin(x * 0.11 + 1) * Math.cos(z * 0.09) + 0.28 * Math.sin(x * 0.27 + z * 0.19)
    + smooth(28, 95, r) * (5.5 + 3.5 * Math.sin(Math.atan2(z, x) * 5 + 1) + 1.5 * Math.sin(Math.atan2(z, x) * 11));
}

const PALETTES = [
  ['#cf3347', '#de5f66', '#e8804f', '#a92f5c', '#eba79b'],
  ['#fbf6ea', '#f7eddc', '#eeeaf4', '#f8e3e2'],
  ['#f5bd24', '#f0aa22', '#f8d048', '#ea9430'],
  ['#7a6cc4', '#a06fc6', '#5e92cf', '#c574b8'],
].map((p) => p.map((c) => new THREE.Color(c)));

const HEIGHT = [[1.05, 0.5], [0.85, 0.55], [1.75, 0.9], [1.2, 0.9]];
// Collision shape of each blossom: how wide and tall it is, and how high it sits.
const HEADS = [[0.2, 0.16, 1.08], [0.27, 0.12, 0.93], [0.31, 0.3, 1.05], [0.21, 0.14, 0.94]].map(([r, h, y]) => ({ half: [r, h, r], center: [0, y, 0] }));
const SHADE = '#a3abd6';

export function createWorld({ uTime, quality }) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#b4ccd4', 0.011);
  scene.add(createSky(SKY));

  const sun = new THREE.DirectionalLight('#ffffff', 1);
  sun.position.set(...SUN).multiplyScalar(1.15);
  if (quality.rich) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(quality.shadowMap, quality.shadowMap);
    Object.assign(sun.shadow.camera, { left: -31, right: 31, top: 26, bottom: -26, near: 1, far: 75 });
    sun.shadow.normalBias = 0.03;
    sun.shadow.bias = -0.0006;
    sun.shadow.radius = 3;
  }
  scene.add(sun);

  const uniforms = { uTime };
  // heft: how much of the wind a head gives in to; heavy ones barely move
  const flowerMaterial = (heft) => paintMaterial(quality, {
    dissolve: [0.6, 1.5],
    uniforms, hasParts: true, vertexColors: true, side: THREE.DoubleSide, shade: SHADE, edge: -0.05, through: 0.6, grain: 0.8,
    vertexPars: WIND + BEND,
    deform: 'transformed.y += aPart.z * (aRand.x - 0.3) * 0.42;',
    worldOffset: `wp.xyz += wind(wp.xyz, aPart.z * ${heft.toFixed(2)} * (0.8 + 0.6 * aRand.y));`,
    // stems sink into the grass colour; petals are charged with a second colour that bleeds out from the throat
    fragmentPars: GROUND, finish: ROOTED,
    surface: `rise = smoothstep(0.02, 0.42, vLocal.y); ${ROOT}
      float petal = step(0.7, vPart.x) * step(vPart.y, 0.2);
      float throat = 1.0 - smoothstep(0.05, 0.75, vSurf.x + (water.g - 0.5) * 0.7);
      float vein = smoothstep(0.75, 1.0, sin(vSurf.y * 34.0 + water.g * 5.0)) * smoothstep(0.9, 0.3, vSurf.x);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * ${ink('#d98a78')}, petal * (throat * (0.6 - 0.4 * smoothstep(0.55, 0.85, diffuseColor.b)) + vein * 0.12));`,
  });

  const field = new Field(scene, {
    extent: [21, 1, 21],
    rooted: true,
    species: [tulip, daisy, sunflower, wildflower].map((make, i) => ({
      geometries: [make(0, quality.detail), make(1, quality.detail)], material: flowerMaterial([0.8, 1.1, 0.5, 1][i]), shadows: quality.rich,
      solid: HEADS[i],
    })),
    describe(e) {
      const t = e.traits, palette = PALETTES[e.category];
      const c = palette[Math.floor(t[5] * palette.length)].clone();
      c.offsetHSL((t[6] - 0.5) * 0.02, 0, 0);
      e.tint = c.toArray();
      const [low, range] = HEIGHT[e.category];
      e.height = low + range * t[6] ** 1.4;
      // Heads roughly face the viewer's side of the field.
      e.quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler((t[3] - 0.5) * 0.16, (t[4] - 0.5) * 2.3, (t[1] - 0.5) * 0.16));
    },
    pose(e, base, _t, out) {
      out.position.set(base.x, terrain(base.x, base.z) - 0.02, base.z);
      out.quaternion.copy(e.quaternion);
      out.scale.setScalar(e.height);
    },
  });

  // Scenery: hills, grass, drifting petals.
  const segments = quality.simple ? 70 : 180;
  const ground = new THREE.PlaneGeometry(260, 260, segments, segments).rotateX(-Math.PI / 2);
  const p = ground.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, terrain(p.getX(i), p.getZ(i)));
  ground.computeVertexNormals();
  const earth = new THREE.Mesh(ground, paintMaterial(quality, {
    instanced: false, outlined: false, shade: SHADE, edge: 0.1, grain: 0.05,
    fragmentPars: GROUND, surface: 'diffuseColor.rgb = groundPaint(vWorld.xz);',
  }));
  earth.receiveShadow = !!quality.rich;
  scene.add(earth);

  const COUNT = Math.round(64000 * quality.scenery);
  const blade = grassBlade(quality.detail);
  const tints = new Float32Array(COUNT * 3), rands = new Float32Array(COUNT * 4);
  // Bright bands travel over the meadow with each gust, soft-edged.
  const grass = new THREE.InstancedMesh(blade, paintMaterial(quality, {
    uniforms, hasParts: true, vertexColors: true, side: THREE.DoubleSide, outlined: false, shade: SHADE, edge: -0.9, through: 0.35, grain: 0.6,
    vertexPars: WIND + BEND, fragmentPars: WIND + GROUND, finish: ROOTED,
    worldOffset: 'wp.xyz += wind(wp.xyz, aPart.z) * 0.8;',
    // Colour lifts away from the soil towards the tip; distant blades keep less of their own.
    surface: `float gust = gustAt(vWorld), apart = 1.0 - 0.6 * smoothstep(10.0, 34.0, distance(vWorld, cameraPosition));
      rise = smoothstep(0.05, 0.95, vSurf.x) * apart; ${ROOT}
      diffuseColor.rgb = mix(soil, diffuseColor.rgb, 0.72) * (1.0 + 0.22 * vSurf.x * smoothstep(0.35, 0.85, gust));`,
  }), COUNT);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < COUNT; i++) {
    const r = 46 * Math.random() ** 0.6, a = Math.random() * Math.PI * 2;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    dummy.position.set(x, terrain(x, z) - 0.03, z);
    dummy.rotation.set((Math.random() - 0.5) * 0.5, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.5);
    dummy.scale.set((1.7 + r * 0.05) * (quality.simple ? 1.8 : 1), 0.24 + Math.random() ** 2 * 0.42, 1);
    dummy.updateMatrix();
    grass.setMatrixAt(i, dummy.matrix);
    for (let k = 0; k < 4; k++) rands[i * 4 + k] = Math.random();
    // three greens, chosen in patches, as a painter would
    const tone = [0.94, 1, 1.06][Math.floor((Math.sin(x * 0.5) * Math.cos(z * 0.43) * 0.5 + 0.5 + Math.random() * 0.5) * 1.99)];
    tints.set([tone * (0.9 + Math.random() * 0.2), tone, tone * 0.95], i * 3);
  }
  // Blades take the instance tint in full.
  blade.attributes.aPart.array.forEach((_, i, array) => { if (i % 3 === 0) array[i] = 1; });
  blade.setAttribute('aTint', new THREE.InstancedBufferAttribute(tints, 3));
  blade.setAttribute('aRand', new THREE.InstancedBufferAttribute(rands, 4));
  grass.frustumCulled = false;
  grass.receiveShadow = !!quality.rich;
  scene.add(grass);

  scene.add(createDust({
    count: quality.simple ? 50 : 130, extent: [22, 3.5, 22], center: [0, 3.8, 0], color: '#efb9bd', size: 0.24, opacity: 1, uTime, shape: 'petal',
    motion: 'p.x = mod(p.x + t * (0.5 + s.x * 0.5) + 22.0, 44.0) - 22.0; p.y += sin(t * 0.5 + s.y * 40.0) * 0.6; p.z += cos(t * 0.3 + s.z * 40.0) * 1.2;',
  }));

  return {
    scene, field,
    look: { bloom: [0.08, 0.7, 0.92], line: '#4a3a34', fade: [12, 34], blur: { near: [0.9, 2.0, 13], far: [1.1, 2.3, 7] } },
    view: {
      position: [2.5, 3.5, 18.5], arriveFrom: [6, 6.5, 27], target: [0, 1.7, 0], distance: [5, 34], polar: [0.7, 1.53],
      floor: (x, z) => terrain(x, z) + 1,
    },
    dispose() { disposeScene(scene); },
  };
}
