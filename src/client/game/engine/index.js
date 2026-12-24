/**
 * The game engine: pure and deterministic. Time and seed come in as arguments,
 * the state is plain JSON data, and no function changes its input.
 * This is the only engine file that other code imports.
 */
import { ENGINE_VERSION, MODES, PACE_FACTOR, SQUARES } from './config.js';
import * as runbookMode from './runbook.js';
import * as liveQueueMode from './live-queue.js';

export { ENGINE_VERSION };

const MAX_SEED = 2147483646;
const RULES = { runbook: runbookMode, live_queue: liveQueueMode };

/** @returns {object} the state at time 0. The events of time 0 come with the first call after it. */
export function createRun({ mode, pace, seed } = {}) {
  if (!MODES.includes(mode)) throw new TypeError(`Unknown mode: ${mode}`);
  if (!Object.keys(PACE_FACTOR).includes(pace)) throw new TypeError(`Unknown pace: ${pace}`);
  if (!Number.isInteger(seed) || seed < 1 || seed > MAX_SEED) {
    throw new TypeError(`The seed must be a whole number from 1 to ${MAX_SEED}`);
  }
  return {
    mode,
    pace,
    seed,
    rng: seed,
    t: 0,
    endReason: null,
    runbook: mode === 'runbook' ? runbookMode.create(pace, seed) : null,
    live: mode === 'live_queue' ? liveQueueMode.create(pace, seed) : null,
  };
}

/** A copy of plain JSON data. */
function copy(value) {
  if (Array.isArray(value)) return value.map(copy);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, copy(item)]));
}

/** Whole milliseconds, never before the last time seen. */
function playTime(state, t) {
  return Number.isFinite(t) ? Math.max(state.t, Math.floor(t)) : state.t;
}

/** Does everything due at or before `t`, then `act`, if the run is still on. */
function step(state, t, act) {
  if (state.endReason !== null) return { state, events: [] };
  const rules = RULES[state.mode];
  const to = playTime(state, t);
  const isDue = (s) => {
    const at = rules.nextDueAt(s);
    return at !== null && at <= to;
  };
  if (!act && !isDue(state)) {
    return { state: to === state.t ? state : { ...state, t: to }, events: [] };
  }
  const next = copy(state);
  const events = [];
  const emit = (type, at, fields) => events.push({ type, at, ...fields });
  while (next.endReason === null && isDue(next)) rules.runDue(next, emit);
  if (next.endReason === null) {
    next.t = to;
    if (act) act(rules, next, to, emit);
  }
  return { state: next, events };
}

export function advance(state, t) {
  return step(state, t, null);
}

export function press(state, square, t) {
  if (!Number.isInteger(square) || square < 0 || square >= SQUARES) return advance(state, t);
  return step(state, t, (rules, next, at, emit) => rules.press(next, square, at, emit));
}

/** @param {'close' | 'extend'} choice */
export function choose(state, choice, t) {
  return step(state, t, (rules, next, at, emit) => rules.choose(next, choice, at, emit));
}

const idleSquare = () => ({ state: 'idle', pressesLeft: 0, pressesTotal: 0, blocks: null });
const blocksLeft = (left, limit) => Math.ceil((4 * left) / limit);

/** The play time of the next thing that happens by itself. Null after the end and while a choice is open. */
export function nextDueAt(state) {
  return state.endReason === null ? RULES[state.mode].nextDueAt(state) : null;
}

/** What the screen shows at `t`. Reading it does not move the run on. */
export function view(state, t) {
  const now = advance(state, t).state;
  const rules = RULES[now.mode];
  return {
    mode: now.mode,
    pace: now.pace,
    t: now.t,
    score: rules.score(now),
    ...rules.view(now, idleSquare, blocksLeft),
  };
}

/** @returns {object | null} null while the run is on */
export function result(state) {
  if (state.endReason === null) return null;
  const rules = RULES[state.mode];
  return {
    engineVersion: ENGINE_VERSION,
    mode: state.mode,
    pace: state.pace,
    seed: state.seed,
    score: rules.score(state),
    endReason: state.endReason,
    durationMs: state.t,
    ...rules.result(state),
  };
}
