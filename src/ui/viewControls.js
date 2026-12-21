// Turning, tilting and zooming with held keys or the on-screen view buttons.
const KEYS = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  '+': 'in', '=': 'in', '-': 'out', _: 'out',
};
const TAP_MS = 140; // even the quickest tap moves the view this long

export class ViewControls {
  /** onSteer receives { turn, tilt, zoom }, each -1, 0 or 1. */
  constructor(onSteer) {
    this.onSteer = onSteer;
    this.held = new Map(); // source (a key code or a button) -> { move, since }
    this.buttons = [...document.querySelectorAll('#view [data-move]')];
    this.buttons.forEach((button) => this.#bindButton(button));

    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) { this.#releaseAll(); return; } // browser shortcuts; macOS drops their keyups
      const move = KEYS[e.key];
      if (!move || document.getElementById('about').open) return;
      // Text fields need every key; sliders and option groups need the arrows.
      if (e.target.matches('input:not([type=range], [type=radio], [type=checkbox])')) return;
      if (e.key.startsWith('Arrow') && e.target.matches('[type=range], [type=radio]')) return;
      e.preventDefault();
      if (!e.repeat) this.#press(e.code, move);
    });
    // By code, because releasing Shift first turns "+" into "=".
    window.addEventListener('keyup', (e) => this.#release(e.code));
    window.addEventListener('blur', () => this.#releaseAll());
  }

  #bindButton(button) {
    const { move } = button.dataset;
    let handled = false;
    const press = () => { handled = true; this.#press(button, move); };
    const release = () => this.#release(button);
    button.addEventListener('pointerdown', (e) => { if (e.button === 0) press(); });
    for (const type of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) button.addEventListener(type, release);
    button.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) press(); });
    button.addEventListener('keyup', release);
    button.addEventListener('contextmenu', (e) => e.preventDefault()); // long press
    // Assistive technology can click without any pointer or key.
    button.addEventListener('click', () => { if (!handled) { press(); release(); } handled = false; });
  }

  #press(source, move) {
    this.held.set(source, { move, since: performance.now() });
    this.#changed();
  }

  #release(source) {
    const hold = this.held.get(source);
    if (!hold) return;
    const end = () => { if (this.held.get(source) === hold) { this.held.delete(source); this.#changed(); } };
    const left = TAP_MS - (performance.now() - hold.since);
    if (left > 0) setTimeout(end, left); else end();
  }

  #releaseAll() {
    this.held.clear();
    this.#changed();
  }

  #changed() {
    const moves = new Set([...this.held.values()].map((h) => h.move));
    const axis = (plus, minus) => moves.has(plus) - moves.has(minus);
    this.buttons.forEach((b) => b.classList.toggle('held', moves.has(b.dataset.move)));
    this.onSteer({ turn: axis('right', 'left'), tilt: axis('up', 'down'), zoom: axis('in', 'out') });
  }
}
