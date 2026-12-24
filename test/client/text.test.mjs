import test from 'node:test';
import assert from 'node:assert/strict';
import { SQUARES } from '../../src/client/game/squares.js';
import { createStatusLine } from '../../src/client/game/view.js';
import { count, endFacts, lesson, nextNote, num, squareLabel, statusFor } from '../../src/client/game/text.js';

const rb = (score, r) => ({
  mode: 'runbook', score, bestLength: 1,
  runbook: { changesClosed: 1, changesFailed: 1, lostByAdding: 0, backoutsSaved: 0, ...r },
});
const lq = (l) => ({
  mode: 'live_queue', score: 0, hoursFinished: 2,
  live: { problemsEscalated: 0, holdsPressed: 0, worstSquare: null, problemsFixed: 0, bestStreak: 0, ...l },
});

test('numbers and number words', () => {
  assert.equal(num(4310), '4,310');
  assert.equal(count(1, 'step'), '1 step');
  assert.equal(count(0, 'step'), '0 steps');
  assert.equal(count(2, 'press', 'presses'), '2 presses');
  assert.equal(nextNote(240), 'Next clean run: 240.');
  assert.deepEqual(endFacts(rb(0, {}))[1], ['Longest clean runbook', '1 step']);
});

test('Runbook lessons, in order', () => {
  assert.equal(lesson(rb(100, { lostByAdding: 1100, backoutsSaved: 5 })), 'You lost 1,100 points by adding a step. Close sooner.');
  assert.equal(lesson(rb(0, { lostByAdding: 1 })), 'You lost 1 point by adding a step. Close sooner.');
  assert.equal(lesson(rb(100, { lostByAdding: 100, backoutsSaved: 75 })), 'A good back out saved 75 points.');
  assert.equal(lesson(rb(100, { changesFailed: 0 })), 'No failed changes. Try one more step next time.');
  assert.equal(lesson(rb(100, {})), 'Say the names in your head. It helps.');
});

test('Live Queue lessons, in order', () => {
  assert.equal(lesson(lq({ problemsEscalated: 1, holdsPressed: 3 })), '1 problem became a major incident. Fix the cause first.');
  assert.equal(lesson(lq({ problemsEscalated: 2 })), '2 problems became major incidents. Fix the cause first.');
  assert.equal(lesson(lq({ holdsPressed: 2, worstSquare: 5 })), 'You pressed planned maintenance 2 times. Leave HOLD alone.');
  assert.equal(lesson(lq({ holdsPressed: 1, worstSquare: 5 })), 'It was DNS.');
  assert.equal(lesson(lq({ worstSquare: 0 })), 'Website cost you the most budget.');
  assert.equal(lesson(lq({})), 'Clean shift. Nobody will notice. That is the job.');
});

test('names of squares for a screen reader', () => {
  assert.equal(squareLabel(5, 'major', 2), 'DNS, major, 2 presses left');
  assert.equal(squareLabel(5, 'incident', 1), 'DNS, incident, 1 press left');
  assert.equal(squareLabel(5, 'idle', 0), 'DNS, idle');
});

test('the most important event of a group wins, then the newest', () => {
  const loss = { type: 'ticket_lapsed', square: 5, kind: 'incident', cost: 1, budget: 4, at: 1 };
  const hour = { type: 'hour_started', hour: 3, newKind: 'major', at: 1 };
  assert.match(statusFor([loss, hour]).text, /^Missed INCIDENT on DNS/);
  assert.equal(statusFor([hour]).text, 'New: a MAJOR needs 3 presses.');
  assert.match(statusFor([
    { type: 'hour_clean', hour: 4, points: 200, budget: 5 }, { type: 'hour_started', hour: 5, newKind: null },
  ]).text, /^Hour 5\. .*200 points/);
  assert.match(statusFor([
    { type: 'problem_escalated', square: 5, at: 9 },
    { type: 'ticket_opened', kind: 'major', square: 5, presses: 3, at: 9 },
  ]).text, /became a MAJOR/);
  assert.equal(statusFor([{ type: 'step_lit', square: 1 }]), null);
});

test('one status message per second', () => {
  const said = [];
  const line = createStatusLine((text) => said.push(text));
  line.offer({ text: 'a', rank: 1 }, 0);
  line.offer({ text: 'loss', rank: 4 }, 100);
  line.offer({ text: 'rest', rank: 1 }, 200);
  line.offer(null, 900);
  assert.deepEqual(said, ['a']);
  line.tick(1000);
  assert.deepEqual(said, ['a', 'loss']);
  line.offer({ text: 'b', rank: 1 }, 2500);
  assert.deepEqual(said, ['a', 'loss', 'b']);
});

test('twelve squares, each with its own code, key, tone and picture', () => {
  assert.equal(SQUARES.length, 12);
  for (const field of ['code', 'name', 'key', 'tone']) assert.equal(new Set(SQUARES.map((s) => s[field])).size, 12);
  assert.equal(SQUARES.map((s) => s.keyLabel).join(''), 'QWERASDFZXCV');
  assert.equal(new Set(SQUARES.map((s) => JSON.stringify(s.shapes))).size, 12);
});
