// A population is one draw of the model, plus everything needed to morph it.
//
// FRESH SAMPLE
//   N ~ Poisson(λ); each object is independently given category i with
//   probability pᵢ. Counts Xᵢ are whatever falls out; nothing is forced.
//
// MORPHING
//   Each object also carries a `mark`. Within category i the marks are the
//   arrival times of a unit-rate Poisson process on [0, ∞), and the object is
//   present exactly when mark < rᵢ, where rᵢ = λpᵢ is the current rate.
//   - Lowering rᵢ removes each object with probability 1 - new/old (thinning).
//   - Raising rᵢ adds an independent Poisson(new - old) batch (superposition).
//   So at any fixed rate the count is exactly Poisson(rᵢ), yet objects present
//   at both rates stay put. States along one morph are therefore correlated
//   with each other: they are not independent samples.
import { createRng, exponential } from './rng.js';
import { poisson, categorical } from './distributions.js';
import { createSpatialSampler, SPATIAL_MODES } from './spatial.js';

export class Population {
  constructor({ seed, lambda, probabilities, region = 'box' }) {
    this.seed = seed;
    this.sampler = createSpatialSampler(seed, region);
    const k = probabilities.length;

    const rng = createRng(seed, 'sample');
    const total = poisson(rng, lambda);
    const counts = new Array(k).fill(0);
    for (let n = 0; n < total; n++) counts[categorical(rng, probabilities)]++;
    this.initialCounts = counts;

    // Given Xᵢ = x, arrival times on [0, rᵢ] are x sorted uniforms.
    this.categories = counts.map((count, i) => {
      const rate = lambda * probabilities[i];
      const markRng = createRng(seed, 'marks', i);
      const marks = Array.from({ length: count }, () => markRng() * rate).sort((a, b) => a - b);
      const category = { objects: [], markRng, next: rate + exponential(markRng) };
      marks.forEach((mark) => category.objects.push(this.#createObject(i, category.objects.length, mark)));
      return category;
    });
  }

  #createObject(category, index, mark) {
    const rng = createRng(this.seed, 'object', category, index);
    const positions = {};
    for (const mode of SPATIAL_MODES) positions[mode] = this.sampler.sample(mode, rng);
    return { category, index, mark, positions, traits: Array.from({ length: 8 }, rng) };
  }

  /** All objects ever materialised for category i with mark < rate (arrivals are generated lazily). */
  objectsAt(i, rate) {
    const c = this.categories[i];
    while (c.next < rate) {
      c.objects.push(this.#createObject(i, c.objects.length, c.next));
      c.next += exponential(c.markRng);
    }
    return c.objects.slice(0, this.countAt(i, rate));
  }

  countAt(i, rate) {
    const { objects } = this.categories[i];
    let lo = 0, hi = objects.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (objects[mid].mark < rate) lo = mid + 1; else hi = mid;
    }
    return lo;
  }
}

/** One independent draw of (X₁, ..., X_k), used by the repeated-sampling experiment. */
export function sampleCounts(rng, lambda, probabilities) {
  const counts = new Array(probabilities.length).fill(0);
  const total = poisson(rng, lambda);
  for (let n = 0; n < total; n++) counts[categorical(rng, probabilities)]++;
  return counts;
}

/** Runs n independent draws; returns the running mean of each category after every draw. */
export function runExperiment({ seed, lambda, probabilities, samples }) {
  const sums = new Array(probabilities.length).fill(0);
  const runningMeans = [];
  const draws = [];
  for (let s = 1; s <= samples; s++) {
    const counts = sampleCounts(createRng(seed, 'experiment', s), lambda, probabilities);
    draws.push(counts);
    counts.forEach((c, i) => { sums[i] += c; });
    runningMeans.push(sums.map((v) => v / s));
  }
  return { lambda, probabilities: [...probabilities], draws, runningMeans };
}
