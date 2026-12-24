// All text the player can read, and the small rules that choose it.
import { SQUARES } from './squares.js';

/** @param {number} n */
export function num(n) {
  return Number(n).toLocaleString('en-US');
}

/** @param {number} n @param {string} one @param {string} [many] */
export function count(n, one, many = `${one}s`) {
  return `${num(n)} ${n === 1 ? one : many}`;
}

/** @param {number} square */
export function squareName(square) {
  return SQUARES[square].name;
}

export const TEXT = {
  title: 'Ops Floor',
  choose: 'Choose a mode and a pace, then press Start.',
  starting: 'Starting.',
  practice: 'Practice run. The score will not be saved.',
  practiceMark: 'practice',
  modeLegend: 'Mode',
  paceLegend: 'Pace',
  modes: {
    runbook: { name: 'Runbook', note: 'Memory. 6 changes.' },
    live_queue: { name: 'Live Queue', note: 'Speed. 8 hours in 2 minutes.' },
  },
  paces: {
    standard: { name: 'Standard', note: '' },
    relaxed: { name: 'Relaxed', note: 'All times are half as long again.' },
  },
  rules: {
    runbook: 'Watch the steps. Repeat them in order. Then close the change to keep your points, or add a step to earn more. A wrong press fails the change. Then back out to save half: leave out the newest step and press the others, last one first.',
    live_queue: 'Press each ticket once for each dot, before its time runs out. Leave HOLD squares alone. You have 5 marks of error budget. At zero, the shift ends.',
  },
  start: 'Start',
  board: 'Services',
  pause: 'Pause',
  soundOn: 'Sound: on',
  soundOff: 'Sound: off',
  time: 'Time',
  late: 'LATE',
  quiet: 'QUIET',
  closeChange: 'Close the change (1)',
  addStep: 'Add a step (2)',
  paused: 'Paused.',
  resume: 'Resume',
  leave: 'Leave run',
  leaveNote: 'The score is not saved.',
  resuming: 'The clock starts in 3 seconds.',
  saving: 'Saving the score.',
  saved: 'Score saved.',
  savedBest: 'Score saved. Your best so far.',
  notSaved: 'The score was not saved.',
  saveAgain: 'Save again',
  playAgain: 'Play again',
  changeMode: 'Change mode',
  score: 'Score',
  best: 'Your best',
  rank: 'Rank',
  noBest: 'No saved score yet',
  rankLater: 'Shown when the score is saved',
  engineFault: 'The game stopped because of a fault. Press Start to try again.',
};

/** The word on a square, by state or mark. */
export const STATE_WORD = {
  idle: '',
  lit: '',
  flash: '',
  right: 'THIS ONE',
  wrong: 'WRONG',
  missed: 'MISSED',
  incident: 'INCIDENT',
  major: 'MAJOR',
  hold: 'HOLD',
  problem: 'PROBLEM',
};

const STATE_LABEL = {
  idle: 'idle',
  flash: 'idle',
  lit: 'lit',
  right: 'this one',
  wrong: 'wrong',
  missed: 'missed',
  incident: 'incident',
  major: 'major',
  hold: 'hold, do not press',
  problem: 'problem',
};

/** The accessible name of a square. @param {number} square @param {string} state @param {number} left */
export function squareLabel(square, state, left) {
  const base = `${squareName(square)}, ${STATE_LABEL[state]}`;
  return left > 0 ? `${base}, ${count(left, 'press', 'presses')} left` : base;
}

/** @param {string} mode @param {string} pace */
export function runLabel(mode, pace) {
  return `${TEXT.modes[mode].name}, ${TEXT.paces[pace].name}`;
}

/** Top bar of Runbook: [label, value]. @param {any} r View.runbook */
export function runbookStats(r) {
  return [
    ['Change', `${r.change} of ${r.changes}`],
    ['Failed', `${r.failed} of ${r.maxFailed}`],
    ['Steps', `${r.done} of ${r.length}`],
    ['At risk', num(r.atRisk)],
    ['Kept', num(r.kept)],
    ['Next', `x${r.multiplier}`],
  ];
}

/** Top bar of Live Queue. @param {any} l View.live @param {number} score */
export function liveStats(l, score) {
  return [
    ['Hour', `${l.hour} of ${l.hours}`],
    ['Error budget', `${l.budget} of ${l.maxBudget}`],
    ['Streak', num(l.streak)],
    ['', `x${l.multiplier}`],
    ['Score', num(score)],
  ];
}

/** @param {number} atRisk */
export const keepNote = (atRisk) => `Keep ${num(atRisk)}.`;
/** @param {number} points */
export const nextNote = (points) => `Next clean run: ${num(points)}.`;

const NEW_KIND = {
  hold: 'New: HOLD is planned maintenance. Do not press.',
  major: 'New: a MAJOR needs 3 presses.',
  problem: 'New: fix a PROBLEM to quiet the queue.',
};

/** The back out covers the last clean runbook, so the newest step is not in it. @param {number} length */
const backoutHow = (length) => `Leave out the newest step. Press the other ${length}, last one first.`;

/** What to do now, worked out from the view. For the moment after a pause. @param {any} view */
export function nowStatus(view) {
  const r = view.runbook;
  if (!r) return '';
  switch (view.phase) {
    case 'input':
      return `Your turn. ${r.done} of ${count(r.length, 'step')} done.`;
    case 'backout_lead':
    case 'backout_input':
      return `Back out. ${backoutHow(r.length)} ${r.done} done.`;
    case 'choice':
      return `Clean run. Close the change to keep ${num(r.atRisk)}, or add a step.`;
    default:
      return 'Watch the steps.';
  }
}

/** Importance in the status line. A higher number wins. */
export const RANK = { rest: 1, hour: 2, ticket: 3, loss: 4, notice: 5 };

/** @param {any} e @param {any[]} all @returns {{ text: string, rank: number } | null} */
function statusForOne(e, all) {
  const say = (/** @type {number} */ rank, /** @type {string} */ text) => ({ rank, text });
  switch (e.type) {
    case 'change_started':
      return say(RANK.rest, `Change ${e.change} of 6.`);
    case 'playback_started':
      return say(RANK.rest, `Watch. ${count(e.length, 'step')}.`);
    case 'your_turn':
      return say(RANK.rest, e.kind === 'backout'
        ? `Back out now. ${backoutHow(e.length)}`
        : `Your turn. Repeat ${count(e.length, 'step')}.`);
    case 'choice_open':
      return say(RANK.rest, `Clean run. Close the change to keep ${num(e.atRisk)}, or add a step.`);
    case 'press_wrong':
      return say(RANK.loss, `${e.cause === 'timeout' ? 'Time ran out.' : 'Wrong.'} It was ${squareName(e.correct)}.`);
    case 'backout_started':
      return say(RANK.loss, `Back out to save ${num(Math.floor(e.atRisk / 2))}. ${backoutHow(e.length)}`);
    case 'change_closed':
      return say(RANK.rest, `Change closed. ${count(e.gained, 'point')} kept.`);
    case 'change_failed':
      if (e.saved > 0) return say(RANK.loss, `Back out done. ${count(e.saved, 'point')} saved. The change failed.`);
      return say(RANK.loss, e.lost > 0 ? `Change failed. ${count(e.lost, 'point')} lost.` : 'Change failed.');
    case 'hour_started': {
      if (NEW_KIND[e.newKind]) return say(RANK.hour, NEW_KIND[e.newKind]);
      const clean = all.find((x) => x.type === 'hour_clean' && x.hour === e.hour - 1);
      return say(RANK.hour, clean
        ? `Hour ${e.hour}. The last hour had no loss: ${num(clean.points)} points.`
        : `Hour ${e.hour}.`);
    }
    case 'ticket_opened':
      if (e.kind !== 'major' && e.kind !== 'problem') return null;
      return say(RANK.ticket, `${STATE_WORD[e.kind]} on ${squareName(e.square)}. ${count(e.presses, 'press', 'presses')}.`);
    case 'problem_escalated':
      return say(RANK.ticket, `The PROBLEM on ${squareName(e.square)} became a MAJOR. It earns no points.`);
    case 'quiet_started':
      return say(RANK.ticket, 'Cause fixed. The queue is quiet.');
    case 'ticket_lapsed':
      if (!(e.cost > 0)) return null;
      return say(RANK.loss, `Missed ${STATE_WORD[e.kind]} on ${squareName(e.square)}. Error budget: ${e.budget} of 5.`);
    case 'hold_pressed':
      return say(RANK.loss, `${squareName(e.square)} was on HOLD. Do not press HOLD. Error budget: ${e.budget} of 5.`);
    case 'empty_pressed':
      return say(RANK.rest, 'No ticket there. Input stops for a moment.');
    default:
      return null;
  }
}

/**
 * The one status message for a group of events: the most important, then the newest.
 * @param {any[]} events
 * @returns {{ text: string, rank: number } | null}
 */
export function statusFor(events) {
  /** @type {{ text: string, rank: number } | null} */
  let best = null;
  for (const event of events) {
    const next = statusForOne(event, events);
    if (!next) continue;
    // An escalation is followed at once by a ticket_opened for the same square. Keep the reason.
    const sameStory = event.type === 'ticket_opened'
      && events.some((x) => x.type === 'problem_escalated' && x.square === event.square && x.at === event.at);
    if (sameStory) continue;
    if (!best || next.rank >= best.rank) best = next;
  }
  return best;
}

/** What the assertive region says for a lit step. @param {any} e */
export const stepText = (e) => `${e.index + 1}, ${squareName(e.square)}`;

export const END_HEADING = {
  all_changes_used: 'All changes used. Shift handed over.',
  three_failed: 'Three failed changes. The change board wants a word.',
  shift_complete: 'Shift complete. Handover signed.',
  budget_spent: 'Error budget spent. The next team takes over.',
};

/** Three facts for the End screen: [label, value]. @param {any} r Result */
export function endFacts(r) {
  if (r.mode === 'runbook') {
    return [
      ['Changes closed', `${r.runbook.changesClosed} of 6`],
      ['Longest clean runbook', r.bestLength > 0 ? count(r.bestLength, 'step') : 'None'],
      ['Points lost by adding a step', num(r.runbook.lostByAdding)],
    ];
  }
  return [
    ['Hours finished', `${r.hoursFinished} of 8`],
    ['Problems fixed', num(r.live.problemsFixed)],
    ['Longest streak', num(r.live.bestStreak)],
  ];
}

/** One lesson: the first line that fits. @param {any} r Result */
export function lesson(r) {
  if (r.mode === 'runbook') {
    const b = r.runbook;
    if (b.lostByAdding > r.score) return `You lost ${count(b.lostByAdding, 'point')} by adding a step. Close sooner.`;
    if (b.backoutsSaved > 0) return `A good back out saved ${count(b.backoutsSaved, 'point')}.`;
    if (b.changesFailed === 0) return 'No failed changes. Try one more step next time.';
    return 'Say the names in your head. It helps.';
  }
  const l = r.live;
  if (l.problemsEscalated > 0) {
    return l.problemsEscalated === 1
      ? '1 problem became a major incident. Fix the cause first.'
      : `${num(l.problemsEscalated)} problems became major incidents. Fix the cause first.`;
  }
  if (l.holdsPressed >= 2) return `You pressed planned maintenance ${num(l.holdsPressed)} times. Leave HOLD alone.`;
  if (l.worstSquare === 5) return 'It was DNS.';
  if (l.worstSquare != null) return `${squareName(l.worstSquare)} cost you the most budget.`;
  return 'Clean shift. Nobody will notice. That is the job.';
}

const REASONS = {
  network: 'No answer from the server. Check your connection.',
  bad_answer: 'The server sent an answer the game does not know.',
  http_401: 'Your sign-in may have ended.',
  http_403: 'You do not have access. The game needs the player role.',
  http_404: 'The score service was not found.',
  http_429: 'The server is busy. Wait a moment.',
};

/** The reason for a failed call when the server gave none. @param {string} code */
export function apiReason(code) {
  if (REASONS[code]) return REASONS[code];
  const status = /^http_(\d+)$/.exec(code);
  return status ? `The server answered with status ${status[1]}.` : 'Something went wrong.';
}
