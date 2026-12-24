// Runs the REST handlers against a small stand-in for Glide, with a unique index on run_id.
// This checks the order of work. It does not prove what the real database does.
import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { call, db, resetDb, toText } from './glide-stand-in.mjs'

const { saveScore, startRun } = await import('../../src/server/score-api.ts')

const start = (mode = 'runbook', pace = 'standard') => call(startRun, { mode, pace })
const save = (runId, body) => call(saveScore, body, { run_id: runId })
const good = (change = {}) => ({
    score: 850,
    duration_ms: 94000,
    end_reason: 'three_failed',
    best_length: 7,
    hours_finished: 0,
    budget_left: 0,
    engine_version: 2,
    ...change,
})
const isError = (answer, status, code) => {
    assert.equal(answer.status, status)
    assert.equal(answer.body.error.code, code)
    assert.ok(answer.body.error.message)
}

beforeEach(resetDb)

test('start: issues a run id and a seed, and best is null at first', () => {
    const { status, body } = start('live_queue', 'relaxed')
    assert.equal(status, 201)
    assert.match(body.run_id, /^[0-9a-f]{32}$/)
    assert.ok(Number.isInteger(body.seed) && body.seed >= 1 && body.seed <= 2147483646)
    assert.equal(body.best, null)
    assert.equal(db.runs[0].player, 'user-a')
})

test('start: refuses a bad body and writes nothing', () => {
    for (const bad of ['', 'not json', '[]', 'null', { mode: 'runbook' }, { mode: 'runbook', pace: 'standard', x: 1 }]) {
        isError(call(startRun, bad), 400, 'invalid_body')
    }
    isError(call(startRun, ' '.repeat(3000) + '{}'), 400, 'invalid_body')
    assert.equal(db.runs.length, 0)
})

test('start: leaves each player one open run in each mode, and other players keep theirs', () => {
    const hour = 3600000
    const row = (player, age, mode = 'runbook') => ({ run_id: player + age, player, mode, started_at: toText(db.now - age * hour) })
    db.runs.push(row('user-a', 25), row('user-a', 23), row('user-b', 25), row('user-a', 1, 'live_queue'))
    const { body } = start()
    assert.deepEqual(db.runs.map((run) => run.run_id), ['user-b25', 'user-a1', body.run_id])
})

test('save: new row, then a repeat returns the stored row', () => {
    const id = start().body.run_id
    db.now += 100000
    const first = save(id, good())
    assert.equal(first.status, 201)
    assert.deepEqual(first.body, { duplicate: false, number: 'OFS1001', score: 850, best: 850, is_best: true, rank: 1 })
    const again = save(id, good({ score: 900 }))
    assert.equal(again.status, 200)
    assert.deepEqual(again.body, { ...first.body, duplicate: true })
    assert.equal(db.scores.length, 1)
})

test('save: two at the same moment give one row', () => {
    const id = start().body.run_id
    db.now += 100000
    db.beforeInsert = () => {
        db.beforeInsert = null
        assert.equal(save(id, good()).status, 201)
    }
    const late = save(id, good())
    assert.equal(late.status, 200)
    assert.equal(late.body.duplicate, true)
    assert.equal(db.scores.length, 1)
})

test('save: rank and best count only the same mode and pace', () => {
    const add = (player, mode, pace, score) => db.scores.push({ run_id: 'r' + db.scores.length, player, mode, pace, score, engine_version: 2 })
    add('user-b', 'runbook', 'standard', 900)
    add('user-b', 'runbook', 'standard', 850)
    add('user-a', 'runbook', 'standard', 2000)
    add('user-b', 'runbook', 'relaxed', 5000)
    const run = start().body
    assert.equal(run.best, 2000)
    db.now += 100000
    const { body } = save(run.run_id, good())
    assert.equal(body.rank, 3)
    assert.equal(body.best, 2000)
    assert.equal(body.is_best, false)
})

test('season: best and rank do not see the scores of season 1', () => {
    const add = (player, score, engine_version) =>
        db.scores.push({ run_id: 'r' + db.scores.length, player, mode: 'runbook', pace: 'standard', score, engine_version })
    add('user-a', 2000, 1)
    add('user-b', 1900, 1)
    assert.equal(start().body.best, null)
    add('user-a', 300, 2)
    add('user-b', 900, 2)
    const run = start().body
    assert.equal(run.best, 300)
    db.now += 100000
    const { body } = save(run.run_id, good())
    assert.deepEqual([body.rank, body.best, body.is_best], [2, 850, true])
})

test('season: a page with the old engine cannot save, and a repeat of an old score stands among its own', () => {
    const run = start().body
    db.now += 100000
    isError(save(run.run_id, good({ engine_version: 1 })), 422, 'implausible')
    assert.equal(db.scores.length, 0)

    const old = (run_id, score) => db.scores.push({ run_id, player: 'user-a', mode: 'runbook', pace: 'standard', score, engine_version: 1 })
    old('e'.repeat(32), 700)
    old('d'.repeat(32), 800)
    assert.equal(save(run.run_id, good({ score: 5000 })).status, 201)
    const { status, body } = save('e'.repeat(32), good())
    assert.equal(status, 200)
    assert.deepEqual([body.duplicate, body.score, body.best, body.is_best, body.rank], [true, 700, 800, false, 2])
})

test('save: errors of the contract', () => {
    const id = start().body.run_id
    db.now += 100000
    isError(save(id, { ...good(), player: 'user-b' }), 400, 'invalid_body')
    isError(save('no-such-run', good()), 404, 'run_not_found')
    isError(save('f'.repeat(32), good()), 404, 'run_not_found')
    isError(save(id, good({ score: 5561 })), 422, 'implausible')
    db.user = 'user-b'
    isError(save(id, good()), 404, 'run_not_found')
    db.user = 'user-a'
    assert.equal(save(id, good()).status, 201)
    db.user = 'user-b'
    isError(save(id, good()), 404, 'run_not_found')
})

test('save: two hours is the limit', () => {
    const id = start().body.run_id
    const began = db.now
    db.now = began + 7200001
    isError(save(id, good()), 409, 'run_expired')
    db.now = began + 7200000
    assert.equal(save(id, good()).status, 201)
})

test('save: a failed insert is reported and logged', () => {
    const id = start().body.run_id
    db.now += 100000
    db.failInsert = true
    isError(save(id, good()), 500, 'save_failed')
    assert.equal(db.errors.length, 1)
})
