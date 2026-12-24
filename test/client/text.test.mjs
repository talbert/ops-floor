import test from 'node:test';
import assert from 'node:assert/strict';
import { LIVE } from '../../src/client/game/engine/config.js';
import { SQUARES } from '../../src/client/game/squares.js';
import { createStatusLine } from '../../src/client/game/view.js';
import {
  CALLERS, HOT, SPECIAL, choiceText, count, endFacts, endLine, goalText, lesson, nowStatus, num, passedText, squareLabel, statusFor,
} from '../../src/client/game/text.js';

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
  assert.match(statusFor([loss, { ...hour, newKind: null }]).text, /^Missed INCIDENT on DNS/);
  // A new kind of ticket comes once in a shift. The square itself shows the miss.
  assert.equal(statusFor([loss, hour]).text, 'New: a MAJOR needs 3 presses.');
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

test('the two cards of a choice', () => {
  const { keep, next } = choiceText({ atRisk: 1380, nextPoints: 320, saves: 690 });
  assert.deepEqual([keep.title, keep.note], ['1  KEEP 1,380', 'Close. The points are yours.']);
  assert.deepEqual([next.title, next.note], ['2  TRY FOR 1,700', 'If you fail, you can save 690.']);
  assert.match(keep.name, /keep 1,380 points\. Key 1\.$/);
  assert.match(next.name, /try for 1,700 points\. If you fail, you can still save 690, and .* Key 2\.$/);
  const status = statusFor([{ type: 'choice_open', atRisk: 380, nextLength: 5, nextPoints: 320 }]);
  assert.deepEqual(status, { text: 'Clean run. Keep 380, or try for 700.', rank: 1 });
  assert.equal(nowStatus({ phase: 'choice', runbook: { atRisk: 380, nextPoints: 320 } }), status.text, 'the same after a pause');
});

test('special hours and the double finish: the rule wins over all other words', () => {
  assert.deepEqual(Object.keys(SPECIAL).sort(), Object.keys(LIVE.special).sort());
  assert.equal(HOT.mark, `x${LIVE.special.dns.hotFactor}`);
  const hour = (more) => ({ type: 'hour_started', hour: 4, special: null, last: false, newKind: null, ...more });
  const loss = { type: 'ticket_lapsed', square: 5, kind: 'incident', cost: 1, budget: 3 };
  assert.equal(statusFor([loss, hour({ special: 'dns' })]).text, 'It is DNS. Tickets on DNS pay triple this hour.');
  assert.match(SPECIAL.patch_night.text, new RegExp(`pays ${LIVE.special.patch_night.holdPoints} times`));
  assert.equal(statusFor([hour({ hour: 8, last: true })]).text, 'Last hour. Double points.');
  assert.equal(statusFor([{ type: 'change_started', change: 6, length: 5, last: true }]).text, 'Last change. Double points.');
  assert.equal(statusFor([{ type: 'change_started', change: 5, length: 5, last: false }]).text, 'Change 5 of 6.');
});

test('a miss says the new level only when the level fell', () => {
  const loss = { type: 'ticket_lapsed', square: 5, kind: 'incident', cost: 1, budget: 3 };
  assert.equal(statusFor([loss], 3).text, 'Missed INCIDENT on DNS. Error budget: 3 of 5. Down to x3.');
  assert.equal(statusFor([loss]).text, 'Missed INCIDENT on DNS. Error budget: 3 of 5.');
});

test('the line at the end names the last loss', () => {
  const loss = { type: 'ticket_lapsed', square: 5 };
  assert.equal(endLine('budget_spent', [loss]), 'DNS ran out. That was your last mark.');
  assert.equal(endLine('budget_spent', [loss, { type: 'hold_pressed', square: 0 }]), 'Website was on HOLD. That was your last mark.');
  assert.equal(endLine('shift_complete', [loss]), 'Shift complete. Handover signed.');
});

test('goals and callers', () => {
  assert.equal(goalText({ next: { kind: 'grade', name: 'Shift lead', at: 30000 } }, 28760), '1,240 to Shift lead');
  assert.equal(goalText({ next: { kind: 'best', name: 'Your best', at: 2001 } }, 761), '1,240 to a new best');
  assert.equal(goalText({ next: null }, 99999), 'Top grade reached');
  assert.equal(passedText({ kind: 'grade', name: 'Shift lead' }), 'Promoted: Shift lead.');
  assert.equal(passedText({ kind: 'best', name: 'Your best' }), 'New best.');
  assert.equal(new Set(CALLERS).size, 16);
  for (const line of CALLERS) assert.ok(line.length <= 38, line);
});
