// Three ways of drawing the same population. The tier only changes how
// objects look; the statistical model never sees it.
//   simple    phones and weak hardware: low-poly washes, paper laid over by the browser, no edge pass, bloom or cast shadows
//   standard  average computers: wet edges, paper grain, bloom, full scenery
//   rich      powerful GPUs: finer shapes, a second layer of paint, denser scenery, more cast shadows
export const TIERS = {
  simple: { name: 'simple', simple: true, detail: 0.55, scenery: 0.2, shadowMap: 0, pixelRatio: [0.75, 1.5] },
  standard: { name: 'standard', detail: 1, scenery: 1, shadowMap: 2048, pixelRatio: [1, 2] },
  rich: { name: 'rich', rich: true, detail: 1.6, scenery: 1.5, shadowMap: 4096, pixelRatio: [1.25, 2] },
};
export const TIER_ORDER = ['simple', 'standard', 'rich'];

const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;
// Phone chips that are old or modest: Adreno below 600, Mali-400/T-series and small G-series, PowerVR.
const WEAK_GPU = /mali-?(4\d\d|t\d+|g[35]\d)\b|adreno[^0-9]*[1-5]\d\d\b|powervr|videocore|intel.*\b(hd graphics|gma)|geforce (gt|mx|[6-9]\d\dm)\b|radeon r[2-5]\b/i;
const STRONG_GPU = /\bRTX\b|GTX (10[678]0|16[68]0)|Radeon (RX|Pro) ?(5[67]|[6-9]\d|W?[5-9])\d{2}|\bArc\b.*\b[AB][57]\d0|Apple M\d+ (Pro|Max|Ultra)|Apple M([3-9]|\d\d)\b/i;

/**
 * The first guess only. Browsers may hide or round every one of these, so
 * anything unclear is "standard"; the frame rate then moves the tier up or
 * down (see Stage). Phones never start at "rich": they have to earn it.
 */
export function classifyDevice({ gpu = '', phone = false, cores, memory }) {
  if (SOFTWARE.test(gpu) || WEAK_GPU.test(gpu)) return 'simple';
  if (cores <= 2 || memory <= 2 || (phone && (cores <= 4 || memory <= 3))) return 'simple';
  if (!phone && STRONG_GPU.test(gpu) && !(cores < 8) && !(memory < 8)) return 'rich';
  return 'standard';
}

/** Any one sign is enough: phones asking for desktop sites hide the first two. */
function isPhone() {
  return !!navigator.userAgentData?.mobile
    || /Android|iPhone|iPod/i.test(navigator.userAgent)
    || (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600);
}

export function detectTier() {
  const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' });
  let gpu = '';
  if (gl) {
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return { gpu, tier: classifyDevice({
    gpu,
    phone: isPhone(),
    cores: navigator.hardwareConcurrency,
    memory: navigator.deviceMemory,
  }) };
}

/**
 * Where auto mode starts: the tier it last settled on for this GPU, if any.
 * Tied to the GPU name, so a new graphics chip or browser starts over. Each
 * visit may still try one tier higher, so a single slow moment (a hot phone,
 * a busy computer) does not hold a device back for good.
 */
export function startingTier(guess, learned, gpu) {
  return learned && learned.gpu === gpu && learned.tier in TIERS ? learned.tier : guess;
}
