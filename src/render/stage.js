// Renderer, post-processing and the presentation of one scene at a time.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { PAINT_GLSL, uPaint, paperImage } from './paper.js';

const FULLSCREEN = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

// Last step, in display colours: pigment settling into the tooth of the paper.
const PaperShader = {
  uniforms: { tDiffuse: { value: null }, uPaint: { value: null }, uTile: { value: 512 }, uVeil: { value: 1 }, uBlack: { value: new THREE.Vector3() } },
  vertexShader: FULLSCREEN,
  fragmentShader: `${PAINT_GLSL} uniform sampler2D tDiffuse; uniform float uVeil, uTile; uniform vec3 uBlack; varying vec2 vUv;
    void main() {
      vec2 p = gl_FragCoord.xy / uTile, c = vUv - 0.5;
      float tooth = texture2D(uPaint, p).r - 0.5;
      vec4 slow = texture2D(uPaint, p * 0.31 + 0.2);
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      col = dilute(col, 1.0 + tooth * 0.30 + (slow.g - 0.5) * 0.22 + slow.b * 0.10);
      col = clamp(mix(vec3(dot(col, vec3(0.3, 0.59, 0.11))), col, 1.18), 0.0, 1.0); // fresh pigment
      col = mix(uBlack, vec3(0.975, 0.962, 0.93), col) + tooth * 0.030;
      col *= 1.0 - 0.2 * smoothstep(0.35, 0.95, length(c * vec2(1.05, 0.95)));
      gl_FragColor = vec4(col * (1.0 - uVeil), 1.0);
    }`,
};

// Edges the way water leaves them: wavering, dark where pigment dried, with
// slivers of bare paper just outside.
const EdgeShader = {
  uniforms: {
    tDiffuse: { value: null }, tInk: { value: null }, tDepth: { value: null }, uPaint: { value: null }, uTexel: { value: new THREE.Vector2() }, uTile: { value: 512 },
    uNear: { value: 0.1 }, uFar: { value: 400 }, uLine: { value: new THREE.Color() }, uFade: { value: new THREE.Vector2(20, 45) },
  },
  vertexShader: FULLSCREEN,
  fragmentShader: `${PAINT_GLSL} uniform sampler2D tDiffuse, tInk, tDepth; uniform vec2 uTexel, uFade; uniform float uNear, uFar, uTile; uniform vec3 uLine; varying vec2 vUv;
    float distanceAt(vec2 uv) { float z = texture2D(tDepth, uv).r; return uNear * uFar / (uFar - z * (uFar - uNear)); }
    void main() {
      vec2 p = gl_FragCoord.xy / uTile;
      vec4 s1 = texture2D(uPaint, p * 0.9), s2 = texture2D(uPaint, p * 0.9 + 0.43);
      vec2 uv = vUv + (vec2(s1.g, s2.g) - 0.5) * uTexel * 6.0;
      vec4 here = texture2D(tInk, uv);
      vec3 col = texture2D(tDiffuse, uv).rgb;
      float d0 = distanceAt(uv), nearest = d0, line = 0.0, crease = 0.0, pool = 0.0;
      for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.7854 + 0.2;
        vec2 dir = vec2(cos(a), sin(a)) * uTexel;
        vec4 there = texture2D(tInk, uv + dir * 1.25), far = texture2D(tInk, uv + dir * 4.5);
        float d = distanceAt(uv + dir * 1.25);
        float other = max(step(0.02, abs(here.b - there.b)), step(0.5, abs(here.a - there.a)));
        line += max(here.a, there.a) * max(other, smoothstep(0.03, 0.06, abs(d - d0) / min(d, d0))) / 8.0;
        crease += here.a * there.a * smoothstep(0.28, 0.6, distance(here.xy, there.xy)) / 8.0;
        pool += max(here.a, far.a) * max(step(0.02, abs(here.b - far.b)), step(0.5, abs(here.a - far.a))) / 8.0;
        if (there.a > 0.5) nearest = min(nearest, d);
      }
      float strength = 1.0 - smoothstep(uFade.x, uFade.y, nearest);
      float uneven = smoothstep(0.15, 0.7, s2.g); // pencil pressure
      line = smoothstep(0.04, 0.4, line) * strength * (0.62 + 0.38 * uneven) * (0.82 + 0.36 * texture2D(uPaint, p * 1.7).r);
      crease = smoothstep(0.05, 0.45, crease) * strength * (0.35 + 0.65 * uneven);
      float inside = pool * here.a * strength, outside = pool * (1.0 - here.a) * strength;
      col = mix(col, vec3(0.9, 0.87, 0.8), smoothstep(0.62, 0.8, s1.g) * smoothstep(0.1, 0.4, outside) * 0.14);
      // Lines take a much darker shade of the colour they enclose.
      vec3 stroke = mix(dilute(col, 2.4) * 0.62, uLine, 0.38);
      col = dilute(col, 1.0 + inside * 0.6);
      col = mix(col, stroke, min(1.0, line * 0.95 + crease * 0.55));
      gl_FragColor = vec4(col, 1.0);
    }`,
};

// Focus, as an eye or a lens would have it: things right in front of the
// viewer and far away dissolve into soft washes. look.blur.near is in world units:
// only what is too close to be seen whole. look.blur.far is in units of the
// distance to what the camera is looking at, taken as at least FAR_FOCUS.
const FAR_FOCUS = 15;
const BlurShader = (taps) => ({
  uniforms: {
    tDiffuse: { value: null }, tDepth: { value: null }, uPixel: { value: new THREE.Vector2() }, uRadius: { value: new THREE.Vector2() },
    uNear: { value: 0.1 }, uFar: { value: 400 }, uRange: { value: new THREE.Vector4() }, uTaps: { value: taps },
  },
  vertexShader: FULLSCREEN,
  fragmentShader: `uniform sampler2D tDiffuse, tDepth; uniform vec2 uPixel, uRadius; uniform vec4 uRange; uniform float uNear, uFar, uTaps; varying vec2 vUv;
    float distanceAt(vec2 uv) { float z = texture2D(tDepth, uv).r; return uNear * uFar / (uFar - z * (uFar - uNear)); }
    float spread(float d) { return max(uRadius.x * (1.0 - smoothstep(uRange.x, uRange.y, d)), uRadius.y * smoothstep(uRange.z, uRange.w, d)); }
    void main() {
      float d0 = distanceAt(vUv), r0 = spread(d0), reach = max(uRadius.x, uRadius.y);
      vec3 sum = texture2D(tDiffuse, vUv).rgb; float total = 1.0;
      float turn = 6.283 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      for (int i = 1; i <= ${taps}; i++) {
        if (float(i) > uTaps) break;
        float r = reach * sqrt(float(i) / uTaps), a = float(i) * 2.39996 + turn;
        vec2 uv = vUv + vec2(cos(a), sin(a)) * r * uPixel;
        float d = distanceAt(uv), ri = spread(d);
        if (d > d0) ri = min(ri, r0); // what lies behind never smears over what is in front
        float w = smoothstep(r - 1.5, r + 1.5, ri);
        sum += texture2D(tDiffuse, uv).rgb * w; total += w;
      }
      gl_FragColor = vec4(sum / total, 1.0);
    }`,
});

/**
 * Draws the scene, then paints its edges. The scene has its own multisampled target
 * with a second colour buffer, so later passes can use plain, cheaper buffers.
 */
class EdgePass extends ShaderPass {
  constructor(camera) {
    super(EdgeShader);
    this.uniforms.uPaint.value = uPaint.value;
    this.camera = camera;
    this.target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, count: 2, depthTexture: new THREE.DepthTexture(1, 1) });
  }

  setSize(w, h) {
    this.target.setSize(w, h);
    this.uniforms.uTile.value = tileSize(h);
    const px = Math.max(0.9, h / 1000); // line weight follows the picture, not the pixel density
    this.uniforms.uTexel.value.set(px / w, px / h);
  }

  render(renderer, writeBuffer, _readBuffer, ...rest) {
    renderer.setRenderTarget(this.target);
    renderer.render(this.scene, this.camera);
    const u = this.uniforms;
    u.tInk.value = this.target.textures[1];
    u.tDepth.value = this.target.depthTexture;
    u.uNear.value = this.camera.near;
    u.uFar.value = this.camera.far;
    super.render(renderer, writeBuffer, this.target, ...rest);
  }

  dispose() {
    this.target.dispose();
    super.dispose();
  }
}

/** Pixels covered by one paper tile, so the tooth looks the same at any density. */
const tileSize = (h) => Math.max(420, 512 * h / 1000);

const SETTLE_SECONDS = 2.5; // ignore the hitch of building a world
const SMOOTH_SECONDS = 6;   // this long without slow frames before trying a richer tier
const TRIAL_SECONDS = 10;   // a newly tried tier steps straight back down if slow within this time

export class Stage {
  constructor(canvas, quality) {
    this.canvas = canvas;
    // Without the composer, smooth edges have to come from the canvas itself.
    this.renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance', antialias: !!quality.simple });
    this.renderer.toneMapping = THREE.NoToneMapping; // paint reaches the screen as mixed
    this.renderer.shadowMap.enabled = true;
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 400);
    this.slowFrames = 0;
    this.settling = SETTLE_SECONDS;
    this.tryHigher = false; // set by Experience: may onSmooth move up a tier?
    this.trial = false;     // the current tier is being tried out
    this.setQuality(quality);
    window.addEventListener('resize', () => this.resize());
  }

  setQuality(quality) {
    if (quality === this.quality) return;
    this.quality = quality;
    this.reduced = null; // pace and resolution before the last reduction
    this.capped = false;
    this.smoothTime = this.trialTime = 0;
    this.pixelRatio = Math.min(window.devicePixelRatio, quality.pixelRatio[1]);
    this.#disposeComposer();
    this.canvas.style.opacity = '';
    if (!quality.simple) this.#createComposer();
    // Without post-processing, a sheet of paper is multiplied over the canvas by the browser.
    document.body.classList.toggle('paper', !!quality.simple);
    if (quality.simple && !document.body.style.getPropertyValue('--paper')) document.body.style.setProperty('--paper', `url(${paperImage()})`);
    this.resize();
  }

  #createComposer() {
    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
    this.edgePass = new EdgePass(this.camera);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.4, 0.6, 0.9);
    this.paper = new ShaderPass(PaperShader);
    this.paper.uniforms.uPaint.value = uPaint.value;
    this.blur = new ShaderPass(BlurShader(this.quality.rich ? 44 : 24));
    for (const pass of [this.edgePass, this.blur, this.bloom, new OutputPass(), this.paper]) this.composer.addPass(pass);
  }

  #disposeComposer() {
    if (!this.composer) return;
    this.composer.passes.forEach((pass) => pass.dispose());
    this.composer.dispose();
    this.composer = null;
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / h;
    // Keep the horizontal view generous on portrait screens.
    this.camera.fov = w >= h ? 38 : Math.min(62, 38 * Math.sqrt(h / w));
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h, false);
    this.composer?.setPixelRatio(this.pixelRatio);
    this.composer?.setSize(w, h);
    if (this.composer) this.paper.uniforms.uTile.value = tileSize(h * this.pixelRatio);
  }

  show(world) {
    this.scene = world.scene;
    this.reduced = null;
    this.settling = SETTLE_SECONDS;
    if (!this.composer) return;
    const { bloom, line, fade, blur, black = [0.03, 0.035, 0.06] } = world.look;
    this.paper.uniforms.uBlack.value.set(...black); // the deepest tone the pigment reaches
    this.blur.enabled = !!blur;
    this.blurRange = blur;
    if (blur) { // a smaller circle needs fewer samples
      const most = this.quality.rich ? 44 : 24;
      this.blur.uniforms.uTaps.value = Math.max(blur.near[2], blur.far[2]) < 10 ? Math.round(most * 0.6) : most;
    }
    this.edgePass.scene = world.scene;
    this.edgePass.uniforms.uLine.value.set(line);
    this.edgePass.uniforms.uFade.value.set(...fade);
    [this.bloom.strength, this.bloom.radius, this.bloom.threshold] = bloom;
  }

  /** 0 = fully visible, 1 = black. */
  set veil(v) {
    if (this.composer) this.paper.uniforms.uVeil.value = v;
    else this.canvas.style.opacity = 1 - v;
  }

  /** focus: distance from the camera to what it looks at. */
  render(dt, focus = 18) {
    this.#adapt(dt);
    if (!this.composer) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    if (this.blur.enabled) {
      const u = this.blur.uniforms, { width, height } = this.canvas, { near, far } = this.blurRange;
      u.tDepth.value = this.edgePass.target.depthTexture;
      u.uPixel.value.set(1 / width, 1 / height);
      u.uRadius.value.set(near[2], far[2]).multiplyScalar(height / 1000);
      u.uRange.value.set(near[0], near[1], far[0] * Math.max(focus, FAR_FOCUS), far[1] * Math.max(focus, FAR_FOCUS));
      u.uNear.value = this.camera.near;
      u.uFar.value = this.camera.far;
    }
    this.composer.render(dt);
  }

  /**
   * While frames stay slow, gives up resolution first, then asks for a simpler
   * tier. If less work does not bring faster frames, the browser itself is
   * holding the rate (battery saving, a 30 Hz screen): the quality comes back.
   */
  #adapt(dt) {
    this.settling -= dt;
    if (this.settling > 0) { this.slowFrames = this.slowTime = this.smoothTime = 0; return; }
    const slow = dt > (this.capped ? 1 / 24 : 1 / 38);
    this.#watchForHeadroom(dt);
    if (slow) { this.slowFrames++; this.slowTime += dt; }
    else if (this.slowFrames) {
      this.slowTime -= Math.min(2, this.slowFrames) * this.slowTime / this.slowFrames;
      this.slowFrames = Math.max(0, this.slowFrames - 2);
    }
    if (this.slowFrames <= 60) return;
    const pace = this.slowTime / this.slowFrames, before = this.reduced;
    this.slowFrames = this.slowTime = 0;
    if (this.trial) { this.trial = false; this.onTooSlow?.(); return; } // the tried tier was too much
    if (before && !this.capped && pace < 1 / 28 && pace > before.pace * 0.94) {
      this.capped = true;
      this.pixelRatio = before.pixelRatio;
      this.resize();
      return;
    }
    const lowest = Math.min(this.quality.pixelRatio[0], window.devicePixelRatio);
    if (this.pixelRatio > lowest) {
      this.reduced = { pace, pixelRatio: this.pixelRatio };
      this.pixelRatio = Math.max(lowest, this.pixelRatio - 0.25);
      this.resize();
    } else this.onTooSlow?.();
  }

  /**
   * Smooth means near 60 frames a second at full resolution: a screen or
   * battery mode held at 30 never counts, so it is never pushed up.
   */
  #watchForHeadroom(dt) {
    if (this.trial && (this.trialTime += dt) > TRIAL_SECONDS) this.trial = false;
    const full = this.pixelRatio >= Math.min(window.devicePixelRatio, this.quality.pixelRatio[1]);
    if (!this.tryHigher || this.trial || this.capped || !full || dt > 1 / 45) { this.smoothTime = 0; return; }
    if ((this.smoothTime += dt) < SMOOTH_SECONDS) return;
    this.smoothTime = 0;
    this.onSmooth?.();
  }
}
