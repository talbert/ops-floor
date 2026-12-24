/**
 * Mode 2, Live Queue. Functions here change the state they are given:
 * index.js always hands them its own copy.
 */
import {
  LIVE, SQUARES, paced, ticketLimitMs, nextTicketMs, boardLimit, streakAfterLoss, streakMultiplier, streakStep, ticketPoints,
} from './config.js';
import { drawIndex, streamOf } from './rng.js';

// Not Array.from: ServiceNow loads Prototype on UI Pages, and its Array.from ignores the function.
const perSquare = (value) => [...Array(SQUARES)].map(() => value);

/** Which hours are special or busy, from the seed alone: { hour: name }. */
function drawSpecials(seed) {
  const dice = streamOf(seed, 0);
  const take = (list) => list.splice(drawIndex(dice, list.length), 1)[0];
  const names = Object.keys(LIVE.special);
  const specials = {};
  for (const hour of LIVE.specialHours) specials[hour] = take(names);
  const busyHour = take(LIVE.busyHours.slice());
  const busy = take(Object.keys(LIVE.busy));
  if (busyHour !== null) specials[busyHour] = busy;
  return specials;
}

export function create(pace, seed) {
  return {
    phase: 'running',
    hour: 0, // 0 until hour 1 starts, at time 0
    hourEndsAt: 0,
    hourHadLoss: false,
    hoursFinished: 0,
    budget: LIVE.maxBudget,
    streak: 0,
    score: 0,
    tickets: [], // { id, square, kind, left, limitMs, closesAt, escalated, pays }, in id order
    nextId: 1,
    nextTicketAt: paced(pace, LIVE.firstTicketMs),
    problemAt: null,
    quietUntil: null,
    specials: drawSpecials(seed),
    special: null, // the special or busy hour that is on
    lockUntil: 0,
    leftAt: perSquare(null), // when the last ticket left each square
    incidentCount: perSquare(0), // since the start or the last fix on that square
    budgetLost: perSquare(0),
    closed: 0,
    lapsed: 0,
    holdsPressed: 0,
    problemsFixed: 0,
    problemsEscalated: 0,
    bestStreak: 0,
  };
}

/** The rules of the special or busy hour that is on. */
const ruleOf = (q) => LIVE.special[q.special] || LIVE.busy[q.special] || {};

/** The first due thing. Things due at the same time keep the order of this list. */
function nextDue(q) {
  if (q.phase === 'ended') return null;
  let first = null;
  const offer = (at, run) => {
    if (at !== null && (first === null || at < first.at)) first = { at, run };
  };
  offer(q.quietUntil, endQuiet);
  for (const ticket of q.tickets) offer(ticket.closesAt, (s, at, emit) => lapse(s, ticket, at, emit));
  offer(q.hourEndsAt, endHour);
  offer(q.problemAt, landProblem);
  offer(q.nextTicketAt, landTicket);
  return first;
}

export function nextDueAt(s) {
  const due = nextDue(s.live);
  return due && due.at;
}

/** Does the one thing that is due first. */
export function runDue(s, emit) {
  const due = nextDue(s.live);
  due.run(s, due.at, emit);
}

function endRun(s, at, endReason, emit) {
  s.live.phase = 'ended';
  s.endReason = endReason;
  s.t = at;
  emit('run_ended', at, { endReason, score: s.live.score });
}

function endQuiet(s, at, emit) {
  s.live.quietUntil = null;
  emit('quiet_ended', at, {});
}

function startHour(s, at, emit) {
  const q = s.live;
  q.hour += 1;
  q.hourEndsAt = at + paced(s.pace, LIVE.hourMs);
  q.hourHadLoss = false;
  q.problemAt = q.hour >= LIVE.problemFromHour ? at + paced(s.pace, LIVE.problemAtMs) : null;
  q.special = q.specials[q.hour] || null;
  const last = q.hour === LIVE.hours;
  // Time to read the name of the hour.
  if (q.special || last) q.nextTicketAt = Math.max(q.nextTicketAt, at + paced(s.pace, LIVE.breathMs));
  // The rule of patch night holds for each HOLD on the board, also for one that came before it.
  const { holdPoints } = ruleOf(q);
  if (holdPoints) for (const ticket of q.tickets.filter((one) => one.kind === 'hold')) ticket.pays = holdPoints;
  if (ruleOf(q).clearHolds) for (const ticket of q.tickets.filter((one) => one.kind === 'hold')) lapse(s, ticket, at, emit);
  emit('hour_started', at, { hour: q.hour, special: q.special, last, newKind: LIVE.newKindByHour[q.hour - 1] });
}

function endHour(s, at, emit) {
  const q = s.live;
  if (q.hour > 0) {
    q.hoursFinished += 1;
    if (!q.hourHadLoss) {
      q.score += LIVE.points.cleanHour;
      q.budget = Math.min(LIVE.maxBudget, q.budget + 1);
      emit('hour_clean', at, { hour: q.hour, points: LIVE.points.cleanHour, budget: q.budget });
    }
    if (q.hour >= LIVE.hours) {
      q.tickets = [];
      q.score += LIVE.points.shiftComplete + LIVE.points.perMarkLeft * q.budget;
      endRun(s, at, 'shift_complete', emit);
      return;
    }
  }
  startHour(s, at, emit);
}

function freeSquares(q, at) {
  const free = [];
  for (let square = 0; square < SQUARES; square += 1) {
    const leftAt = q.leftAt[square];
    const rested = leftAt === null || at - leftAt >= LIVE.fixedSquareRestMs;
    if (rested && !q.tickets.some((ticket) => ticket.square === square)) free.push(square);
  }
  return free;
}

function openTicket(s, square, kind, at, emit, escalated = false) {
  const q = s.live;
  const limitMs = ticketLimitMs(s.pace, kind, q.hour);
  const presses = LIVE.presses[kind];
  const id = q.nextId;
  q.nextId += 1;
  const pays = kind === 'hold' ? ruleOf(q).holdPoints || 0 : 0; // for a HOLD that is left alone
  q.tickets.push({ id, square, kind, left: presses, limitMs, closesAt: at + limitMs, escalated, pays });
  if (kind === 'incident') q.incidentCount[square] += 1;
  emit('ticket_opened', at, { id, square, kind, presses, limitMs });
}

/** A landed ticket takes three draws: square, hot square and kind. A skipped try takes none. */
function landTicket(s, at, emit) {
  const q = s.live;
  const rule = ruleOf(q);
  q.nextTicketAt = at + Math.round(nextTicketMs(s.pace, q.hour) * (rule.nextFactor || 1));
  if (q.tickets.length >= boardLimit(q.hour)) return;
  const free = freeSquares(q, at);
  if (free.length === 0) return;
  let square = free[drawIndex(s, free.length)];
  const isHot = drawIndex(s, 100) < (rule.hotPercent || 0) && free.includes(rule.hotSquare);
  const percent = drawIndex(s, 100);
  const mix = rule.mix || LIVE.mix[q.hour - 1];
  let kind = 'hold';
  if (percent < mix.incident) kind = 'incident';
  else if (percent < mix.incident + mix.major) kind = 'major';
  if (kind === 'hold' && rule.noHotHold) {
    if (square === rule.hotSquare) square = free[(free.indexOf(square) + 1) % free.length];
  } else if (isHot) square = rule.hotSquare;
  openTicket(s, square, kind, at, emit);
}

function landProblem(s, at, emit) {
  const q = s.live;
  const free = freeSquares(q, at);
  if (free.length === 0) {
    q.problemAt = at + paced(s.pace, LIVE.problemRetryMs);
    return;
  }
  q.problemAt = null;
  const square = free.reduce((best, next) => (
    q.incidentCount[next] > q.incidentCount[best] ? next : best));
  openTicket(s, square, 'problem', at, emit);
}

function removeTicket(q, ticket) {
  q.tickets = q.tickets.filter((other) => other.id !== ticket.id);
}

function leave(q, ticket, at) {
  removeTicket(q, ticket);
  q.leftAt[ticket.square] = at;
}

/** Takes the marks. The caller sends its event, then calls endIfSpent. */
function loseBudget(q, square, cost) {
  q.budget = Math.max(0, q.budget - cost);
  q.budgetLost[square] += cost;
  q.streak = streakAfterLoss(q.streak);
  q.hourHadLoss = true;
}

function endIfSpent(s, at, emit) {
  if (s.live.budget === 0) endRun(s, at, 'budget_spent', emit);
}

function lapse(s, ticket, at, emit) {
  const q = s.live;
  const { id, square, kind } = ticket;
  if (kind === 'problem') {
    // The square is never empty in between, so its rest time does not start.
    removeTicket(q, ticket);
    q.problemsEscalated += 1;
    emit('problem_escalated', at, { id, square });
    // Late work on a known cause earns nothing, so fixing the problem always pays more.
    q.streak = streakAfterLoss(q.streak);
    openTicket(s, square, 'major', at, emit, true);
    return;
  }
  leave(q, ticket, at);
  if (kind === 'hold') {
    const points = ticket.pays * streakMultiplier(q.streak + 1);
    q.score += points;
    emit('hold_cleared', at, { id, square, points });
    return;
  }
  const cost = LIVE.cost[kind];
  loseBudget(q, square, cost);
  q.lapsed += 1;
  emit('ticket_lapsed', at, { id, square, kind, cost, budget: q.budget });
  endIfSpent(s, at, emit);
}

function pressHold(s, ticket, at, emit) {
  const q = s.live;
  const { id, square } = ticket;
  leave(q, ticket, at);
  loseBudget(q, square, LIVE.cost.hold);
  q.holdsPressed += 1;
  emit('hold_pressed', at, { id, square, cost: LIVE.cost.hold, budget: q.budget });
  endIfSpent(s, at, emit);
}

function closeTicket(s, ticket, at, emit) {
  const q = s.live;
  const { id, square, kind } = ticket;
  leave(q, ticket, at);
  q.closed += 1;
  q.streak += 1;
  q.bestStreak = Math.max(q.bestStreak, q.streak);
  const multiplier = streakMultiplier(q.streak);
  const rule = ruleOf(q);
  const extra = (q.hour === LIVE.hours ? LIVE.lastHourFactor : 1) * (square === rule.hotSquare ? rule.hotFactor : 1);
  const points = ticket.escalated
    ? 0 : ticketPoints(kind, ticket.closesAt - at, ticket.limitMs) * multiplier * extra;
  q.score += points;
  emit('ticket_closed', at, { id, square, kind, points, streak: q.streak, multiplier });
  if (kind !== 'problem') return;
  q.problemsFixed += 1;
  q.incidentCount[square] = 0;
  q.quietUntil = at + paced(s.pace, LIVE.quietMs);
  q.nextTicketAt = Math.max(q.nextTicketAt, q.quietUntil);
  emit('quiet_started', at, { untilMs: q.quietUntil });
}

export function press(s, square, at, emit) {
  const q = s.live;
  if (at < q.lockUntil) return;
  const ticket = q.tickets.find((item) => item.square === square);
  if (!ticket) {
    const leftAt = q.leftAt[square];
    if (leftAt !== null && at - leftAt < LIVE.fixedLatePressMs) return;
    q.lockUntil = at + LIVE.fixedEmptyLockMs;
    emit('empty_pressed', at, { square, lockUntilMs: q.lockUntil });
  } else if (ticket.kind === 'hold') {
    pressHold(s, ticket, at, emit);
  } else if (ticket.left > 1) {
    ticket.left -= 1;
    emit('ticket_hit', at, { id: ticket.id, square, kind: ticket.kind, left: ticket.left });
  } else {
    closeTicket(s, ticket, at, emit);
  }
}

export function choose() {
  // Live Queue has no choices.
}

export function score(s) {
  return s.live.score;
}

export function view(s, idleSquare, blocksLeft) {
  const q = s.live;
  const squares = [...Array(SQUARES)].map(() => idleSquare());
  for (const { square, kind, left, limitMs, closesAt } of q.tickets) {
    squares[square] = {
      state: kind,
      pressesLeft: left,
      pressesTotal: LIVE.presses[kind],
      blocks: kind === 'hold' ? null : blocksLeft(closesAt - s.t, limitMs),
    };
  }
  return {
    phase: q.phase,
    acceptsPress: q.phase === 'running' && s.t >= q.lockUntil,
    squares,
    runbook: null,
    live: {
      hour: q.hour,
      hours: LIVE.hours,
      budget: q.budget,
      maxBudget: LIVE.maxBudget,
      streak: q.streak,
      multiplier: streakMultiplier(q.streak + 1),
      step: streakStep(q.streak),
      special: q.special,
      hotSquare: ruleOf(q).hotSquare === undefined ? null : ruleOf(q).hotSquare,
      hotFactor: ruleOf(q).hotFactor || 1,
      last: q.hour === LIVE.hours,
      newKind: LIVE.newKindByHour[q.hour - 1] || null,
      quiet: q.phase === 'running' && q.quietUntil !== null,
    },
  };
}

export function result(s) {
  const q = s.live;
  const mostLost = Math.max(...q.budgetLost);
  return {
    bestLength: 0,
    hoursFinished: q.hoursFinished,
    budgetLeft: q.budget,
    runbook: null,
    live: {
      closed: q.closed,
      lapsed: q.lapsed,
      holdsPressed: q.holdsPressed,
      problemsFixed: q.problemsFixed,
      problemsEscalated: q.problemsEscalated,
      bestStreak: q.bestStreak,
      worstSquare: mostLost === 0 ? null : q.budgetLost.indexOf(mostLost),
    },
  };
}
