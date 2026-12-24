import test from 'node:test';
import assert from 'node:assert/strict';
import * as engine from '../../src/client/game/engine/index.js';
import { LIVE } from '../../src/client/game/engine/config.js';
import { PACES, factor, start, playPerfectQueue, playCarefulQueue, playMixed } from './helpers.mjs';

const types = (events) => events.map((event) => event.type);

/** A run at the start of hour `hour`, with an empty board and no tickets on the way. */
function atHour(hour, pace = 'standard', changes = {}) {
  const run = start('live_queue', pace, 1);
  run.advance(0);
  run.state = structuredClone(run.state);
  const length = 15000 * factor(pace);
  Object.assign(run.state.live, {
    hour,
    hourEndsAt: hour * length,
    hoursFinished: hour - 1,
    nextId: 100,
    nextTicketAt: 9e9,
    ...changes,
  });
  run.state.t = (hour - 1) * length;
  run.events = [];
  return run;
}

/** Puts a ticket on the board by hand. */
function put(run, square, kind, limitMs, left = { incident: 1, major: 3, problem: 5, hold: 0 }[kind]) {
  const { live, t } = run.state;
  const id = live.nextId;
  live.nextId += 1;
  live.tickets.push({ id, square, kind, left, limitMs, closesAt: t + limitMs, escalated: false, pays: 0 });
  return id;
}

test('limits, spacing, board limit and mix of every hour, both paces', () => {
  const INCIDENT = [2800, 2660, 2520, 2380, 2240, 2100, 1960, 1820];
  const SPACING = [800, 745, 690, 635, 580, 525, 470, 415];
  const BOARD = [2, 2, 2, 3, 3, 3, 4, 4];
  const MIX = [[100, 0], [85, 0], [72, 10], [72, 10], [72, 10], [63, 12], [63, 12], [63, 12]];
  for (const pace of PACES) {
    const f = factor(pace);
    for (let hour = 1; hour <= 8; hour += 1) {
      const count = { incident: 0, major: 0, hold: 0 };
      const total = 4000;
      const base = atHour(hour, pace);
      const now = base.state.t;
      for (let seed = 1; seed <= total; seed += 1) {
        const state = structuredClone(base.state);
        state.rng = seed * 7919;
        state.live.nextTicketAt = now + 10;
        const out = engine.advance(state, now + 10);
        const [opened] = out.events;
        assert.equal(out.events.length, 1);
        count[opened.kind] += 1;
        const limit = { incident: INCIDENT[hour - 1], major: INCIDENT[hour - 1] + 600, hold: 1800 }[opened.kind];
        assert.equal(opened.limitMs, Math.round(limit * f));
        assert.equal(opened.presses, { incident: 1, major: 3, hold: 0 }[opened.kind]);
        assert.equal(out.state.live.nextTicketAt, now + 10 + Math.round(SPACING[hour - 1] * f));
      }
      const [incident, major] = MIX[hour - 1];
      const near = (n, percent) => assert.ok(Math.abs((100 * n) / total - percent) < 3, JSON.stringify(count));
      near(count.incident, incident);
      near(count.major, major);
      near(count.hold, 100 - incident - major);

      const allowed = BOARD[hour - 1];
      for (const on of [allowed - 1, allowed]) {
        const run = atHour(hour, pace, { nextTicketAt: now + 10 });
        for (let square = 0; square < on; square += 1) put(run, square, square % 2 ? 'hold' : 'major', 5000);
        assert.deepEqual(types(run.advance(now + 10)), on < allowed ? ['ticket_opened'] : []);
        assert.equal(run.state.live.nextTicketAt, now + 10 + Math.round(SPACING[hour - 1] * f));
      }
    }
  }
});

test('the first ticket lands at 700 and the hour of the try sets the next', () => {
  for (const pace of PACES) {
    const f = factor(pace);
    const run = start('live_queue', pace, 2);
    assert.deepEqual(run.advance(0), [
      { type: 'hour_started', at: 0, hour: 1, special: null, last: false, newKind: 'incident' }]);
    assert.deepEqual(run.advance(700 * f - 1), []);
    const [first] = run.advance(700 * f);
    assert.equal(first.type, 'ticket_opened');
    assert.equal(first.id, 1);
  }
  // A try at the very end of hour 1 happens in hour 2.
  const run = atHour(1, 'standard', { nextTicketAt: 15000 });
  assert.deepEqual(types(run.advance(15000)), ['hour_clean', 'hour_started', 'ticket_opened']);
  assert.equal(run.state.live.nextTicketAt, 15745);
});

test('hours start on time and name the new kind', () => {
  for (const pace of PACES) {
    const run = playPerfectQueue(start('live_queue', pace, 3));
    const hours = run.events.filter((e) => e.type === 'hour_started');
    assert.deepEqual(hours.map((e) => e.at), [0, 1, 2, 3, 4, 5, 6, 7].map((h) => h * 15000 * factor(pace)));
    assert.deepEqual(hours.map((e) => e.newKind),
      ['incident', 'hold', 'major', null, 'problem', null, null, null]);
    assert.deepEqual(hours.map((e) => e.last), [false, false, false, false, false, false, false, true]);
    assert.equal(run.result().durationMs, 120000 * factor(pace));
  }
});

test('points: share of the time left, then the streak multiplier', () => {
  const close = (kind, presses, limitMs, after, streak) => {
    const run = atHour(3, 'standard', { streak });
    put(run, 4, kind, limitMs);
    const at = run.state.t + after;
    for (let i = 1; i < presses; i += 1) {
      const [hit] = run.press(4, at);
      assert.deepEqual([hit.type, hit.left], ['ticket_hit', presses - i]);
    }
    const [closed] = run.press(4, at);
    assert.equal(closed.type, 'ticket_closed');
    assert.equal(run.view().score, closed.points);
    return [closed.points, closed.streak, closed.multiplier];
  };
  assert.deepEqual(close('incident', 1, 2000, 0, 0), [100, 1, 1]);
  assert.deepEqual(close('incident', 1, 2000, 1000, 0), [75, 1, 1]);
  assert.deepEqual(close('incident', 1, 2000, 1001, 0), [74, 1, 1]);
  assert.deepEqual(close('incident', 1, 2000, 1999, 0), [50, 1, 1]);
  assert.deepEqual(close('major', 3, 2000, 500, 0), [275, 1, 1]);
  assert.deepEqual(close('problem', 5, 6000, 5000, 0), [250, 1, 1]);
  assert.deepEqual(close('incident', 1, 2000, 0, 8), [100, 9, 1]);
  assert.deepEqual(close('incident', 1, 2000, 0, 9), [200, 10, 2]);
  assert.deepEqual(close('incident', 1, 2000, 0, 23), [200, 24, 2]);
  assert.deepEqual(close('incident', 1, 2000, 0, 24), [300, 25, 3]);
  assert.deepEqual(close('incident', 1, 2000, 0, 44), [400, 45, 4]);
  assert.deepEqual(close('incident', 1, 2000, 0, 73), [400, 74, 4]);
  assert.deepEqual(close('incident', 1, 2000, 0, 74), [500, 75, 5]);
  assert.equal(atHour(2, 'standard', { streak: 9 }).view().live.multiplier, 2);
});

test('a press exactly at the limit is too late, one before is in time', () => {
  const inTime = atHour(1);
  put(inTime, 5, 'incident', 2200);
  assert.deepEqual(types(inTime.press(5, 2199)), ['ticket_closed']);
  const late = atHour(1, 'standard', { streak: 4 });
  const id = put(late, 5, 'incident', 2200);
  // The press then falls on a square that a ticket has just left, so it does nothing more.
  assert.deepEqual(late.press(5, 2200), [
    { type: 'ticket_lapsed', at: 2200, id, square: 5, kind: 'incident', cost: 1, budget: 4 }]);
  assert.equal(late.view().live.streak, 0);
});

test('dots stay as they are when the player goes elsewhere', () => {
  const run = atHour(3);
  put(run, 1, 'major', 3000);
  put(run, 2, 'incident', 3000);
  const at = run.state.t;
  run.press(1, at + 100);
  run.press(2, at + 200);
  const square = run.view(at + 900).squares[1];
  assert.deepEqual(square, { state: 'major', pressesLeft: 2, pressesTotal: 3, blocks: 3 });
});

test('holds: pressing costs 1, waiting costs nothing', () => {
  const run = atHour(2, 'standard', { streak: 12 });
  const first = put(run, 7, 'hold', 1800);
  const second = put(run, 8, 'hold', 1800);
  const at = run.state.t;
  assert.deepEqual(run.view().squares[7], { state: 'hold', pressesLeft: 0, pressesTotal: 0, blocks: null });
  assert.deepEqual(run.press(7, at + 5), [
    { type: 'hold_pressed', at: at + 5, id: first, square: 7, cost: 1, budget: 4 }]);
  assert.equal(run.view().live.streak, 0);
  assert.deepEqual(run.advance(at + 1800), [
    { type: 'hold_cleared', at: at + 1800, id: second, square: 8, points: 0 }]);
  assert.equal(run.view().live.budget, 4);
});

test('a missed major costs 2', () => {
  const run = atHour(3);
  put(run, 0, 'major', 2480);
  const [lapsed] = run.advance(run.state.t + 2480);
  assert.deepEqual([lapsed.cost, lapsed.budget], [2, 3]);
});

test('guard 300: an empty press locks all input, fixed in both paces', () => {
  for (const pace of PACES) {
    const run = atHour(1, pace, { streak: 3 });
    put(run, 0, 'incident', 3000);
    assert.deepEqual(run.press(6, 100), [{ type: 'empty_pressed', at: 100, square: 6, lockUntilMs: 400 }]);
    assert.equal(run.view(399).acceptsPress, false);
    assert.deepEqual(run.press(0, 399), []);
    assert.deepEqual(run.press(6, 399), []); // does not make the lock longer
    assert.equal(run.view(400).acceptsPress, true);
    assert.deepEqual([run.view().live.budget, run.view().live.streak], [5, 3]);
    assert.deepEqual(types(run.press(0, 400)), ['ticket_closed']);
  }
});

test('guard 200: a late press on a square just left does nothing, fixed in both paces', () => {
  for (const pace of PACES) {
    for (const [after, expected] of [[1, []], [199, []], [200, ['empty_pressed']]]) {
      const run = atHour(1, pace);
      put(run, 0, 'incident', 3000);
      run.press(0, 1000);
      assert.deepEqual(types(run.press(0, 1000 + after)), expected);
    }
    const elsewhere = atHour(1, pace);
    put(elsewhere, 0, 'incident', 3000);
    elsewhere.press(0, 1000);
    assert.deepEqual(types(elsewhere.press(1, 1001)), ['empty_pressed']);
  }
});

test('guard 600: a square rests before it is free again, fixed in both paces', () => {
  for (const pace of PACES) {
    for (const [rest, opens] of [[599, false], [600, true]]) {
      const run = atHour(1, pace, { nextTicketAt: 5000 });
      run.state.live.leftAt = Array(12).fill(5000 - rest);
      const before = run.state.rng;
      assert.deepEqual(types(run.advance(5000)), opens ? ['ticket_opened'] : []);
      assert.equal(run.state.rng === before, !opens); // a skipped try draws nothing
      assert.ok(run.state.live.nextTicketAt > 5000);
    }
  }
});

test('a new ticket lands on any free square and never on a taken one', () => {
  const count = Array(12).fill(0);
  const run = atHour(1, 'standard', { nextTicketAt: 10 });
  put(run, 3, 'major', 5000);
  for (let seed = 1; seed <= 11000; seed += 1) {
    const [opened] = engine.advance({ ...run.state, rng: seed * 104729 }, 10).events;
    count[opened.square] += 1;
  }
  assert.equal(count[3], 0);
  count.forEach((n, square) => square === 3 || assert.ok(Math.abs(n - 1000) < 150, String(count)));
});

test('problem: due 6000 into hours 5 to 8, on the square with the most incidents', () => {
  for (const pace of PACES) {
    const run = playPerfectQueue(start('live_queue', pace, 5));
    const problems = run.events.filter((e) => e.type === 'ticket_opened' && e.kind === 'problem');
    const f = factor(pace);
    assert.deepEqual(problems.map((e) => e.at), [4, 5, 6, 7].map((h) => (h * 15000 + 6000) * f));
    problems.forEach((e) => assert.deepEqual([e.presses, e.limitMs], [5, 6000 * f]));
  }
  const place = (counts, setup = () => {}) => {
    const run = atHour(5, 'standard', { incidentCount: counts });
    run.state.live.problemAt = run.state.t + 50;
    setup(run);
    return run.advance(run.state.t + 50)[0].square;
  };
  assert.equal(place([0, 1, 4, 4, 0, 0, 0, 0, 0, 0, 0, 2]), 2); // a tie: the lowest
  assert.equal(place(Array(12).fill(0)), 0);
  assert.equal(place([0, 1, 4, 3, 0, 0, 0, 0, 0, 0, 0, 2], (run) => put(run, 2, 'incident', 900)), 3);
  // It ignores the limit on tickets on the board.
  assert.equal(place(Array(12).fill(0), (run) => {
    for (let square = 0; square < 6; square += 1) put(run, square, 'major', 3000);
  }), 6);
});

test('only incidents count for the place of a problem', () => {
  const run = playMixed(start('live_queue', 'standard', 30), 30);
  const count = Array(12).fill(0);
  const kindOf = {};
  for (const e of run.events) {
    if (e.type === 'ticket_opened') {
      kindOf[e.id] = e.kind;
      if (e.kind === 'incident') count[e.square] += 1;
    }
    if (e.type === 'ticket_closed' && e.kind === 'problem') count[e.square] = 0;
  }
  assert.ok(Object.values(kindOf).includes('problem'));
  assert.deepEqual(run.state.live.incidentCount, count);
});

test('problem: with no free square it tries every 100 until the hour ends', () => {
  for (const pace of PACES) {
    const f = factor(pace);
    const run = atHour(4, pace);
    const from = run.state.t;
    run.state.live.problemAt = from + 6000 * f;
    run.state.live.leftAt = Array(12).fill(from + 6000 * f - 350); // free 250 after the due time
    const wait = Math.ceil(250 / (100 * f)) * 100 * f;
    const opened = run.until('ticket_opened');
    assert.deepEqual([opened.kind, opened.at], ['problem', from + 6000 * f + wait]);

    const full = atHour(4, pace);
    full.state.live.problemAt = from + 6000 * f;
    for (let square = 0; square < 12; square += 1) put(full, square, 'hold', 15000 * f + 1000);
    full.advance(from + 15000 * f);
    assert.ok(!types(full.events).includes('ticket_opened'));
    assert.equal(full.state.live.problemAt, from + 15000 * f + 6000 * f); // hour 5 has its own
  }
});

test('a problem that runs out becomes a major that costs a level of the streak and earns nothing', () => {
  for (const pace of PACES) {
    const f = factor(pace);
    const run = atHour(5, pace, { streak: 30 });
    const id = put(run, 9, 'problem', 6000 * f);
    const at = run.state.t + 6000 * f;
    run.press(9, run.state.t + 1);
    run.events = [];
    assert.deepEqual(run.advance(at), [
      { type: 'problem_escalated', at, id, square: 9 },
      { type: 'ticket_opened', at, id: id + 1, square: 9, kind: 'major', presses: 3, limitMs: 2840 * f },
    ]);
    assert.deepEqual([run.view().live.budget, run.view().live.streak], [5, 10]);
    assert.equal(run.state.live.hourHadLoss, false);
    assert.equal(run.press(9, at)[0].left, 2); // it can be pressed at once
    assert.equal(run.next()[0].cost, 2);

    const fixed = atHour(5, pace);
    put(fixed, 9, 'problem', 6000 * f);
    fixed.advance(fixed.state.t + 6000 * f);
    const before = fixed.state.live.score;
    let last;
    for (let i = 0; i < 3; i += 1) last = fixed.press(9, fixed.state.t);
    assert.deepEqual([last[0].type, last[0].points], ['ticket_closed', 0]);
    assert.equal(fixed.state.live.score, before);
  }
});

test('fixing problems beats leaving them, for quick and for slow players', () => {
  const play = (seed, beat, seeMs, skip) => {
    const run = start('live_queue', 'standard', seed);
    for (let t = beat; !run.over(); t += beat) {
      run.advance(t);
      const target = run.state.live.tickets
        .filter((k) => k.kind !== 'hold' && k.kind !== skip && k.closesAt - k.limitMs + seeMs <= t)
        .sort((a, b) => a.closesAt - b.closesAt)[0];
      if (target) run.press(target.square, t);
    }
    return run.result().score;
  };
  for (const [beat, seeMs] of [[180, 300], [270, 400], [350, 450]]) {
    let fix = 0;
    let leave = 0;
    for (let seed = 1; seed <= 150; seed += 1) {
      fix += play(seed, beat, seeMs);
      leave += play(seed, beat, seeMs, 'problem');
    }
    assert.ok(fix > leave * 1.15, `${beat} ms: ${fix} against ${leave}`);
  }
});

test('fixing a problem brings 2000 of quiet and clears the count of its square', () => {
  for (const pace of PACES) {
    const f = factor(pace);
    const run = atHour(5, pace);
    const from = run.state.t;
    run.state.live.nextTicketAt = from + 200;
    run.state.live.incidentCount = Array(12).fill(6);
    put(run, 9, 'problem', 6000 * f);
    for (let i = 0; i < 4; i += 1) run.press(9, from + 100);
    const until = from + 100 + 2000 * f;
    assert.deepEqual(run.press(9, from + 100).at(-1), { type: 'quiet_started', at: from + 100, untilMs: until });
    assert.deepEqual(run.state.live.incidentCount, [6, 6, 6, 6, 6, 6, 6, 6, 6, 0, 6, 6]);
    assert.equal(run.view(until - 1).live.quiet, true);
    assert.deepEqual(run.advance(until - 1), []);
    assert.deepEqual(types(run.advance(until)), ['quiet_ended', 'ticket_opened']);
    assert.equal(run.view().live.quiet, false);
  }
});

test('quiet does not bring a later ticket forward, and a second fix makes it longer', () => {
  const run = atHour(5, 'standard');
  const from = run.state.t;
  run.state.live.nextTicketAt = from + 3000;
  put(run, 1, 'problem', 6000, 1);
  put(run, 2, 'problem', 6000, 1);
  run.press(1, from);
  assert.equal(run.state.live.nextTicketAt, from + 3000);
  run.press(2, from + 1500);
  assert.equal(run.state.live.nextTicketAt, from + 3500);
  run.advance(from + 3500);
  assert.equal(run.events.filter((e) => e.type === 'quiet_ended').length, 1);
});

test('at the same time: quiet ends, tickets by id, hour, problem, new ticket', () => {
  const run = atHour(4, 'standard', { quietUntil: 60000, nextTicketAt: 60000, budget: 4 });
  put(run, 8, 'hold', 15000);
  put(run, 2, 'incident', 15000);
  put(run, 1, 'hold', 15000);
  run.advance(60000);
  assert.deepEqual(types(run.events), [
    'quiet_ended', 'hold_cleared', 'ticket_lapsed', 'hold_cleared', 'hour_started', 'ticket_opened']);
  assert.deepEqual(run.events.slice(1, 4).map((e) => e.square), [8, 2, 1]);

  const both = atHour(4, 'standard');
  both.state.live.problemAt = both.state.t + 10;
  both.state.live.nextTicketAt = both.state.t + 10;
  assert.equal(both.advance(both.state.t + 10)[0].kind, 'problem');
});

test('a clean hour gives 200 and one mark, never above 5; an hour with a loss gives nothing', () => {
  for (const [budget, after] of [[3, 4], [4, 5], [5, 5]]) {
    const run = atHour(2, 'standard', { budget });
    assert.deepEqual(run.advance(30000)[0], { type: 'hour_clean', at: 30000, hour: 2, points: 200, budget: after });
    assert.equal(run.view().score, 200);
  }
  const loss = atHour(2);
  put(loss, 0, 'incident', 100);
  loss.advance(30000);
  assert.deepEqual(types(loss.events), ['ticket_lapsed', 'hour_started']);
  assert.equal(loss.view().live.budget, 4);
  loss.advance(45000); // the next hour is clean again
  assert.equal(loss.view().live.budget, 5);
});

test('the end of hour 8: clean hour first, then 5000 and 1000 for each mark, board leaves free', () => {
  const run = atHour(8, 'standard', { budget: 3, score: 10 });
  put(run, 0, 'major', 15001);
  put(run, 1, 'problem', 15001);
  run.advance(120000);
  assert.deepEqual(run.events, [
    { type: 'hour_clean', at: 120000, hour: 8, points: 200, budget: 4 },
    { type: 'run_ended', at: 120000, endReason: 'shift_complete', score: 10 + 200 + 5000 + 4000 },
  ]);
  const result = run.result();
  assert.deepEqual([result.hoursFinished, result.budgetLeft, result.durationMs], [8, 4, 120000]);
  assert.ok(run.view().squares.every((square) => square.state === 'idle'));
});

test('at budget 0 the shift ends at once, and the budget never goes below 0', () => {
  const run = atHour(3, 'standard', { budget: 1 });
  put(run, 5, 'major', 1000);
  put(run, 6, 'incident', 1000);
  const at = run.state.t + 1000;
  run.advance(at + 9000);
  assert.deepEqual(run.events.map((e) => [e.type, e.at]), [['ticket_lapsed', at], ['run_ended', at]]);
  assert.equal(run.events[0].budget, 0);
  const result = run.result();
  assert.deepEqual([result.endReason, result.hoursFinished, result.budgetLeft, result.durationMs],
    ['budget_spent', 2, 0, at]);
  assert.equal(result.live.worstSquare, 5);

  const hold = atHour(3, 'standard', { budget: 1 });
  put(hold, 5, 'hold', 1000);
  assert.deepEqual(types(hold.press(5, hold.state.t)), ['hold_pressed', 'run_ended']);
});

test('the last mark lost exactly at the end of an hour ends the run before the hour counts', () => {
  const run = atHour(3, 'standard', { budget: 1 });
  put(run, 5, 'incident', 15000);
  run.advance(45000);
  assert.deepEqual([run.result().hoursFinished, run.result().durationMs], [2, 45000]);
});

test('result counts, and the worst square is the lowest in a tie or null', () => {
  const run = atHour(8);
  put(run, 8, 'incident', 100);
  put(run, 4, 'hold', 2000);
  put(run, 6, 'problem', 6000);
  put(run, 7, 'incident', 2000);
  const at = run.state.t;
  run.advance(at + 100);
  run.press(4, at + 200);
  run.press(7, at + 300);
  assert.equal(engine.result(run.state), null);
  run.advance(120000); // the problem becomes a major, and that runs out for 2 marks
  assert.deepEqual(run.result().live, { closed: 1, lapsed: 2, holdsPressed: 1, problemsFixed: 0,
    problemsEscalated: 1, bestStreak: 1, worstSquare: 6 });
  assert.equal(playPerfectQueue(start('live_queue')).result().live.worstSquare, null);
  const tie = atHour(8, 'standard', { hourHadLoss: true });
  put(tie, 8, 'incident', 100);
  put(tie, 4, 'incident', 200);
  tie.advance(120000);
  assert.equal(tie.result().live.worstSquare, 4);
});

test('time blocks: 4 at the start, 1 at the end', () => {
  const run = atHour(1);
  put(run, 0, 'incident', 2000);
  assert.deepEqual([0, 499, 500, 1000, 1500, 1999].map((t) => run.view(t).squares[0].blocks), [4, 4, 3, 2, 1, 1]);
  assert.equal(run.view(2000).squares[0].state, 'idle'); // the view looks ahead
  assert.deepEqual(run.view().live, { hour: 1, hours: 8, budget: 5, maxBudget: 5, streak: 0, multiplier: 1,
    step: { from: 0, next: 9 }, special: null, hotSquare: null, hotFactor: 1, last: false, newKind: 'incident', quiet: false });
});

test('a perfect player stays inside the limits of the score API over 1000 seeds', (t) => {
  const LIMIT = [3500, 14500, 30000, 56000, 75000, 96000, 120000, 160000, 175000];
  for (const pace of PACES) {
    const highest = Array(9).fill(0);
    let sum = 0;
    for (let seed = 1; seed <= 1000; seed += 1) {
      const run = playPerfectQueue(start('live_queue', pace, seed));
      const result = run.result();
      assert.deepEqual([result.endReason, result.hoursFinished, result.budgetLeft, result.durationMs],
        ['shift_complete', 8, 5, 120000 * factor(pace)]);
      sum += result.score;
      // Score so far just before each hour ends: the most a run that stops there can have.
      let score = 0;
      let hours = 0;
      for (const e of run.events) {
        if (e.type === 'ticket_closed' || e.type === 'hold_cleared') score += e.points;
        if (e.type === 'hour_clean') {
          highest[hours] = Math.max(highest[hours], score);
          hours += 1;
          score += e.points;
        }
      }
      highest[8] = Math.max(highest[8], result.score);
    }
    t.diagnostic(`${pace}: mean ${Math.round(sum / 1000)}, highest by hours finished ${highest}`);
    highest.forEach((score, hours) => assert.ok(score <= LIMIT[hours], `${hours}: ${score}`));
  }
});

test('skill pays: slower players finish fewer hours', (t) => {
  const mean = (beat, seeMs) => {
    let hours = 0;
    let complete = 0;
    for (let seed = 1; seed <= 300; seed += 1) {
      const result = playCarefulQueue(start('live_queue', 'standard', seed), { beat, seeMs }).result();
      hours += result.hoursFinished / 300;
      complete += result.endReason === 'shift_complete' ? 1 : 0;
    }
    t.diagnostic(`a press every ${beat} ms: ${hours.toFixed(2)} hours, ${complete} of 300 shifts complete`);
    return hours;
  };
  const [quick, middling, slow] = [mean(250, 300), mean(400, 450), mean(600, 700)];
  assert.ok(quick > middling && middling > slow);
});

// ---- Season 2: the streak, the special hours and the last hour ----

test('a loss costs one level of the meter, and the streak falls to the start of the level below', () => {
  const FALLS = [[0, 0], [8, 0], [9, 0], [23, 0], [24, 10], [44, 25], [74, 45], [75, 45], [200, 45]];
  for (const [streak, after] of FALLS) {
    for (const lose of [
      (run) => { put(run, 5, 'incident', 100); run.advance(run.state.t + 100); },
      (run) => { put(run, 5, 'hold', 1800); run.press(5, run.state.t); },
      (run) => { put(run, 5, 'problem', 100); run.advance(run.state.t + 100); },
    ]) {
      const run = atHour(5, 'standard', { streak });
      const before = run.view().live.multiplier;
      lose(run);
      const { live } = run.view();
      assert.equal(live.streak, after, `from ${streak}`);
      assert.equal(live.multiplier, Math.max(1, before - 1), `from ${streak}`);
    }
  }
});

test('the step of the meter has the streaks at which the multiplier changes', () => {
  const step = (streak) => Object.values(atHour(5, 'standard', { streak }).view().live.step);
  assert.deepEqual([0, 8, 9, 23, 24, 43, 44, 73].map(step),
    [[0, 9], [0, 9], [9, 24], [9, 24], [24, 44], [24, 44], [44, 74], [44, 74]]);
  assert.deepEqual([74, 200].map(step), [[74, null], [74, null]]);
  for (let streak = 0; streak < 90; streak += 1) {
    const { step: { from, next }, multiplier } = atHour(5, 'standard', { streak }).view().live;
    const at = (n) => atHour(5, 'standard', { streak: n }).view().live.multiplier;
    assert.equal(at(from), multiplier);
    if (next !== null) assert.deepEqual([at(next - 1), at(next)], [multiplier, multiplier + 1]);
  }
});

test('special hours: only hours 4, 6 and 7, none twice, all orders come up, and a seed always gives the same', () => {
  const orders = new Set();
  for (let seed = 1; seed <= 400; seed += 1) {
    const hours = () => playPerfectQueue(start('live_queue', 'standard', seed)).events.filter((e) => e.type === 'hour_started');
    const first = hours();
    const special = first.map((e) => e.special);
    assert.deepEqual([0, 4, 7].map((i) => special[i]), [null, null, null]);
    const drawn = [special[3], special[5], special[6]];
    assert.equal(new Set(drawn).size, 3);
    drawn.forEach((name) => assert.ok(['dns', 'patch_night', 'monday', 'vip'].includes(name), name));
    orders.add(drawn.join());
    if (seed <= 20) assert.deepEqual(hours(), first);
  }
  assert.equal(orders.size, 24);
});

test('busy hours: hour 2, hour 3 or none, each in a third of the runs, with every service', () => {
  const seen = {};
  for (let seed = 1; seed <= 3000; seed += 1) {
    const { specials } = start('live_queue', 'standard', seed).state.live;
    assert.ok(!(specials[2] && specials[3]), 'at most one');
    const key = specials[2] ? `2 ${specials[2]}` : specials[3] ? `3 ${specials[3]}` : 'none';
    seen[key] = (seen[key] ?? 0) + 1;
    for (const hour of [2, 3]) if (specials[hour]) assert.ok(Object.keys(LIVE.busy).includes(specials[hour]));
  }
  assert.equal(Object.keys(seen).length, 7);
  assert.ok(Math.abs(seen.none - 1000) < 120, JSON.stringify(seen));
  for (const [key, count] of Object.entries(seen)) if (key !== 'none') assert.ok(Math.abs(count - 333) < 80, JSON.stringify(seen));
});

test('a seed gives all players the same special and busy hours, however they play', () => {
  for (let seed = 1; seed <= 60; seed += 1) {
    const hours = (run) => Object.fromEntries(run.events.filter((e) => e.type === 'hour_started').map((e) => [e.hour, e.special]));
    const perfect = hours(playPerfectQueue(start('live_queue', 'standard', seed)));
    const slow = hours(playCarefulQueue(start('live_queue', 'standard', seed), { beat: 330, seeMs: 400 }));
    assert.ok(Object.keys(slow).length >= 3);
    for (const hour of Object.keys(slow)) assert.equal(slow[hour], perfect[hour], `seed ${seed}, hour ${hour}`);
  }
});

test('a busy hour: many tickets on one service, it pays double, and no HOLD ever lands on it', () => {
  for (const hour of [2, 3]) for (const [name, { hotSquare }] of Object.entries(LIVE.busy)) {
    const run = atHour(hour - 1, 'standard', { specials: { [hour]: name } });
    run.advance(run.state.live.hourEndsAt);
    run.state = structuredClone(run.state);
    const { special, hotSquare: hot, hotFactor } = run.view().live;
    assert.deepEqual([special, hot, hotFactor], [name, hotSquare, 2]);
    const at = run.state.t + 10;
    const on = { hot: 0, all: 0, hold: 0 };
    for (let rng = 1; rng <= 3000; rng += 1) {
      const state = { ...run.state, rng: rng * 7919, live: { ...run.state.live, nextTicketAt: at } };
      const [opened] = engine.advance(state, at).events;
      if (opened.kind === 'hold') {
        on.hold += 1;
        assert.notEqual(opened.square, hotSquare);
      } else {
        on.all += 1;
        if (opened.square === hotSquare) on.hot += 1;
      }
    }
    assert.ok(on.hold > 300);
    assert.ok(Math.abs(on.hot / on.all - 0.45) < 0.04, `${on.hot} of ${on.all}`); // 40, and one twelfth of the other 60
    assert.deepEqual([closeAt(run, hotSquare), closeAt(run, 4)], [200, 100]);
    run.advance(run.state.live.hourEndsAt);
    assert.equal(run.view().live.hotFactor, 1);
    assert.equal(closeAt(run, hotSquare), 100);
  }
});

/** A run at the start of hour 4, with `special` as its special hour. `setup` changes the board of hour 3. */
function atSpecial(special, { pace = 'standard', setup = () => {}, ...changes } = {}) {
  const run = atHour(3, pace, { specials: { 4: special }, ...changes });
  run.state.t = run.state.live.hourEndsAt - 1;
  setup(run);
  run.advance(run.state.live.hourEndsAt);
  run.state = structuredClone(run.state);
  assert.equal(run.view().live.special, special);
  return run;
}

/** Lets the engine open a ticket of this kind, 10 ms from now, and returns its event. */
function land(run, kind) {
  const at = run.state.t + 10;
  for (let rng = 1; rng < 1000; rng += 1) {
    const state = structuredClone(run.state);
    Object.assign(state, { rng: rng * 7919 });
    state.live.nextTicketAt = at;
    const out = engine.advance(state, at);
    if (out.events[0].kind === kind) {
      run.take(out);
      run.state = structuredClone(run.state);
      run.state.live.nextTicketAt = 9e9;
      return out.events[0];
    }
  }
  throw new Error(`No ${kind}`);
}

/** Closes a new INCIDENT at once and returns its points. */
function closeAt(run, square) {
  put(run, square, 'incident', 2000);
  return run.press(square, run.state.t)[0].points;
}

test('DNS pays three times, only on DNS and only in its hour', () => {
  const run = atSpecial('dns');
  assert.equal(run.view().live.hotSquare, 5);
  assert.deepEqual([closeAt(run, 5), closeAt(run, 4)], [300, 100]);
  run.advance(60000);
  assert.equal(run.view().live.hotSquare, null);
  assert.equal(closeAt(run, 5), 100);
  for (const other of ['patch_night', 'monday', 'vip']) {
    const there = atSpecial(other);
    assert.equal(there.view().live.hotSquare, null);
    assert.equal(closeAt(there, 5), 100);
  }
});

test('the last hour pays double, and it is never a special hour', () => {
  const run = atHour(7);
  run.advance(105000);
  const { live } = run.view();
  assert.deepEqual([live.hour, live.last, live.special, live.hotSquare], [8, true, null, null]);
  assert.deepEqual([closeAt(run, 5), closeAt(run, 4)], [200, 200]);
  assert.equal(closeAt(atHour(7), 4), 100);
});

/** The share of new tickets, in percent, from `total` tries of the engine at this moment. */
function sharesOf(run, total = 4000) {
  const at = run.state.t + 10;
  const count = { incident: 0, major: 0, hold: 0, onDns: 0 };
  for (let rng = 1; rng <= total; rng += 1) {
    const state = { ...run.state, rng: rng * 7919, live: { ...run.state.live, nextTicketAt: at } };
    const [opened] = engine.advance(state, at).events;
    count[opened.kind] += 100 / total;
    if (opened.square === 5) count.onDns += 100 / total;
  }
  return count;
}

test('the tickets of the special hours', () => {
  const EXPECTED = {
    dns: { incident: 72, major: 10, hold: 18, onDns: 45 }, // 40, and one twelfth of the other 60
    patch_night: { incident: 45, major: 10, hold: 45, onDns: 100 / 12 },
    monday: { incident: 100, major: 0, hold: 0, onDns: 100 / 12 },
    vip: { incident: 50, major: 35, hold: 15, onDns: 100 / 12 },
  };
  for (const [special, shares] of Object.entries(EXPECTED)) {
    const count = sharesOf(atSpecial(special));
    for (const [name, share] of Object.entries(shares)) {
      assert.ok(Math.abs(count[name] - share) < 3, `${special} ${name}: ${count[name]}`);
    }
  }
  // DNS with a ticket on it takes no second one.
  const taken = atSpecial('dns');
  put(taken, 5, 'major', 5000);
  assert.equal(sharesOf(taken, 500).onDns, 0);
});

test('the time to the next ticket is longer on Monday and in the VIP hour', () => {
  for (const [special, ms] of [['dns', 635], ['patch_night', 635], ['monday', 698.5], ['vip', 857.25]]) {
    for (const pace of PACES) {
      const run = atSpecial(special, { pace });
      const at = run.state.t + 10;
      run.state.live.nextTicketAt = at;
      run.advance(at);
      assert.ok(Math.abs(run.state.live.nextTicketAt - at - ms * factor(pace)) < 2, special);
    }
  }
});

test('patch night: a HOLD that is left alone pays by the meter, also after the hour, and a pressed one does not', () => {
  const run = atSpecial('patch_night', { streak: 9 });
  const left = land(run, 'hold');
  assert.deepEqual(run.advance(left.at + 1800).at(-1), {
    type: 'hold_cleared', at: left.at + 1800, id: left.id, square: left.square, points: 200 });
  assert.equal(run.view().score, 200 + 200); // and the clean hour 3
  assert.equal(run.view().live.streak, 9);

  const pressed = land(run, 'hold');
  assert.equal(run.press(pressed.square, pressed.at)[0].type, 'hold_pressed');
  assert.equal(run.view().score, 400);

  const late = atSpecial('patch_night');
  late.advance(59000);
  late.state = structuredClone(late.state);
  const over = land(late, 'hold');
  late.events = [];
  late.advance(over.at + 1800);
  assert.deepEqual(late.events.map((e) => [e.type, e.points]),
    [['hour_clean', 200], ['hour_started', undefined], ['hold_cleared', 100]]);

  // The rule holds for each HOLD on the board, so one of the hour before pays too. A pressed one does not.
  const early = atSpecial('patch_night', { streak: 9, setup: (r) => { put(r, 3, 'hold', 1000); put(r, 4, 'hold', 1000); } });
  assert.equal(early.press(4, early.state.t)[0].type, 'hold_pressed');
  assert.deepEqual(early.next().map((e) => [e.type, e.square, e.points]), [['hold_cleared', 3, 100]]);
  // In any other hour it pays nothing.
  for (const special of ['dns', 'vip']) {
    const other = atSpecial(special, { setup: (r) => put(r, 3, 'hold', 1000) });
    assert.equal(other.next()[0].points, 0, special);
  }
});

test('in whole patch nights each HOLD that is left alone pays 100 times the level of that moment', () => {
  let old = 0;
  for (const pace of PACES) for (let seed = 1; seed <= 150; seed += 1) {
    const run = start('live_queue', pace, seed);
    const pays = new Set(); // the ids of the HOLD squares that patch night made worth something
    while (!run.over()) {
      const level = run.view().live.multiplier;
      for (const event of run.next()) {
        if (event.type === 'hour_started' && event.special === 'patch_night') {
          for (const one of run.state.live.tickets) if (one.kind === 'hold') { pays.add(one.id); old += 1; }
        }
        if (event.type === 'hold_cleared') assert.equal(event.points, pays.has(event.id) ? 100 * level : 0, `seed ${seed}`);
        if (event.type !== 'ticket_opened') continue;
        if (event.kind === 'hold' && run.state.live.special === 'patch_night') pays.add(event.id);
        for (let i = 0; i < event.presses; i += 1) run.press(event.square, event.at);
      }
    }
  }
  assert.ok(old > 20, `${old} HOLD squares stood there before`);
});

test('Monday: every HOLD goes away before the hour starts, and none comes', () => {
  const run = atSpecial('monday', { setup: (r) => {
    put(r, 3, 'hold', 1500);
    put(r, 4, 'incident', 1500);
    put(r, 9, 'hold', 1500);
  } });
  assert.deepEqual(types(run.events), ['hour_clean', 'hold_cleared', 'hold_cleared', 'hour_started']);
  assert.deepEqual(run.events.slice(1, 3).map((e) => [e.square, e.points, e.at]), [[3, 0, 45000], [9, 0, 45000]]);
  assert.deepEqual(run.view().squares.map((s) => s.state).filter((s) => s !== 'idle'), ['incident']);
  assert.equal(run.view().live.budget, 5);

  let seen = 0;
  for (let seed = 1; seed <= 60; seed += 1) {
    let isMonday = false;
    const played = playMixed(start('live_queue', 'standard', seed), seed);
    for (const event of played.events) {
      if (event.type === 'hour_started') isMonday = event.special === 'monday';
      if (isMonday) seen += 1;
      if (isMonday && event.type === 'ticket_opened') assert.notEqual(event.kind, 'hold');
    }
  }
  assert.ok(seen > 0);
});

test('a HOLD of patch night that Monday clears still pays', () => {
  const run = atSpecial('patch_night');
  run.advance(60000);
  run.state = structuredClone(run.state);
  Object.assign(run.state.live, { special: 'patch_night', specials: { 6: 'monday' }, hour: 5 });
  land(run, 'hold');
  Object.assign(run.state.live, { hourEndsAt: run.state.t + 5 });
  run.events = [];
  run.advance(run.state.t + 5);
  assert.deepEqual(run.events.map((e) => [e.type, e.points]),
    [['hour_clean', 200], ['hold_cleared', 100], ['hour_started', undefined]]);
});

test('no new ticket in the first 1200 of a special hour and of the last hour', () => {
  for (const pace of PACES) {
    let soonest = Infinity;
    for (let seed = 1; seed <= 200; seed += 1) {
      let hour = null;
      for (const event of playPerfectQueue(start('live_queue', pace, seed)).events) {
        if (event.type === 'hour_started') hour = event;
        if (event.type === 'ticket_opened' && (hour.special || hour.last)) soonest = Math.min(soonest, event.at - hour.at);
      }
    }
    assert.equal(soonest, 1200 * factor(pace));
  }
});
