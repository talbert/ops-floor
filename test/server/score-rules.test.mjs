import test from 'node:test'
import assert from 'node:assert/strict'
import { CLOCK_SLACK_MS, checkResult, isScoreBody, isStartBody } from '../../src/server/score-rules.js'

const PACES = [
    ['standard', 1],
    ['relaxed', 1.5],
]
const LONG_AGO = 7000000

const runbook = (change = {}) => ({
    score: 0,
    duration_ms: 600000,
    end_reason: 'three_failed',
    best_length: 0,
    hours_finished: 0,
    budget_left: 0,
    engine_version: 2,
    ...change,
})
const complete = (factor, change = {}) => ({
    score: 113000,
    duration_ms: 120000 * factor,
    end_reason: 'shift_complete',
    best_length: 0,
    hours_finished: 8,
    budget_left: 5,
    engine_version: 2,
    ...change,
})
const spent = (hours, factor, change = {}) => ({
    score: 0,
    duration_ms: Math.max(hours * 15000, 9000) * factor,
    end_reason: 'budget_spent',
    best_length: 0,
    hours_finished: hours,
    budget_left: 0,
    engine_version: 2,
    ...change,
})

const run = (mode, pace, body, elapsedMs = LONG_AGO) => checkResult({ mode, pace, elapsedMs, body })
const passes = (...args) => assert.deepEqual(run(...args), { ok: true })
const fails = (rule, ...args) => assert.deepEqual(run(...args), { ok: false, rule })

const RUNBOOK_TABLE = [
    [0, 0, 0],
    [3, 60, 2],
    [4, 380, 5],
    [5, 1430, 8],
    [6, 3110, 11],
    [7, 5560, 14],
    [8, 8360, 18],
    [9, 11510, 22],
    [10, 15010, 26],
    [11, 18860, 31],
    [12, 23060, 36],
    [13, 27610, 41],
    [14, 32510, 47],
    [15, 37760, 53],
    [16, 43360, 59],
]
const LIVE_QUEUE_TABLE = [3500, 10500, 26000, 53000, 75000, 92000, 120000, 160000]

test('start body: exact fields and known values only', () => {
    assert.equal(isStartBody({ mode: 'runbook', pace: 'standard' }), true)
    assert.equal(isStartBody({ mode: 'live_queue', pace: 'relaxed' }), true)
    for (const bad of [
        null,
        undefined,
        'x',
        [],
        {},
        { mode: 'runbook' },
        { mode: 'runbook', pace: 'slow' },
        { mode: 'toString', pace: 'standard' },
        { mode: ['runbook'], pace: 'standard' },
        { mode: 'runbook', pace: 'standard', player: 'x' },
    ]) {
        assert.equal(isStartBody(bad), false, JSON.stringify(bad))
    }
})

test('score body: no missing, unknown or non-whole value', () => {
    assert.equal(isScoreBody(runbook()), true)
    assert.equal(isScoreBody({ ...runbook(), player: 'x' }), false)
    for (const field of Object.keys(runbook())) {
        const body = runbook()
        delete body[field]
        assert.equal(isScoreBody(body), false, 'missing ' + field)
        assert.equal(isScoreBody({ ...body, other: 1 }), false, 'swapped ' + field)
    }
    for (const field of ['score', 'duration_ms', 'best_length', 'hours_finished', 'budget_left', 'engine_version']) {
        for (const value of [1.5, '1', null, true, NaN, Infinity, 2 ** 53]) {
            assert.equal(isScoreBody(runbook({ [field]: value })), false, field + ' ' + value)
        }
    }
    assert.equal(isScoreBody(runbook({ end_reason: 'gave_up' })), false)
    assert.equal(isScoreBody(null), false)
    assert.equal(isScoreBody([]), false)
})

test('an unknown mode or pace fails', () => {
    fails('mode', 'other', 'standard', runbook())
    fails('pace', 'runbook', 'other', runbook())
})

for (const [pace, factor] of PACES) {
    test(`${pace}: time since the start, with 2000 ms of slack`, () => {
        const body = runbook()
        passes('runbook', pace, body, body.duration_ms - CLOCK_SLACK_MS)
        fails('elapsed', 'runbook', pace, body, body.duration_ms - CLOCK_SLACK_MS - 1)
        fails('elapsed', 'runbook', pace, body, NaN)
    })

    test(`${pace}: engine version and negative values`, () => {
        fails('engine_version', 'runbook', pace, runbook({ engine_version: 3 }))
        fails('engine_version', 'runbook', pace, runbook({ engine_version: 1 }))
        for (const field of ['score', 'duration_ms', 'best_length', 'hours_finished', 'budget_left']) {
            fails('negative', 'runbook', pace, runbook({ [field]: -1 }))
        }
    })

    test(`${pace}: runbook score and time for every length`, () => {
        for (const [length, score, seconds] of RUNBOOK_TABLE) {
            const shortest = Math.max(seconds, 13.5) * 1000 * factor // 13.5 s: three failed changes
            const body = runbook({ best_length: length, score, duration_ms: shortest })
            passes('runbook', pace, body)
            fails('score', 'runbook', pace, { ...body, score: score + 1 })
            if (shortest > 0) {
                fails('duration', 'runbook', pace, { ...body, duration_ms: shortest - 1 })
            }
        }
        for (const length of [1, 2, 17]) {
            fails('best_length', 'runbook', pace, runbook({ best_length: length }))
        }
    })

    test(`${pace}: runbook end reasons and fields of the other mode`, () => {
        passes('runbook', pace, runbook({ end_reason: 'all_changes_used', duration_ms: 26000 * factor }))
        fails('duration', 'runbook', pace, runbook({ end_reason: 'all_changes_used', duration_ms: 26000 * factor - 1 }))
        fails('end_reason', 'runbook', pace, runbook({ end_reason: 'shift_complete' }))
        fails('end_reason', 'runbook', pace, runbook({ end_reason: 'budget_spent' }))
        fails('hours_finished', 'runbook', pace, runbook({ hours_finished: 1 }))
        fails('budget_left', 'runbook', pace, runbook({ budget_left: 1 }))
    })

    test(`${pace}: a complete shift`, () => {
        passes('live_queue', pace, complete(factor, { score: 175000 }))
        fails('score', 'live_queue', pace, complete(factor, { score: 175001 }))
        passes('live_queue', pace, complete(factor, { budget_left: 1 }))
        fails('budget_left', 'live_queue', pace, complete(factor, { budget_left: 0 }))
        fails('budget_left', 'live_queue', pace, complete(factor, { budget_left: 6 }))
        fails('hours_finished', 'live_queue', pace, complete(factor, { hours_finished: 7 }))
        fails('hours_finished', 'live_queue', pace, complete(factor, { hours_finished: 9 }))
        fails('duration', 'live_queue', pace, complete(factor, { duration_ms: 120000 * factor - 1 }))
        fails('duration', 'live_queue', pace, complete(factor, { duration_ms: 120000 * factor + 1 }))
        fails('best_length', 'live_queue', pace, complete(factor, { best_length: 3 }))
    })

    test(`${pace}: a spent error budget, for every hour`, () => {
        LIVE_QUEUE_TABLE.forEach((score, hours) => {
            const from = Math.max(hours * 15000, 9000) * factor
            const to = (hours + 1) * 15000 * factor
            passes('live_queue', pace, spent(hours, factor, { score }))
            passes('live_queue', pace, spent(hours, factor, { duration_ms: to }))
            fails('score', 'live_queue', pace, spent(hours, factor, { score: score + 1 }))
            fails('duration', 'live_queue', pace, spent(hours, factor, { duration_ms: to + 1 }))
            if (from > 0) {
                fails('duration', 'live_queue', pace, spent(hours, factor, { duration_ms: from - 1 }))
            }
        })
        fails('hours_finished', 'live_queue', pace, spent(8, factor))
        fails('budget_left', 'live_queue', pace, spent(3, factor, { budget_left: 1 }))
        fails('best_length', 'live_queue', pace, spent(3, factor, { best_length: 3 }))
    })

    test(`${pace}: live queue refuses the end reasons of the runbook`, () => {
        fails('end_reason', 'live_queue', pace, spent(3, factor, { end_reason: 'three_failed' }))
        fails('end_reason', 'live_queue', pace, spent(3, factor, { end_reason: 'all_changes_used' }))
    })
}
