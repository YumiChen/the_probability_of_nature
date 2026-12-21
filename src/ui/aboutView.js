// Notes on the model, illustrated with real output from the samplers.
import { createRng } from '../stats/rng.js';
import { poisson } from '../stats/distributions.js';
import { createSpatialSampler, poissonDisk2D } from '../stats/spatial.js';
import { el } from './format.js';

const PROCESSES = [
  ['uniform', 'Homogeneous Poisson', 'Every place is equally likely and points ignore each other. Gaps and clumps appear by chance. Counts in separate regions are independent.'],
  ['inhomogeneous', 'Inhomogeneous Poisson', 'Points still ignore each other, but some places are likelier. Called Uneven in the controls.'],
  ['clustered', 'Clustered', 'Points gather around shared centres, so they are not independent and this is not a Poisson process. Here only the positions cluster: the total is still drawn from Poisson(λ).'],
  ['disk', 'Poisson-disk', 'Points keep a minimum distance. In spite of the name, it is not a Poisson process. Shown for comparison and not used in the worlds.'],
];

export class AboutView {
  constructor() {
    this.dialog = document.getElementById('about');
    document.getElementById('about-open').addEventListener('click', () => this.open());
    this.dialog.addEventListener('click', (e) => { if (e.target === this.dialog) this.dialog.close(); });
  }

  open() {
    if (!this.drawn) this.#drawProcesses();
    this.dialog.showModal();
  }

  setNote(text) { document.getElementById('world-note').textContent = text; }

  #drawProcesses() {
    this.drawn = true;
    const size = 132, scale = 2;
    document.getElementById('processes').append(...PROCESSES.map(([mode, title, text]) => {
      const canvas = el('canvas', { width: size * scale, height: size * scale, 'aria-hidden': 'true' });
      const rng = createRng('about', mode);
      let points;
      if (mode === 'disk') points = poissonDisk2D(rng, 0.066);
      else {
        const sampler = createSpatialSampler('about', 'plane');
        points = Array.from({ length: poisson(rng, 150) }, () => sampler.sample(mode, rng)).map(([x, , z]) => [(x + 1) / 2, (z + 1) / 2]);
      }
      const g = canvas.getContext('2d');
      g.fillStyle = '#e9e4d8';
      for (const [x, y] of points) {
        g.beginPath();
        g.arc((0.03 + x * 0.94) * size * scale, (0.03 + y * 0.94) * size * scale, 1.5 * scale, 0, 7);
        g.fill();
      }
      return el('figure', {}, canvas, el('figcaption', {}, el('strong', {}, title), text));
    }));
  }
}
