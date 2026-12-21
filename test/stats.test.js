import test from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/stats/rng.js';
import { poisson, withProbability, randomSimplex } from '../src/stats/distributions.js';
import { Population, runExperiment } from '../src/stats/population.js';
import { createSpatialSampler, SPATIAL_MODES, REGIONS } from '../src/stats/spatial.js';

const moments = (xs) => {
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return [m, xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1)];
};
const near = (actual, expected, tol, msg) =>
  assert.ok(Math.abs(actual - expected) <= tol, `${msg}: ${actual} vs ${expected} ± ${tol}`);
function checkPoisson(xs, mean, msg) {
  const [m, v] = moments(xs);
  near(m, mean, 5 * Math.sqrt(mean / xs.length), `${msg} mean`);
  near(v, mean, 5 * Math.sqrt((mean + 2 * mean * mean) / xs.length), `${msg} variance`);
}

test('poisson: mean and variance equal λ in both sampler regimes', () => {
  for (const mean of [0.3, 4, 29.9, 30, 100, 2500]) {
    const rng = createRng('moments', mean);
    checkPoisson(Array.from({ length: 40000 }, () => poisson(rng, mean)), mean, `λ=${mean}`);
  }
  assert.equal(poisson(createRng(1), 0), 0);
});

test('poisson: histogram matches the pmf (chi-square, λ=40)', () => {
  const rng = createRng('chi'), n = 100000, h = new Map();
  for (let i = 0; i < n; i++) { const k = poisson(rng, 40); h.set(k, (h.get(k) ?? 0) + 1); }
  let logP = -40, chi = 0, df = 0;
  for (let k = 0; k < 90; k++) {
    if (k > 0) logP += Math.log(40 / k);
    const e = n * Math.exp(logP);
    if (e > 10) { chi += ((h.get(k) ?? 0) - e) ** 2 / e; df++; }
  }
  assert.ok(chi < df + 4 * Math.sqrt(2 * df), `chi2=${chi}, df=${df}`);
});

test('fresh samples: Xᵢ ~ Poisson(λpᵢ), uncorrelated', () => {
  const p = [0.5, 0.3, 0.2], xs = [[], [], []];
  for (let s = 0; s < 3000; s++) {
    new Population({ seed: s, lambda: 60, probabilities: p }).initialCounts.forEach((c, i) => xs[i].push(c));
  }
  p.forEach((q, i) => checkPoisson(xs[i], 60 * q, `X${i}`));
  const [m0, v0] = moments(xs[0]), [m1, v1] = moments(xs[1]);
  const cov = xs[0].reduce((s, x, i) => s + (x - m0) * (xs[1][i] - m1), 0) / 3000;
  near(cov / Math.sqrt(v0 * v1), 0, 5 / Math.sqrt(3000), 'correlation');
});

test('morphed states keep Poisson marginals, both up and down', () => {
  const up = [], down = [];
  for (let s = 0; s < 3000; s++) {
    const pop = new Population({ seed: s, lambda: 50, probabilities: [0.7, 0.3] });
    down.push(pop.objectsAt(0, 10).length);
    up.push(pop.objectsAt(1, 40).length);
  }
  checkPoisson(down, 10, 'thinned');
  checkPoisson(up, 40, 'superposed');
});

test('morphing is continuous, reversible and seed-reproducible', () => {
  const make = () => new Population({ seed: 7, lambda: 80, probabilities: [0.5, 0.5] });
  const pop = make();
  const before = pop.objectsAt(0, 40);
  assert.equal(before.length, pop.initialCounts[0]);
  assert.deepEqual(pop.objectsAt(0, 70).slice(0, before.length), before);
  assert.deepEqual(pop.objectsAt(0, 40), before);
  assert.deepEqual(make().objectsAt(0, 70), pop.objectsAt(0, 70));
});

test('spatial: points stay in region; uniform halves are balanced; others are not', () => {
  for (const region of Object.keys(REGIONS)) {
    const s = createSpatialSampler(3, region);
    for (const mode of SPATIAL_MODES) {
      const rng = createRng(region, mode);
      for (let i = 0; i < 1500; i++) assert.ok(REGIONS[region].contains(s.sample(mode, rng)));
    }
  }
  const dispersion = (mode) => { // variance/mean of cell counts: 1 for uniform, >1 when aggregated
    const s = createSpatialSampler(3, 'plane'), rng = createRng('d', mode), cells = new Array(100).fill(0);
    for (let i = 0; i < 5000; i++) {
      const [x, , z] = s.sample(mode, rng);
      cells[Math.min(9, Math.floor((x + 1) * 5)) * 10 + Math.min(9, Math.floor((z + 1) * 5))]++;
    }
    const [m, v] = moments(cells);
    return v / m;
  };
  near(dispersion('uniform'), 1, 0.7, 'uniform dispersion');
  assert.ok(dispersion('inhomogeneous') > 5);
  assert.ok(dispersion('clustered') > 5);
});

test('probabilities always sum to 1', () => {
  const sum = (p) => p.reduce((a, b) => a + b, 0);
  let p = [0.7, 0.2, 0.1];
  const rng = createRng('p');
  for (let i = 0; i < 2000; i++) {
    const edge = i % 7 === 0 ? Math.round(rng()) : rng();
    p = withProbability(p, Math.floor(rng() * 3), edge);
    near(sum(p), 1, 1e-9, 'sum');
    assert.ok(p.every((v) => v >= 0));
  }
  assert.deepEqual(withProbability([1, 0, 0], 0, 0.5), [0.5, 0.25, 0.25]);
  near(sum(randomSimplex(rng, 5)), 1, 1e-9, 'simplex');
});

test('experiment: running mean converges to λpᵢ', () => {
  const r = runExperiment({ seed: 1, lambda: 200, probabilities: [0.6, 0.4], samples: 2000 });
  near(r.runningMeans.at(-1)[0], 120, 5 * Math.sqrt(120 / 2000), 'mean');
});
