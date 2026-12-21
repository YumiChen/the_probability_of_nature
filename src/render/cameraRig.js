// Orbit controls plus a slow arrival move and an idle drift.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const IDLE_SECONDS = 5;
const ARRIVE_SECONDS = 6;
// Speeds while a view key or button is held: radians per second, and e-folds of distance per second.
const TURN = 0.9, TILT = 0.6, ZOOM = 0.7;

export class CameraRig {
  constructor(camera, element) {
    this.camera = camera;
    this.controls = new OrbitControls(camera, element);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.045, enablePan: false, rotateSpeed: 0.55, zoomSpeed: 0.6, autoRotate: true });
    this.idle = IDLE_SECONDS;
    this.drift = 0;
    this.arrival = 1;
    this.steer = { turn: 0, tilt: 0, zoom: 0 }; // wanted direction per axis, -1 to 1
    this.zooming = 0;
    this.controls.addEventListener('start', () => { this.dragging = true; this.arrival = 1; });
    this.controls.addEventListener('end', () => { this.dragging = false; this.idle = 0; });
  }

  get distance() { return this.camera.position.distanceTo(this.controls.target); }

  frame(view) {
    this.view = view;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const c = this.controls;
    c.target.set(...view.target);
    c.minDistance = view.distance[0];
    c.maxDistance = view.distance[1];
    [c.minPolarAngle, c.maxPolarAngle] = view.polar ?? [0.25, Math.PI - 0.25];
    this.home = new THREE.Vector3(...view.position);
    this.start = new THREE.Vector3(...view.arriveFrom);
    this.arrival = calm ? 1 : 0;
    this.drift = 0;
    this.camera.position.copy(calm ? this.home : this.start);
    c.update();
  }

  /** Held keys and buttons. OrbitControls smooths the angles and keeps every limit; zoom is eased here. */
  #steer(dt) {
    const { turn, tilt, zoom } = this.steer;
    if (turn || tilt || zoom) { this.arrival = 1; this.idle = 0; }
    this.zooming += (zoom - this.zooming) * Math.min(1, dt * 9);
    if (Math.abs(this.zooming) < 1e-3) this.zooming = 0;
    if (turn) this.controls.rotateLeft(-turn * TURN * dt);
    if (tilt) this.controls.rotateUp(tilt * TILT * dt);
    if (this.zooming) this.controls.dollyIn(Math.exp(-this.zooming * ZOOM * dt));
  }

  update(dt, moving) {
    this.#steer(dt);
    if (this.arrival < 1) {
      this.arrival = Math.min(1, this.arrival + dt / ARRIVE_SECONDS);
      this.camera.position.lerpVectors(this.start, this.home, 1 - (1 - this.arrival) ** 3);
    }
    this.idle += dt;
    const wanted = moving && !matchMedia('(prefers-reduced-motion: reduce)').matches && !this.dragging && this.idle > IDLE_SECONDS && this.arrival >= 1 ? 1 : 0;
    this.drift += (wanted - this.drift) * Math.min(1, dt * 0.8);
    this.controls.autoRotateSpeed = 0.22 * this.drift;
    this.controls.update(dt);
    if (this.view?.floor) {
      const p = this.camera.position;
      p.y = Math.max(p.y, this.view.floor(p.x, p.z));
      this.camera.lookAt(this.controls.target);
    }
  }
}
