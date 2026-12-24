/**
 * Pure checks for the score API. No Glide here, so the tests can run in Node.
 * The numbers come from sections 4, 5 and 15 of DESIGN.md. Change them together.
 */

export const MODES = ['runbook', 'live_queue']
export const PACES = ['standard', 'relaxed']
export const END_REASONS = ['all_changes_used', 'three_failed', 'shift_complete', 'budget_spent']
export const ENGINE_VERSION = 2

/** A run can be saved up to this long after it began. */
export const MAX_RUN_AGE_MS = 2 * 60 * 60 * 1000
/** Room for clock and network differences. */
export const CLOCK_SLACK_MS = 2000

const HOUR_MS = 15000
const HOURS = 8
const MAX_BUDGET = 5

/** For each best length: the highest score and the shortest time, with the two special changes that are best for it. */
const RUNBOOK_LIMITS = {
    0: { score: 0, seconds: 0 },
    3: { score: 90, seconds: 2 },
    4: { score: 490, seconds: 5 },
    5: { score: 1690, seconds: 8 },
    6: { score: 3610, seconds: 11 },
    7: { score: 6410, seconds: 13 },
    8: { score: 9610, seconds: 14 },
    9: { score: 13210, seconds: 15 },
    10: { score: 17210, seconds: 17 },
    11: { score: 21610, seconds: 18 },
    12: { score: 26410, seconds: 19 },
    13: { score: 31610, seconds: 21 },
    14: { score: 37210, seconds: 22 },
    15: { score: 43210, seconds: 23 },
    16: { score: 49610, seconds: 24 },
}

/** Just under the fastest runs of the engine. */
const RUNBOOK_MIN_SECONDS = { all_changes_used: 28, three_failed: 13.5 }

/** Just under the fastest way to lose all five marks in hour 1. */
const LIVE_QUEUE_MIN_SECONDS = 9

const LIVE_QUEUE_MAX_SCORE = [3500, 14500, 30000, 56000, 75000, 96000, 120000, 160000, 175000]

const NUMBER_FIELDS = ['score', 'duration_ms', 'best_length', 'hours_finished', 'budget_left', 'engine_version']
const SCORE_FIELDS = [...NUMBER_FIELDS, 'end_reason']
const START_FIELDS = ['mode', 'pace']

/**
 * True when the body is a plain object with exactly these fields.
 * @param {any} body
 * @param {string[]} fields
 */
function hasExactly(body, fields) {
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
        return false
    }
    const keys = Object.keys(body)
    return keys.length === fields.length && keys.every((key) => fields.includes(key))
}

/**
 * Shape of the "start a run" body.
 * @param {any} body
 * @returns {boolean}
 */
export function isStartBody(body) {
    return hasExactly(body, START_FIELDS) && MODES.includes(body.mode) && PACES.includes(body.pace)
}

/**
 * Shape of the "save a score" body: no missing or unknown field, whole numbers, a known end reason.
 * @param {any} body
 * @returns {boolean}
 */
export function isScoreBody(body) {
    return (
        hasExactly(body, SCORE_FIELDS) &&
        NUMBER_FIELDS.every((field) => Number.isSafeInteger(body[field])) &&
        END_REASONS.includes(body.end_reason)
    )
}

/**
 * Can this result come from a real run? The body has passed isScoreBody.
 * @param {{ mode: string, pace: string, elapsedMs: number, body: any }} input
 * @returns {{ ok: true } | { ok: false, rule: string }}
 */
export function checkResult({ mode, pace, elapsedMs, body }) {
    if (!MODES.includes(mode)) {
        return fail('mode')
    }
    if (!PACES.includes(pace)) {
        return fail('pace')
    }
    if (NUMBER_FIELDS.some((field) => body[field] < 0)) {
        return fail('negative')
    }
    if (body.engine_version !== ENGINE_VERSION) {
        return fail('engine_version')
    }
    // Written this way round so that an unreadable start time (NaN) fails.
    if (!(body.duration_ms <= elapsedMs + CLOCK_SLACK_MS)) {
        return fail('elapsed')
    }
    const factor = pace === 'relaxed' ? 1.5 : 1
    return mode === 'runbook' ? checkRunbook(body, factor) : checkLiveQueue(body, factor)
}

/**
 * @param {any} body
 * @param {number} factor
 * @returns {{ ok: true } | { ok: false, rule: string }}
 */
function checkRunbook(body, factor) {
    if (body.end_reason !== 'all_changes_used' && body.end_reason !== 'three_failed') {
        return fail('end_reason')
    }
    if (body.hours_finished !== 0) {
        return fail('hours_finished')
    }
    if (body.budget_left !== 0) {
        return fail('budget_left')
    }
    const limit = RUNBOOK_LIMITS[body.best_length]
    if (!limit) {
        return fail('best_length')
    }
    if (body.score > limit.score) {
        return fail('score')
    }
    const seconds = Math.max(limit.seconds, RUNBOOK_MIN_SECONDS[body.end_reason])
    if (body.duration_ms < seconds * 1000 * factor) {
        return fail('duration')
    }
    return { ok: true }
}

/**
 * @param {any} body
 * @param {number} factor
 * @returns {{ ok: true } | { ok: false, rule: string }}
 */
function checkLiveQueue(body, factor) {
    const hours = body.hours_finished
    const hourMs = HOUR_MS * factor
    if (body.best_length !== 0) {
        return fail('best_length')
    }
    if (body.end_reason === 'shift_complete') {
        if (hours !== HOURS) {
            return fail('hours_finished')
        }
        if (body.budget_left < 1 || body.budget_left > MAX_BUDGET) {
            return fail('budget_left')
        }
        if (body.duration_ms !== HOURS * hourMs) {
            return fail('duration')
        }
    } else if (body.end_reason === 'budget_spent') {
        if (hours >= HOURS) {
            return fail('hours_finished')
        }
        if (body.budget_left !== 0) {
            return fail('budget_left')
        }
        if (body.duration_ms < Math.max(hours * hourMs, LIVE_QUEUE_MIN_SECONDS * 1000 * factor) || body.duration_ms > (hours + 1) * hourMs) {
            return fail('duration')
        }
    } else {
        return fail('end_reason')
    }
    if (body.score > LIVE_QUEUE_MAX_SCORE[hours]) {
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
