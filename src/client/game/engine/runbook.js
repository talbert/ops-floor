/**
 * Mode 1, Runbook. Functions here change the state they are given:
 * index.js always hands them its own copy.
 */
import {
  RUNBOOK, SQUARES, paced, litMs, gapMs, pressMs, backoutPressMs, runMultiplier, payMultiplier, runPoints, startLength,
  isLastChange, changeRule,
} from './config.js';
import { drawIndex, streamOf } from './rng.js';

/** Which changes are special, from the seed alone: { change: name }. */
function drawSpecials(seed) {
  const dice = streamOf(seed, 0);
  const take = (list) => list.splice(drawIndex(dice, list.length), 1)[0];
  const [changes, names] = [RUNBOOK.specialFrom.slice(), Object.keys(RUNBOOK.special)];
  const specials = {};
  for (let i = 0; i < RUNBOOK.specialCount; i += 1) specials[take(changes)] = take(names);
  return specials;
}

export function create(pace, seed) {
  return {
    phase: 'lead',
    dueAt: 0, // when the phase ends by itself; null while waiting for a choice
    change: 0, // 0 until the first change starts, at time 0
    specials: drawSpecials(seed),
    special: null, // the rule of this change
    failed: 0,
    closed: 0,
    kept: 0,
    atRisk: 0,
    cleanRuns: 0, // in this change
    steps: [],
    target: [], // what must be pressed now: the steps, or the back out
    done: 0,
    playIndex: 0,
    lit: false,
    backout: false,
    wrong: null,
    right: null,
    choiceFrom: null,
    bestLength: 0,
    lostByAdding: 0,
    backoutsSaved: 0,
  };
}

export function nextDueAt(s) {
  return s.runbook.dueAt;
}

/** The rule of the special change that is on. */
const ruleOf = (r) => changeRule(r.special);
const specialOf = (r, change) => r.specials[change] || null;

/** One step, never the same square as the step before it. */
function addStep(s) {
  const { steps } = s.runbook;
  const { sameEvery } = ruleOf(s.runbook);
  if (sameEvery && steps.length > sameEvery && (steps.length + 1) % sameEvery === 0) {
    steps.push(steps[steps.length - sameEvery]);
    return;
  }
  if (steps.length === 0) {
    steps.push(drawIndex(s, SQUARES));
    return;
  }
  const pick = drawIndex(s, SQUARES - 1);
  steps.push(pick >= steps[steps.length - 1] ? pick + 1 : pick);
}

function enter(r, phase, dueAt) {
  r.phase = phase;
  r.dueAt = dueAt;
}

function startLead(s, at) {
  const r = s.runbook;
  const { reverse, newestOnly } = ruleOf(r);
  const isFirst = r.cleanRuns === 0;
  r.target = reverse ? r.steps.slice().reverse() : r.steps.slice();
  r.done = 0;
  r.playIndex = newestOnly && !isFirst ? r.steps.length - 1 : 0;
  r.lit = false;
  r.backout = false;
  enter(r, 'lead', at + paced(s.pace, RUNBOOK.leadMs + (r.special && isFirst ? RUNBOOK.breathMs : 0)));
}

function startChange(s, at, emit) {
  const r = s.runbook;
  r.change += 1;
  r.steps = [];
  r.special = specialOf(r, r.change);
  // Each change has its own draws, so all players of a seed see the same steps, however far they went before.
  s.rng = streamOf(s.seed, r.change).rng;
  const length = startLength(r.change, r.special);
  while (r.steps.length < length) addStep(s);
  emit('change_started', at, { change: r.change, length, last: isLastChange(r.change), special: r.special });
  startLead(s, at);
}

/** An older step of this change, which the player has already repeated once. */
const isKnown = (r) => r.cleanRuns > 0 && r.playIndex < r.steps.length - 1;

function lightStep(s, at, emit) {
  const r = s.runbook;
  const length = r.steps.length;
  const slow = litMs(s.pace, length);
  const ms = isKnown(r) ? Math.min(slow, paced(s.pace, RUNBOOK.known.litMs)) : slow;
  r.lit = true;
  enter(r, 'playback', at + ms);
  emit('step_lit', at, { square: r.steps[r.playIndex], index: r.playIndex, length, ms });
}

function pressLimit(s) {
  const r = s.runbook;
  return (r.backout ? backoutPressMs : pressMs)(s.pace, r.target.length);
}

function openInput(s, at, emit) {
  const r = s.runbook;
  enter(r, r.backout ? 'backout_input' : 'input', at + pressLimit(s));
  emit('your_turn', at, { length: r.target.length, kind: r.backout ? 'backout' : 'forward', special: r.special });
}

function endRun(s, at, endReason, emit) {
  enter(s.runbook, 'ended', null);
  s.endReason = endReason;
  s.t = at;
  emit('run_ended', at, { endReason, score: s.runbook.kept });
}

function afterChange(s, at, emit) {
  const r = s.runbook;
  r.atRisk = 0;
  r.cleanRuns = 0;
  r.special = null;
  r.wrong = null;
  r.right = null;
  if (r.failed >= RUNBOOK.maxFailed) endRun(s, at, 'three_failed', emit);
  else if (r.change >= RUNBOOK.changes) endRun(s, at, 'all_changes_used', emit);
  else enter(r, 'gap', at + paced(s.pace, RUNBOOK.betweenChangesMs));
}

function closeChange(s, at, auto, emit) {
  const r = s.runbook;
  const gained = r.atRisk;
  r.kept += gained;
  r.closed += 1;
  emit('change_closed', at, { change: r.change, gained, kept: r.kept, auto });
  afterChange(s, at, emit);
}

function failChange(s, at, saved, emit) {
  const r = s.runbook;
  const lost = r.atRisk - saved;
  r.kept += saved;
  r.failed += 1;
  r.lostByAdding += lost;
  r.backoutsSaved += saved;
  emit('change_failed', at, { change: r.change, saved, lost, failed: r.failed });
  afterChange(s, at, emit);
}

function miss(s, at, square, emit) {
  const r = s.runbook;
  r.wrong = square;
  r.right = r.target[r.done];
  enter(r, 'reveal', at + paced(s.pace, RUNBOOK.revealMs));
  emit('press_wrong', at, {
    square, correct: r.right, cause: square === null ? 'timeout' : 'wrong',
  });
}

function endReveal(s, at, emit) {
  const r = s.runbook;
  // Points are only at risk after a clean run, so a shorter clean runbook exists.
  if (r.backout || r.atRisk === 0 || ruleOf(r).noBackOut) {
    failChange(s, at, 0, emit);
    return;
  }
  r.wrong = null;
  r.right = null;
  r.backout = true;
  r.target = r.steps.slice(0, -1).reverse();
  r.done = 0;
  enter(r, 'backout_lead', at + paced(s.pace, RUNBOOK.backoutLeadMs));
  emit('backout_started', at, { length: r.target.length, atRisk: r.atRisk });
}

/** Does the one thing that is due now. */
export function runDue(s, emit) {
  const r = s.runbook;
  const at = r.dueAt;
  switch (r.phase) {
    case 'lead':
      if (r.change === 0) {
        startChange(s, at, emit);
      } else {
        emit('playback_started', at, { length: r.steps.length, shown: r.steps.length - r.playIndex, special: r.special });
        lightStep(s, at, emit);
      }
      break;
    case 'playback':
      if (r.lit) {
        r.lit = false;
        r.dueAt = at + (isKnown(r) ? paced(s.pace, RUNBOOK.known.gapMs) : gapMs(s.pace, r.steps.length));
        emit('step_unlit', at, { square: r.steps[r.playIndex], index: r.playIndex });
        r.playIndex += 1;
      } else if (r.playIndex < r.steps.length) {
        lightStep(s, at, emit);
      } else {
        enter(r, 'ready', at + paced(s.pace, RUNBOOK.readyMs));
      }
      break;
    case 'ready':
    case 'backout_lead':
      openInput(s, at, emit);
      break;
    case 'input':
    case 'backout_input':
      miss(s, at, null, emit);
      break;
    case 'reveal':
      endReveal(s, at, emit);
      break;
    case 'gap':
      startChange(s, at, emit);
      break;
    default:
      throw new Error(`Nothing can be due in phase ${r.phase}`);
  }
}

function acceptsPress(r) {
  return r.phase === 'input' || r.phase === 'backout_input';
}

export function press(s, square, at, emit) {
  const r = s.runbook;
  if (!acceptsPress(r)) return;
  if (square !== r.target[r.done]) {
    miss(s, at, square, emit);
    return;
  }
  const length = r.target.length;
  emit('press_ok', at, { square, index: r.done, length });
  r.done += 1;
  if (r.done < length) {
    r.dueAt = at + pressLimit(s);
    return;
  }
  if (r.backout) {
    failChange(s, at, Math.floor(r.atRisk * RUNBOOK.backoutShare), emit);
    return;
  }
  const points = runPoints(length, r.change, r.special);
  const multiplier = runMultiplier(length);
  r.atRisk += points;
  r.cleanRuns += 1;
  r.bestLength = Math.max(r.bestLength, length);
  emit('run_clean', at, { length, points, atRisk: r.atRisk, multiplier });
  if (length >= RUNBOOK.maxLength) {
    closeChange(s, at, true, emit);
    return;
  }
  enter(r, 'choice', null);
  r.choiceFrom = at + RUNBOOK.fixedChoiceGuardMs;
  emit('choice_open', at, {
    atRisk: r.atRisk, nextLength: length + 1, nextPoints: runPoints(length + 1, r.change, r.special),
  });
}

export function choose(s, choice, at, emit) {
  const r = s.runbook;
  if (r.phase !== 'choice' || at < r.choiceFrom) return;
  if (choice === 'close') {
    closeChange(s, at, false, emit);
  } else if (choice === 'extend') {
    addStep(s);
    startLead(s, at);
  }
}

export function score(s) {
  return s.runbook.kept;
}

/** From a miss to the start of the next change. This change can have no clean run any more. */
const LOST_PHASES = ['reveal', 'backout_lead', 'backout_input', 'gap'];

/** What the next run that can be clean pays, in times. After the last change there is none, so the number stays. */
function nextMultiplier(r) {
  if (LOST_PHASES.includes(r.phase) && !isLastChange(r.change)) {
    const next = r.change + 1;
    const special = specialOf(r, next);
    return payMultiplier(startLength(next, special), next, special);
  }
  return payMultiplier(r.steps.length + (r.phase === 'choice' ? 1 : 0), r.change, r.special);
}

export function view(s, idleSquare, blocksLeft) {
  const r = s.runbook;
  const squares = [...Array(SQUARES)].map(() => idleSquare());
  if (r.phase === 'playback' && r.lit) squares[r.steps[r.playIndex]].state = 'lit';
  if (r.phase === 'reveal') {
    squares[r.right].state = 'right';
    if (r.wrong !== null) squares[r.wrong].state = 'wrong';
  }
  const open = acceptsPress(r);
  return {
    phase: r.phase,
    acceptsPress: open,
    squares,
    runbook: {
      change: r.change,
      changes: RUNBOOK.changes,
      failed: r.failed,
      maxFailed: RUNBOOK.maxFailed,
      length: r.target.length,
      done: r.done,
      kept: r.kept,
      atRisk: r.atRisk,
      multiplier: nextMultiplier(r),
      nextPoints: r.phase === 'choice' ? runPoints(r.steps.length + 1, r.change, r.special) : null,
      saves: ruleOf(r).noBackOut ? 0 : Math.floor(r.atRisk * RUNBOOK.backoutShare), // what a good back out keeps
      special: r.special,
      last: isLastChange(r.change),
      blocks: open ? blocksLeft(r.dueAt - s.t, pressLimit(s)) : null,
    },
    live: null,
  };
}

export function result(s) {
  const r = s.runbook;
  return {
    bestLength: r.bestLength,
    hoursFinished: 0,
    budgetLeft: 0,
    runbook: {
      changesClosed: r.closed,
      changesFailed: r.failed,
      lostByAdding: r.lostByAdding,
      backoutsSaved: r.backoutsSaved,
    },
    live: null,
  };
}
