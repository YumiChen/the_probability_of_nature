// Binds the control panel to the experience. Holds no model state of its own.
import { WORLDS } from '../worlds/index.js';
import { el, percent } from './format.js';

export const LAMBDA_MIN = 10, LAMBDA_MAX = 2500;
const toLambda = (s) => {
  const v = LAMBDA_MIN * (LAMBDA_MAX / LAMBDA_MIN) ** (s / 1000);
  const step = v < 100 ? 1 : v < 500 ? 5 : 10;
  return Math.round(v / step) * step;
};
const fromLambda = (v) => (1000 * Math.log(v / LAMBDA_MIN)) / Math.log(LAMBDA_MAX / LAMBDA_MIN);

const MODE_NOTES = {
  uniform: 'Homogeneous Poisson process: every place is equally likely.',
  inhomogeneous: 'Inhomogeneous Poisson process: a winding band is more likely.',
  clustered: 'Experimental, not a Poisson process: positions share centres.',
};
const $ = (id) => document.getElementById(id);

export class ControlsView {
  constructor(actions) {
    this.actions = actions;
    this.worldButtons = WORLDS.map((w) => el('button', { type: 'button', onclick: () => actions.selectWorld(w.id) }, w.name));
    $('worlds').append(...this.worldButtons);

    const slide = (id, handler) => $(id).addEventListener('input', (e) => handler(Number(e.target.value)));
    slide('lambda', (s) => actions.setLambda(toLambda(s)));
    slide('duration', (v) => actions.set('duration', v));
    slide('size', (v) => actions.set('size', v));
    slide('scale', (v) => actions.set('scale', v));
    slide('speed', (v) => actions.set('speed', v));
    $('live').addEventListener('change', (e) => actions.setLive(e.target.checked));
    $('modes').addEventListener('change', (e) => actions.setMode(e.target.value));
    $('quality').addEventListener('change', (e) => actions.setQuality(e.target.value));
    $('presets').addEventListener('click', (e) => e.target.dataset.preset && actions.preset(e.target.dataset.preset));
    $('seed-form').addEventListener('submit', (e) => {
      e.preventDefault();
      actions.useSeed($('seed').value.trim());
      $('seed').blur();
    });
    $('play').addEventListener('click', actions.togglePlay);
    $('regenerate').addEventListener('click', actions.regenerate);
    $('reset').addEventListener('click', actions.reset);
    $('hide').addEventListener('click', () => this.setHidden(true));
    $('unhide').addEventListener('click', () => this.setHidden(false));
    $('experiment').addEventListener('click', (e) => e.target.dataset.samples && actions.experiment(Number(e.target.dataset.samples)));

    const sheets = [...document.querySelectorAll('[data-sheet]')];
    const openSheet = (id) => sheets.forEach((b) => {
      const open = b.dataset.sheet === id && b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', open);
      $(b.dataset.sheet).classList.toggle('open', open);
    });
    sheets.forEach((b) => b.addEventListener('click', () => openSheet(b.dataset.sheet)));
    $('art').addEventListener('pointerdown', () => openSheet(null));

    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || $('about').open || e.target.matches('input:not([type=range]), summary')) return;
      if (e.key === 'h') this.setHidden(!document.body.classList.contains('hidden-ui'));
      if (e.key === 'r') actions.regenerate();
      if (e.key === ' ' && !e.target.matches('button, input')) { e.preventDefault(); actions.togglePlay(); }
    });
    this.#fadeWhenIdle();
  }

  setHidden(hidden) {
    document.body.classList.toggle('hidden-ui', hidden);
    $('ui').inert = hidden;
    $('unhide').hidden = !hidden;
  }

  #fadeWhenIdle() {
    let timer;
    const wake = () => {
      document.body.classList.remove('idle');
      clearTimeout(timer);
      timer = setTimeout(() => {
        const busy = $('about').open || document.querySelector('.panel:hover, .panel.open') || this.actions.busy();
        if (busy) wake(); else document.body.classList.add('idle');
      }, 15000);
    };
    for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'focusin']) window.addEventListener(type, wake, { passive: true });
    wake();
  }

  setWorld(world) {
    this.worldButtons.forEach((b, i) => b.setAttribute('aria-current', WORLDS[i] === world));
    this.segments = world.categories.map(({ color }) => el('i', { style: { '--c': color } }));
    $('vector').replaceChildren(...this.segments);
    this.sliders = world.categories.map(({ name, color }, i) => {
      const id = `p-${i}`;
      const input = el('input', { type: 'range', id, min: 0, max: 100, step: 0.5, style: { '--c': color } });
      input.addEventListener('input', () => this.actions.setProbability(i, Number(input.value) / 100));
      const output = el('output', { htmlFor: id });
      return { input, output, row: el('div', { className: 'field' }, el('label', { htmlFor: id }, el('span', { className: 'dot', style: { '--c': color } }), name), output, input) };
    });
    $('sliders').replaceChildren(...this.sliders.map((s) => s.row));
    this.names = world.categories.map((c) => c.name);
  }

  update(s) {
    const fill = (input, value) => {
      if (document.activeElement !== input || Math.abs(input.value - value) > 0.5) input.value = value;
      const f = (input.value - input.min) / (input.max - input.min);
      input.style.setProperty('--f', `${f * 100}%`);
    };
    s.probabilities.forEach((p, i) => {
      fill(this.sliders[i].input, p * 100);
      this.sliders[i].output.textContent = percent(p);
      this.segments[i].style.flexGrow = p;
      this.segments[i].hidden = p < 0.001;
    });
    $('vector').setAttribute('aria-label', `Probability vector: ${this.names.map((n, i) => `${n} ${percent(s.probabilities[i])}`).join(', ')}`);
    fill($('lambda'), fromLambda(s.lambda));
    $('lambda').setAttribute('aria-valuetext', s.lambda);
    $('lambda-out').textContent = s.lambda;
    for (const [id, unit] of [['duration', ' s'], ['size', '×'], ['scale', '×'], ['speed', '×']]) {
      fill($(id), s[id]);
      $(`${id}-out`).textContent = `${s[id]}${unit}`;
    }
    $('live').checked = s.live;
    document.querySelector(`#modes input[value=${s.mode}]`).checked = true;
    document.querySelector(`#quality input[value=${s.quality}]`).checked = true;
    $('quality-note').textContent = s.quality === 'auto' ? `Using ${s.tier} on this device.` : 'Counts are the same at every level.';
    $('mode-note').textContent = MODE_NOTES[s.mode];
    if (document.activeElement !== $('seed')) $('seed').value = s.seed;
    $('play').textContent = s.playing ? 'Pause' : 'Play';
  }
}
