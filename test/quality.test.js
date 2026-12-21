import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyDevice } from '../src/render/quality.js';

const cases = [
  ['simple', { gpu: 'Apple GPU', phone: true, cores: 6 }],
  ['simple', { gpu: 'ANGLE (Qualcomm, Adreno (TM) 740, OpenGL ES 3.2)', cores: 8, memory: 8 }],
  ['simple', { gpu: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)', cores: 16, memory: 8 }],
  ['simple', { gpu: 'ANGLE (Intel, Intel(R) HD Graphics 520 Direct3D11)', cores: 4, memory: 8 }],
  ['simple', { gpu: 'ANGLE (NVIDIA GeForce RTX 4070)', cores: 2 }],
  ['standard', { gpu: 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11)', cores: 8, memory: 8 }],
  ['standard', { gpu: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)', cores: 8, memory: 8 }],
  ['standard', { gpu: 'Apple GPU', cores: 8 }],
  ['standard', {}],
  ['rich', { gpu: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M3 Max, Unspecified Version)', cores: 16, memory: 8 }],
  ['rich', { gpu: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11)', cores: 16, memory: 8 }],
  ['rich', { gpu: 'ANGLE (AMD, AMD Radeon RX 6800 XT Direct3D11)', cores: 12, memory: 8 }],
];
for (const [tier, device] of cases) {
  test(`${tier}: ${device.phone ? 'phone, ' : ''}${device.gpu ?? 'unknown'}`, () => assert.equal(classifyDevice(device), tier));
}
