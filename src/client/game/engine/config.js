/**
 * All numbers of sections 3 to 5 of DESIGN.md. Tune the game here.
 * Times are in milliseconds at Standard pace. The engine passes them through
 * paced(), except the values whose names start with "fixed".
 */

export const ENGINE_VERSION = 2;
export const SQUARES = 12;
export const MODES = ['runbook', 'live_queue'];
export const PACE_FACTOR = { standard: 1, relaxed: 1.5 };

export const RUNBOOK = {
  changes: 6,
  maxFailed: 3,
  firstLength: 3,
  changesPerStep: 2, // starts of 3, 3, 4, 4, 5, 5 steps
  lastChangeFactor: 2, // the points of the last change count double
  // Two of these changes are special. Each of them draws another rule from the seed.
  specialFrom: [2, 3, 4, 5],
  specialCount: 2,
  special: {
    rollback: { reverse: true }, // the steps must be pressed in reverse
    copy_paste: { sameEvery: 2, moreSteps: 1, factor: 0.5 }, // steps 2, 4, 6 and so on are the same square, and the change starts longer
    undocumented: { newestOnly: true }, // each step is shown only once: after a clean run only the new step plays
    emergency: { noBackOut: true, factor: 2 }, // double points, and a miss loses all of them
  },
  breathMs: 1200, // more time before a special change plays, so the player can read its rule
  maxLength: 16, // a clean run of this length closes the change
  leadMs: 600,
  lit: { base: 500, perStep: 20, min: 280 },
  gap: { base: 160, perStep: 5, min: 120 },
  // After the first clean run of a change, all steps but the new one play this fast.
  known: { litMs: 240, gapMs: 100 },
  readyMs: 200,
  press: { base: 3000, perStep: 100, min: 1500 },
  revealMs: 1000,
  backoutLeadMs: 1500,
  backoutExtraMs: 1000,
  fixedChoiceGuardMs: 400,
  betweenChangesMs: 1000,
  pointsPerStep: 10,
  maxMultiplier: 5,
  backoutShare: 0.5,
};

export const LIVE = {
  hours: 8,
  hourMs: 15000,
  maxBudget: 5,
  incidentLimit: { base: 2800, perHour: 140 },
  majorExtraMs: 600,
  holdLimitMs: 1800,
  problemLimitMs: 6000,
  presses: { incident: 1, major: 3, problem: 5, hold: 0 },
  cost: { incident: 1, major: 2, hold: 1 },
  newKindByHour: ['incident', 'hold', 'major', null, 'problem', null, null, null],
  firstTicketMs: 700,
  nextTicket: { base: 800, perHour: 55 },
  boardLimit: { base: 1, hoursPerExtra: 3, max: 6 },
  // Percent of new tickets, by hour. The rest are holds.
  mix: [
    { incident: 100, major: 0 },
    { incident: 85, major: 0 },
    { incident: 72, major: 10 },
    { incident: 72, major: 10 },
    { incident: 72, major: 10 },
    { incident: 63, major: 12 },
    { incident: 63, major: 12 },
    { incident: 63, major: 12 },
  ],
  // Each of these hours draws another special hour. A field that is missing keeps the number of the hour.
  specialHours: [4, 6, 7],
  special: {
    dns: { hotSquare: 5, hotPercent: 40, hotFactor: 3 }, // 40 of 100 new tickets try to land on DNS, and DNS pays three times
    patch_night: { mix: { incident: 45, major: 10 }, holdPoints: 100 }, // many HOLD squares, and each one that you leave alone pays
    monday: { mix: { incident: 100, major: 0 }, nextFactor: 1.1, clearHolds: true }, // no HOLD at all, so the player can press everything
    vip: { mix: { incident: 50, major: 35 }, nextFactor: 1.35 }, // many MAJOR tickets, and they come slower
  },
  // Hour 2, hour 3 or none has a busy service: more tickets try to land on it, and it pays double. It asks nothing new of
  // the player, because a new kind of ticket comes in the same hour. So a HOLD never lands on the busy service either.
  busyHours: [2, 3, null],
  busy: {
    mail_storm: { hotSquare: 1, hotPercent: 40, hotFactor: 2, noHotHold: true },
    payday: { hotSquare: 2, hotPercent: 40, hotFactor: 2, noHotHold: true },
    reset_day: { hotSquare: 7, hotPercent: 40, hotFactor: 2, noHotHold: true },
  },
  breathMs: 1200, // no new ticket at the start of a special or busy hour and of the last hour
  lastHourFactor: 2, // tickets of the last hour pay double
  problemFromHour: 5,
  problemAtMs: 6000,
  problemRetryMs: 100,
  quietMs: 2000,
  fixedSquareRestMs: 600,
  fixedEmptyLockMs: 300,
  fixedLatePressMs: 200,
  points: {
    incident: { base: 50, speed: 50 },
    major: { base: 200, speed: 100 },
    problem: { base: 250, speed: 0 },
    cleanHour: 200,
    shiftComplete: 5000,
    perMarkLeft: 1000,
  },
  // Highest first: the first row whose streak is reached wins.
  multipliers: [
    { streak: 75, value: 5 },
    { streak: 45, value: 4 },
    { streak: 25, value: 3 },
    { streak: 10, value: 2 },
    { streak: 0, value: 1 },
  ],
};

/** A time at the given pace. */
export function paced(pace, ms) {
  return Math.round(ms * PACE_FACTOR[pace]);
}

// ---- Runbook ----

function shrinking(rule, length) {
  return Math.max(rule.min, rule.base - rule.perStep * (length - RUNBOOK.firstLength));
}

export function litMs(pace, length) {
  return paced(pace, shrinking(RUNBOOK.lit, length));
}

export function gapMs(pace, length) {
  return paced(pace, shrinking(RUNBOOK.gap, length));
}

export function pressMs(pace, length) {
  return paced(pace, shrinking(RUNBOOK.press, length));
}

export function backoutPressMs(pace, length) {
  return paced(pace, shrinking(RUNBOOK.press, length) + RUNBOOK.backoutExtraMs);
}

/** The multiplier of a clean run of `length` steps: longer runbooks pay more. */
export function runMultiplier(length) {
  return Math.max(1, Math.min(RUNBOOK.maxMultiplier, length - 2));
}

export const isLastChange = (change) => change === RUNBOOK.changes;

/** The rule of a special change, or an empty one. */
export const changeRule = (special) => RUNBOOK.special[special] || {};

/** What each step of a clean run pays in this change, in times: by the length, and by the rule of the change. */
export function payMultiplier(length, change, special = null) {
  const factor = isLastChange(change) ? RUNBOOK.lastChangeFactor : changeRule(special).factor || 1;
  return runMultiplier(length) * factor;
}

export function runPoints(length, change, special = null) {
  return RUNBOOK.pointsPerStep * length * payMultiplier(length, change, special);
}

/** The first length of change 1 to 6. */
export function startLength(change, special = null) {
  return RUNBOOK.firstLength + Math.floor((change - 1) / RUNBOOK.changesPerStep) + (changeRule(special).moreSteps || 0);
}

// ---- Live Queue ----

export function ticketLimitMs(pace, kind, hour) {
  if (kind === 'hold') return paced(pace, LIVE.holdLimitMs);
  if (kind === 'problem') return paced(pace, LIVE.problemLimitMs);
  const incident = LIVE.incidentLimit.base - LIVE.incidentLimit.perHour * (hour - 1);
  return paced(pace, kind === 'major' ? incident + LIVE.majorExtraMs : incident);
}

export function nextTicketMs(pace, hour) {
  return paced(pace, LIVE.nextTicket.base - LIVE.nextTicket.perHour * (hour - 1));
}

export function boardLimit(hour) {
  const { base, hoursPerExtra, max } = LIVE.boardLimit;
  return Math.min(max, base + Math.ceil(hour / hoursPerExtra));
}

/**
 * The step of the multiplier for the NEXT ticket after this streak, which is what the meter shows. `from` and `next` are the
 * streaks at which the meter changes. `next` is null at the top.
 */
export function streakStep(streak) {
  const rows = LIVE.multipliers;
  const at = rows.findIndex((row) => streak + 1 >= row.streak);
  return { from: Math.max(0, rows[at].streak - 1), next: at === 0 ? null : rows[at - 1].streak - 1 };
}

/** The streak after a miss: the start of the step below, so one slip costs one step of the meter and not the whole streak. */
export function streakAfterLoss(streak) {
  const at = LIVE.multipliers.findIndex((row) => streak + 1 >= row.streak);
  return (LIVE.multipliers[at + 1] || { streak: 0 }).streak;
}

export function streakMultiplier(streak) {
  return LIVE.multipliers.find((row) => streak >= row.streak).value;
}

/** Points of a closing press before the streak multiplier. */
export function ticketPoints(kind, leftMs, limitMs) {
  const { base, speed } = LIVE.points[kind];
  return base + Math.floor((speed * leftMs) / limitMs);
}
