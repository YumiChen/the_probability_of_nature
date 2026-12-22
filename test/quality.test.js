import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyDevice, startingTier } from '../src/render/quality.js';

const cases = [
  ['standard', { gpu: 'Apple GPU', phone: true, cores: 6 }],
  ['standard', { gpu: 'ANGLE (Qualcomm, Adreno (TM) 740, OpenGL ES 3.2)', phone: true, cores: 8, memory: 8 }],
  ['standard', { gpu: 'Mali-G715-Immortalis MC11', phone: true, cores: 8, memory: 8 }],
  ['simple', { gpu: 'Adreno (TM) 506', phone: true, cores: 8, memory: 3 }],
  ['simple', { gpu: 'Mali-G52 MC2', phone: true, cores: 8, memory: 4 }],
  ['simple', { gpu: 'PowerVR Rogue GE8320', phone: true, cores: 8, memory: 2 }],
  ['simple', { gpu: 'Apple GPU', phone: true, cores: 2 }],
  ['standard', { gpu: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)', phone: true, cores: 10, memory: 8 }],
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

test('learned tier: used on the same GPU, ignored on another', () => {
  const record = { gpu: 'Apple GPU', tier: 'rich' };
  assert.equal(startingTier('standard', record, 'Apple GPU'), 'rich');
  assert.equal(startingTier('standard', record, 'Adreno (TM) 740'), 'standard');
  assert.equal(startingTier('standard', null, 'Apple GPU'), 'standard');
  assert.equal(startingTier('standard', { gpu: 'x', tier: 'huge' }, 'x'), 'standard');
});
