import test from 'node:test'
import assert from 'node:assert/strict'
import { NUMBER_FACTS, SERVICES, checkFacts } from '../../src/server/run-facts.js'
import { SQUARES } from '../../src/client/game/squares.js'
import { toScoreBody } from '../../src/client/game/api.js'
import {
    MODES, PACES, playCarefulQueue, playMixed, playPerfectQueue, playRandom, playRunbook, start, toFacts,
} from '../engine/helpers.mjs'

const check = (result, change = {}) =>
    checkFacts({ mode: result.mode, body: toScoreBody(result), facts: { ...toFacts(result), ...change } })
const none = Object.fromEntries([...NUMBER_FACTS.map((name) => [name, 0]), ['worst_service', '']])

test('the service codes are the codes of the board', () => {
    assert.deepEqual(SERVICES, SQUARES.map((square) => square.code))
})

test('facts of real runs always fit', () => {
    const seen = new Set()
    const players = {
        random: (run, seed) => playRandom(run, { beat: 120 + (seed % 7) * 60, seed }),
        mixed: playMixed,
        perfect: (run) => (run.state.live ? playPerfectQueue(run) : playRunbook(run, { goal: (change) => change + 4 })),
        careful: (run, seed) => {
            if (run.state.live) return playCarefulQueue(run, { beat: 200 + (seed % 5) * 60, seeMs: 250 })
            const limit = 4 + (seed % 9)
            const canPress = (length, phase) => length <= limit || phase === 'backout_input'
            return playRunbook(run, { goal: () => limit + (seed % 3), canPress })
        },
        // Closes nothing: every change times out, every ticket lapses.
        idle: (run) => {
            while (!run.over()) run.next()
        },
    }
    for (const mode of MODES) {
        for (const pace of PACES) {
            for (let seed = 1; seed <= 100; seed += 1) {
                for (const [name, play] of Object.entries(players)) {
                    const run = start(mode, pace, seed)
                    play(run, seed)
                    const result = run.result()
                    assert.deepEqual(check(result), { ok: true }, `${name} ${JSON.stringify(result)}`)
                    seen.add(result.endReason)
                }
            }
        }
    }
    assert.deepEqual([...seen].sort(), ['all_changes_used', 'budget_spent', 'shift_complete', 'three_failed'])
})

test('a wrong shape is refused', () => {
    const body = { score: 0, best_length: 0, end_reason: 'three_failed' }
    const rule = (facts) => checkFacts({ mode: 'runbook', body, facts }).rule
    assert.equal(rule({ ...none, changes_failed: 3 }), undefined)
    for (const facts of [null, 'x', [], {}, { ...none, player: 'x' }, { ...none, worst_service: 0 }]) assert.equal(rule(facts), 'shape')
    const { best_streak: _gone, ...missing } = none
    assert.equal(rule({ ...missing, other: 0 }), 'number')
    for (const value of [-1, 1.5, '1', null]) assert.equal(rule({ ...none, changes_failed: value }), 'number')
    assert.equal(rule({ ...none, worst_service: 'fax' }), 'worst_service')
})

test('runbook facts that do not fit the score are refused', () => {
    // Two changes closed at 3 and 4 steps, three failed, one of them backed out after 3 to 6 steps: 30 + 80 + 250 = 360.
    const body = { score: 360, best_length: 6, end_reason: 'three_failed' }
    const facts = { ...none, changes_closed: 2, changes_failed: 3, lost_by_adding: 250, backouts_saved: 250 }
    const rule = (change, other = {}) => checkFacts({ mode: 'runbook', body: { ...body, ...other }, facts: { ...facts, ...change } }).rule
    assert.equal(rule({}), undefined)
    assert.equal(rule({ tickets_closed: 1 }), 'other_mode')
    assert.equal(rule({ worst_service: 'dns' }), 'other_mode')
    assert.equal(rule({ changes_failed: 2 }), 'changes')
    assert.equal(rule({ changes_closed: 4 }), 'changes')
    assert.equal(rule({ changes_failed: 3, changes_closed: 3 }, { end_reason: 'all_changes_used' }), 'changes')
    assert.equal(rule({ backouts_saved: 251 }), 'back_outs')
    // 500 points at risk is the most for a longest runbook of 6 steps, and double in the last change and in an emergency: 5 x 500 for 3 changes.
    assert.equal(rule({ lost_by_adding: 2250 }), undefined)
    assert.equal(rule({ lost_by_adding: 2251 }), 'back_outs')
    assert.equal(rule({}, { score: 309 }), 'score')
    assert.equal(rule({}, { score: 250 + 4 * 500 }), undefined)
    assert.equal(rule({}, { score: 250 + 4 * 500 + 1 }), 'score')
})

test('live queue facts that do not fit the score are refused', () => {
    const body = { score: 5000, hours_finished: 5, budget_left: 0, end_reason: 'budget_spent' }
    const facts = { ...none, tickets_closed: 40, tickets_lapsed: 4, holds_pressed: 2, problems_fixed: 1, problems_escalated: 1, best_streak: 12, worst_service: 'dns' }
    const rule = (change, other = {}) => checkFacts({ mode: 'live_queue', body: { ...body, ...other }, facts: { ...facts, ...change } }).rule
    assert.equal(rule({}), undefined)
    assert.equal(rule({ changes_closed: 1 }), 'other_mode')
    assert.equal(rule({ tickets_closed: 135 }, { score: 20000 }), undefined)
    assert.equal(rule({ tickets_closed: 136 }, { score: 20000 }), 'tickets')
    assert.equal(rule({ tickets_lapsed: 9 }), 'losses')
    assert.equal(rule({ tickets_lapsed: 0 }), 'losses')
    assert.equal(rule({ problems_fixed: 2 }), 'problems')
    assert.equal(rule({ tickets_closed: 0, best_streak: 0 }), 'problems')
    assert.equal(rule({ best_streak: 41 }), 'best_streak')
    assert.equal(rule({ best_streak: 0 }), 'best_streak')
    assert.equal(rule({ worst_service: '' }), 'worst_service')
    assert.equal(rule({}, { score: 1949 }), 'score')
    const whole = { score: 40000, hours_finished: 8, budget_left: 5, end_reason: 'shift_complete' }
    const clean = { tickets_closed: 120, tickets_lapsed: 0, holds_pressed: 0, problems_fixed: 4, problems_escalated: 0, best_streak: 120, worst_service: '' }
    assert.equal(rule(clean, whole), undefined)
    assert.equal(rule({ ...clean, problems_fixed: 5 }, whole), 'problems')
    assert.equal(rule({ ...clean, best_streak: 119 }, whole), 'best_streak')
    assert.equal(rule({ ...clean, worst_service: 'dns' }, whole), 'worst_service')
    assert.equal(rule(clean, { ...whole, budget_left: 4 }), 'losses', 'no loss leaves the whole budget')
})

test('live queue: the most points and the marks, at the limit and one past it', () => {
    const rule = (facts, body) => checkFacts({ mode: 'live_queue', body: { hours_finished: 8, budget_left: 5, end_reason: 'shift_complete', ...body },
        facts: { ...none, ...facts } }).rule
    // Nothing closed and nothing lost: 8 clean hours, the shift, 5 marks and the most that HOLD squares pay in patch night.
    assert.equal(rule({}, { score: 26600 }), undefined)
    assert.equal(rule({}, { score: 26601 }), 'score')
    assert.equal(rule({}, { score: 175000 }), 'score')
    // 26 in a row: 9 once, 15 twice, 2 three times. A ticket pays 300 at most, and three times that on DNS.
    const row = { tickets_closed: 26, best_streak: 26 }
    assert.equal(rule(row, { score: 45 * 900 + 26600 }), undefined)
    assert.equal(rule(row, { score: 45 * 900 + 26601 }), 'score')
    // The same tickets with one loss and no streak above 10. A miss costs one level, so 17 can count twice. 7 clean hours.
    const lost = { ...row, best_streak: 10, tickets_lapsed: 1, worst_service: 'dns' }
    assert.equal(rule(lost, { score: 43 * 900 + 26400 }), undefined)
    assert.equal(rule(lost, { score: 43 * 900 + 26401 }), 'score')
    // Before hour 4 there is no special hour: no triple points and no pay for a HOLD. A busy hour 2 or 3 pays double.
    const short = { tickets_closed: 10, best_streak: 10, tickets_lapsed: 5, worst_service: 'dns' }
    const ended = { budget_left: 0, end_reason: 'budget_spent' }
    assert.equal(rule(short, { ...ended, hours_finished: 2, score: 11 * 600 + 400 }), undefined)
    assert.equal(rule(short, { ...ended, hours_finished: 2, score: 11 * 600 + 401 }), 'score')
    assert.equal(rule(short, { ...ended, hours_finished: 0, score: 11 * 300 }), undefined)
    assert.equal(rule(short, { ...ended, hours_finished: 0, score: 11 * 300 + 1 }), 'score')
    assert.equal(rule(short, { ...ended, hours_finished: 3, score: 11 * 900 + 15600 }), undefined)
    assert.equal(rule(short, { ...ended, hours_finished: 3, score: 11 * 900 + 15601 }), 'score')
    // One lapse costs 2 marks at most. Twelve losses with 7 clean hours leave no mark.
    assert.equal(rule(lost, { score: 5000, budget_left: 3 }), undefined)
    assert.equal(rule(lost, { score: 5000, budget_left: 2 }), 'losses')
    assert.equal(rule({ ...lost, tickets_lapsed: 11 }, { score: 5000, budget_left: 1 }), undefined)
    assert.equal(rule({ ...lost, tickets_lapsed: 12 }, { score: 5000, budget_left: 1 }), 'losses')
})
