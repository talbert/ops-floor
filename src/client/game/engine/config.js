/**
 * All numbers of sections 3 to 5 of DESIGN.md. Tune the game here.
 * Times are in milliseconds at Standard pace. The engine passes them through
 * paced(), except the values whose names start with "fixed".
 */

export const ENGINE_VERSION = 1;
export const SQUARES = 12;
export const MODES = ['runbook', 'live_queue'];
export const PACE_FACTOR = { standard: 1, relaxed: 1.5 };

export const RUNBOOK = {
  changes: 6,
  maxFailed: 3,
  firstLength: 3, // change 1; each later change starts one step longer
  maxLength: 16, // a clean run of this length closes the change
  leadMs: 800,
  lit: { base: 600, perStep: 25, min: 280 },
  gap: { base: 200, perStep: 5, min: 120 },
  readyMs: 300,
  press: { base: 3000, perStep: 100, min: 1500 },
  revealMs: 1000,
  backoutLeadMs: 1500,
  backoutExtraMs: 1000,
  fixedChoiceGuardMs: 400,
  betweenChangesMs: 1200,
  pointsPerStep: 10,
  maxMultiplier: 5,
  backoutShare: 0.5,
};

export const LIVE = {
  hours: 8,
  hourMs: 15000,
  maxBudget: 5,
  incidentLimit: { base: 2200, perHour: 160 },
  majorExtraMs: 600,
  holdLimitMs: 1800,
  problemLimitMs: 6000,
  presses: { incident: 1, major: 3, problem: 5, hold: 0 },
  cost: { incident: 1, major: 2, hold: 1 },
  newKindByHour: ['incident', 'hold', 'major', 'problem', null, null, null, null],
  firstTicketMs: 1000,
  nextTicket: { base: 1100, perHour: 90 },
  boardLimit: { base: 2, hoursPerExtra: 2, max: 6 },
  // Percent of new tickets, by hour. The rest are holds.
  mix: [
    { incident: 100, major: 0 },
    { incident: 85, major: 0 },
    { incident: 75, major: 10 },
    { incident: 75, major: 10 },
    { incident: 75, major: 10 },
    { incident: 65, major: 12 },
    { incident: 65, major: 12 },
    { incident: 65, major: 12 },
  ],
  problemFromHour: 4,
  problemAtMs: 6000,
  problemRetryMs: 100,
  quietMs: 3000,
  fixedSquareRestMs: 600,
  fixedEmptyLockMs: 300,
  fixedLatePressMs: 200,
  points: {
    incident: { base: 50, speed: 50 },
    major: { base: 200, speed: 100 },
    problem: { base: 250, speed: 0 },
    cleanHour: 200,
    shiftComplete: 1000,
    perMarkLeft: 200,
  },
  // Highest first: the first row whose streak is reached wins.
  multipliers: [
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

/** The multiplier of the next clean run, after `cleanRuns` clean runs in this change. */
export function runMultiplier(cleanRuns) {
  return Math.min(RUNBOOK.maxMultiplier, cleanRuns + 1);
}

export function runPoints(length, cleanRuns) {
  return RUNBOOK.pointsPerStep * length * runMultiplier(cleanRuns);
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

export function streakMultiplier(streak) {
  return LIVE.multipliers.find((row) => streak >= row.streak).value;
}

/** Points of a closing press before the streak multiplier. */
export function ticketPoints(kind, leftMs, limitMs) {
  const { base, speed } = LIVE.points[kind];
  return base + Math.floor((speed * leftMs) / limitMs);
}
