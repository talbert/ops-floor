import test from 'node:test';
import assert from 'node:assert/strict';
import { RUNBOOK } from '../../src/client/game/engine/config.js';
import { PACES, factor, start as startSeed, withSpecials, pressAll, wrongSquare, playRunbook } from './helpers.mjs';

/** A run with no special change, or with these: { change: name }. */
const start = (mode, pace, seed, specials = {}) => withSpecials(startSeed(mode, pace, seed), specials);

const LENGTHS = Array.from({ length: 14 }, (_, i) => i + 3);
const LIT = [500, 480, 460, 440, 420, 400, 380, 360, 340, 320, 300, 280, 280, 280];
const GAP = [160, 155, 150, 145, 140, 135, 130, 125, 120, 120, 120, 120, 120, 120];
const PRESS = [3000, 2900, 2800, 2700, 2600, 2500, 2400, 2300, 2200, 2100, 2000, 1900, 1800, 1700];
const HIGHEST = [90, 490, 1690, 3610, 6410, 9610, 13210, 17210, 21610, 26410, 31610, 37210, 43210, 49610];
const SHORTEST_S = [2, 5, 8, 11, 13, 14, 15, 17, 18, 19, 21, 22, 23, 24];

const types = (events) => events.map((event) => event.type);

/** Clean runs in change 1 up to `length`, then stops at the choice. */
function cleanTo(run, length) {
  for (;;) {
    run.until('your_turn');
    pressAll(run);
    if (run.state.runbook.steps.length >= length) return run;
    run.choose('extend', run.state.t + 400);
  }
}

test('playback times, press time and points of every length, both paces', () => {
  for (const pace of PACES) {
    const f = factor(pace);
    const run = start('runbook', pace, 3);
    let startAt = 0;
    let atRisk = 0;
    LENGTHS.forEach((n, i) => {
      const lit = Math.round(LIT[i] * f);
      const gap = Math.round(GAP[i] * f);
      const turn = run.until('your_turn');
      const from = run.events.findLastIndex((event) => event.type === 'playback_started');
      const played = run.events.slice(from);
      let at = startAt + 600 * f;
      const { steps } = run.state.runbook;
      const expected = [{ type: 'playback_started', at, length: n, shown: n, special: null }];
      steps.forEach((square, index) => {
        // After the first clean run the older steps are quick. The newest one never is.
        const [on, off] = n > 3 && index < n - 1 ? [240 * f, 100 * f] : [lit, gap];
        expected.push({ type: 'step_lit', at, square, index, length: n, ms: on });
        expected.push({ type: 'step_unlit', at: at + on, square, index });
        at += on + off;
      });
      expected.push({ type: 'your_turn', at: at + 200 * f, length: n, kind: 'forward', special: null });
      assert.deepEqual(played, expected);

      const limit = Math.round(PRESS[i] * f);
      assert.equal(run.state.runbook.dueAt, turn.at + limit);
      const first = run.press(steps[0], turn.at + limit - 1);
      assert.deepEqual(first, [{ type: 'press_ok', at: turn.at + limit - 1, square: steps[0], index: 0, length: n }]);
      assert.equal(run.state.runbook.dueAt, turn.at + 2 * limit - 1); // the clock starts again
      steps.slice(1).forEach((square) => run.press(square, run.state.t));
      const multiplier = Math.min(5, i + 1);
      const points = 10 * n * multiplier;
      atRisk += points;
      const clean = run.events.findLast((event) => event.type === 'run_clean');
      assert.deepEqual(clean, { type: 'run_clean', at: run.state.t, length: n, points, atRisk, multiplier });
      if (n < 16) {
        const nextPoints = 10 * (n + 1) * Math.min(5, i + 2);
        assert.deepEqual(run.events.at(-1), {
          type: 'choice_open', at: run.state.t, atRisk, nextLength: n + 1, nextPoints });
        assert.equal(run.view().runbook.nextPoints, nextPoints);
        startAt = run.state.t + 400;
        run.choose('extend', startAt);
      }
    });
    // 16 steps: closes by itself.
    assert.deepEqual(run.events.at(-1), {
      type: 'change_closed', at: run.state.t, change: 1, gained: atRisk, kept: atRisk, auto: true });
    assert.equal(run.view().phase, 'gap');
  }
});

test('change 1 gives 30, 80, 150, 240, 350', () => {
  const run = cleanTo(start('runbook'), 7);
  const points = run.events.filter((e) => e.type === 'run_clean').map((e) => e.points);
  assert.deepEqual(points, [30, 80, 150, 240, 350]);
  assert.equal(run.view().runbook.atRisk, 850);
});

test('changes start with 3 to 5 steps, 1000 apart, and the run ends after 6', () => {
  for (const pace of PACES) {
    const run = playRunbook(start('runbook', pace, 11), { goal: () => 0 });
    const started = run.events.filter((e) => e.type === 'change_started');
    assert.deepEqual(started.map((e) => [e.change, e.length]), [[1, 3], [2, 3], [3, 4], [4, 4], [5, 5], [6, 5]]);
    assert.deepEqual(started.map((e) => e.last), [false, false, false, false, false, true]);
    assert.equal(started[0].at, 0);
    const closed = run.events.filter((e) => e.type === 'change_closed');
    closed.slice(0, 5).forEach((e, i) => assert.equal(started[i + 1].at - e.at, 1000 * factor(pace)));
    assert.deepEqual(run.events.at(-1), {
      type: 'run_ended', at: closed[5].at, endReason: 'all_changes_used', score: 670 });
    const result = run.result();
    assert.equal(result.bestLength, 5);
    assert.deepEqual(result.runbook, { changesClosed: 6, changesFailed: 0, lostByAdding: 0, backoutsSaved: 0 });
  }
});

test('the multiplier goes by the length of the run and not by the count of clean runs', () => {
  const run = start('runbook');
  playRunbook(run, { goal: (change) => (change === 5 ? 6 : 0) });
  const clean = run.events.filter((e) => e.type === 'run_clean');
  assert.deepEqual(clean.map((e) => [e.length, e.multiplier, e.points]),
    [[3, 1, 30], [3, 1, 30], [4, 2, 80], [4, 2, 80], [5, 3, 150], [6, 4, 240], [5, 3, 300]]);
});

test('the last change pays double, and the choice says so', () => {
  const run = start('runbook');
  while (run.state.runbook.change < 6 || run.view().phase !== 'choice') {
    const { phase } = run.state.runbook;
    if (phase === 'input') pressAll(run);
    else if (phase === 'choice') run.choose('close', run.state.t + 400);
    else run.next();
  }
  const { atRisk, nextPoints, saves, last, multiplier } = run.view().runbook;
  assert.deepEqual({ atRisk, nextPoints, saves, last, multiplier },
    { atRisk: 300, nextPoints: 480, saves: 150, last: true, multiplier: 8 });
  run.choose('extend', run.state.t + 400);
  run.until('your_turn');
  pressAll(run);
  assert.equal(run.view().runbook.atRisk, 780);
});

test('the multiplier in the view is that of the next clean run, also between two changes', () => {
  const run = cleanTo(start('runbook'), 6);
  assert.equal(run.view().runbook.multiplier, 5); // for 7 steps
  run.choose('close', run.state.t + 400);
  assert.deepEqual([run.view().phase, run.view().runbook.multiplier], ['gap', 1]);
  run.until('your_turn');
  assert.equal(run.view().runbook.multiplier, 1);
});

test('after a miss, the multiplier in the view is that of the next change, because this one has no clean run left', () => {
  const run = cleanTo(start('runbook'), 6);
  run.choose('extend', run.state.t + 400);
  run.until('your_turn');
  assert.equal(run.view().runbook.multiplier, 5);
  run.press(wrongSquare(run), run.state.t);
  const seen = {};
  while (run.state.runbook.change === 1) {
    seen[run.view().phase] = run.view().runbook.multiplier;
    if (run.view().phase === 'backout_input') pressAll(run);
    else run.next();
  }
  assert.deepEqual(seen, { reveal: 1, backout_lead: 1, backout_input: 1, gap: 1 });

  // Change 6 has no change after it, so the multiplier stays.
  const last = start('runbook');
  while (last.state.runbook.change < 6 || last.view().phase !== 'input') {
    const { phase } = last.state.runbook;
    if (phase === 'input') pressAll(last);
    else if (phase === 'choice') last.choose('close', last.state.t + 400);
    else last.next();
  }
  last.press(wrongSquare(last), last.state.t);
  assert.deepEqual([last.view().phase, last.view().runbook.multiplier], ['reveal', 6]);
});

test('the multiplier in the view is what the next run truly pays, in every special change and in the last change', () => {
  const pays = {};
  for (const special of [null, ...Object.keys(RUNBOOK.special)]) for (const pace of PACES) {
    const run = withSpecials(start('runbook', pace), special ? { 2: special } : {});
    let said = 1; // what the view said before this run began
    while (!run.over()) {
      const { phase, change, steps } = run.state.runbook;
      const { multiplier, nextPoints } = run.view().runbook;
      if (phase === 'choice') {
        assert.equal(nextPoints, 10 * (steps.length + 1) * multiplier, `${special}, change ${change}, ${steps.length + 1} steps`);
        said = multiplier;
        if (change === 2) (pays[special] ??= {})[steps.length + 1] = multiplier;
        run.choose(steps.length < 9 ? 'extend' : 'close', run.state.t + 400);
      } else if (phase === 'gap') {
        said = multiplier; // for the first run of the next change
        run.next();
      } else if (phase === 'input') {
        assert.equal(multiplier, said, 'it stays until the run is over');
        const clean = pressAll(run).find((e) => e.type === 'run_clean');
        assert.equal(clean.points, 10 * steps.length * said, `${special}, change ${change}, ${steps.length} steps`);
      } else run.next();
    }
  }
  assert.deepEqual([pays.null[5], pays.rollback[5], pays.undocumented[5], pays.emergency[5], pays.copy_paste[5]], [3, 3, 3, 6, 1.5]);
  assert.deepEqual([pays.null[7], pays.emergency[7], pays.copy_paste[7]], [5, 10, 2.5]);
});

test('a new change plays all its steps at the normal speed', () => {
  const run = playRunbook(start('runbook'), { goal: () => 5 });
  let isFirst = false;
  for (const event of run.events) {
    if (event.type === 'change_started') isFirst = true;
    if (event.type === 'run_clean') isFirst = false;
    if (event.type !== 'step_lit') continue;
    const isNewest = event.index === event.length - 1;
    assert.equal(event.ms, isFirst || isNewest ? LIT[event.length - 3] : 240);
  }
});

test('the same square never comes twice in a row, and all squares come up', () => {
  const count = Array(12).fill(0);
  for (let seed = 1; seed <= 300; seed += 1) {
    const run = playRunbook(start('runbook', 'standard', seed), { goal: () => 10 });
    const lit = run.events.filter((e) => e.type === 'step_lit');
    lit.forEach((e, i) => {
      if (e.index > 0) assert.notEqual(e.square, lit[i - 1].square);
      count[e.square] += 1;
    });
  }
  const expected = count.reduce((a, b) => a + b) / 12;
  count.forEach((n) => assert.ok(Math.abs(n - expected) < expected * 0.1, String(count)));
});

test('adding a step keeps the old steps', () => {
  const run = cleanTo(start('runbook'), 3);
  const before = run.state.runbook.steps;
  run.choose('extend', run.state.t + 400);
  assert.equal(run.view().phase, 'lead');
  assert.deepEqual(run.state.runbook.steps.slice(0, 3), before);
  assert.equal(run.state.runbook.steps.length, 4);
});

test('a press exactly at the limit is too late', () => {
  for (const pace of PACES) {
    const run = start('runbook', pace);
    const { at } = run.until('your_turn');
    const correct = run.state.runbook.steps[0];
    const limit = 3000 * factor(pace);
    assert.deepEqual(run.press(correct, at + limit), [
      { type: 'press_wrong', at: at + limit, square: null, correct, cause: 'timeout' }]);
  }
});

test('presses and choices outside their phases do nothing', () => {
  const run = start('runbook');
  run.advance(0);
  assert.deepEqual(run.press(0, 100), []);
  assert.deepEqual(run.choose('close', 200), []);
  run.advance(700);
  assert.equal(run.view().phase, 'playback');
  assert.equal(run.view().acceptsPress, false);
  assert.deepEqual(run.press(0, 710), []);
  run.advance(2600);
  assert.equal(run.view().phase, 'ready');
  assert.deepEqual(run.press(0, 2610), []);
  run.until('your_turn');
  assert.deepEqual(run.choose('close', run.state.t), []);
  run.press(wrongSquare(run), run.state.t);
  assert.deepEqual(run.press(0, run.state.t + 1), []);
});

test('the choice ignores input for 400 in both paces, then waits without a limit', () => {
  for (const pace of PACES) {
    const run = cleanTo(start('runbook', pace), 3);
    const at = run.state.t;
    assert.deepEqual(run.choose('close', at + 399), []);
    assert.deepEqual(run.choose('other', at + 400), []);
    assert.deepEqual(run.advance(at + 3600000), []);
    assert.equal(run.view().phase, 'choice');
    assert.deepEqual(types(run.choose('close', at + 3600000)), ['change_closed']);
    const other = cleanTo(start('runbook', pace), 3);
    assert.deepEqual(types(other.choose('close', at + 400)), ['change_closed']);
  }
});

test('with nothing at risk a miss fails the change after 1000, with no back out', () => {
  for (const pace of PACES) {
    const run = start('runbook', pace);
    const { at } = run.until('your_turn');
    const square = wrongSquare(run);
    const correct = run.state.runbook.steps[0];
    assert.deepEqual(run.press(square, at + 10), [
      { type: 'press_wrong', at: at + 10, square, correct, cause: 'wrong' }]);
    const view = run.view();
    assert.equal(view.phase, 'reveal');
    assert.equal(view.squares[square].state, 'wrong');
    assert.equal(view.squares[correct].state, 'right');
    const end = at + 10 + 1000 * factor(pace);
    assert.deepEqual(run.advance(end - 1), []);
    assert.deepEqual(run.advance(end), [
      { type: 'change_failed', at: end, change: 1, saved: 0, lost: 0, failed: 1 }]);
  }
});

/** Fails the attempt that follows a clean run of `length`, and stops when the back out opens. */
function toBackout(pace, length) {
  const run = cleanTo(start('runbook', pace, 21), length);
  const clean = run.state.runbook.steps;
  run.choose('extend', run.state.t + 400);
  run.until('your_turn');
  run.press(wrongSquare(run), run.state.t);
  const missAt = run.state.t;
  const started = run.until('backout_started');
  const turn = run.until('your_turn');
  return { run, clean, missAt, started, turn };
}

test('back out: times, order, and half of the points saved', () => {
  for (const pace of PACES) {
    const f = factor(pace);
    const { run, clean, missAt, started, turn } = toBackout(pace, 5);
    assert.deepEqual(started, { type: 'backout_started', at: missAt + 1000 * f, length: 5, atRisk: 260 });
    assert.deepEqual(turn, { type: 'your_turn', at: started.at + 1500 * f, length: 5, kind: 'backout', special: null });
    const limit = 3800 * f; // 2800 for 5 steps, plus 1000
    assert.equal(run.state.runbook.dueAt, turn.at + limit);
    assert.equal(run.view().phase, 'backout_input');
    assert.equal(run.view().runbook.length, 5);
    run.press(clean[4], turn.at + limit - 1);
    assert.equal(run.state.runbook.dueAt, turn.at + 2 * limit - 1);
    let out;
    for (const square of [...clean].reverse().slice(1)) out = run.press(square, run.state.t);
    assert.deepEqual(out.at(-1), {
      type: 'change_failed', at: run.state.t, change: 1, saved: 130, lost: 130, failed: 1 });
    assert.equal(run.view().score, 130);
    assert.equal(run.state.runbook.bestLength, 5);
    assert.deepEqual([run.state.runbook.lostByAdding, run.state.runbook.backoutsSaved], [130, 130]);
  }
});

test('back out: half is rounded down', () => {
  // The points of the rules are all even multiples of 10, so set an odd number by hand.
  const { run } = toBackout('standard', 3);
  run.state = structuredClone(run.state);
  run.state.runbook.atRisk = 31;
  const failed = pressAll(run).at(-1);
  assert.deepEqual([failed.saved, failed.lost], [15, 16]);
});

test('back out: a wrong press or a timeout loses everything at risk', () => {
  for (const fail of [
    (run) => run.press(wrongSquare(run), run.state.t),
    (run, turn) => run.press(run.state.runbook.target[0], turn.at + 4000), // exactly at the limit
  ]) {
    const { run, turn } = toBackout('standard', 3);
    assert.deepEqual(types(fail(run, turn)), ['press_wrong']);
    const at = run.state.t + 1000;
    assert.deepEqual(run.next(), [{ type: 'change_failed', at, change: 1, saved: 0, lost: 30, failed: 1 }]);
    assert.equal(run.view().score, 0);
    assert.equal(run.state.runbook.lostByAdding, 30);
  }
});

test('the third failed change ends the run at once', () => {
  const run = start('runbook');
  run.advance(9e6);
  assert.deepEqual(run.events.slice(-2).map((e) => e.type), ['change_failed', 'run_ended']);
  const result = run.result();
  assert.equal(result.endReason, 'three_failed');
  assert.deepEqual([result.score, result.bestLength, result.runbook.changesFailed], [0, 0, 3]);
});

test('a third failure on change 6 counts as three_failed', () => {
  const run = start('runbook');
  playRunbook(run, {
    goal: () => 0, canPress: () => run.state.runbook.change <= 3,
  });
  assert.equal(run.state.runbook.change, 6);
  assert.equal(run.result().endReason, 'three_failed');
});

test('the press clock shows 4 blocks that go out one by one', () => {
  const run = start('runbook');
  const { at } = run.until('your_turn');
  const blocks = (ms) => run.view(at + ms).runbook.blocks;
  assert.deepEqual([0, 749, 750, 1499, 1500, 2250, 2999].map(blocks), [4, 4, 3, 3, 2, 1, 1]);
  assert.equal(blocks(3000), null);
});

test('View has the agreed shape', () => {
  const run = start('runbook', 'relaxed', 2);
  const view = run.view(1300);
  assert.deepEqual(Object.keys(view).sort(), ['acceptsPress', 'live', 'mode', 'pace', 'phase', 'runbook',
    'score', 'squares', 't']);
  assert.deepEqual(view.runbook, { change: 1, changes: 6, failed: 0, maxFailed: 3, length: 3, done: 0,
    kept: 0, atRisk: 0, multiplier: 1, nextPoints: null, saves: 0, special: null, last: false, blocks: null });
  assert.equal(view.live, null);
  assert.equal(view.squares.length, 12);
  assert.deepEqual(view.squares.map((s) => s.state).filter((s) => s !== 'idle'), ['lit']);
});

test('the highest score for each best length is exactly the table of the score API', () => {
  // Emergency in change 2 pays the most, and a rollback drill takes nothing away.
  LENGTHS.forEach((longest, i) => {
    const run = playRunbook(start('runbook', 'standard', 7, { 2: 'emergency', 5: 'rollback' }), {
      goal: () => longest, canPress: (length) => length <= longest });
    assert.equal(run.result().score, HIGHEST[i]);
    assert.equal(run.result().bestLength, longest);
  });
});

test('no play reaches a length sooner than the shortest time of the score API', () => {
  for (const pace of PACES) {
    LENGTHS.forEach((longest, i) => {
      for (let from = 1; from <= 6; from += 1) {
        for (const specials of [{}, { [from]: 'undocumented' }, { [from]: 'copy_paste' }]) {
          const run = playRunbook(start('runbook', pace, 7, from > 1 && from < 6 ? specials : {}), {
            goal: (change) => (change < from ? 0 : longest) });
          const reached = run.events.find((e) => e.type === 'run_clean' && e.length === longest);
          if (reached) assert.ok(reached.at >= SHORTEST_S[i] * 1000 * factor(pace), `${longest} from change ${from}: ${reached.at}`);
        }
      }
    });
  }
});

// ---- special changes ----

const NAMES = Object.keys(RUNBOOK.special).sort();

/** A run at the first turn of the player in change 2, which has this rule. */
function atSpecial(special, { pace = 'standard', seed = 7 } = {}) {
  const run = start('runbook', pace, seed, { 2: special });
  run.until('your_turn');
  pressAll(run);
  run.choose('close', run.state.t + 400);
  run.until('your_turn');
  return run;
}

/** Presses the runbook, adds a step and waits for the next turn. */
function extend(run) {
  pressAll(run);
  run.choose('extend', run.state.t + 400);
  run.events = [];
  run.until('your_turn');
}

test('special changes: two of the changes 2 to 5, two different rules, all 72 ways come up', () => {
  const ways = new Set();
  for (let seed = 1; seed <= 2000; seed += 1) {
    const { specials } = startSeed('runbook', 'standard', seed).state.runbook;
    const [changes, names] = [Object.keys(specials).map(Number), Object.values(specials)];
    assert.equal(changes.length, 2);
    changes.forEach((change) => assert.ok(change >= 2 && change <= 5));
    assert.equal(new Set(names).size, 2);
    names.forEach((name) => assert.ok(NAMES.includes(name)));
    ways.add(JSON.stringify(specials));
  }
  assert.ok(NAMES.length >= 3);
  assert.equal(ways.size, 6 * NAMES.length * (NAMES.length - 1));
});

test('a seed gives all players the same special changes and the same steps, however they play', () => {
  for (const pace of PACES) for (let seed = 1; seed <= 40; seed += 1) {
    const seen = [3, 5, 9].map((goal) => {
      const run = playRunbook(startSeed('runbook', pace, seed), { goal: () => goal });
      let special = null;
      const steps = {};
      for (const e of run.events) {
        if (e.type === 'change_started') { special = e.special; steps[e.change] = [special, e.length]; }
        const change = Object.keys(steps).length;
        if (e.type === 'step_lit' && steps[change].length < 2 + steps[change][1]) steps[change].push(e.square);
      }
      return steps;
    });
    assert.equal(Object.keys(seen[0]).length, 6);
    assert.deepEqual(seen[1], seen[0]);
    assert.deepEqual(seen[2], seen[0]);
  }
});

test('a special change says its name and gives 1200 more to read it, but only before its first run', () => {
  for (const pace of PACES) for (const special of [null, ...NAMES]) {
    const run = atSpecial(special, { pace });
    const started = run.events.findLast((e) => e.type === 'change_started');
    const played = run.events.findLast((e) => e.type === 'playback_started');
    assert.equal(started.special, special);
    assert.equal(played.at - started.at, (special ? 1800 : 600) * factor(pace));
    assert.equal(run.view().runbook.special, special);
    pressAll(run);
    const at = run.state.t + 400;
    run.choose('extend', at);
    assert.equal(run.until('playback_started').at - at, 600 * factor(pace));
    run.until('your_turn');
    pressAll(run);
    run.choose('close', run.state.t + 400);
    assert.deepEqual([run.view().phase, run.view().runbook.special], ['gap', null], 'the rule ends with its change');
  }
});

test('rollback drill: the steps go in reverse, and the back out leaves out the newest step', () => {
  const run = atSpecial('rollback');
  const { steps } = run.state.runbook;
  assert.deepEqual(run.state.runbook.target, [...steps].reverse());
  assert.equal(run.press(steps[2], run.state.t)[0].type, 'press_ok');
  assert.equal(run.press(steps[1], run.state.t)[0].type, 'press_ok');
  assert.equal(run.press(steps[0], run.state.t)[0].type, 'press_ok');
  run.choose('extend', run.state.t + 400);
  run.until('your_turn');
  assert.deepEqual(run.state.runbook.target, [...run.state.runbook.steps].reverse());
  assert.equal(run.press(steps[0], run.state.t)[0].type, 'press_wrong', 'the first step is not the first press');
  run.until('your_turn');
  assert.deepEqual(run.state.runbook.target, [...steps].reverse());
  assert.equal(pressAll(run).at(-1).saved, 15);
});

test('copy and paste: one step more at the start, every second step is the same square, and half the points', () => {
  for (let seed = 1; seed <= 60; seed += 1) {
    const run = atSpecial('copy_paste', { seed });
    assert.equal(run.state.runbook.steps.length, 4);
    while (run.state.runbook.steps.length < 9) extend(run);
    const { steps } = run.state.runbook;
    assert.equal(new Set(steps.filter((_, i) => i % 2 === 1)).size, 1, String(steps));
    steps.forEach((square, i) => assert.notEqual(square, steps[i - 1]));
  }
  const run = atSpecial('copy_paste');
  pressAll(run);
  assert.deepEqual(run.events.findLast((e) => e.type === 'run_clean').points, 40);
  assert.equal(run.view().runbook.nextPoints, 75);
});

test('not documented: each step lights up only once', () => {
  const run = atSpecial('undocumented');
  const lit = () => run.events.filter((e) => e.type === 'step_lit').map((e) => e.index);
  for (const n of [4, 5, 6]) {
    extend(run);
    assert.deepEqual(lit(), [n - 1]);
    const played = run.events.find((e) => e.type === 'playback_started');
    assert.deepEqual([played.length, played.shown], [n, 1]);
    assert.equal(run.events.find((e) => e.type === 'step_lit').ms, LIT[n - 3], 'a new step plays at its normal speed');
    assert.equal(run.state.runbook.target.length, n, 'but all steps must be pressed');
  }
  run.press(wrongSquare(run), run.state.t);
  assert.equal(run.until('backout_started').length, 5);
});

test('emergency change: double points, and a miss loses all of them with no back out', () => {
  const run = atSpecial('emergency');
  pressAll(run);
  const { atRisk, nextPoints, saves } = run.view().runbook;
  assert.deepEqual([atRisk, nextPoints, saves], [60, 160, 0]);
  run.choose('extend', run.state.t + 400);
  run.until('your_turn');
  run.press(wrongSquare(run), run.state.t);
  assert.deepEqual(run.next(), [{ type: 'change_failed', at: run.state.t, change: 2, saved: 0, lost: 60, failed: 1 }]);
});

test('always closing at once gives at most 830', () => {
  let most = 0;
  for (let seed = 1; seed <= 2000; seed += 1) most = Math.max(most, playRunbook(startSeed('runbook', 'standard', seed), { goal: () => 0 }).result().score);
  assert.equal(most, 830);
});
