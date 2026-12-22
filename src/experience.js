// Connects the statistical model, the current world and the interface.
import { WORLDS } from './worlds/index.js';
import { Population } from './stats/population.js';
import { withProbability, randomSimplex } from './stats/distributions.js';
import { createRng } from './stats/rng.js';
import { TIERS, TIER_ORDER } from './render/quality.js';
import { ControlsView, LAMBDA_MAX, LAMBDA_MIN } from './ui/controlsView.js';
import { CountsView } from './ui/countsView.js';
import { ExperimentView } from './ui/experimentView.js';
import { AboutView } from './ui/aboutView.js';
import { ViewControls } from './ui/viewControls.js';

const VEIL_OUT = 0.9, VEIL_IN = 2.2;
const freshSeed = () => String(Math.floor(Math.random() * 1e6));
const defaults = (world) => ({ lambda: world.lambda, probabilities: [...world.probabilities], mode: 'uniform', size: 1, scale: 1, seed: freshSeed() });

export class Experience {
  /** detected: tier name for this device. chosen: 'auto' or a tier name. */
  constructor(stage, rig, { detected, chosen, onChoose, onLearn = () => {} }) {
    this.stage = stage;
    this.detected = detected;
    this.chosen = chosen;
    this.ceiling = false; // a higher tier was too slow during this visit
    this.onLearn = onLearn;
    stage.onTooSlow = () => this.stepDown();
    stage.onSmooth = () => this.stepUp();
    stage.tryHigher = this.#canStepUp();
    this.rig = rig;
    this.uTime = { value: 0 };
    this.settings = { duration: 5, live: true, speed: 1, playing: true };
    this.memory = new Map(WORLDS.map((w) => [w.id, defaults(w)]));
    this.counts = [];
    this.rates = [];
    this.phase = 'fresh'; // fresh | morphing | morphed | held
    this.veil = 1;
    this.focus = null;
    this.countsView = new CountsView((i) => { this.focus = this.focus === i ? null : i; this.refresh(); });
    this.experimentView = new ExperimentView();
    this.aboutView = new AboutView();
    this.viewControls = new ViewControls((steer) => { rig.steer = steer; });
    this.controls = new ControlsView({
      selectWorld: (id) => this.selectWorld(id),
      setProbability: (i, v) => { this.model.probabilities = withProbability(this.model.probabilities, i, v); this.modelChanged(); },
      setLambda: (v) => { this.model.lambda = v; this.modelChanged(); },
      setMode: (mode) => { this.model.mode = mode; this.world?.field.setMode(mode); this.refresh(); },
      set: (key, v) => { (key in this.settings ? this.settings : this.model)[key] = v; this.refresh(); },
      setLive: (on) => { this.settings.live = on; if (on && this.phase === 'held') this.modelChanged(); this.refresh(); },
      preset: (name) => this.preset(name),
      useSeed: (seed) => { this.model.seed = seed || freshSeed(); this.sample(); },
      regenerate: () => { this.model.seed = freshSeed(); this.sample(); },
      reset: () => {
        Object.assign(this.settings, { duration: 5, live: true, speed: 1, playing: true });
        this.model = defaults(this.definition);
        this.memory.set(this.definition.id, this.model);
        this.sample();
      },
      togglePlay: () => { this.settings.playing = !this.settings.playing; this.refresh(); },
      setQuality: (choice) => { this.chosen = choice; onChoose(choice); this.#applyQuality(); },
      experiment: (samples) => this.experimentView.start({ ...this.model, categories: this.definition.categories, samples }),
      busy: () => this.experimentView.running,
    });
  }

  get targets() { return this.model.probabilities.map((p) => p * this.model.lambda); }

  get tier() { return this.chosen === 'auto' ? this.detected : this.chosen; }

  /** The device could not keep up. Only acts when the choice was left to us. */
  stepDown() {
    const lower = TIER_ORDER[TIER_ORDER.indexOf(this.tier) - 1];
    if (this.chosen !== 'auto' || !lower) return;
    this.detected = lower;
    this.ceiling = true; // stop trying higher tiers for the rest of this visit
    this.onLearn(lower);
    this.#applyQuality();
  }

  /** Frames stayed smooth: try the next tier. If it is too slow, stepDown undoes it. */
  stepUp() {
    if (!this.#canStepUp()) return;
    this.detected = TIER_ORDER[TIER_ORDER.indexOf(this.tier) + 1];
    this.onLearn(this.detected);
    this.#applyQuality();
    this.stage.trial = true;
  }

  #canStepUp() {
    return this.chosen === 'auto' && !this.ceiling && this.tier !== TIER_ORDER.at(-1);
  }

  /** Redraws the current world at another tier. The sample, counts and camera stay. */
  #applyQuality() {
    this.stage.tryHigher = this.#canStepUp();
    this.stage.trial = false;
    this.refresh();
    if (this.definition) this.#enter({ keep: !['loading', 'failed'].includes(this.phase) });
  }

  async selectWorld(id) {
    const definition = WORLDS.find((w) => w.id === id);
    if (definition === this.definition) return;
    this.definition = definition;
    this.model = this.memory.get(id);
    this.focus = null;
    this.experimentView.clear();
    this.controls.setWorld(definition);
    this.countsView.setCategories(definition.categories);
    this.aboutView.setNote(definition.note);
    this.counts = definition.categories.map(() => 0);
    this.phase = 'loading';
    this.refresh();

    await this.#enter({ keep: false });
  }

  /** Fades out, frees the old world, builds the new one, fades in. */
  async #enter({ keep }) {
    if (this.phase === 'failed') this.phase = 'loading';
    const { definition } = this;
    const entry = this.entry = {};
    if (this.world) this.leavingWorld = true;
    let module;
    try {
      [module] = await Promise.all([definition.load(), this.#faded()]);
    } catch (error) {
      if (this.entry !== entry) return;
      console.error(error);
      this.phase = 'failed';
      this.refresh();
      return;
    }
    if (this.entry !== entry) return; // superseded by a later choice
    const quality = TIERS[this.tier];
    this.world?.dispose();
    this.stage.setQuality(quality);
    this.world = module.createWorld({ renderer: this.stage.renderer, uTime: this.uTime, quality });
    this.leavingWorld = false;
    this.stage.show(this.world);
    if (keep) {
      const { field } = this.world;
      field.size = this.model.size;
      field.scale = this.model.scale;
      field.setPopulation(this.population, this.model.mode);
      field.setRates(this.rates);
    } else {
      this.rig.frame(this.world.view);
      this.sample();
    }
  }

  #faded() {
    if (!this.world || this.veil >= 1) return Promise.resolve();
    return new Promise((resolve) => { (this.onFaded ??= []).push(resolve); });
  }

  /** A new, independent draw of the whole model (deterministic in the seed). */
  sample() {
    this.experimentView.clear();
    if (this.phase === 'failed') return;
    if (this.phase === 'loading' && (!this.world || this.leavingWorld)) { this.refresh(); return; }
    const { seed, lambda, probabilities, mode } = this.model;
    this.population = new Population({ seed, lambda, probabilities, region: this.definition.region });
    this.world.field.setPopulation(this.population, mode);
    this.rates = this.targets;
    this.counts = this.world.field.setRates(this.rates);
    this.phase = 'fresh';
    this.refresh();
  }

  /** λ or P moved: theory updates now, the scene only follows when morphing is on. */
  modelChanged() {
    this.experimentView.clear();
    this.morphLeft = this.settings.duration;
    if (!['loading', 'failed'].includes(this.phase)) this.phase = this.settings.live ? 'morphing' : 'held';
    this.refresh();
  }

  preset(name) {
    const k = this.model.probabilities.length;
    const lead = this.model.probabilities.indexOf(Math.max(...this.model.probabilities));
    const spread = (weights) => { const s = weights.reduce((a, b) => a + b, 0); return weights.map((w) => w / s); };
    const make = {
      balanced: () => new Array(k).fill(1 / k),
      // Hands the majority to the next category, so pressing again keeps the scene moving.
      dominant: () => new Array(k).fill(0).map((_, i) => (i === (lead + 1) % k ? 0.82 : 0.18 / (k - 1))),
      diverse: () => spread(Array.from({ length: k }, (_, i) => k + 1 - i)),
      sparse: () => this.model.probabilities,
      random: () => randomSimplex(createRng(freshSeed()), k),
    };
    this.model.probabilities = make[name]();
    const { lambda } = this.definition;
    if (name === 'sparse') this.model.lambda = Math.max(LAMBDA_MIN, Math.round(lambda * 0.12));
    else if (this.model.lambda < lambda * 0.2) this.model.lambda = Math.min(LAMBDA_MAX, lambda);
    this.modelChanged();
  }

  #morph(dt) {
    const targets = this.targets;
    // Ease-out that lands exactly when the time is up, wherever it was restarted.
    const k = Math.min(1, (2.5 * dt) / Math.max(this.morphLeft, 1e-6));
    this.morphLeft -= dt;
    const settled = this.morphLeft <= 0;
    this.rates = settled ? targets : this.rates.map((r, i) => r + (targets[i] - r) * k);
    this.counts = this.world.field.setRates(this.rates);
    if (settled) this.phase = 'morphed';
    this.refresh();
  }

  get status() {
    return {
      loading: 'Growing a new world…',
      failed: 'This world could not be loaded. Check the connection and reload the page.',
      fresh: `Actual counts are a fresh random sample, seed ${this.model.seed}.`,
      morphing: 'Morphing: objects are arriving and leaving. Not a new sample.',
      morphed: 'Morphed from the last sample, so related to it. Regenerate for a fresh one.',
      held: 'Expected values changed. Actual counts are still from the last sample.',
    }[this.phase];
  }

  refresh() {
    const state = { ...this.settings, ...this.model, quality: this.chosen, tier: this.tier };
    this.controls.update(state);
    this.countsView.update({ ...this.model, counts: this.counts, status: this.status, focus: this.focus });
  }

  update(dt) {
    this.experimentView.update(dt);
    this.veil = this.leavingWorld ? Math.min(1, this.veil + dt / VEIL_OUT) : Math.max(this.world ? 0 : 1, this.veil - dt / VEIL_IN);
    this.stage.veil = this.veil * this.veil * (3 - 2 * this.veil);
    if (this.veil >= 1 && this.onFaded) { this.onFaded.forEach((f) => f()); this.onFaded = null; }
    if (!this.world) return;
    if (this.settings.playing) this.uTime.value += dt * this.settings.speed;
    if (this.phase === 'morphing' && !this.leavingWorld) this.#morph(dt);
    const { field } = this.world;
    const ease = Math.min(1, dt * 5);
    field.size += (this.model.size - field.size) * (this.leavingWorld ? 0 : ease);
    field.scale += (this.model.scale - field.scale) * (this.leavingWorld ? 0 : ease);
    if (!this.leavingWorld) field.focus = this.focus;
    field.update(dt, this.uTime.value);
    this.rig.update(dt, this.settings.playing);
    this.world.update?.(this.stage.camera);
    this.stage.render(dt, this.rig.distance);
  }
}
