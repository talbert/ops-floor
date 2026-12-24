import test from 'node:test';
import assert from 'node:assert/strict';
import { createClock } from '../../src/client/game/clock.js';

test('play time leaves out pauses', () => {
  let t = 1000.4;
  const clock = createClock(() => t);
  assert.equal(clock.time(), 0);
  clock.start();
  t += 500;
  assert.equal(clock.time(), 500);
  clock.pause();
  t += 9000;
  assert.equal(clock.time(), 500);
  assert.equal(clock.running(), false);
  clock.resume();
  clock.resume();
  t += 250.7;
  assert.equal(clock.time(), 750);
  clock.pause();
  clock.pause();
  t += 100;
  assert.equal(clock.time(), 750);
  clock.start();
  assert.equal(clock.time(), 0);
});

test('an event stamp becomes play time', () => {
  let t = 100;
  const clock = createClock(() => t);
  clock.start();
  t = 400;
  assert.equal(clock.toPlayTime(350), 250);
  assert.equal(clock.toPlayTime(9999), 300, 'never later than now');
  clock.pause();
  t = 2000;
  assert.equal(clock.toPlayTime(1900), 300);
  clock.resume();
  t = 2100;
  assert.equal(clock.toPlayTime(1900), 300, 'a stamp from the pause counts as the resume');
  assert.equal(clock.toPlayTime(2050), 350);
});
