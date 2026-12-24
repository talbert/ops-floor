/**
 * Pure checks for the facts of a run. No Glide here, so the tests can run in Node.
 * Facts are for charts only. Facts that do not fit are dropped, and the score is still saved.
 * The numbers follow from sections 4 and 5 of DESIGN.md. Change them together.
 */

export const SERVICES = [
    'website', 'email', 'payroll', 'service_desk', 'server', 'dns',
    'database', 'sign_in', 'power', 'network', 'storage', 'directory',
]

const RUNBOOK_FACTS = ['changes_closed', 'changes_failed', 'lost_by_adding', 'backouts_saved']
const LIVE_QUEUE_FACTS = [
    'tickets_closed', 'tickets_lapsed', 'holds_pressed', 'problems_fixed', 'problems_escalated', 'best_streak',
]
/** The facts that are whole numbers. `worst_service` is the only text. */
export const NUMBER_FACTS = [...RUNBOOK_FACTS, ...LIVE_QUEUE_FACTS]

const CHANGES = 6
const MAX_FAILED = 3
const HOURS = 8
const FIRST_BUDGET = 5
/**
 * The most tickets in a shift of this many begun hours: every try lands, and each hour from hour 4 has a problem.
 * One more than that count, because a quiet spell can move a try over the start of an hour.
 */
const MOST_TICKETS = [0, 14, 29, 45, 64, 86, 110, 137, 170]

/** Points of Live Queue: the most for one ticket before the streak counts, a clean hour, a whole shift and each mark left. */
const MOST_TICKET_POINTS = 300
const CLEAN_HOUR_POINTS = 200
const SHIFT_POINTS = 1000
const MARK_POINTS = 200

/**
 * Do these facts belong to this score? The score body has passed checkResult.
 * @param {{ mode: string, body: any, facts: any }} input
 * @returns {{ ok: true } | { ok: false, rule: string }}
 */
export function checkFacts({ mode, body, facts }) {
    if (facts === null || typeof facts !== 'object' || Array.isArray(facts)) {
        return fail('shape')
    }
    const names = Object.keys(facts)
    if (names.length !== NUMBER_FACTS.length + 1 || typeof facts.worst_service !== 'string') {
        return fail('shape')
    }
    if (!NUMBER_FACTS.every((name) => Number.isSafeInteger(facts[name]) && facts[name] >= 0)) {
        return fail('number')
    }
    if (facts.worst_service !== '' && !SERVICES.includes(facts.worst_service)) {
        return fail('worst_service')
    }
    return mode === 'runbook' ? checkRunbook(body, facts) : checkLiveQueue(body, facts)
}

/** The points at risk after clean runs of 3, 4, ... up to `length` steps in one change. */
function mostAtRisk(length) {
    let points = 0
    for (let steps = 3; steps <= length; steps += 1) {
        points += 10 * steps * Math.min(5, steps - 2)
    }
    return points
}

/**
 * @param {any} body
 * @param {any} facts
 */
function checkRunbook(body, facts) {
    if (facts.worst_service !== '' || LIVE_QUEUE_FACTS.some((name) => facts[name] !== 0)) {
        return fail('other_mode')
    }
    const { changes_closed: closed, changes_failed: failed, lost_by_adding: lost, backouts_saved: saved } = facts
    const fits =
        body.end_reason === 'three_failed'
            ? failed === MAX_FAILED && closed + failed <= CHANGES
            : failed < MAX_FAILED && closed + failed === CHANGES
    if (!fits) {
        return fail('changes')
    }
    // A back-out saves half, rounded down. A clean run of 16 steps closes the change, so it is never at risk.
    if (saved > lost || saved + lost > failed * mostAtRisk(Math.min(15, body.best_length))) {
        return fail('back_outs')
    }
    if (body.score < saved + 30 * closed || body.score > saved + closed * mostAtRisk(body.best_length)) {
        return fail('score')
    }
    return { ok: true }
}

/**
 * The most that the streak can make of this many closed tickets, when no streak is longer than `best`.
 * Tickets count once, from the 10th in a row twice, and from the 25th three times. So full streaks give the most.
 * @param {number} closed
 * @param {number} best
 */
function streakWeight(closed, best) {
    const weight = (/** @type {number} */ row) => row + Math.max(0, row - 9) + Math.max(0, row - 24)
    return closed === 0 ? 0 : Math.floor(closed / best) * weight(best) + weight(closed % best)
}

/**
 * @param {any} body
 * @param {any} facts
 */
function checkLiveQueue(body, facts) {
    if (RUNBOOK_FACTS.some((name) => facts[name] !== 0)) {
        return fail('other_mode')
    }
    const { tickets_closed: closed, problems_fixed: fixed, problems_escalated: escalated, best_streak: streak } = facts
    const losses = facts.tickets_lapsed + facts.holds_pressed
    const { budget_left: budget, hours_finished: hours } = body
    const complete = body.end_reason === 'shift_complete'
    const begun = complete ? HOURS : hours + 1
    if (closed + losses > MOST_TICKETS[begun]) {
        return fail('tickets')
    }
    // A loss costs 1 mark, or 2 for a major that runs out. A finished hour with no loss gives back one mark at most.
    const cleanHours = complete && losses > 0 ? hours - 1 : hours
    if (losses > FIRST_BUDGET + cleanHours - budget || 2 * facts.tickets_lapsed + facts.holds_pressed < FIRST_BUDGET - budget) {
        return fail('losses')
    }
    if (fixed > closed || fixed + escalated > Math.max(0, begun - 3)) {
        return fail('problems')
    }
    const unbroken = losses === 0 && escalated === 0
    if (streak > closed || (closed > 0 && streak === 0) || (unbroken && streak !== closed)) {
        return fail('best_streak')
    }
    if ((facts.worst_service === '') !== (losses === 0)) {
        return fail('worst_service')
    }
    // Only a problem that became a major closes for no points.
    const most = MOST_TICKET_POINTS * streakWeight(closed, streak) + CLEAN_HOUR_POINTS * cleanHours
        + (complete ? SHIFT_POINTS + MARK_POINTS * budget : 0)
    if (body.score < 50 * (closed - escalated) || body.score > most) {
        return fail('score')
    }
    return { ok: true }
}

/**
 * @param {string} rule
 * @returns {{ ok: false, rule: string }}
 */
function fail(rule) {
    return { ok: false, rule }
}
