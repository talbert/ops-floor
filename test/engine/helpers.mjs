// Shared by the engine tests: a small driver and the simulated players.
import * as engine from '../../src/client/game/engine/index.js';
import * as runbookMode from '../../src/client/game/engine/runbook.js';
import * as liveQueueMode from '../../src/client/game/engine/live-queue.js';
import { nextRandom } from '../../src/client/game/engine/rng.js';
import { SQUARES } from '../../src/client/game/squares.js';

export const PACES = ['standard', 'relaxed'];
export const MODES = ['runbook', 'live_queue'];
export const factor = (pace) => (pace === 'relaxed' ? 1.5 : 1);

/** Holds a state and collects every event and every action. */
export function start(mode, pace = 'standard', seed = 1) {
  const run = {
    state: engine.createRun({ mode, pace, seed }),
    events: [],
    actions: [],
    take(out) {
      run.state = out.state;
      run.events.push(...out.events);
      return out.events;
    },
    advance: (t) => run.take(engine.advance(run.state, t)),
    press(square, t) {
      run.actions.push({ do: 'press', value: square, t });
      return run.take(engine.press(run.state, square, t));
    },
    choose(choice, t) {
      run.actions.push({ do: 'choose', value: choice, t });
      return run.take(engine.choose(run.state, choice, t));
    },
    view: (t = run.state.t) => engine.view(run.state, t),
    result: () => engine.result(run.state),
    /** Goes to the next due thing. */
    next() {
      const rules = mode === 'runbook' ? runbookMode : liveQueueMode;
      return run.advance(rules.nextDueAt(run.state));
    },
    /** Goes on until an event of this type and returns that event. */
    until(type) {
      for (let i = 0; i < 100000; i += 1) {
        const found = run.next().find((event) => event.type === type);
        if (found) return found;
      }
      throw new Error(`No ${type}`);
    },
    over: () => run.state.endReason !== null,
  };
  return run;
}

/** The same run with these special changes or hours in place of those of the seed: { change or hour: name }. */
export function withSpecials(run, specials) {
  const mode = run.state.runbook ? 'runbook' : 'live';
  run.state = { ...run.state, [mode]: { ...run.state[mode], specials } };
  return run;
}

export function dice(seed) {
  let state = seed;
  return (length) => {
    const drawn = nextRandom(state);
    state = drawn.state;
    return Math.floor(drawn.value * length);
  };
}

/** Presses the current runbook, or the back out, without a miss. `wait` is ms per press. */
export function pressAll(run, wait = 0) {
  let out = [];
  const { target } = run.state.runbook;
  for (const square of target) out = run.press(square, run.state.t + wait);
  return out;
}

export const wrongSquare = (run) => {
  const { target, done } = run.state.runbook;
  return (target[done] + 1) % 12;
};

/** Plays Runbook. `goal(change)` is the length to stop at; `canPress(length)` says if the memory holds. */
export function playRunbook(run, { goal, canPress = () => true, wait = 0 }) {
  while (!run.over()) {
    const { phase, steps, target, change } = run.state.runbook;
    if (phase === 'input' || phase === 'backout_input') {
      if (canPress(target.length, phase)) pressAll(run, wait);
      else run.press(wrongSquare(run), run.state.t + wait);
    } else if (phase === 'choice') {
      run.choose(steps.length < goal(change) ? 'extend' : 'close', run.state.t + 400);
    } else run.next();
  }
  return run;
}

/** Closes every ticket the moment it opens and never presses a HOLD. */
export function playPerfectQueue(run) {
  while (!run.over()) {
    for (const event of run.next()) {
      if (event.type === 'ticket_opened') {
        for (let i = 0; i < event.presses; i += 1) run.press(event.square, event.at);
      }
    }
  }
  return run;
}

/** One press each `beat` ms on the ticket that runs out first, seen after `seeMs`. */
export function playCarefulQueue(run, { beat, seeMs }) {
  for (let t = beat; !run.over(); t += beat) {
    run.advance(t);
    const target = run.state.live.tickets
      .filter((k) => k.kind !== 'hold' && k.closesAt - k.limitMs + seeMs <= t)
      .sort((a, b) => a.closesAt - b.closesAt)[0];
    if (target) run.press(target.square, t);
  }
  return run;
}

/** Any square and any choice, one each `beat` ms. Works in both modes. */
export function playRandom(run, { beat, seed }) {
  const roll = dice(seed);
  for (let t = beat; !run.over(); t += beat) {
    run.press(roll(12), t);
    if (run.state.runbook) run.choose(roll(2) ? 'extend' : 'close', t);
  }
  return run;
}

/** A mix of good and bad play, so that a script touches most rules. */
export function playMixed(run, seed) {
  const roll = dice(seed + 77);
  if (run.state.runbook) {
    return playRunbook(run, {
      goal: () => 3 + roll(9), canPress: () => roll(5) > 0, wait: 137 + roll(200),
    });
  }
  // Every third seed leaves problems alone, so that they become majors.
  const skipped = seed % 3 === 0 ? 'problem' : null;
  for (let t = 211; !run.over(); t += 150 + roll(180)) {
    run.advance(t);
    const { tickets } = run.state.live;
    if (roll(25) === 0) run.press(roll(12), t);
    else {
      const target = tickets.filter((k) => k.kind !== skipped && (k.kind !== 'hold' || roll(60) === 0))[0];
      if (target) run.press(target.square, t);
    }
  }
  return run;
}

/** Plays recorded actions again, with `advance` calls every `gap()` ms in between. */
export function replay({ mode, pace, seed, actions, end, gap }) {
  const run = start(mode, pace, seed);
  let t = 0;
  const walkTo = (to) => {
    while (gap && t + 1 < to) {
      t = Math.min(to, t + gap());
      if (t < to) run.advance(t);
    }
    t = to;
  };
  for (const action of actions) {
    walkTo(action.t);
    run[action.do](action.value, action.t);
  }
  walkTo(end);
  run.advance(end);
  return run;
}

/** The facts of an engine result, as the Shift page sends them. */
export function toFacts({ runbook, live }) {
  return {
    changes_closed: runbook?.changesClosed ?? 0,
    changes_failed: runbook?.changesFailed ?? 0,
    lost_by_adding: runbook?.lostByAdding ?? 0,
    backouts_saved: runbook?.backoutsSaved ?? 0,
    tickets_closed: live?.closed ?? 0,
    tickets_lapsed: live?.lapsed ?? 0,
    holds_pressed: live?.holdsPressed ?? 0,
    problems_fixed: live?.problemsFixed ?? 0,
    problems_escalated: live?.problemsEscalated ?? 0,
    best_streak: live?.bestStreak ?? 0,
    worst_service: live && live.worstSquare !== null ? SQUARES[live.worstSquare].code : '',
  };
}

export function deepFreeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}
