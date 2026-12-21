// Where points fall, given that they exist. Coordinates are in [-1, 1]^3 and
// know nothing about rendering. Conditional on the total N, the points of a
// (homogeneous or inhomogeneous) Poisson process are independent draws from
// the normalised intensity, which is exactly what these samplers produce.
import { createRng, normal } from './rng.js';

export const SPATIAL_MODES = ['uniform', 'inhomogeneous', 'clustered'];

/** Regions: `box` is the full cube, `ball` the unit ball, `plane` ignores y. */
export const REGIONS = {
  box: {
    sample: (rng) => [rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1],
    contains: (p) => Math.abs(p[0]) <= 1 && Math.abs(p[1]) <= 1 && Math.abs(p[2]) <= 1,
  },
  plane: {
    sample: (rng) => [rng() * 2 - 1, 0, rng() * 2 - 1],
    contains: (p) => Math.abs(p[0]) <= 1 && Math.abs(p[2]) <= 1,
    flat: true,
  },
  ball: {
    sample(rng) {
      const r = Math.cbrt(rng());
      const y = rng() * 2 - 1;
      const phi = rng() * Math.PI * 2;
      const s = Math.sqrt(1 - y * y) * r;
      return [s * Math.cos(phi), y * r, s * Math.sin(phi)];
    },
    contains: (p) => p[0] ** 2 + p[1] ** 2 + p[2] ** 2 <= 1,
  },
};

/**
 * Relative intensity for the inhomogeneous process, in (0, 1]: a meandering
 * band of high density on a sparse background. The seed bends the band.
 */
export function createIntensity(seed) {
  const rng = createRng(seed, 'intensity');
  const a = rng() * Math.PI * 2;
  const b = rng() * Math.PI * 2;
  const bend = 0.32 + rng() * 0.2;
  return ([x, y, z]) => {
    const band = x - bend * Math.sin(z * 2.6 + a);
    const lift = y - 0.3 * Math.sin(z * 2.1 + b);
    return 0.04 + 0.96 * Math.exp(-(band * band) / 0.05 - (lift * lift) / 0.35);
  };
}

/**
 * Builds a sampler for one seed. sample(mode, rng) returns one point.
 *
 * `clustered` places offspring around shared parent centres. The points are
 * then dependent through their parents, so this is NOT a Poisson process.
 * Only the positions cluster: N itself is still drawn from Poisson(λ).
 */
export function createSpatialSampler(seed, regionName = 'box') {
  const region = REGIONS[regionName];
  const intensity = createIntensity(seed);
  const parentRng = createRng(seed, 'parents');
  const parents = Array.from({ length: 9 }, () => ({
    center: region.sample(parentRng),
    spread: 0.07 + parentRng() * 0.09,
  }));

  const samplers = {
    uniform: (rng) => region.sample(rng),
    inhomogeneous(rng) {
      for (;;) {
        const p = region.sample(rng);
        if (rng() < intensity(p)) return p;
      }
    },
    clustered(rng) {
      const { center, spread } = parents[Math.floor(rng() * parents.length)];
      for (;;) {
        const p = center.map((c) => c + normal(rng) * spread);
        if (region.flat) p[1] = 0;
        if (region.contains(p)) return p;
      }
    },
  };
  return { sample: (mode, rng) => samplers[mode](rng), intensity, parents };
}

/**
 * Poisson-disk sampling by dart throwing: no two points closer than `radius`.
 * Included only for comparison in the notes. Despite its name it is not a
 * Poisson process: its counts are far less variable than Poisson(λ).
 */
export function poissonDisk2D(rng, radius, attempts = 3000) {
  const points = [];
  for (let i = 0; i < attempts; i++) {
    const x = rng(), y = rng();
    if (points.every((q) => (q[0] - x) ** 2 + (q[1] - y) ** 2 >= radius * radius)) points.push([x, y]);
  }
  return points;
}
