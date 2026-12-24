import test from 'node:test';
import assert from 'node:assert/strict';
import { LIVE, RUNBOOK } from '../../src/client/game/engine/config.js';
import { SQUARES } from '../../src/client/game/squares.js';
import { createStatusLine } from '../../src/client/game/view.js';
import {
  CALLERS, HOT, LAST, QUIPS, RANK, SPECIAL, choiceText, count, endFacts, endLine, goalText, lesson, nowStatus, num, passedText, quipFor, squareLabel, statusFor,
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
  assert.deepEqual(Object.keys(SPECIAL).sort(), [LIVE.special, LIVE.busy, RUNBOOK.special].flatMap(Object.keys).sort());
  for (const { hotFactor } of [LIVE.special.dns, ...Object.values(LIVE.busy)]) assert.equal(HOT[hotFactor].mark, `x${hotFactor}`);
  const hour = (more) => ({ type: 'hour_started', hour: 4, special: null, last: false, newKind: null, ...more });
  const loss = { type: 'ticket_lapsed', square: 5, kind: 'incident', cost: 1, budget: 3 };
  assert.equal(statusFor([loss, hour({ special: 'dns' })]).text, 'It is DNS. Tickets on DNS pay triple this hour.');
  assert.match(SPECIAL.patch_night.text, new RegExp(`pays ${LIVE.special.patch_night.holdPoints} times`));
  assert.equal(statusFor([hour({ hour: 8, last: true })]).text, 'Last hour. Double points.');
  assert.equal(statusFor([{ type: 'change_started', change: 6, length: 5, last: true }]).text, 'Last change. Double points.');
  assert.equal(statusFor([{ type: 'change_started', change: 5, length: 5, last: false }]).text, 'Change 5 of 6.');
});

test('a busy hour never hides the words about a new kind of ticket', () => {
  for (const [name, { hotSquare, hotFactor }] of Object.entries(LIVE.busy)) {
    assert.equal(hotFactor, 2);
    assert.ok(SPECIAL[name].text.endsWith(`: ${SQUARES[hotSquare].name} pays double.`), SPECIAL[name].text);
    const said = (hour, newKind) => statusFor([{ type: 'hour_started', hour, special: name, last: false, newKind }]);
    assert.deepEqual(said(2, 'hold'), { text: `New: HOLD is planned maintenance. Do not press. ${SPECIAL[name].text}`, rank: RANK.rule });
    assert.equal(said(3, 'major').text, `New: a MAJOR needs 3 presses. ${SPECIAL[name].text}`);
  }
});

test('special changes: the rule at the start, a reminder at each step, and after a pause', () => {
  const started = (special) => statusFor([{ type: 'change_started', change: 3, length: 4, last: false, special }]);
  for (const special of Object.keys(RUNBOOK.special)) {
    assert.deepEqual(started(special), { text: SPECIAL[special].text, rank: RANK.rule });
    assert.ok(SPECIAL[special].text.length <= 60, 'one short line');
    assert.equal(nowStatus({ phase: 'playback', runbook: { special } }), SPECIAL[special].text);
  }
  const watch = (special, shown = 4) => statusFor([{ type: 'playback_started', length: 4, shown, special }]).text;
  assert.equal(watch(null), 'Watch. 4 steps.');
  assert.equal(watch('emergency'), 'Watch. 4 steps.');
  assert.equal(watch('rollback'), 'Watch 4 steps. Then press them in reverse.');
  assert.equal(watch('copy_paste'), 'Watch 4 steps. Every second one is the same.');
  assert.equal(watch('undocumented'), 'Watch 4 steps. They are shown only once.');
  assert.equal(watch('undocumented', 1), 'Watch the new step. The old ones are not shown.');
  const turn = (special, kind = 'forward') => statusFor([{ type: 'your_turn', length: 4, kind, special }]).text;
  assert.equal(turn(null), 'Your turn. Repeat 4 steps.');
  assert.equal(turn('rollback'), 'Your turn. Press 4 steps in reverse, last one first.');
  assert.equal(turn('rollback', 'backout'), 'Back out now. Leave out the newest step. Press the other 4, last one first.');
  assert.equal(nowStatus({ phase: 'input', runbook: { special: 'rollback', done: 1, length: 4 } }), 'Your turn, in reverse. 1 of 4 steps done.');
  // An emergency has no back out, so its card must not promise one.
  const { note, name } = choiceText({ atRisk: 60, nextPoints: 160, saves: 0 }).next;
  assert.equal(note, 'If you fail, you lose it all.');
  assert.equal(name, 'Add a step and try for 220 points. If you fail, you lose them all. Key 2.');
});

test('after a pause Live Queue says the rule of the hour again', () => {
  assert.equal(nowStatus({ runbook: null, live: { special: 'monday', last: false } }), SPECIAL.monday.text);
  assert.equal(nowStatus({ runbook: null, live: { special: null, last: true } }), LAST.live_queue.text);
  assert.equal(nowStatus({ runbook: null, live: { special: null, last: false } }), '');
  // The same words as at the start of the hour, in all the hours that there can be.
  const plans = [[1, null], [2, null], [3, null], [5, null], [8, null], ...[2, 3].flatMap((hour) => Object.keys(LIVE.busy).map((name) => [hour, name])),
    ...LIVE.specialHours.flatMap((hour) => Object.keys(LIVE.special).map((name) => [hour, name]))];
  for (const [hour, special] of plans) {
    const facts = { hour, special, last: hour === LIVE.hours, newKind: LIVE.newKindByHour[hour - 1] };
    const start = statusFor([{ type: 'hour_started', ...facts }]);
    assert.equal(nowStatus({ runbook: null, live: facts }), start.rank === RANK.rule ? start.text : '', `hour ${hour}, ${special}`);
  }
  assert.equal(nowStatus({ runbook: null, live: { special: null, last: false, newKind: 'major' } }), 'New: a MAJOR needs 3 presses.');
});

test('after a pause the last change of Runbook says again that it pays double', () => {
  assert.equal(nowStatus({ phase: 'lead', runbook: { special: null, last: true } }), LAST.runbook.text);
  assert.equal(nowStatus({ phase: 'lead', runbook: { special: null, last: false } }), 'Watch the steps.');
});

test('jokes: one when a ticket closes, but never over a rule, fresh news or a big ticket', () => {
  const closed = [{ type: 'ticket_closed', square: 5, id: 4, kind: 'incident', points: 90 }];
  const old = { rank: RANK.loss, forMs: 5000 };
  const small = [{ kind: 'incident' }, { kind: 'hold' }];
  assert.deepEqual(quipFor(closed, small, old), { text: QUIPS[5][0], rank: RANK.quip });
  assert.equal(quipFor([{ ...closed[0], id: 5 }], small, old).text, QUIPS[5][1]);
  assert.equal(quipFor(closed, small, { ...old, rank: RANK.rule }), null);
  assert.equal(quipFor(closed, small, { ...old, forMs: 4999 }), null);
  for (const kind of ['major', 'problem']) assert.equal(quipFor(closed, [{ kind }], old), null);
  assert.equal(quipFor([{ type: 'ticket_opened', square: 5, id: 4 }], [], old), null);
  assert.ok(Object.values(RANK).every((rank) => rank >= RANK.quip));
  assert.equal(QUIPS.length, 12);
  assert.equal(new Set(QUIPS.flat()).size, 24);
  // Each line begins with its service, and is as short as the other lines of the board.
  QUIPS.forEach((lines, i) => lines.forEach((line) => assert.ok(line.startsWith(SQUARES[i].name) && line.length <= 50, line)));
});

test('a joke makes no other message wait, and it does not cover the rule after a pause', () => {
  const said = [];
  const line = createStatusLine((text) => said.push(text));
  line.offer({ text: 'joke', rank: RANK.quip }, 5000);
  assert.deepEqual(line.line(5100), { rank: RANK.quip, forMs: 100 });
  line.offer({ text: 'major', rank: RANK.ticket }, 5100);
  assert.deepEqual(said, ['joke', 'major']);
  line.restart('rule', 6000);
  assert.deepEqual(line.line(6500), { rank: RANK.rule, forMs: 500 });
  // News of Live Queue that waited before the pause comes a second after the rule. A rule that waited is in the new line already.
  line.offer({ text: 'promoted', rank: RANK.hour }, 6600);
  line.restart('rule', 6700, true);
  line.tick(7600);
  assert.equal(said.at(-1), 'rule');
  line.tick(7700);
  assert.equal(said.at(-1), 'promoted');
  line.offer({ text: 'old rule', rank: RANK.rule }, 7800);
  line.restart('rule', 7900, true);
  line.tick(9000);
  assert.equal(said.at(-1), 'rule');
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
