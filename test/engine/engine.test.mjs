import test from 'node:test';
import assert from 'node:assert/strict';
import * as engine from '../../src/client/game/engine/index.js';
import { nextRandom } from '../../src/client/game/engine/rng.js';
import {
  MODES, PACES, start, dice, playMixed, playRunbook, playCarefulQueue, playRandom, replay, deepFreeze,
} from './helpers.mjs';

const each = (fn) => MODES.forEach((mode) => PACES.forEach((pace) => fn(mode, pace)));

test('mulberry32 gives the agreed first values for seed 1', () => {
  const values = [];
  let state = 1;
  for (let i = 0; i < 3; i += 1) {
    const drawn = nextRandom(state);
    values.push(drawn.value);
    state = drawn.state;
  }
  assert.deepEqual(values, [0.6270739405881613, 0.002735721180215478, 0.5274470399599522]);
});

test('createRun refuses a bad mode, pace or seed', () => {
  const good = { mode: 'runbook', pace: 'standard', seed: 1 };
  for (const bad of [
    { mode: 'other' }, { mode: undefined }, { pace: 'fast' }, { pace: 'toString' },
    { seed: 0 }, { seed: 2147483647 }, { seed: 1.5 }, { seed: '1' }, { seed: undefined },
  ]) assert.throws(() => engine.createRun({ ...good, ...bad }), TypeError);
  assert.throws(() => engine.createRun(), TypeError);
  engine.createRun({ ...good, seed: 2147483646 });
});

test('step size makes no difference: both modes, both paces, 50 seeds', () => {
  const seen = new Set();
  each((mode, pace) => {
    for (let seed = 1; seed <= 50; seed += 1) {
      const played = playMixed(start(mode, pace, seed), seed);
      played.events.forEach((event) => seen.add(event.type));
      const script = { mode, pace, seed, actions: played.actions, end: played.state.t + 5000 };
      const roll = dice(seed);
      for (const gap of [null, () => 16, () => 1 + roll(3000)]) {
        const again = replay({ ...script, gap });
        assert.deepEqual(again.events, played.events);
        assert.deepEqual(again.state, played.state);
        assert.deepEqual(again.result(), played.result());
      }
    }
  });
  // The scripts must reach every kind of event, or the test proves little.
  assert.deepEqual([...seen].sort(), [
    'backout_started', 'change_closed', 'change_failed', 'change_started', 'choice_open',
    'empty_pressed', 'hold_cleared', 'hold_pressed', 'hour_clean', 'hour_started',
    'playback_started', 'press_ok', 'press_wrong', 'problem_escalated', 'quiet_ended',
    'quiet_started', 'run_clean', 'run_ended', 'step_lit', 'step_unlit', 'ticket_closed',
    'ticket_hit', 'ticket_lapsed', 'ticket_opened', 'your_turn',
  ]);
});

test('one advance of a whole shift equals 16 ms steps', () => {
  PACES.forEach((pace) => {
    const once = start('live_queue', pace, 9);
    once.advance(180000);
    const small = start('live_queue', pace, 9);
    for (let t = 0; t <= 180000; t += 16) small.advance(t);
    assert.deepEqual(once.events, small.events);
    assert.deepEqual(once.state, small.state);
  });
});

test('no function changes its input, and the state is plain JSON', () => {
  each((mode, pace) => {
    const { actions, state: end } = playMixed(start(mode, pace, 5), 5);
    let state = deepFreeze(engine.createRun({ mode, pace, seed: 5 }));
    for (const action of actions) {
      const before = JSON.stringify(state);
      engine.view(state, action.t);
      engine.result(state);
      engine.advance(state, action.t);
      const out = engine[action.do](state, action.value, action.t);
      assert.equal(JSON.stringify(state), before);
      assert.deepEqual(JSON.parse(JSON.stringify(out.state)), out.state);
      state = deepFreeze(out.state);
    }
    assert.deepEqual(engine.advance(state, end.t).state, end);
  });
});

test('same seed and input give the same run; another seed gives another run', () => {
  each((mode, pace) => {
    const a = playMixed(start(mode, pace, 12), 3);
    const b = playMixed(start(mode, pace, 12), 3);
    const c = playMixed(start(mode, pace, 13), 3);
    assert.deepEqual(a.events, b.events);
    assert.deepEqual(a.result(), b.result());
    assert.notDeepEqual(a.events, c.events);
  });
});

test('events are in time order and run_ended is the last', () => {
  each((mode, pace) => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const { events, state } = playMixed(start(mode, pace, seed), seed);
      events.reduce((before, event) => {
        assert.ok(event.at >= before.at);
        return event;
      });
      assert.equal(events.findIndex((event) => event.type === 'run_ended'), events.length - 1);
      assert.equal(events.at(-1).at, state.t);
      // The end of a shift with a loss in hour 8 has no other event of its own.
      if (state.endReason !== 'shift_complete') assert.equal(events.at(-1).at, events.at(-2).at);
    }
  });
});

test('pause: play time that stands still changes nothing, and lower times count as the last', () => {
  each((mode, pace) => {
    const run = start(mode, pace, 4);
    run.advance(4321);
    const { state } = run;
    for (const t of [4321, 4000, 0, -5, NaN]) {
      const out = engine.advance(state, t);
      assert.equal(out.state, state);
      assert.deepEqual(out.events, []);
      assert.equal(engine.view(state, t).t, 4321);
    }
    // A press sent with an old time counts at the last time seen.
    const old = engine.press(state, 0, 100);
    assert.equal(old.state.t, 4321);
    old.events.forEach((event) => assert.equal(event.at, 4321));
  });
});

test('a press with a fraction of a millisecond is taken as whole milliseconds', () => {
  const run = start('live_queue');
  run.press(3, 500.9);
  assert.equal(run.state.t, 500);
});

test('squares that do not exist are ignored, but time still moves', () => {
  each((mode, pace) => {
    for (const square of [-1, 12, 1.5, '3', null, undefined, NaN]) {
      const state = engine.createRun({ mode, pace, seed: 2 });
      assert.deepEqual(engine.press(state, square, 5000), engine.advance(state, 5000));
    }
  });
});

test('after the end nothing happens, and result is null before it', () => {
  each((mode, pace) => {
    const run = start(mode, pace, 6);
    assert.equal(run.result(), null);
    playMixed(run, 6);
    const { state } = run;
    for (const out of [
      engine.advance(state, 9e9), engine.press(state, 1, 9e9), engine.choose(state, 'close', 9e9),
    ]) assert.deepEqual(out, { state, events: [] });
    const view = run.view(9e9);
    assert.equal(view.phase, 'ended');
    assert.equal(view.acceptsPress, false);
    assert.equal(view.score, run.result().score);
  });
});

test('Result has the agreed shape', () => {
  const shared = ['engineVersion', 'mode', 'pace', 'seed', 'score', 'endReason', 'durationMs',
    'bestLength', 'hoursFinished', 'budgetLeft', 'runbook', 'live'].sort();
  const runbook = playMixed(start('runbook', 'relaxed', 8), 8).result();
  assert.deepEqual(Object.keys(runbook).sort(), shared);
  assert.deepEqual(Object.keys(runbook.runbook).sort(),
    ['backoutsSaved', 'changesClosed', 'changesFailed', 'lostByAdding']);
  assert.equal(runbook.live, null);
  assert.deepEqual([runbook.engineVersion, runbook.mode, runbook.pace, runbook.seed],
    [1, 'runbook', 'relaxed', 8]);
  const live = playMixed(start('live_queue', 'standard', 8), 8).result();
  assert.deepEqual(Object.keys(live).sort(), shared);
  assert.deepEqual(Object.keys(live.live).sort(), ['bestStreak', 'closed', 'holdsPressed', 'lapsed',
    'problemsEscalated', 'problemsFixed', 'worstSquare']);
  assert.equal(live.runbook, null);
});

const mean = (list) => list.reduce((sum, item) => sum + item, 0) / list.length;

test('a careful player lasts much longer than a random one', (t) => {
  PACES.forEach((pace) => {
    const seeds = Array.from({ length: 200 }, (_, i) => i + 1);
    const summary = (runs) => ({
      ms: Math.round(mean(runs.map((run) => run.result().durationMs))),
      score: Math.round(mean(runs.map((run) => run.result().score))),
    });
    // Holds 7 steps, stops there, and presses twice a second.
    const steady = summary(seeds.map((seed) => playRunbook(start('runbook', pace, seed),
      { goal: () => 7, canPress: (length) => length <= 7, wait: 500 })));
    const wild = summary(seeds.map((seed) => playRandom(start('runbook', pace, seed),
      { beat: 500, seed: seed + 1000 })));
    assert.ok(steady.ms > 5 * wild.ms, `${steady.ms} against ${wild.ms}`);
    assert.ok(steady.score > 10 * wild.score + 100);

    const careful = summary(seeds.map((seed) => playCarefulQueue(start('live_queue', pace, seed),
      { beat: 300, seeMs: 350 })));
    const random = summary(seeds.map((seed) => playRandom(start('live_queue', pace, seed),
      { beat: 300, seed: seed + 1000 })));
    assert.ok(careful.ms > 4 * random.ms, `${careful.ms} against ${random.ms}`);
    assert.ok(careful.score > 10 * random.score);
    t.diagnostic(`${pace}: runbook ${JSON.stringify({ steady, wild })}`);
    t.diagnostic(`${pace}: live queue ${JSON.stringify({ careful, random })}`);
  });
});
