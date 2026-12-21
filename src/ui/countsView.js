// Expected against actual, one row per category.
import { el, percent, expected, signed } from './format.js';

export class CountsView {
  /** onPick(i): a category was chosen, to be picked out in the scene. */
  constructor(onPick) {
    this.onPick = onPick;
    this.hint = document.getElementById('focus-note');
    this.body = document.getElementById('rows');
    this.totalExpected = document.getElementById('total-expected');
    this.totalActual = document.getElementById('total-actual');
    this.status = document.getElementById('status');
  }

  setCategories(categories) {
    this.rows = categories.map(({ name, short = name, color }, i) => {
      const pick = el('button', { type: 'button', title: name, onclick: () => this.onPick(i) }, el('span', { className: 'dot' }), short);
      const cells = [0, 1, 2, 3].map(() => el('td'));
      const bar = el('div', { className: 'bar' }, el('i', { className: 'band' }), el('i', { className: 'fill' }), el('i', { className: 'tick' }));
      const barCell = el('td', { colSpan: 5 }, bar);
      const top = el('tr', { style: { '--c': color } }, el('th', { scope: 'row' }, pick), ...cells);
      const bottom = el('tr', { className: 'bar-row', style: { '--c': color }, 'aria-hidden': 'true' }, barCell);
      return { top, bottom, cells, bar, pick, name };
    });
    this.body.replaceChildren(...this.rows.flatMap((r) => [r.top, r.bottom]));
  }

  update({ lambda, probabilities, counts, status, focus }) {
    const total = counts.reduce((a, b) => a + b, 0);
    this.totalExpected.textContent = Math.round(lambda);
    this.totalActual.textContent = total;
    if (this.status.textContent !== status) this.status.textContent = status;
    const rates = probabilities.map((p) => p * lambda);
    const max = Math.max(1, ...rates.map((r) => r + 2 * Math.sqrt(r)), ...counts) * 1.02;
    const pos = (v) => `${(Math.max(0, v) / max) * 100}%`;
    const hint = focus === null ? 'Select a category to pick it out in the scene.'
      : `Showing the ${counts[focus]} that landed in ${this.rows[focus].name}. Select it again to show all.`;
    if (this.hint.textContent !== hint) this.hint.textContent = hint;
    this.rows.forEach(({ cells, bar, bottom, top, pick }, i) => {
      pick.setAttribute('aria-pressed', focus === i);
      for (const row of [top, bottom]) row.classList.toggle('faded', focus !== null && focus !== i);
      const e = rates[i], x = counts[i], sd = Math.sqrt(e);
      [percent(probabilities[i]), expected(e), x, signed(x - e, e < 100 ? 1 : 0)].forEach((t, k) => { cells[k].textContent = t; });
      bar.style.setProperty('--x', pos(x));
      bar.style.setProperty('--e', pos(e));
      bar.style.setProperty('--lo', pos(e - sd));
      bar.style.setProperty('--w', pos(e + sd - Math.max(0, e - sd)));
      bottom.title = `Expected ${expected(e)}, variance ${expected(e)}, standard deviation ${sd.toFixed(1)}. Actual ${x}${sd > 0 ? `, ${signed((x - e) / sd, 1)} standard deviations away` : ''}.`;
    });
  }
}
