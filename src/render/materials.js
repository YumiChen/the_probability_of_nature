// Watercolour shading. Every object uses one shader: natural light (sun, sky,
// light through thin petals) laid down as transparent washes with pooled
// pigment and drying lines. A second output, gInk, carries what the paper pass
// needs (normal, object id, "draw me" flag).
import * as THREE from 'three';
import { PAINT_GLSL, uPaint } from './paper.js';

let nextKey = 0;

/** Colour literal for GLSL, converted to the linear working space. */
export const ink = (hex) => `vec3(${new THREE.Color(hex).toArray().map((v) => v.toFixed(5)).join(', ')})`;

export const INK_OUTPUT = 'layout(location = 1) out highp vec4 gInk;\n';

export const NOISE_GLSL = /* glsl */`
  float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { return 0.55 * vnoise(p) + 0.28 * vnoise(p * 2.1 + 7.3) + 0.17 * vnoise(p * 4.3 + 2.7); }
  // 1 at the middle of a round puff, falling to 0 at its rim
  float puff(vec2 p) {
    vec2 i = floor(p), f = fract(p); float d = 1.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(x, y), o = vec2(hash21(i + g), hash21(i + g + 17.7)), r = g + o - f;
      d = min(d, dot(r, r));
    }
    return 1.0 - sqrt(d);
  }
  // Repeating 0..1..0 ramp; unlike fract() it has no jump for cut() to trip over
  float zigzag(float x) { return abs(fract(x) - 0.5) * 2.0; }
  // Hard edge that stays one pixel soft at any distance
  float cut(float edge, float x) { float w = fwidth(x) + 1e-5; return smoothstep(edge - w, edge + w, x); }
`;

/**
 * options:
 *   instanced    false for scenery that is a single mesh
 *   hasParts     geometry carries aPart (tint, glow, flex) and aSurf; otherwise fully tinted
 *   uniforms, vertexPars, fragmentPars
 *   deform       GLSL modifying `transformed` in object space
 *   worldOffset  GLSL modifying `wp` (vec4, world space)
 *   surface      GLSL modifying diffuseColor / totalEmissiveRadiance: the paint
 *   finish       GLSL modifying `cel` after shading, with `lit` (0 shade, 1 light), N, V, L
 *   shade        colour of the transparent shadow wash
 *   edge         position of the light/shade boundary, -1..1
 *   gloss        strength of the highlight, left as bare paper; glossSize 0..1
 *   through      how much sunlight passes through (petals, fins, leaves)
 *   grain        size of the washes relative to the object
 *   dissolve     distances from the lens between which an object fades away
 *   outlined     false to leave the object out of the edge pass
 */
export function paintMaterial(quality, options = {}) {
  const key = `paint-${nextKey++}`;
  const o = {
    instanced: true, hasParts: false, uniforms: {}, vertexPars: '', fragmentPars: '', deform: '', worldOffset: '', surface: '', finish: '',
    shade: '#8a7ac8', edge: 0, gloss: 0, glossSize: 0.12, through: 0, grain: 0.45, sun: '#fff3dc', sky: '#cfe0f2', outlined: true, dissolve: [1.4, 4], side: THREE.FrontSide, vertexColors: false, flatShading: false, ...options,
  };
  const uFocus = { value: 1 }; // 0 lets this species sink back into the haze
  const layered = !quality.simple && o.outlined;
  const varyings = 'varying vec3 vTint, vPart, vLocal, vWorld; varying vec4 vRand; varying vec2 vSurf;\n';
  const f = (v) => Number(v).toFixed(4);
  const patchVertex = (shader) => {
    Object.assign(shader.uniforms, o.uniforms, { uPaint, uFocus });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        ${o.instanced ? 'attribute vec3 aTint; attribute vec4 aRand;' : 'const vec3 aTint = vec3(1.0); const vec4 aRand = vec4(0.5);'}
        ${o.hasParts ? 'attribute vec3 aPart; attribute vec2 aSurf;' : 'const vec3 aPart = vec3(1.0, 0.0, 0.0); const vec2 aSurf = vec2(0.5);'}
        ${varyings}${o.vertexPars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vPart = aPart; vRand = aRand; vLocal = position; vSurf = aSurf;
        vTint = mix(vec3(1.0), aTint, aPart.x);
        ${o.deform}`)
      .replace('#include <project_vertex>', `
        vec4 wp = modelMatrix * ${o.instanced ? 'instanceMatrix *' : ''} vec4(transformed, 1.0);
        ${o.worldOffset}
        vWorld = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        #ifdef USE_SHADOWMAP
          worldPosition = wp; // look up shadows where the vertex really is
        #endif`);
  };

  const material = new THREE.MeshLambertMaterial({ side: o.side, vertexColors: o.vertexColors, flatShading: o.flatShading });
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader) => {
    patchVertex(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${INK_OUTPUT}${varyings}${NOISE_GLSL}${PAINT_GLSL}uniform float uFocus;\n${o.fragmentPars}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${o.instanced && o.outlined ? `// Dissolve whatever drifts into the lens (interleaved gradient dither).
        float nearness = smoothstep(${f(o.dissolve[0])}, ${f(o.dissolve[1])}, vViewPosition.z);
        if (nearness < 1.0 && nearness <= fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))))) discard;` : ''}
        diffuseColor.rgb *= vTint;
        // One look-up gives this spot its wash (g) and drying lines (b); pl is a position with a hand-drawn wobble.
        vec4 water = texture2D(uPaint, (vLocal.xy + vLocal.z * vec2(0.71, 0.43)) * ${f(o.grain)} + vRand.xy * 3.0);
        ${layered ? `vec4 fine = texture2D(uPaint, (vLocal.zy + vLocal.x * vec2(0.37, 0.81)) * ${f(o.grain * 2.7)} + vRand.zw * 3.0);` : ''}
        float rise = 1.0; // 0 where something meets the ground: it shares the soil's paint and has no outline
        vec3 pl = vLocal + (water.g - 0.5) * 0.035;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${o.surface}
        totalEmissiveRadiance = (totalEmissiveRadiance + diffuseColor.rgb * vPart.y) * uFocus;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        vec3 N = normal, V = normalize(vViewPosition), L = directionalLights[0].direction;
        float reached = smoothstep(0.04, 0.96, directLight.color.g / directionalLights[0].color.g); // cast shadows
        float ndl = dot(N, L), facing = dot(N, V), wobble = (water.g - 0.5) * 0.5;
        // The form turns softly, then a second wash is laid on dry paper and dries with a torn edge.
        float turn = ndl - ${f(o.edge)} + wobble;
        float torn = turn${layered ? ' + (fine.g - 0.5) * 0.55' : ''};
        float lit = mix(smoothstep(-0.45, 0.6, turn), smoothstep(-0.03, 0.03, torn), ${layered ? '0.55' : '0.35'}) * reached;
        float up = dot(N, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz) * 0.5 + 0.5;
        vec3 paint = diffuseColor.rgb;
        vec3 shaded = paint * ${ink(o.shade)} * mix(vec3(0.85), ${ink(o.sky)} * 1.35, up);
        ${layered ? 'shaded *= mix(0.74, 1.0, smoothstep(-0.03, 0.03, torn + 0.55)); // third glaze, deepest in the folds' : ''}
        vec3 cel = mix(shaded, paint * ${ink(o.sun)}, lit);
        ${layered ? 'cel = mix(cel, dilute(paint, 0.42), 0.6 * smoothstep(0.0, 0.04, torn - 0.80) * reached); // barely painted paper in full light' : ''}
        ${o.through ? `cel = mix(cel, dilute(paint, 0.72) * ${ink('#ffe9b8')}, ${f(o.through)} * smoothstep(0.0, 0.8, -ndl + 0.25) * reached);` : ''}
        ${o.gloss ? `{ float spot = dot(N, normalize(L + V)), at = ${f(1 - o.glossSize * 0.2)};
          cel = mix(cel, vec3(0.93, 0.92, 0.88), smoothstep(at - 0.012, at + 0.006, spot + wobble * 0.02) * lit * ${f(o.gloss)}); }` : ''}
        ${o.finish}
        float pigment = 1.0 + (water.g - 0.5) * ${quality.rich ? '0.70' : '0.60'} + water.b * 0.30 - 0.12;
        ${layered ? 'pigment += (fine.g - 0.5) * 0.25 + fine.b * 0.2 + 0.17 * smoothstep(0.0, 0.03, fine.g - 0.57); // single brush touches' : ''}
        ${o.hasParts ? `{ // pigment gathers at the edge of every petal, leaf and fin
          float across = abs(vSurf.y * 2.0 - 1.0), px = fwidth(vSurf.y) * 2.0 + 1e-6;
          pigment += 0.55 * smoothstep(1.0 - max(0.10, 2.0 * px), 1.0, across) * (1.0 - smoothstep(0.15, 0.4, px)) * rise;
        }` : ''}
        ${quality.simple && o.outlined ? 'pigment += 0.55 * (1.0 - smoothstep(0.1, 0.42, abs(facing))) * rise;' : ''}
        cel = dilute(cel, max(pigment, 0.35));
        #ifdef USE_FOG
          cel = mix(mix(fogColor, cel, 0.16), cel, uFocus);
        #endif
        reflectedLight.directDiffuse = cel;
        reflectedLight.indirectDiffuse = vec3(0.0);`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        gInk = ${o.outlined ? 'vec4(normal.xy * 0.5 + 0.5, 0.05 + 0.95 * fract(vRand.x * 7.13 + vRand.y * 3.71), smoothstep(0.35, 1.0, rise)) * step(vPart.y, 0.05) * step(0.5, uFocus)' : 'vec4(0.0)'}; // glowing parts stay unlined`);
  };
  material.userData.focus = uFocus;
  // Shadows must be cast by the deformed shape, not the resting one.
  material.userData.createDepthMaterial = () => {
    const depth = new THREE.MeshDepthMaterial({ side: material.side });
    depth.customProgramCacheKey = () => `${key}-depth`;
    depth.onBeforeCompile = patchVertex;
    return depth;
  };
  return material;
}
