// What the statistics and the interface need to know about each world.
// The rendering modules are loaded when a world is first visited.
export const WORLDS = [
  {
    id: 'flowers', name: 'Flowers', region: 'plane', lambda: 700,
    probabilities: [0.15, 0.6, 0.1, 0.15],
    categories: [
      { name: 'Tulips', color: '#d9566a' }, { name: 'Daisies', color: '#d6cfc0' },
      { name: 'Sunflowers', color: '#cf8a12' }, { name: 'Wildflowers', color: '#8f7bf0' },
    ],
    note: 'Flowers grow on a surface, so this world uses a planar Poisson process. Grass, terrain and drifting petals are scenery and are not counted.',
    load: () => import('./flowers.js'),
  },
  {
    id: 'fish', name: 'Fish', region: 'box', lambda: 320,
    probabilities: [0.2, 0.44, 0.1, 0.13, 0.13],
    categories: [
      { name: 'Tropical', color: '#e07b2e' }, { name: 'Schooling', color: '#b4c4cc' },
      { name: 'Long-bodied', color: '#3f86d8' }, { name: 'Bioluminescent', color: '#1fb59a' },
      { name: 'Humuhumunukunukuāpuaʻa', short: 'Humuhumu', color: '#d9ab3a' },
    ],
    note: 'Each fish swims around its own sampled point, so positions on screen drift away from the sample while the counts stay as drawn. Light shafts and bubbles are scenery. The humuhumunukunukuāpuaʻa is Hawaiʻi’s state fish, the reef triggerfish Rhinecanthus rectangulus. Its name means “triggerfish with a snout like a pig”.',
    load: () => import('./fish.js'),
  },
  {
    id: 'ice', name: 'Ice Particles', region: 'box', lambda: 260,
    probabilities: [0.3, 0.4, 0.12, 0.18],
    categories: [
      { name: 'Hexagonal plates', color: '#4a90d9' }, { name: 'Dendrites', color: '#b9d3e2' },
      { name: 'Columns', color: '#8a7be0' }, { name: 'Fragments', color: '#2fb3b0' },
    ],
    note: 'Crystals drift slowly about their sampled points. The fine frost dust is scenery.',
    load: () => import('./ice.js'),
  },
  {
    id: 'abstract', name: 'Abstract Objects', region: 'ball', lambda: 220,
    probabilities: [0.26, 0.24, 0.16, 0.18, 0.16],
    categories: [
      { name: 'Spheres', color: '#d9482f' }, { name: 'Cubes', color: '#c9bca0' },
      { name: 'Tetrahedra', color: '#4a78d8' }, { name: 'Tori', color: '#c98f1d' },
      { name: 'Organic forms', color: '#a85fc0' },
    ],
    note: 'Points fall in a ball. Size depends on distance from the centre, an artistic choice that leaves counts and positions untouched.',
    load: () => import('./abstract.js'),
  },
];
