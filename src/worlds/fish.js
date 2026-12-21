import * as THREE from 'three';
import { Field } from '../render/field.js';
import { paintMaterial, ink, INK_OUTPUT, NOISE_GLSL } from '../render/materials.js';
import { createSky, createDust, disposeScene, SCREEN_OUTPUT } from '../render/atmosphere.js';
import { tropicalFish, schoolingFish, longFish, glowFish, triggerFish } from '../geometry/fish.js';

// Clear tropical shallows: sunlight spreading from above, blue haze with
// distance, reef shapes and a sandy floor rippled with light.
const SKY = /* glsl */`uniform float uTime;
  float net(vec2 q) { return smoothstep(0.10, 0.0, abs(washAt(q + uTime * 0.006) - washAt(q * 1.27 + 0.4 - uTime * 0.005))); }
  vec3 sky(vec3 d) {
    float h = d.y;
    vec3 col = mix(${ink('#0b5a86')}, ${ink('#1b8cb0')}, smoothstep(-0.4, 0.1, h));
    col = mix(col, ${ink('#4fb3bf')}, smoothstep(0.0, 0.42, h));
    col = mix(col, ${ink('#b9e4d6')}, smoothstep(0.30, 0.95, h));
    float sun = max(0.0, dot(d, normalize(vec3(-0.42, 0.75, -0.6))));
    col = mix(col, ${ink('#e9f4dc')}, 0.75 * pow(sun, 7.0));
    if (h > 0.08) col = mix(col, ${ink('#f1f8e6')}, net(d.xz / h * 0.16) * smoothstep(0.08, 0.6, h) * 0.55);
    // Reef walls, paler the further away they stand
    vec3 near = ${ink('#175e78')};
    col = mix(col, mix(col, near, 0.35), smoothstep(0.0, 0.03, ridge(d, 0.30, 0.2) * 0.62 - 0.24 - h));
    col = mix(col, mix(col, near, 0.60), smoothstep(0.0, 0.02, ridge(d, 0.42, 0.7) * 0.60 - 0.34 - h));
    if (h < -0.06) {
      vec2 q = d.xz / -h;
      vec3 sand = mix(${ink('#8fa98f')}, ${ink('#d3cba0')}, washAt(q * 0.11)) * mix(0.72, 1.15, net(q * 0.13));
      col = mix(col, sand * ${ink('#a9d6d8')}, smoothstep(0.10, 0.75, -h) * 0.8);
    }
    return col;
  }`;

const CAUSTICS = /* glsl */`
  uniform float uTime;
  float caustic(vec3 p) {
    vec2 q = p.xz * 0.9 + p.y * 0.2;
    return smoothstep(0.085, 0.06, abs(vnoise(q + uTime * 0.25) - vnoise(q * 1.25 + 5.0 - uTime * 0.2)));
  }`;

// Lateral body wave: small at the head, strong at the tail.
const swim = (amplitude, waves, rate, headShare) => /* glsl */`
  float s = clamp(0.5 - transformed.x, 0.0, 1.4);
  float wave = sin(s * ${waves.toFixed(2)} - uTime * ${rate.toFixed(2)} * (0.8 + 0.4 * aRand.x) + aRand.y * 6.283);
  transformed.z += wave * ${amplitude.toFixed(3)} * mix(${headShare.toFixed(2)}, 1.0, s * s);`;

// Markings. `pl` is the hand-wobbled position, so no edge is ruler-straight.
const BODY = 'float body = smoothstep(0.002, 0.006, abs(vLocal.z)) * step(0.7, vPart.x);';
// What every bony fish has on its head: a gill cover with a raised edge, a
// nostril before the eye, and skin that darkens where it folds around the eye.
const HEAD = ({ skin, eye: [ex, ey, er], gill: [gx, gy, gr], nose: [nx, ny] }) => {
  const f = (v) => v.toFixed(4);
  return /* glsl */`if (${skin}) {
    vec2 g = (pl.xy - vec2(${f(gx + gr * 0.62)}, ${f(gy)})) / vec2(${f(gr * 0.62)}, ${f(gr)});
    float rim = length(g) - 1.0, behind = smoothstep(0.25, -0.35, g.x);
    diffuseColor.rgb *= 1.0 - 0.50 * smoothstep(0.10, 0.0, abs(rim - 0.05)) * behind;
    diffuseColor.rgb *= 1.0 + 0.16 * smoothstep(0.14, 0.0, abs(rim + 0.12)) * behind;
    diffuseColor.rgb *= 1.0 - 0.45 * smoothstep(1.45, 1.0, length(vLocal.xy - vec2(${f(ex)}, ${f(ey)})) / ${f(er)});
    diffuseColor.rgb *= 1.0 - 0.65 * smoothstep(1.2, 0.6, length((vLocal.xy - vec2(${f(nx)}, ${f(ny)})) / vec2(${f(er * 0.2)}, ${f(er * 0.13)})));
  }`;
};
// Overlapping scales, each a crescent shaded towards the tail
const SCALES = (size, strength) => /* glsl */`{
    vec2 q = vLocal.xy / ${size.toFixed(4)}; q.x += 0.5 * mod(floor(q.y), 2.0); q = fract(q) - vec2(0.5);
    float plate = smoothstep(0.62, 0.86, length(vec2(q.x - 0.32, q.y * 1.15))), px = fwidth(vLocal.x) / ${size.toFixed(4)};
    diffuseColor.rgb *= 1.0 - ${strength.toFixed(2)} * (plate - 0.25) * smoothstep(0.32, 0.12, px) * smoothstep(0.33, 0.24, vLocal.x);
  }`;
const RAYS = (across, count) => /* glsl */`{
    float k = ${across} * ${count.toFixed(1)}; diffuseColor.rgb *= 1.0 - 0.24 * smoothstep(0.25, 0.0, abs(fract(k) - 0.5)) * smoothstep(0.5, 0.2, fwidth(k));
  }`;

// The eye: a wide black pupil behind a clear dome, a thin bright ring around
// it, a flecked iris. Nothing white is painted on. The only highlight is the
// sun mirrored in the dome, so it slides as fish or viewer turn, is missing
// when the eye looks away from the sun, and dims and shrinks with depth.
const EYE = (iris, ring) => ({
  surface: /* glsl */`
    bool isEye = vPart.x < -0.5;
    if (isEye) {
      float r = vSurf.x, px = fwidth(r) + 1e-4;
      vec3 c = mix(${ink(iris)} * (0.75 + 0.6 * water.g), ${ink(iris)} * 0.42, smoothstep(0.62, 0.9, r));
      c = mix(${ink(ring)}, c, smoothstep(0.52, 0.60, r));
      c = mix(vec3(0.006, 0.008, 0.012), c, smoothstep(0.50 - px, 0.50 + px, r));
      diffuseColor.rgb = mix(c, vec3(0.02, 0.022, 0.03), smoothstep(0.86, 0.95, r));
      totalEmissiveRadiance = vec3(0.0);
    }`,
  finish: /* glsl */`
    if (isEye) {
      float level = exp(-0.06 * clamp(11.0 - vWorld.y, 0.0, 26.0)); // sunlight left at this depth, 1 at the surface
      cel = paint * mix(0.50, 1.15, smoothstep(-0.5, 0.8, ndl)) * (0.65 + 0.6 * level);
      // the bright water surface, mirrored faintly along the upper dome
      vec3 seen = (vec4(reflect(-V, N), 0.0) * viewMatrix).xyz;
      cel += ${ink('#6fb6c6')} * smoothstep(0.35, 0.95, seen.y) * (0.10 + 0.35 * level);
      // the sun itself
      float gap = acos(clamp(dot(N, normalize(L + V)), -1.0, 1.0)), size = 0.10 + 0.20 * level;
      cel = mix(cel, ${ink('#fff6df')}, smoothstep(size, size * 0.45, gap) * smoothstep(0.0, 0.35, ndl) * clamp(1.5 * level, 0.0, 1.0));
    }`,
});
const EYES = [EYE('#b9772c', '#f0cf7a'), EYE('#a9b9bd', '#e4e6d2'), EYE('#8c9a3c', '#dfe08a'), EYE('#2f7f8c', '#8fe0d0'), EYE('#a8612a', '#e9b860')];

const PATTERN = [
  // Tropical: bands with white margins, pale belly, scales and rayed fins
  /* glsl */`${BODY}
    float x = pl.x + 0.05 * sin(pl.y * 9.0 + vRand.y * 6.0);
    float wave = sin(x * mix(13.0, 17.0, vRand.z) + vRand.x * 2.0) * step(x, 0.24);
    float belly = 1.0 - smoothstep(-0.20, 0.02, pl.y);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${ink('#fff3dc')}, belly * body * 0.85);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.97, 0.95, 0.9), smoothstep(0.2, 0.5, wave) * vPart.x);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${ink('#3b4468')}, smoothstep(0.55, 0.8, wave) * vPart.x);
    if (body > 0.5) ${SCALES(0.030, 0.42)}
    if (vPart.x > 0.65 && vPart.x < 0.95) ${RAYS('(vPart.x > 0.85 ? vSurf.x * 2.0 : vSurf.y)', 13)}
    ${HEAD({ skin: 'vPart.x > 0.97 && vLocal.x < 0.49', eye: [0.345, 0.045, 0.042], gill: [0.215, 0.0, 0.125], nose: [0.415, 0.035] })}`,
  // Schooling: one bright stripe
  /* glsl */`
    float stripe = (1.0 - cut(0.014, abs(pl.y - 0.018))) * step(0.7, vPart.x);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${ink('#e8c65a')}, stripe);
    if (vPart.x > 0.7) ${SCALES(0.022, 0.35)}
    ${HEAD({ skin: 'vPart.x > 0.7', eye: [0.385, 0.016, 0.024], gill: [0.305, 0.0, 0.055], nose: [0.435, 0.018] })}`,
  // Long-bodied: scalloped bars that fade before the head
  /* glsl */`
    float bars = smoothstep(0.1, 0.75, sin(pl.x * 46.0 + cos(pl.y * 70.0) * 0.9)) * step(pl.x, 0.36);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * ${ink('#6d78b8')}, bars * step(0.5, vPart.x));
    ${HEAD({ skin: 'vPart.x > 0.97 && vLocal.x < 0.49', eye: [0.44, 0.011, 0.0125], gill: [0.385, 0.0, 0.026], nose: [0.472, 0.011] })}`,
  // Bioluminescent: rows of lamps along the flank, with a travelling pulse
  /* glsl */`
    float pulse = 0.55 + 0.45 * sin(uTime * 1.1 + pl.x * 7.0 + vRand.x * 6.283);
    float glow = 0.0;
    for (int k = 0; k < 2; k++) {
      float row = float(k) * 0.07 - 0.055, pitch = 0.07;
      vec2 q = vec2(mod(pl.x + float(k) * 0.035, pitch) - pitch * 0.5, pl.y - row - 0.03 * sin(pl.x * 5.0));
      glow += (1.0 - cut(0.0145 - float(k) * 0.003, length(q))) * step(abs(pl.x - q.x + 0.09), 0.31); // whole lamps only
    }
    glow *= step(vPart.x, 0.01) * step(vPart.y, 0.01);
    totalEmissiveRadiance += vTint * glow * (0.5 + 1.1 * pulse);
    ${HEAD({ skin: 'abs(vPart.x) < 0.01 && vPart.y < 0.01', eye: [0.355, 0.035, 0.036], gill: [0.235, -0.02, 0.10], nose: [0.425, 0.03] })}`,
  // Humuhumunukunukuapuaa: white below, a black slash from eye to anal fin, a
  // black wedge pointing forward from the tail, both edged in gold and blue
  /* glsl */`
    if (vPart.x > 0.9) {
      float x = vLocal.x + (water.g - 0.5) * 0.018, y = vLocal.y + (water.r - 0.5) * 0.006;
      float front = 0.135 + 0.10 * max(y, 0.0) + 0.45 * min(y, 0.0), back = 0.045 + 0.30 * max(y, 0.0) + 1.45 * min(y, 0.0);
      vec3 gold = ${ink('#e9b93c')}, blue = ${ink('#6fa9d2')}, black = ${ink('#23212c')};
      // olive-gold back, fading to white on cheek and belly
      float below = max(smoothstep(0.075, -0.035, y) * step(back, x), smoothstep(-0.02, -0.10, y) * step(back, x));
      diffuseColor.rgb = mix(diffuseColor.rgb, ${ink('#f6efe2')}, below);
      diffuseColor.rgb = mix(diffuseColor.rgb, dilute(diffuseColor.rgb, 1.5), 0.5 * smoothstep(0.86, 1.0, max(abs(sin((x + y) * 62.0)), abs(sin((x - y) * 62.0))))); // plated scales
      float wedge = (-0.215 - x) * 0.85 - abs(y); // > 0 inside the tail wedge
      diffuseColor.rgb = mix(diffuseColor.rgb, gold, smoothstep(0.012, 0.007, abs(wedge + 0.055)) * step(x, -0.12));
      float slash = min(front - x, x - back);
      diffuseColor.rgb = mix(diffuseColor.rgb, blue, smoothstep(0.018, 0.012, abs(x - front - 0.014)));
      diffuseColor.rgb = mix(diffuseColor.rgb, gold, smoothstep(0.017, 0.012, abs(back - x - 0.013)) * step(y, 0.16));
      diffuseColor.rgb = mix(diffuseColor.rgb, black, smoothstep(-0.002, 0.004, slash));
      diffuseColor.rgb = mix(diffuseColor.rgb, gold, smoothstep(0.016, 0.011, abs(wedge)));
      diffuseColor.rgb = mix(diffuseColor.rgb, black, smoothstep(0.012, 0.018, wedge));
      // red where the pectoral fin joins, blue above the lips
      diffuseColor.rgb = mix(diffuseColor.rgb, ${ink('#d0452f')}, smoothstep(1.1, 0.8, length((vec2(x, y) - vec2(0.058, -0.03)) / vec2(0.022, 0.042))));
      diffuseColor.rgb = mix(diffuseColor.rgb, blue, smoothstep(0.462, 0.474, x));
    }
    ${HEAD({ skin: 'vPart.x > 0.9', eye: [0.15, 0.15, 0.029], gill: [0.075, 0.03, 0.075], nose: [0.195, 0.145] })}`,
];

const PALETTES = [
  ['#e8853a', '#edbb45', '#d9604f', '#f0d58a', '#d97f9b'],
  ['#dfeaec', '#cfe1e6', '#eef0ea'],
  ['#5b8fc4', '#4fb0b8', '#8a86c4', '#cf8391'],
  ['#5fe0c0', '#7fcfe6', '#a5e6a8', '#b3a3e6'],
  ['#c9954a', '#c08a4c', '#b99a52'],
].map((p) => p.map((c) => new THREE.Color(c)));

// size range, loop radius range, vertical bob, angular speed range
const HABITS = [
  { size: [0.85, 1.6], loop: [0.8, 2.2], bob: 0.45, speed: [0.10, 0.22] },
  { size: [0.5, 0.75], loop: [3.0, 3.6], bob: 0.5, speed: [0.26, 0.29] },
  { size: [2.6, 4.4], loop: [2.6, 5.0], bob: 0.9, speed: [0.07, 0.13] },
  { size: [0.8, 1.5], loop: [0.7, 1.6], bob: 0.7, speed: [0.06, 0.13] },
  { size: [1.25, 1.9], loop: [0.9, 2.0], bob: 0.35, speed: [0.07, 0.15] },
];
const lerp = (range, t) => range[0] + (range[1] - range[0]) * t;

function lightShafts(uTime, count) {
  const group = new THREE.Group();
  const geometry = new THREE.PlaneGeometry(1, 1, 1, 1);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime },
    vertexShader: `varying vec2 vUv; varying float vSeed; varying float vDepth;
      void main() { vUv = uv; vSeed = modelMatrix[3].x * 1.7 + modelMatrix[3].z;
        vec4 mv = modelViewMatrix * vec4(position, 1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
    // soft beams, lifted out of the wash with a damp brush
    fragmentShader: `${INK_OUTPUT} uniform float uTime; varying vec2 vUv; varying float vSeed; varying float vDepth; ${NOISE_GLSL}
      void main() {
        float n = vnoise(vec2(vUv.x * 7.0 + vSeed, uTime * 0.09 + vSeed));
        float a = smoothstep(0.42, 0.9, n);
        a *= smoothstep(0.0, 0.9, vUv.y) * smoothstep(1.0, 0.86, vUv.y) * smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
        gl_FragColor = vec4(${ink('#8fe0dc')}, a * 0.22 * smoothstep(3.0, 14.0, vDepth));
        gInk = vec4(0.0);
        ${SCREEN_OUTPUT}
      }`,
  });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geometry, material);
    m.position.set((i - (count - 1) / 2) * (40 / count) + Math.sin(i * 5) * 2, 4, Math.sin(i * 2.4) * 11 - 3);
    m.scale.set(11, 36, 1);
    m.rotation.z = 0.2;
    group.add(m);
  }
  return group;
}

export function createWorld({ uTime, quality }) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#2f8ba6', 0.032);
  scene.add(createSky(SKY, { uTime }));
  const sun = new THREE.DirectionalLight('#ffffff', 1);
  sun.position.set(-5, 14, 7);
  scene.add(sun);

  const material = (i, deform) => paintMaterial(quality, {
    uniforms: { uTime }, hasParts: true, vertexColors: true, side: THREE.DoubleSide, vertexPars: 'uniform float uTime;', deform,
    fragmentPars: CAUSTICS, surface: PATTERN[i] + EYES[i].surface, shade: '#7f9ec4', edge: 0.02, gloss: 0.5, glossSize: 0.12, through: 0.3, sun: '#fbf6dd', sky: '#bfe3ea',
    finish: (quality.simple ? '' : `cel = mix(cel, min(paint * 1.25 + 0.16, vec3(1.0)), caustic(vWorld) * lit * smoothstep(0.55, 0.85, up) * 0.5);`) + EYES[i].finish,
  });

  const euler = new THREE.Euler();
  const field = new Field(scene, {
    extent: [15, 6.8, 13],
    species: [
      { geometries: [tropicalFish(0, quality.detail), tropicalFish(1, quality.detail)], material: material(0, swim(0.07, 3.6, 3.6, 0.08)), solid: (e) => ({ half: [0.62, e.variant ? 0.38 : 0.52, 0.19], center: [-0.1, 0, 0] }) },
      { geometries: [schoolingFish(0, quality.detail)], material: material(1, swim(0.075, 5, 7.5, 0.12)), solid: { half: [0.6, 0.14, 0.11], center: [-0.09, 0, 0] } },
      { geometries: [longFish(0, quality.detail), longFish(1, quality.detail)], material: material(2, swim(0.062, 11, 2.6, 0.35)), solid: { half: [0.55, 0.11, 0.09], center: [-0.02, 0, 0] } },
      { geometries: [glowFish(0, quality.detail)], material: material(3, swim(0.06, 3.2, 2.2, 0.05)), solid: { half: [0.66, 0.24, 0.18], center: [-0.05, 0.04, 0] } },
      // Triggerfish hold the body stiff and row with rippling dorsal and anal fins.
      { geometries: [triggerFish(0, quality.detail)], material: material(4, `${swim(0.018, 2.4, 2.4, 0.05)}
        transformed.z += aPart.z * 0.045 * sin(position.x * 24.0 + uTime * 5.5 + aRand.y * 6.283);`), solid: { half: [0.62, 0.33, 0.16], center: [-0.09, 0.02, 0] } },
    ],
    describe(e) {
      const t = e.traits, h = HABITS[e.category], palette = PALETTES[e.category];
      e.tint = palette[Math.floor(t[5] * palette.length)].clone().offsetHSL((t[6] - 0.5) * 0.03, 0, 0).toArray();
      e.size = lerp(h.size, t[6]);
      e.loop = lerp(h.loop, t[4]);
      e.speed = lerp(h.speed, t[3]);
      e.bob = h.bob;
      e.phase = t[2] * Math.PI * 2;
      if (e.category !== 1 && t[1] > 0.5) e.speed *= -1;
    },
    pose(e, base, time, out) {
      // Schooling fish share a phase that varies smoothly in space, so
      // neighbours swim in near-parallel formation. Others loop alone.
      const school = e.category === 1;
      const phase = school ? base.x * 0.13 + base.z * 0.1 : e.phase;
      const w = school ? 0.27 : e.speed;
      const a = w * time + phase, b = 0.7 * w * time + (school ? phase * 2 : e.phase * 2.3);
      out.position.set(base.x + e.loop * Math.cos(a), base.y + e.bob * Math.sin(b), base.z + e.loop * Math.sin(a));
      const vx = -e.loop * w * Math.sin(a), vz = e.loop * w * Math.cos(a), vy = e.bob * 0.7 * w * Math.cos(b);
      euler.set(-Math.sign(w) * 0.12, Math.atan2(-vz, vx), Math.atan2(vy, Math.hypot(vx, vz)), 'YZX');
      out.quaternion.setFromEuler(euler);
      out.scale.setScalar(e.size);
    },
  });

  const shafts = lightShafts(uTime, quality.simple ? 3 : 7);
  scene.add(shafts, createDust({
    count: Math.round(230 * quality.scenery), extent: [20, 12, 20], color: '#e4f4ee', size: 0.17, opacity: 0.8, uTime, shape: 'bubble',
    motion: 'p.y = mod(p.y + t * (0.35 + s.x * 0.5) + 12.0, 24.0) - 12.0; p.x += sin(t * 0.9 + s.y * 30.0) * 0.25;',
  }));

  return {
    scene, field,
    look: { bloom: [0.14, 0.7, 0.9], line: '#24405a', fade: [18, 42], blur: { near: [0, 0.01, 0], far: [1.0, 1.7, 9] } },
    view: { position: [2, 0.5, 21], arriveFrom: [9, 5, 30], target: [0, 0, 0], distance: [4, 34], polar: [0.6, 2.4] },
    update(camera) { // shafts always face the viewer around the vertical axis
      for (const m of shafts.children) m.rotation.y = Math.atan2(camera.position.x - m.position.x, camera.position.z - m.position.z);
    },
    dispose() { disposeScene(scene); },
  };
}
