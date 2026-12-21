// Repeated sampling: how the running average of each count settles on λpᵢ.
import { runExperiment } from '../stats/population.js';
import { el, expected } from './format.js';

const W = 280, H = 120, LEFT = 30, RIGHT = 6, TOP = 8, BOTTOM = 16;
const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs) => {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
};

export class ExperimentView {
  constructor() {
    this.root = document.getElementById('experiment-result');
    this.runs = 0;
  }

  clear() {
    this.data = null;
    this.root.hidden = true;
    this.root.replaceChildren();
  }

  get running() { return !!this.data && this.shown < this.total; }

  start({ seed, lambda, probabilities, categories, samples }) {
    this.runs++;
    this.data = runExperiment({ seed: `${seed}/${this.runs}`, lambda, probabilities, samples });
    this.total = samples;
    this.shown = 0;
    this.speed = samples / Math.min(6, 2.5 + samples / 25); // samples revealed per second
    this.rates = probabilities.map((p) => p * lambda);
    this.visible = categories.map((c, i) => ({ ...c, i })).filter(({ i }) => this.rates[i] > 0);
    const deviations = this.data.runningMeans.flatMap((m) => this.visible.map(({ i }) => Math.abs(m[i] / this.rates[i] - 1)));
    const peak = Math.max(0.02, ...deviations) * 100;
    this.limit = [2, 5, 10, 20, 50, 100, 200, 500].find((s) => s >= peak) ?? Math.ceil(peak / 100) * 100;
    this.#build();
  }

  x(n) { return LEFT + ((n - 1) / (this.total - 1)) * (W - LEFT - RIGHT); }
  y(percentOff) { return TOP + (0.5 - percentOff / (2 * this.limit)) * (H - TOP - BOTTOM); }

  #build() {
    const chart = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Running average of each category count, as percent difference from its expected value. The table below gives the values.' });
    for (const v of [this.limit, 0, -this.limit]) {
      chart.append(svg('line', { x1: LEFT, x2: W - RIGHT, y1: this.y(v), y2: this.y(v), class: v === 0 ? 'zero' : 'grid' }));
      const t = svg('text', { x: LEFT - 5, y: this.y(v) + 3, 'text-anchor': 'end' });
      t.textContent = v === 0 ? 'λpᵢ' : `${v > 0 ? '+' : '−'}${this.limit}%`;
      chart.append(t);
    }
    for (const [n, anchor] of [[1, 'start'], [this.total, 'end']]) {
      const t = svg('text', { x: this.x(n), y: H - 3, 'text-anchor': anchor });
      t.textContent = n === 1 ? '1 sample' : n;
      chart.append(t);
    }
    this.lines = this.visible.map(({ color }) => {
      const p = svg('path', { class: 'line', stroke: color });
      chart.append(p);
      return p;
    });
    this.cursor = svg('line', { y1: TOP, y2: H - BOTTOM, class: 'cursor', visibility: 'hidden' });
    chart.append(this.cursor);
    chart.addEventListener('pointermove', (e) => {
      const r = chart.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * W;
      const n = Math.round(1 + ((px - LEFT) / (W - LEFT - RIGHT)) * (this.total - 1));
      this.hover = Math.min(Math.max(1, n), Math.max(1, Math.floor(this.shown)));
      this.#draw();
    });
    chart.addEventListener('pointerleave', () => { this.hover = null; this.#draw(); });

    this.caption = el('p', { className: 'note' });
    this.cells = this.visible.map(() => el('td'));
    const table = el('table', {},
      el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Average count'), el('th', { scope: 'col' }, 'Expected'), el('th', { scope: 'col' }, 'Average'))),
      el('tbody', {}, ...this.visible.map(({ name, short = name, color, i }, k) => el('tr', { style: { '--c': color } },
        el('th', { scope: 'row' }, el('span', { className: 'dot' }), short), el('td', {}, expected(this.rates[i])), this.cells[k]))));
    this.root.replaceChildren(this.caption, chart, table);
    this.root.hidden = false;
    this.hover = null;
    this.root.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  update(dt) {
    if (!this.running) return;
    this.shown = Math.min(this.total, this.shown + dt * this.speed);
    this.#draw();
  }

  #draw() {
    const { runningMeans } = this.data;
    const n = Math.max(1, Math.floor(this.shown));
    this.lines.forEach((line, k) => {
      const { i } = this.visible[k];
      let d = '';
      for (let s = 1; s <= n; s++) d += `${s === 1 ? 'M' : 'L'}${this.x(s).toFixed(1)} ${this.y((runningMeans[s - 1][i] / this.rates[i] - 1) * 100).toFixed(1)}`;
      line.setAttribute('d', d);
    });
    const at = this.hover ?? n;
    this.cursor.setAttribute('visibility', this.hover ? 'visible' : 'hidden');
    this.cursor.setAttribute('x1', this.x(at));
    this.cursor.setAttribute('x2', this.x(at));
    this.caption.textContent = `Average over ${at} independent ${at === 1 ? 'sample' : 'samples'}. The scene keeps its own sample.`;
    this.visible.forEach(({ i }, k) => { this.cells[k].textContent = runningMeans[at - 1][i].toFixed(1); });
  }
}
