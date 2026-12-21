// Exact samplers for the two distributions the piece is built on.
import { exponential } from './rng.js';

const LANCZOS = [
  676.5203681218851, -1259.1392167224028, 771.32342877765313,
  -176.61502916214059, 12.507343278686905, -0.13857109526572012,
  9.9843695780195716e-6, 1.5056327351493116e-7,
];

/** ln Γ(x) for x > 0.5 (Lanczos approximation, ~15 digits). */
function logGamma(x) {
  x -= 1;
  let sum = 0.99999999999980993;
  for (let i = 0; i < 8; i++) sum += LANCZOS[i] / (x + i + 1);
  const t = x + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(sum);
}

/**
 * Draws from Poisson(mean).
 * Small means: Knuth's product of uniforms.
 * Large means: Hörmann's PTRS transformed rejection (1993), which is exact
 * (not a normal approximation) and O(1).
 */
export function poisson(rng, mean) {
  if (!(mean >= 0) || !Number.isFinite(mean)) throw new RangeError('Poisson mean must be finite and >= 0');
  if (mean === 0) return 0;
  if (mean < 30) {
    const limit = Math.exp(-mean);
    let k = 0;
    let p = rng();
    while (p > limit) { k++; p *= rng(); }
    return k;
  }
  const s = Math.sqrt(mean);
  const logMean = Math.log(mean);
  const b = 0.931 + 2.53 * s;
  const a = -0.059 + 0.02483 * b;
  const invAlpha = 1.1239 + 1.1328 / (b - 3.4);
  const vr = 0.9277 - 3.6224 / (b - 2);
  for (;;) {
    const u = rng() - 0.5;
    const v = 1 - rng();
    const us = 0.5 - Math.abs(u);
    const k = Math.floor(((2 * a) / us + b) * u + mean + 0.43);
    if (us >= 0.07 && v <= vr) return k;
    if (k < 0 || (us < 0.013 && v > us)) continue;
    if (Math.log(v * invAlpha / (a / (us * us) + b)) <= k * logMean - mean - logGamma(k + 1)) return k;
  }
}

/** Index of the category drawn from probability vector p. */
export function categorical(rng, p) {
  let u = rng();
  let last = 0;
  for (let i = 0; i < p.length; i++) {
    if (p[i] <= 0) continue;
    last = i;
    u -= p[i];
    if (u < 0) return i;
  }
  return last; // floating-point remainder
}

/** Uniform draw from the probability simplex: Dirichlet(1, ..., 1). */
export function randomSimplex(rng, k) {
  return normalize(Array.from({ length: k }, () => exponential(rng)));
}

export function normalize(p) {
  const clean = p.map((v) => (v > 0 && Number.isFinite(v) ? v : 0));
  const sum = clean.reduce((s, v) => s + v, 0);
  return sum > 0 ? clean.map((v) => v / sum) : clean.map(() => 1 / clean.length);
}

/**
 * Sets p[index] = value and rescales the others proportionally so Σp = 1.
 * If the others are all zero, they share the remainder equally.
 */
export function withProbability(p, index, value) {
  const v = Math.min(1, Math.max(0, value));
  if (p.length === 1) return [1];
  const rest = p.reduce((s, q, i) => (i === index ? s : s + q), 0);
  return p.map((q, i) => {
    if (i === index) return v;
    return rest > 1e-9 ? (q / rest) * (1 - v) : (1 - v) / (p.length - 1);
  });
}
