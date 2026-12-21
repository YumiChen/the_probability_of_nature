// One tileable texture holds everything the watercolour look needs:
//   R paper tooth, G soft wash (slow noise), B backruns (dark drying lines), A 1
import * as THREE from 'three';

const SIZE = 512;

function lattice(period, seed) {
  const values = new Float32Array(period * period);
  let s = seed;
  for (let i = 0; i < values.length; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    values[i] = ((s ^ (s >>> 15)) >>> 0) / 4294967296;
  }
  return (x, y) => { // x, y in tiles
    const px = x * period, py = y * period, ix = Math.floor(px), iy = Math.floor(py);
    const f = (t) => t * t * (3 - 2 * t), fx = f(px - ix), fy = f(py - iy), m = (n) => ((n % period) + period) % period;
    const at = (a, b) => values[m(b) * period + m(a)];
    const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * fx, low = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * fx;
    return top + (low - top) * fy;
  };
}
const layered = (periods, seed) => {
  const layers = periods.map((p, i) => lattice(p, seed + i * 101));
  return (x, y) => layers.reduce((sum, l, i) => sum + l(x, y) * 0.5 ** i, 0) / (2 - 0.5 ** (periods.length - 1));
};
const clamp = (v) => Math.max(0, Math.min(1, v));

function paint() {
  const wash = layered([4, 8, 16, 32, 64], 7), warp = layered([5, 10, 20], 91), tooth = layered([256, 512, 128], 33);
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let j = 0, k = 0; j < SIZE; j++) {
    for (let i = 0; i < SIZE; i++, k += 4) {
      const x = i / SIZE, y = j / SIZE, g = wash(x, y);
      // Pigment pushed outwards by water: a saw-tooth, dark on one side only.
      const level = (wash(x + 0.09 * warp(x, y), y + 0.09 * warp(y, x)) * 5.5) % 1;
      const line = level ** 7 * clamp((1 - level) * 14);
      data[k] = 255 * clamp((tooth(x, y) - 0.5) * 1.9 + 0.5);
      data[k + 1] = 255 * clamp((g - 0.5) * 2.1 + 0.5);
      data[k + 2] = 255 * clamp(line * 1.5);
      data[k + 3] = 255;
    }
  }
  return data;
}

const pixels = paint();
export const paintTexture = new THREE.DataTexture(pixels, SIZE, SIZE);
paintTexture.wrapS = paintTexture.wrapT = THREE.RepeatWrapping;
paintTexture.magFilter = THREE.LinearFilter;
paintTexture.minFilter = THREE.LinearMipmapLinearFilter;
paintTexture.generateMipmaps = true;
paintTexture.needsUpdate = true;
export const uPaint = { value: paintTexture };

/** The same paper as an image, for the tier that has no post-processing. */
export function paperImage() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const image = new ImageData(SIZE, SIZE);
  for (let k = 0; k < pixels.length; k += 4) {
    const v = 230 + 0.10 * pixels[k] - 0.07 * pixels[k + 2];
    image.data.set([v, v * 0.99, v * 0.965, 255], k);
  }
  canvas.getContext('2d').putImageData(image, 0, 0);
  return canvas.toDataURL();
}

export const PAINT_GLSL = /* glsl */`
  uniform sampler2D uPaint;
  // More or less pigment in the water: d > 1 deepens, d < 1 lets the paper through.
  vec3 dilute(vec3 c, float d) { return pow(clamp(c, 0.004, 1.0), vec3(d)); }
  float washAt(vec2 p) { return texture2D(uPaint, p).g; }
  // Wash and drying lines for a direction in the sky, without a seam
  vec2 skyWash(vec3 d) { vec4 a = texture2D(uPaint, d.xy * 0.55 + d.z * 0.21), b = texture2D(uPaint, d.zy * 0.8 + 0.37); return mix(a.gb, b.gb, 0.35); }
  // Height of a mountain skyline in this direction
  float ridge(vec3 d, float scale, float seed) {
    vec2 a = normalize(d.xz) * scale + seed;
    return 0.62 * washAt(a) + 0.26 * washAt(a * 2.7 + 0.3) + 0.12 * washAt(a * 7.0);
  }
  // Droplets flicked from the brush
  float splatter(vec2 p) {
    vec2 i = floor(p), r = fract(sin(vec2(dot(i, vec2(127.1, 311.7)), dot(i, vec2(269.5, 183.3)))) * 43758.5);
    float size = 0.03 + 0.13 * r.x * r.x * r.x, q = length(fract(p) - 0.25 - 0.5 * r.yx);
    return step(0.72, r.y) * smoothstep(size, size * 0.8, q) * (0.45 + 0.55 * smoothstep(size * 0.5, size, q));
  }
`;
