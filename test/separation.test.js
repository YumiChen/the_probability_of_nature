import test from 'node:test';
import assert from 'node:assert/strict';
import { Separation } from '../src/render/separation.js';

const still = { x: 0, y: 0, z: 0, w: 1 };
const body = (x, y, z, half) => ({ position: { x, y, z }, quaternion: still, scale: 1, shape: { half }, push: [0, 0, 0], shown: [0, 0, 0] });
const place = (b) => [b.position.x + b.shown[0], b.position.y + b.shown[1], b.position.z + b.shown[2]];
const distance = (a, b) => Math.hypot(...place(a).map((v, i) => v - place(b)[i]));

test('separation: overlapping balls are moved apart, even from the same point', () => {
  const balls = [body(0, 0, 0, [1, 1, 1]), body(0, 0, 0, [1, 1, 1]), body(0.5, 0, 0, [1, 1, 1])];
  new Separation().update(balls, 1 / 60, true);
  for (let i = 0; i < 3; i++) for (let j = 0; j < i; j++) assert.ok(distance(balls[i], balls[j]) >= 1.99);
});

test('separation: objects that do not touch stay exactly where they were drawn', () => {
  const long = [body(0, 0, 0, [2, 0.1, 0.1]), body(1, 0.5, 0, [2, 0.1, 0.1])]; // bounding balls overlap, shapes do not
  new Separation().update(long, 1 / 60, true);
  assert.deepEqual(long.map((b) => b.shown), [[0, 0, 0], [0, 0, 0]]);
});

test('separation: long shapes slip past sideways', () => {
  const [a, b] = [body(0, 0, 0, [2, 0.1, 0.1]), body(3, 0.05, 0, [2, 0.1, 0.1])];
  new Separation().update([a, b], 1 / 60, true);
  assert.ok(Math.abs(a.shown[1]) > Math.abs(a.shown[0]) * 3);
});

test('separation: once free, an object returns to its sampled place', () => {
  const s = new Separation(), a = body(0, 0, 0, [1, 1, 1]), b = body(0.5, 0, 0, [1, 1, 1]);
  s.update([a, b], 1 / 60, true);
  assert.ok(Math.abs(a.shown[0]) > 0.3);
  for (let i = 0; i < 1800; i++) s.update([a], 1 / 60, false);
  assert.ok(Math.hypot(...a.shown) < 0.01);
});
