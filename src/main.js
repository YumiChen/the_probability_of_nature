import '@fontsource/spectral/latin-300.css';
import '@fontsource/spectral/latin-400-italic.css';
import '@fontsource-variable/hanken-grotesk/index.css';
import './style.css';
import { Stage } from './render/stage.js';
import { CameraRig } from './render/cameraRig.js';
import { Experience } from './experience.js';
import { detectTier, startingTier, TIERS } from './render/quality.js';

const STORE = 'probability-of-nature/rendering';
function savedChoice() {
  try { const v = localStorage.getItem(STORE); return v in TIERS ? v : 'auto'; } catch { return 'auto'; }
}
const LEARNED = 'probability-of-nature/learned-tier';
function learned() {
  try { return JSON.parse(localStorage.getItem(LEARNED)); } catch { return null; }
}
function learn(record) {
  try { localStorage.setItem(LEARNED, JSON.stringify(record)); } catch { /* private browsing */ }
}
function saveChoice(choice) {
  try { localStorage.setItem(STORE, choice); } catch { /* private browsing: the choice lasts for this visit */ }
}

try {
  const canvas = document.getElementById('art');
  const { gpu, tier: guess } = detectTier(), chosen = savedChoice();
  const detected = startingTier(guess, learned(), gpu);
  const stage = new Stage(canvas, TIERS[chosen === 'auto' ? detected : chosen]);
  const experience = new Experience(stage, new CameraRig(stage.camera, canvas), {
    detected, chosen, onChoose: saveChoice,
    onLearn: (tier) => learn({ gpu, tier }),
  });
  experience.selectWorld('flowers');
  if (import.meta.env.DEV) window.experience = experience;

  let last = performance.now();
  stage.renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); // a hidden tab must not cause a jump
    last = now;
    experience.update(dt);
  });
} catch (error) {
  console.error(error);
  const message = document.getElementById('error');
  message.textContent = 'This piece needs WebGL 2, and the browser could not start it. Try turning on hardware acceleration or using another browser.';
  message.hidden = false;
}
