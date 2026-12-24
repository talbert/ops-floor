import test from 'node:test';
import assert from 'node:assert/strict';
import { createSound, tonesFor } from '../../src/client/game/sound.js';

test('tones follow the table', () => {
  assert.deepEqual(tonesFor({ type: 'step_lit', square: 5, ms: 600 }), [[392, 250, 'triangle', 0, 1]]);
  assert.deepEqual(tonesFor({ type: 'press_wrong', square: null }), [[110, 220, 'square', 0, 0.5]]);
  assert.equal(tonesFor({ type: 'ticket_closed', kind: 'major', square: 0 }).length, 2);
  assert.deepEqual(tonesFor({ type: 'ticket_closed', kind: 'problem', square: 0 }).map((t) => t[0]), [523, 392, 262]);
  assert.deepEqual(tonesFor({ type: 'ticket_lapsed', cost: 0, square: 0 }), []);
  assert.deepEqual(tonesFor({ type: 'hour_started' }), []);
});

test('no Web Audio: the game goes on without sound', () => {
  const sound = createSound();
  sound.unlock();
  sound.handle({ type: 'step_lit', square: 5, ms: 600 });
  sound.setMuted(true);
  assert.equal(sound.muted(), true);
});
