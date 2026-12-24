// Bots that play the real engine with the mistakes of people: they need time to see, to move and to remember.
// bots.test.mjs plays 200 seeds. The long check plays more, offers every run to the checks of the server and prints the
// numbers of section 5 of DESIGN.md:   node test/engine/bots.mjs 3000
// Bots are not people. Use them to compare two sets of numbers, not to say how hard the game is.
import { fileURLToPath } from 'node:url';
import * as engine from '../../src/client/game/engine/index.js';
import { LIVE, RUNBOOK, changeRule, gapMs, litMs, nextTicketMs, runPoints, startLength } from '../../src/client/game/engine/config.js';
import { GRADE_AT, gradeOf } from '../../src/client/game/goals.js';
import { toScoreBody } from '../../src/client/game/api.js';
import { checkResult } from '../../src/server/score-rules.js';
import { checkFacts } from '../../src/server/run-facts.js';
import { PACES, factor, playPerfectQueue, start, toFacts } from './helpers.mjs';

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const mean = (list) => list.reduce((sum, item) => sum + item, 0) / list.length;
const percent = (count, total) => Math.round((100 * count) / total);
/** The value that this share of the list stays below or at. */
const quantile = (list, share) => [...list].sort((a, b) => a - b)[Math.floor(share * (list.length - 1))];

/** Chance for the bots. It has nothing to do with the draws of the engine. */
function chance(seed) {
  let state = (seed * 2654435761) >>> 0;
  const draw = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = state;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const normal = () => Math.sqrt(-2 * Math.log(1 - draw())) * Math.cos(2 * Math.PI * draw());
  /** A time near `middle`. Long ones are more likely than very short ones. */
  const around = (middle, spread) => middle * Math.exp(spread * normal() - (spread * spread) / 2);
  return { draw, around };
}

// ---- Live Queue: one hand, one press at a time ----

/** `rt` is the reaction time in ms. `hold` and `slip` are the shares of a HOLD taken for a ticket and of a wrong square. */
export const HANDS = [
  { rt: 450, hold: 0.02, slip: 0.010 },
  { rt: 600, hold: 0.04, slip: 0.015 },
  { rt: 800, hold: 0.07, slip: 0.020 },
  { rt: 1100, hold: 0.10, slip: 0.030 },
];
const SCREEN_MS = 25; // from the engine to the eye
const SEEN_BEFORE = 0.45; // a ticket that was already in sight needs this share of the reaction time

const squaresBetween = (a, b) => Math.hypot((a % 4) - (b % 4), Math.floor(a / 4) - Math.floor(b / 4));

/** Plays one shift. `skip` is a kind of ticket that this bot leaves alone. */
export function playLive({ seed, pace, hand, skip = null }) {
  const roll = chance(seed + hand.rt * 7919);
  const run = start('live_queue', pace, seed);
  const known = new Map(); // ticket id -> when it opened, and what the bot thinks of it
  const tapMs = 150 + 0.06 * hand.rt;
  let now = 0;
  let free = 0; // when the hand is free again
  let place = 5; // the square under the hand

  const goTo = (t) => {
    if (run.over()) return;
    for (const event of run.advance(t)) {
      if (event.type !== 'ticket_opened') continue;
      const isHold = event.kind === 'hold';
      known.set(event.id, { at: event.at, mistaken: isHold && roll.draw() < hand.hold, looked: !isHold });
    }
    now = Math.max(now, t);
  };
  const pressAt = (square, t) => {
    goTo(t);
    if (!run.over()) run.press(square, t);
  };
  const travelMs = (to) => (to === place ? 0 : (hand.rt / 600) * (100 + 70 * squaresBetween(place, to)));
  const isOpen = (id) => run.state.live.tickets.some((ticket) => ticket.id === id);
  /** The ticket that runs out first, of those that this bot can still close. */
  const pick = (seen) => {
    const needMs = (ticket) => travelMs(ticket.square) + SEEN_BEFORE * hand.rt + (Math.max(1, ticket.left) - 1) * tapMs;
    return seen
      .filter((ticket) => ticket.kind !== skip && (ticket.kind !== 'hold' || known.get(ticket.id).mistaken))
      .filter((ticket) => ticket.closesAt - Math.max(now, free) > 0.8 * needMs(ticket))
      .sort((a, b) => a.closesAt - b.closesAt)[0];
  };

  while (!run.over()) {
    const seen = run.state.live.tickets.filter((ticket) => known.get(ticket.id).at + SCREEN_MS <= now);
    // A HOLD that comes into sight costs a short look.
    for (const ticket of seen) {
      const idea = known.get(ticket.id);
      if (idea.looked) continue;
      idea.looked = true;
      if (!idea.mistaken && idea.at < free) free = Math.max(free, now) + 0.25 * hand.rt;
    }
    const ticket = pick(seen);
    if (!ticket) {
      goTo(Math.max(now + 1, Math.min(engine.nextDueAt(run.state), now + 40)));
      continue;
    }
    const openedAt = known.get(ticket.id).at;
    const reactionMs = Math.max(180, roll.around(hand.rt, 0.22));
    let t = travelMs(ticket.square)
      + Math.max(openedAt + SCREEN_MS + reactionMs, Math.max(now, free) + (openedAt < free ? SEEN_BEFORE * reactionMs : 0));
    if (roll.draw() < hand.slip) {
      const beside = ticket.square + (ticket.square % 4 === 3 ? -1 : 1);
      pressAt(beside, Math.round(t));
      place = beside;
      t += 300 + SEEN_BEFORE * reactionMs;
      free = t;
      goTo(Math.round(t));
      if (run.over()) break;
      t += travelMs(ticket.square);
    }
    goTo(Math.round(t));
    while (!run.over() && isOpen(ticket.id)) {
      pressAt(ticket.square, Math.round(t));
      place = ticket.square;
      if (run.over() || !isOpen(ticket.id)) break;
      t += roll.around(tapMs, 0.12);
      goTo(Math.round(t));
    }
    free = Math.max(now, Math.round(t));
  }
  return run;
}

// ---- Runbook: a memory of `span` steps, with slips ----

/**
 * How many normal steps this many steps weigh, by the special change. This is a guess about people: going backwards costs
 * half a step, and a square that comes back again and again is one thing to remember, and the rhythm half a thing.
 */
const weightOf = (special, length) => {
  if (special === 'rollback') return length + 0.5;
  return special === 'copy_paste' ? Math.min(length, Math.ceil(length / 2) + 1.5) : length;
};
/** Steps that were repeated before in this change are a little easier, but not when they are not shown again. */
const helpOf = ({ special, cleanRuns, backout }) => (
  special === 'undocumented' && !backout ? -0.4 * Math.min(1, cleanRuns) : Math.min(3, 0.35 * cleanRuns));
/** The chance to repeat this many steps. */
const holds = (span, length, r) => (
  1 / (1 + Math.exp((weightOf(r.special, length) - span - helpOf(r) + (r.backout ? 0.5 : 0)) / 0.55)));

/** The bot adds a step while the next runbook weighs at most `stopAt` normal steps. It knows that an old step that is not shown again is harder. */
const goesOnTo = (stopAt) => ({ special, steps }) => (
  weightOf(special, steps.length + 1) + (special === 'undocumented' ? 0.75 : 0) <= stopAt);

/** Plays one run. `stopAt` is the weight, in normal steps, at which the bot closes a change. `goesOn` is another rule for that. */
export function playBook({ seed, pace, span, stopAt, goesOn = goesOnTo(stopAt) }) {
  const roll = chance(seed + span * 104729);
  const run = start('runbook', pace, seed);
  while (!run.over()) {
    const r = run.state.runbook;
    if (r.phase === 'choice') run.choose(goesOn(r) ? 'extend' : 'close', run.state.t + 1200);
    else if (r.phase === 'input' || r.phase === 'backout_input') repeatSteps(run, roll, span);
    else run.next();
  }
  return run;
}

function repeatSteps(run, roll, span) {
  const { target, ...r } = run.state.runbook;
  const n = target.length;
  const missAt = roll.draw() < holds(span, n, r) ? -1 : Math.min(n - 1, Math.floor(n * (0.35 + 0.65 * roll.draw())));
  let t = run.state.t + 350;
  for (let i = 0; i < n; i += 1) {
    t += roll.draw() < 0.06 ? roll.around(1500, 0.4) : roll.around(420, 0.25); // now and then a long doubt
    const isWrong = i === missAt || roll.draw() < 0.006;
    run.press(isWrong ? (target[i] + 1) % 12 : target[i], Math.round(t));
    if (isWrong || run.state.runbook.phase === 'reveal') return;
  }
}

// ---- Runs at the limits of the rules ----

/** Closes each ticket at once, but only up to hour `lastHour`, and leaves the kind `skip` alone. */
function playQuickQueue(run, { lastHour = LIVE.hours, skip = null }) {
  while (!run.over()) {
    for (const event of run.next()) {
      if (event.type !== 'ticket_opened' || event.kind === skip || run.state.live.hour > lastHour) continue;
      for (let i = 0; i < event.presses; i += 1) run.press(event.square, event.at);
    }
  }
  return run;
}

function playNothing(run) {
  while (!run.over()) run.next();
  return run;
}

/**
 * Runbook with no time between two presses. Change `long` goes to `length` steps, and with `andLater` each later one too.
 * The other changes close at once, or miss at once with `missOthers`.
 */
function playQuickBook(run, { length, long, andLater, missOthers }) {
  while (!run.over()) {
    const { phase, change, steps, target } = run.state.runbook;
    const goesOn = change === long || (andLater && change > long);
    if (phase === 'choice') run.choose(goesOn && steps.length < length ? 'extend' : 'close', run.state.t + RUNBOOK.fixedChoiceGuardMs);
    else if (phase === 'backout_input' || (phase === 'input' && missOthers && !goesOn)) run.press((target[0] + 1) % 12, run.state.t);
    else if (phase === 'input') for (const square of target) run.press(square, run.state.t);
    else run.next();
  }
  return run;
}

/** Every way in which two of the changes can be special: { change: name }. */
const PLANS = RUNBOOK.specialFrom.flatMap((a) => RUNBOOK.specialFrom.filter((b) => b > a).flatMap((b) => (
  Object.keys(RUNBOOK.special).flatMap((x) => Object.keys(RUNBOOK.special).filter((y) => y !== x).map((y) => ({ [a]: x, [b]: y }))))));
/** One seed for each of these ways. */
const planSeeds = () => {
  const found = new Map();
  for (let seed = 1; found.size < PLANS.length; seed += 1) {
    const key = JSON.stringify(engine.createRun({ mode: 'runbook', pace: 'standard', seed }).runbook.specials);
    if (!found.has(key)) found.set(key, seed);
  }
  return [...found.values()];
};

/** Plays bot, perfect, quickest and lazy runs, and hands each to `onRun(name, run)`. */
function playAll(seeds, onRun) {
  const plans = planSeeds();
  let turn = 0;
  for (const pace of PACES) {
    const queue = (seed) => start('live_queue', pace, seed);
    for (const seed of range(1, seeds)) {
      onRun(`live ${pace} perfect`, playPerfectQueue(queue(seed)));
      onRun(`live ${pace} perfect, no problem fixed`, playQuickQueue(queue(seed), { skip: 'problem' }));
      onRun(`live ${pace} perfect, then stops`, playQuickQueue(queue(seed), { lastHour: 1 + (seed % 8) }));
      onRun(`live ${pace} no press`, playNothing(queue(seed)));
    }
    for (const seed of range(1, Math.min(300, seeds))) {
      for (const hand of HANDS) onRun(`live ${pace} bot`, playLive({ seed, pace, hand }));
      for (const span of [4, 6, 9, 30]) {
        for (const stopAt of [3, 6, 9, 16]) onRun(`runbook ${pace} bot`, playBook({ seed, pace, span, stopAt }));
      }
    }
    for (const length of range(3, RUNBOOK.maxLength)) {
      for (const long of range(1, RUNBOOK.changes)) {
        for (const andLater of [true, false]) {
          for (const missOthers of [false, true]) {
            // The long check tries each way of the special changes, and the short one takes turns.
            for (const seed of seeds < 1000 ? [plans[(turn += 1) % plans.length]] : plans) {
              onRun(`runbook ${pace} quickest`, playQuickBook(start('runbook', pace, seed), { length, long, andLater, missOthers }));
            }
          }
        }
      }
    }
  }
}

/** Offers every run to the two checks of the server. `refused` must stay empty. */
export function offerAll(seeds) {
  const refused = [];
  const played = {};
  playAll(seeds, (name, run) => {
    const result = run.result();
    const { mode, pace } = result;
    const body = toScoreBody(result);
    const score = checkResult({ mode, pace, elapsedMs: body.duration_ms, body });
    const facts = checkFacts({ mode, body, facts: toFacts(result) });
    played[name] = (played[name] || 0) + 1;
    if (!score.ok || !facts.ok) refused.push({ name, seed: result.seed, score: score.rule, facts: facts.rule, result });
  });
  return { played, refused };
}

// ---- Numbers for DESIGN.md and for the tables of the server ----

/** How the shifts of one bot go. */
export function measureLive({ pace, hand, seeds, skip }) {
  const runs = range(1, seeds).map((seed) => playLive({ seed, pace, hand, skip }));
  const results = runs.map((run) => run.result());
  const scores = results.map((result) => result.score);
  const share = (test) => percent(runs.filter(test).length, seeds);
  const firstAt = (run, multiplier) => run.events.find((e) => e.type === 'ticket_closed' && e.multiplier === multiplier)?.at;
  return {
    finish: share((run) => run.result().endReason === 'shift_complete'),
    score: [0.1, 0.5, 0.9].map((part) => quantile(scores, part)),
    seconds: quantile(results.map((result) => result.durationMs), 0.5) / 1000,
    reachHour4: share((run) => run.events.some((e) => e.type === 'hour_started' && e.hour === 4)),
    lastMark: share((run) => run.events.some((e) => e.budget === 1)),
    idleInHour1: Math.round(100 * mean(runs.map((run) => idleInHour1(run)))),
    grades: range(1, 5).map((grade) => percent(scores.filter((score) => gradeOf('live_queue', pace, score) === grade).length, seeds)),
    reachX5: share((run) => firstAt(run, 5) !== undefined),
  };
}

/** The share of hour 1 with nothing to press. */
function idleInHour1(run) {
  const end = LIVE.hourMs * factor(run.state.pace);
  let open = 0;
  let from = 0;
  let idle = 0;
  for (const { type, at } of run.events) {
    if (at >= end) break;
    if (type === 'ticket_opened') {
      if (open === 0) idle += at - from;
      open += 1;
    } else if (type === 'ticket_closed' || type === 'ticket_lapsed') {
      open -= 1;
      if (open === 0) from = at;
    }
  }
  return (idle + (open === 0 ? end - from : 0)) / end;
}

/** What one kind of change gives a memory of `span` steps, for each length to stop at: [mean points, percent closed]. All other changes close at once. */
export function measureChange({ span, special, seeds, pace = 'standard' }) {
  return Object.fromEntries(range(3, 14).map((stopAt) => {
    const points = [];
    let closed = 0;
    for (const seed of range(1, seeds)) {
      let isOn = false;
      for (const e of playBook({ seed, pace, span, goesOn: (r) => r.special === special && r.steps.length < stopAt }).events) {
        if (e.type === 'change_started') isOn = e.special === special && RUNBOOK.specialFrom.includes(e.change);
        if (!isOn || (e.type !== 'change_closed' && e.type !== 'change_failed')) continue;
        points.push(e.type === 'change_closed' ? e.gained : e.saved);
        if (e.type === 'change_closed') closed += 1;
      }
    }
    return [stopAt, [Math.round(mean(points)), percent(closed, points.length)]];
  }));
}

/** How the runs of one memory end: [percent that use all changes, mean score]. */
export function measureBook({ span, stopAt = span, seeds, pace = 'standard' }) {
  const results = range(1, seeds).map((seed) => playBook({ seed, pace, span, stopAt }).result());
  return [percent(results.filter((one) => one.endReason === 'all_changes_used').length, seeds), Math.round(mean(results.map((one) => one.score)))];
}

/** The mean score of a memory of `span` steps, for each length at which the bot could always stop. */
export function measureStops({ span, seeds, pace = 'standard' }) {
  return Object.fromEntries(range(Math.max(3, span - 2), span + 3).map((stopAt) => (
    [stopAt, Math.round(mean(range(1, seeds).map((seed) => playBook({ seed, pace, span, stopAt }).result().score)))])));
}

/** What the tables of score-rules.js and run-facts.js stand on: the highest scores, the most tickets, the shortest times. */
function limits(seeds) {
  const changes = range(1, RUNBOOK.changes);
  const most = (length, plan) => changes.reduce((sum, change) => {
    const first = startLength(change, plan[change]);
    return first > length ? sum : sum + range(first, length).reduce((more, n) => more + runPoints(n, change, plan[change]), 0);
  }, 0);
  const runbook = range(RUNBOOK.firstLength, RUNBOOK.maxLength).map((length) => ({
    length,
    score: Math.max(...PLANS.map((plan) => most(length, plan))),
    seconds: Math.floor(Math.min(...PLANS.map((plan) => quickestMs(length, plan))) / 1000),
  }));
  const highest = Array(LIVE.hours + 1).fill(0); // by hours finished
  let quickestLoss = Infinity;
  for (const seed of range(1, seeds)) {
    const run = playPerfectQueue(start('live_queue', 'standard', seed));
    let score = 0;
    let hours = 0;
    for (const event of run.events) {
      if (event.type === 'hour_clean') {
        highest[hours] = Math.max(highest[hours], score);
        hours += 1;
      }
      score += event.type === 'run_ended' ? 0 : event.points || 0;
    }
    highest[LIVE.hours] = Math.max(highest[LIVE.hours], run.result().score);
    quickestLoss = Math.min(quickestLoss, playNothing(start('live_queue', 'standard', seed)).result().durationMs);
  }
  return { runbook, highest, mostTickets: mostTickets(), quickestLoss };
}

/** The shortest play time to a clean run of `length` steps. The guard of the choice is left out: it is not longer in Relaxed. */
function quickestMs(length, plan) {
  const playMs = (n, isFirst, special) => {
    const slow = litMs('standard', n) + gapMs('standard', n);
    const known = changeRule(special).newestOnly ? 0 : Math.min(litMs('standard', n), RUNBOOK.known.litMs) + RUNBOOK.known.gapMs;
    return RUNBOOK.leadMs + (special && isFirst ? RUNBOOK.breathMs : 0) + (n - 1) * (isFirst ? slow : known) + slow + RUNBOOK.readyMs;
  };
  let before = 0; // the changes that were closed at once
  let quickest = Infinity;
  for (const change of range(1, RUNBOOK.changes)) {
    const special = plan[change] || null;
    const first = startLength(change, special);
    if (first <= length) {
      quickest = Math.min(quickest, before + range(first, length).reduce((sum, n) => sum + playMs(n, n === first, special), 0));
    }
    before += playMs(first, true, special) + RUNBOOK.betweenChangesMs;
  }
  return quickest;
}

/** By begun hours: every try lands, each problem comes, and one more for a quiet spell that moves a try over the hour. */
function mostTickets() {
  const tries = Array(LIVE.hours).fill(0);
  for (let t = LIVE.firstTicketMs; t < LIVE.hours * LIVE.hourMs;) {
    const hour = Math.floor(t / LIVE.hourMs) + 1;
    tries[hour - 1] += 1;
    t += nextTicketMs('standard', hour);
  }
  let sum = 0;
  return [0, ...tries.map((count, i) => {
    sum += count + (i + 1 >= LIVE.problemFromHour ? 1 : 0);
    return sum + 1;
  })];
}

function longCheck(seeds) {
  const { played, refused } = offerAll(seeds);
  const total = Object.values(played).reduce((sum, count) => sum + count, 0);
  console.log(`${total} runs offered to the server, ${refused.length} refused`);
  console.log(played);
  for (const one of refused.slice(0, 20)) console.log(JSON.stringify(one));

  const some = Math.min(600, seeds);
  console.log(`\nLive Queue, ${some} runs for each row. Limits of the grades: ${JSON.stringify(GRADE_AT.live_queue)}`);
  for (const pace of PACES) {
    for (const hand of HANDS) console.log(pace, hand.rt, JSON.stringify(measureLive({ pace, hand, seeds: some })));
  }
  for (const hand of HANDS) {
    console.log('standard, no problem fixed', hand.rt, JSON.stringify(measureLive({ pace: 'standard', hand, seeds: some, skip: 'problem' }).score));
  }
  console.log('\nRunbook: the mean score for each length to stop at');
  for (const span of range(4, 9)) console.log(`memory of ${span}`, JSON.stringify(measureStops({ span, seeds: some })));
  console.log('\nRunbook: [percent that finish, mean score]');
  for (const span of range(4, 9)) console.log(`memory of ${span}`, JSON.stringify(measureBook({ span, seeds: 3 * some })));
  console.log('\nRunbook, one change of 2 to 5: [mean points, percent closed] for each length to stop at');
  for (const span of [5, 6, 7]) {
    for (const special of [null, ...Object.keys(RUNBOOK.special)]) console.log(span, special, JSON.stringify(measureChange({ span, special, seeds: some })));
  }
  console.log('\nLimits for the server', JSON.stringify(limits(seeds), null, 1));
  if (refused.length > 0) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) longCheck(Number(process.argv[2]) || 3000);
