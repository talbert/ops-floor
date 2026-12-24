import test from 'node:test';
import assert from 'node:assert/strict';
import { createSound, isAlarm, tonesFor } from '../../src/client/game/sound.js';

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

test('a closed ticket climbs a scale with the streak, over the tone of its square', () => {
  const added = (streak) => tonesFor({ type: 'ticket_closed', kind: 'incident', square: 5, streak });
  assert.deepEqual(added(1), [[392, 80, 'triangle', 0, 1], [440, 70, 'sine', 0, 0.5]]);
  const hz = [1, 5, 10, 25, 45, 50, 200].map((streak) => added(streak)[1][0]);
  assert.deepEqual(hz.slice(0, 5), [...hz.slice(0, 5)].sort((a, b) => a - b));
  assert.equal(new Set(hz).size, 6, 'the top is reached at 50');
  assert.equal(Math.round(hz.at(-1)), 1760);
});

test('a longer clean run sounds higher, up to 11 steps', () => {
  const first = (length) => tonesFor({ type: 'run_clean', length })[0][0];
  assert.equal(first(3), 440);
  assert.equal(Math.round(first(9)), 880);
  assert.equal(first(11), first(16));
});

test('alarms: a loss and the end of the run', () => {
  assert.ok(['press_wrong', 'hold_pressed', 'ticket_lapsed', 'run_ended'].every((type) => isAlarm({ type })));
  assert.ok(['ticket_closed', 'press_ok', 'hold_cleared', 'hour_started', 'problem_escalated'].every((type) => !isAlarm({ type })));
});
