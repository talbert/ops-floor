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
    runbook: 'Watch the steps. Repeat them in order. Then close the change to keep your points, or add a step to earn more. A wrong press fails the change. Then back out to save half: leave out the newest step and press the others, last one first. Two changes have a rule of their own.',
    live_queue: 'Press each ticket once for each dot, before its time runs out. Leave HOLD squares alone. You have 5 marks of error budget. At zero, the shift ends. Some hours have a rule of their own.',
  },
  start: 'Start',
  board: 'Services',
  pause: 'Pause',
  soundOn: 'Sound: on',
  soundOff: 'Sound: off',
  time: 'Time',
  late: 'LATE',
  quiet: 'QUIET',
  paused: 'Paused.',
  resume: 'Resume',
  leave: 'Leave run',
  leaveNote: 'The score is not saved.',
  resuming: 'The clock starts in 3 seconds.',
  first: {
    runbook: 'Watch the squares, then repeat them.',
    live_queue: 'Press each ticket. Never press HOLD.',
  },
  watch: 'Watch',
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

/**
 * The two cards of a choice: line 1, line 2 and the spoken name. The first letter of line 1 is the key.
 * @param {any} r View.runbook while the choice is open
 */
export function choiceText(r) {
  const [keep, more, saves] = [r.atRisk, r.atRisk + r.nextPoints, r.saves].map(num);
  return {
    keep: { title: `1  KEEP ${keep}`, note: 'Close. The points are yours.', name: `Close the change and keep ${keep} points. Key 1.` },
    next: {
      title: `2  TRY FOR ${more}`,
      note: r.saves > 0 ? `If you fail, you can save ${saves}.` : 'If you fail, you lose it all.',
      name: `Add a step and try for ${more} points. ${r.saves > 0 ? `If you fail, you can still save ${saves}, and the game tells you how.` : 'If you fail, you lose them all.'} Key 2.`,
    },
  };
}

/** The special and busy hours of Live Queue, then the special changes of Runbook: the name, the banner over the board and the status line. */
export const SPECIAL = {
  dns: { title: 'It is DNS', banner: 'IT IS DNS', text: 'It is DNS. Tickets on DNS pay triple this hour.' },
  patch_night: {
    title: 'Patch night',
    banner: 'PATCH NIGHT',
    text: 'Patch night. Many HOLD squares. Each one you leave alone pays 100 times your multiplier.',
  },
  monday: { title: 'Monday, 9:00', banner: 'MONDAY 9:00', text: 'Monday, 9:00. No HOLD today. Press everything.' },
  vip: { title: 'VIP visit', banner: 'VIP VISIT', text: 'VIP visit. Many MAJOR tickets, 3 presses each.' },
  // `text` stands after the words about the new kind of ticket, so it is short.
  mail_storm: { title: 'Mail storm', banner: 'MAIL STORM', text: 'Mail storm: Email pays double.' },
  payday: { title: 'Payday', banner: 'PAYDAY', text: 'Payday: Payroll pays double.' },
  reset_day: { title: 'Password day', banner: 'PASSWORD DAY', text: 'Password day: Sign-in pays double.' },
  rollback: { title: 'Rollback drill', banner: 'ROLLBACK DRILL', text: 'Rollback drill. Press the steps in reverse.' },
  copy_paste: { title: 'Copy and paste', banner: 'COPY AND PASTE', text: 'Copy and paste. Every second step is the same. Half points.' },
  undocumented: { title: 'Not documented', banner: 'NOT DOCUMENTED', text: 'Not documented. Each step is shown only once.' },
  emergency: { title: 'Emergency change', banner: 'EMERGENCY CHANGE', text: 'Emergency change. Double points, but a miss loses them all.' },
};
/** What a service shows and says during the hour in which it pays more, by how many times it pays. */
export const HOT = { 2: { mark: 'x2', label: 'pays double' }, 3: { mark: 'x3', label: 'pays triple' } };
/** The double finish of each mode. */
export const LAST = {
  live_queue: { title: 'Double points', banner: 'LAST HOUR x2', text: 'Last hour. Double points.' },
  runbook: { title: 'Double points', banner: 'LAST CHANGE x2', text: 'Last change. Double points.' },
};

/** Callers that nobody asked for. At most 38 letters each. */
export const CALLERS = [
  'Printer is on fire. Not a metaphor.', 'I did not change anything.', 'It is urgent. It is a font.',
  'Reopened: thanks, still broken.', 'The internet is gone. All of it.', 'My password worked yesterday.',
  'Turn it off and on? I am scared to.', 'Payroll: the total is a date now.', 'Email: reply-all has started.',
  'Who owns this server? Nobody? Great.', 'It works on my machine.', 'The meeting room hums. Is that you?',
  'I closed the email. Now it is closed.', 'Storage is full of backups of backups.', 'Dashboard is green. Nothing works.',
  'Same as last time, but different.',
];

/** What people say when their ticket is closed. In the order of the board, two for each service. */
export const QUIPS = [
  ['Website is back. Nobody had noticed.', 'Website closed. It was the cookie banner.'],
  ['Email closed. Thanks came by reply-all.', 'Email is back. So are 4,000 newsletters.'],
  ['Payroll closed. The total is a number again.', 'Payroll is back. Everybody is friendly again.'],
  ['Service Desk closed a ticket about tickets.', 'Service Desk is back. Your call is number 74.'],
  ['Web Server is back. Do not touch the tape.', 'Web Server closed. The cleaner needed the plug.'],
  ['DNS closed. It was DNS.', 'DNS is back. Nobody believes it.'],
  ['Database closed. One table had a short leg.', 'Database is back. It remembers everything.'],
  ['Sign-in closed. Caps Lock was on.', 'Sign-in is back. It was on a sticky note.'],
  ['Power is back. It was the kettle.', 'Power closed. Who needs two kettles?'],
  ['Network closed. The cat has left the rack.', 'Network is back. The cable was only resting.'],
  ['Storage closed. 900 copies of one cake photo.', 'Storage is back. Nobody deleted anything.'],
  ['Directory closed. That user left in 2009.', 'Directory is back. Half of it is called Test.'],
];

/** @param {{ kind: string, name: string }} goal */
export const goalName = (goal) => (goal.kind === 'best' ? 'a new best' : goal.name);
/** How far the next goal is. @param {{ next: any }} chase The answer of goalAt @param {number} score */
export const goalText = ({ next }, score) => (next ? `${num(next.at - score)} to ${goalName(next)}` : 'Top grade reached');
/** @param {{ kind: string, name: string }} goal */
export const passedText = (goal) => (goal.kind === 'best' ? 'New best.' : `Promoted: ${goal.name}.`);

const NEW_KIND = {
  hold: 'New: HOLD is planned maintenance. Do not press.',
  major: 'New: a MAJOR needs 3 presses.',
  problem: 'New: fix a PROBLEM to quiet the queue.',
};

/**
 * The rules of an hour of Live Queue, or an empty text. A new kind of ticket is always announced, and a busy hour can come with it.
 * @param {any} hour The event hour_started, or View.live
 */
const hourRules = ({ newKind, special, last }) => (
  [NEW_KIND[newKind], special ? SPECIAL[special].text : last && LAST.live_queue.text].filter(Boolean).join(' '));

/** The back out covers the last clean runbook, so the newest step is not in it. @param {number} length */
const backoutHow = (length) => `Leave out the newest step. Press the other ${length}, last one first.`;

/** @param {number} atRisk @param {number} nextPoints */
const cleanRun = (atRisk, nextPoints) => `Clean run. Keep ${num(atRisk)}, or try for ${num(atRisk + nextPoints)}.`;

/** What to do now, worked out from the view. For the moment after a pause. @param {any} view */
export function nowStatus(view) {
  const r = view.runbook;
  // In Live Queue only the rules of this hour, because the board says the rest.
  if (!r) return hourRules(view.live);
  switch (view.phase) {
    case 'input':
      return `${r.special === 'rollback' ? 'Your turn, in reverse.' : 'Your turn.'} ${r.done} of ${count(r.length, 'step')} done.`;
    case 'backout_lead':
    case 'backout_input':
      return `Back out. ${backoutHow(r.length)} ${r.done} done.`;
    case 'choice':
      return cleanRun(r.atRisk, r.nextPoints);
    default:
      if (r.special) return SPECIAL[r.special].text;
      return r.last ? LAST.runbook.text : 'Watch the steps.';
  }
}

/** Importance in the status line. A higher number wins. The rule of a special hour must not get lost behind a new grade. */
export const RANK = { quip: 0, rest: 1, hour: 2, ticket: 3, loss: 4, notice: 5, rule: 6 };

/** What a special change says each time its steps play. @param {any} e */
function watchHow(e) {
  const steps = `Watch ${count(e.length, 'step')}.`;
  switch (e.special) {
    case 'rollback':
      return `${steps} Then press them in reverse.`;
    case 'copy_paste':
      return `${steps} Every second one is the same.`;
    case 'undocumented':
      return e.shown < e.length ? 'Watch the new step. The old ones are not shown.' : `${steps} They are shown only once.`;
    default:
      return `Watch. ${count(e.length, 'step')}.`;
  }
}

/** @param {any} e @param {any[]} all @param {string} fall @returns {{ text: string, rank: number } | null} */
function statusForOne(e, all, fall) {
  const say = (/** @type {number} */ rank, /** @type {string} */ text) => ({ rank, text });
  switch (e.type) {
    case 'change_started':
      if (e.special) return say(RANK.rule, SPECIAL[e.special].text);
      return e.last ? say(RANK.rule, LAST.runbook.text) : say(RANK.rest, `Change ${e.change} of 6.`);
    case 'playback_started':
      return say(RANK.rest, watchHow(e));
    case 'your_turn':
      if (e.kind === 'backout') return say(RANK.rest, `Back out now. ${backoutHow(e.length)}`);
      return say(RANK.rest, e.special === 'rollback'
        ? `Your turn. Press ${count(e.length, 'step')} in reverse, last one first.`
        : `Your turn. Repeat ${count(e.length, 'step')}.`);
    case 'choice_open':
      return say(RANK.rest, cleanRun(e.atRisk, e.nextPoints));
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
      const rules = hourRules(e);
      if (rules) return say(RANK.rule, rules);
      const clean = all.find((x) => x.type === 'hour_clean' && x.hour === e.hour - 1);
      return say(RANK.hour, clean
        ? `Hour ${e.hour}. The last hour had no loss: ${num(clean.points)} points.`
        : `Hour ${e.hour}.`);
    }
    case 'ticket_opened':
      if (e.kind !== 'major' && e.kind !== 'problem') return null;
      return say(RANK.ticket, `${STATE_WORD[e.kind]} on ${squareName(e.square)}. ${count(e.presses, 'press', 'presses')}.`);
    case 'problem_escalated':
      return say(RANK.ticket, `The PROBLEM on ${squareName(e.square)} became a MAJOR. It earns no points.${fall}`);
    case 'quiet_started':
      return say(RANK.ticket, 'Cause fixed. The queue is quiet.');
    case 'ticket_lapsed':
      if (!(e.cost > 0)) return null;
      return say(RANK.loss, `Missed ${STATE_WORD[e.kind]} on ${squareName(e.square)}. Error budget: ${e.budget} of 5.${fall}`);
    case 'hold_pressed':
      return say(RANK.loss, `${squareName(e.square)} was on HOLD. Do not press HOLD. Error budget: ${e.budget} of 5.${fall}`);
    case 'empty_pressed':
      return say(RANK.rest, 'No ticket there. Input stops for a moment.');
    default:
      return null;
  }
}

/**
 * The one status message for a group of events: the most important, then the newest.
 * @param {any[]} events
 * @param {number | null} [fellTo] the multiplier, when a loss has lowered it
 * @returns {{ text: string, rank: number } | null}
 */
export function statusFor(events, fellTo = null) {
  /** @type {{ text: string, rank: number } | null} */
  let best = null;
  for (const event of events) {
    const next = statusForOne(event, events, fellTo ? ` Down to x${fellTo}.` : '');
    if (!next) continue;
    // An escalation is followed at once by a ticket_opened for the same square. Keep the reason.
    const sameStory = event.type === 'ticket_opened'
      && events.some((x) => x.type === 'problem_escalated' && x.square === event.square && x.at === event.at);
    if (sameStory) continue;
    if (!best || next.rank >= best.rank) best = next;
  }
  return best;
}

const QUIP_AFTER_MS = 5000;

/**
 * A joke for the status line of Live Queue, or null. It never covers a rule, a big ticket or fresh news.
 * @param {any[]} events
 * @param {any[]} tickets on the board now
 * @param {{ rank: number, forMs: number }} line what the line says now, and for how long it has said it
 */
export function quipFor(events, tickets, { rank, forMs }) {
  const closed = events.find((e) => e.type === 'ticket_closed');
  if (!closed || rank === RANK.rule || forMs < QUIP_AFTER_MS || tickets.some((one) => one.kind === 'major' || one.kind === 'problem')) return null;
  return { text: QUIPS[closed.square][closed.id % 2], rank: RANK.quip };
}

/** What the assertive region says for a lit step. @param {any} e */
export const stepText = (e) => `${e.index + 1}, ${squareName(e.square)}`;

export const END_HEADING = {
  all_changes_used: 'All changes used. Shift handed over.',
  three_failed: 'Three failed changes. The change board wants a word.',
  shift_complete: 'Shift complete. Handover signed.',
  budget_spent: 'Error budget spent. The next team takes over.',
};

/**
 * The line at the end of a run. When the error budget is spent, it names the last loss.
 * @param {string} endReason @param {any[]} events
 */
export function endLine(endReason, events) {
  const loss = events.filter((e) => e.type === 'ticket_lapsed' || e.type === 'hold_pressed').pop();
  if (endReason !== 'budget_spent' || !loss) return END_HEADING[endReason];
  return `${squareName(loss.square)} ${loss.type === 'hold_pressed' ? 'was on HOLD' : 'ran out'}. That was your last mark.`;
}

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
