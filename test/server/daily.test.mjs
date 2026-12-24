// The shift of the day, through the same functions that the brokers and the REST route call. The stand-in for Glide has a
// unique index on claim and on run_id. It checks the order of work. The race on a real database is probe 1 of DESIGN-daily.md.
import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { call, db, resetDb } from './glide-stand-in.mjs'
import { NAMES, clockOf, dayOf, dayOfPlan, msToNextDay, nextDay, shiftOf, streakOf } from '../../src/server/daily-rules.js'

const api = await import('../../src/server/score-api.ts')
const { REISSUE_AFTER_MS } = await import('../../src/server/daily-core.ts')
const HOUR = 3600000
const as = (user, work) => {
    const before = db.user
    db.user = user
    try {
        return work()
    } finally {
        db.user = before
    }
}
const today = () => dayOf(db.now)
const start = (more = {}) => api.startRunForPage({ mode: shiftOf(today()).mode, pace: 'standard', plan: `daily-${today()}`, round: 1, ...more })
const note = (what, runId = '') => api.noteDailyForPage({ run_id: runId, note: what, round: 1 })
const read = () => call(api.dailyShift, '').body
const body = (score) => ({ score, duration_ms: 94000, end_reason: 'three_failed', best_length: 7, hours_finished: 0, budget_left: 0, engine_version: 2 })
const save = (runId, score) => api.saveScoreForPage({ run_id: runId, score: body(score), round: 1 })
/** One whole ranked try. */
function play(user, score, more) {
    return as(user, () => {
        const { data } = start(more)
        note('opened', data.run_id)
        db.now += 100000
        return save(data.run_id, score)
    })
}
const triesOf = (player) => db.dailies.filter((row) => row.player === player).length

// 2026-12-17 is a Thursday with the game Runbook. 17:00 UTC is 10:00 in Denver.
beforeEach(() => {
    resetDb()
    db.now = Date.UTC(2026, 11, 17, 17)
})

// ---- the calendar ----

test('the day and the clock of Denver, each half hour of 10 years, as the browser works them out', () => {
    const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Denver', dateStyle: 'short' })
    const time = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', timeStyle: 'short' })
    for (let ms = Date.UTC(2026, 0, 1); ms < Date.UTC(2036, 0, 1); ms += HOUR / 2) {
        assert.equal(dayOf(ms), date.format(ms))
        assert.equal(clockOf(ms), time.format(ms).replace(/\s/g, ' '))
    }
})

test('the time to the next day in Denver ends exactly at its first moment, also when the clock changes', () => {
    for (let ms = Date.UTC(2026, 0, 1, 0, 7); ms < Date.UTC(2036, 0, 1); ms += 5 * HOUR) {
        const next = ms + msToNextDay(ms)
        assert.deepEqual([dayOf(next), dayOf(next - 1)], [nextDay(dayOf(ms)), dayOf(ms)])
    }
})

test('the two games take turns, and each name keeps its day of the week', () => {
    assert.deepEqual(shiftOf('2026-12-17'), { day: '2026-12-17', mode: 'runbook', name: 'It Was DNS', line: 'It is always DNS.' })
    let day = '2026-12-24'
    const seen = new Set()
    for (let i = 0; i < 70; i += 1) {
        const [now, next] = [shiftOf(day), shiftOf(nextDay(day))]
        assert.notEqual(now.mode, next.mode)
        const weekday = new Date(day + 'T12:00:00Z').getUTCDay()
        if (/Friday/.test(now.name)) assert.equal(weekday, 5, now.name)
        if (/Monday/.test(now.name)) assert.equal(weekday, 1, now.name)
        if (/Tuesday/.test(now.name)) assert.equal(weekday, 2, now.name)
        if (/Sunday/.test(now.name)) assert.equal(weekday, 0, now.name)
        seen.add(now.name + now.mode)
        day = nextDay(day)
    }
    assert.equal(seen.size, 70, 'each name comes with both games')
})

test('names and lines fit their column and their card', () => {
    assert.equal(NAMES.length, 35)
    assert.equal(new Set(NAMES.map(([name]) => name)).size, 35)
    for (const [name, line] of NAMES) assert.ok(name.length <= 32 && line.length <= 48, name)
})

test('only a plan with a whole day asks for the shift of the day', () => {
    assert.equal(dayOfPlan('daily-2026-12-24'), '2026-12-24')
    for (const other of ['', 'daily', 'daily-', 'daily-2026-12-24x', 'b'.repeat(32), null, undefined, {}, 5]) assert.equal(dayOfPlan(other), '')
})

test('streak: weekends without a try do not end it, a missed workday does, and today is still open', () => {
    // 2026-12-24 is a Thursday, the 19th and 20th are a weekend.
    const days = ['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-21', '2026-12-22', '2026-12-23']
    assert.equal(streakOf(days, '2026-12-24'), 6)
    assert.equal(streakOf([...days, '2026-12-24'], '2026-12-24'), 7)
    assert.equal(streakOf([...days, '2026-12-19'], '2026-12-24'), 7, 'a weekend day counts when it was played')
    assert.equal(streakOf(days.filter((day) => day !== '2026-12-22'), '2026-12-24'), 1)
    assert.equal(streakOf(['2026-12-22'], '2026-12-24'), 0)
    assert.equal(streakOf([], '2026-12-24'), 0)
})

// ---- the seed ----

test('seed: it does not exist before the first start, is the same for everybody, and the Lobby never tells it', () => {
    read()
    assert.equal(db.runs.length, 0)
    const { seed } = start().data
    assert.ok(seed >= 1 && seed <= 2147483646)
    assert.equal(as('user-b', () => start({ pace: 'relaxed' })).data.seed, seed)
    const text = JSON.stringify([read(), as('user-c', read)])
    assert.equal(text.includes(String(seed)), false)
    assert.equal(/run_id|seed/.test(text), false)
    assert.equal(JSON.stringify(db.dailies).includes(String(seed)), false, 'the table that players read does not hold it')
})

test('seed: two players who start first at the same moment get one seed', () => {
    let other
    db.beforeInsert = (row) => {
        if (!String(row.values.run_id).startsWith('day-')) return
        db.beforeInsert = null
        other = as('user-b', start)
    }
    const mine = start()
    assert.equal(mine.data.seed, other.data.seed)
    assert.equal(db.runs.filter((run) => run.run_id.startsWith('day-')).length, 1)
})

// ---- one ranked try ----

for (const throwOnRepeat of [false, true]) {
    test(`two starts of one player at the same moment give one try (the database ${throwOnRepeat ? 'throws' : 'gives null'})`, () => {
        db.throwOnRepeat = throwOnRepeat
        let other
        db.beforeInsert = (row) => {
            if (!row.values.claim) return
            db.beforeInsert = null
            other = start()
        }
        const late = start()
        assert.equal(other.ok, true)
        assert.deepEqual([late.ok, late.code, 'seed' in late], [false, 'daily_starting', false])
        assert.equal(triesOf('user-a'), 1)
        assert.equal(db.runs.filter((run) => run.player === 'user-a').length, 1)
    })
}

test('the ranked run is saved once, and its place comes back', () => {
    play('user-b', 900)
    const first = play('user-a', 850)
    assert.deepEqual(first.data.daily, { place: 2, of: 2, streak: 1 })
    const own = db.dailies.find((row) => row.player === 'user-a')
    assert.deepEqual([own.state, own.points, own.score], ['saved', 850, first.data.sys_id])
    const again = save(own.run_id, 5000)
    assert.deepEqual([again.data.duplicate, again.data.score, again.data.daily.place], [true, 850, 2])
    assert.equal(db.scores.length, 2)
})

test('after the ranked try: practice on the same board, as often as the player likes, and nothing is written', () => {
    const { seed } = start().data
    note('opened')
    db.now += 100000
    save(db.dailies[0].run_id, 850)
    const before = JSON.stringify([db.runs, db.dailies, db.scores])
    for (let i = 0; i < 5; i += 1) {
        const answer = start({ pace: 'relaxed' })
        assert.deepEqual([answer.ok, answer.code, answer.seed], [false, 'daily_used', seed])
    }
    assert.equal(JSON.stringify([db.runs, db.dailies, db.scores]), before)
})

test('an open ranked try gives no seed for practice in another tab, for two hours', () => {
    start()
    note('opened')
    db.now += 2 * HOUR
    assert.deepEqual([start().code, 'seed' in start()], ['daily_open', false])
    db.now += 1000
    assert.equal(start().code, 'daily_used')
    assert.ok(start().seed)
})

// ---- a lost connection ----

test('the answer of the start got lost: the same run comes again, and the clock of the save starts again', () => {
    const lost = start().data
    db.now += REISSUE_AFTER_MS - 1000
    assert.equal(start().code, 'daily_starting')
    db.now += HOUR
    const again = start({ pace: 'relaxed' }).data
    assert.equal(again.seed, lost.seed)
    assert.match(again.run_id, /^[0-9a-f]{32}$/)
    assert.notEqual(again.run_id, lost.run_id, 'a late answer of the first start can save nothing')
    assert.equal(save(lost.run_id, 900).code, 'run_not_found')
    assert.equal(db.dailies[0].pace, 'relaxed')
    assert.equal(db.runs.find((run) => run.run_id === again.run_id).pace, 'relaxed')
    note('opened')
    db.now += 1.9 * HOUR
    assert.equal(save(again.run_id, 850).ok, true)
    assert.equal(triesOf('user-a'), 1)
})

for (const throwOnRepeat of [false, true]) {
    test(`a lost try that starts again in two browsers at the same moment runs in one (the database ${throwOnRepeat ? 'throws' : 'gives null'})`, () => {
        start()
        db.throwOnRepeat = throwOnRepeat
        db.now += 10000
        let other
        db.beforeInsert = (row) => {
            if (row.table !== 'x_906694_opsfloor_run') return
            db.beforeInsert = null
            other = start()
        }
        const late = start()
        assert.equal(other.ok, true)
        assert.deepEqual([late.ok, late.code, 'seed' in late], [false, 'daily_starting', false])
        assert.equal(db.runs.filter((run) => run.player === 'user-a').length, 1)
        assert.equal(db.dailies[0].run_id, other.data.run_id)
    })
}

test('a second start that breaks off between its two writes does not lock the try', () => {
    start()
    db.now += 10000
    db.failUpdate = true
    assert.equal(start().code, 'save_failed')
    db.failUpdate = false
    assert.equal(start().code, 'daily_starting')
    db.now += 10000
    const { data } = start()
    note('opened', data.run_id)
    db.now += 100000
    assert.equal(save(data.run_id, 850).data.daily.place, 1)
})

test('the run row could not be written: the try is not lost', () => {
    db.beforeInsert = (row) => {
        db.failInsert = row.values.player === 'user-a' && !row.values.claim
    }
    assert.equal(start().code, 'save_failed')
    db.beforeInsert = null
    db.failInsert = false
    db.now += 10000
    assert.equal(start().ok, true)
    assert.equal(db.dailies.length, 1)
})

test('a normal run of the same game does not cost the ranked try its score', () => {
    const { run_id: runId } = start().data
    note('opened')
    api.startRunForPage({ mode: 'runbook', pace: 'standard', plan: '', round: 2 })
    db.now += 100000
    assert.equal(save(runId, 850).data.daily.place, 1)
})

test('the score was saved but the second step got lost: the next look at the Lobby puts it right', () => {
    const { run_id: runId } = start().data
    db.now += 100000
    db.failUpdate = true
    const answer = save(runId, 850)
    assert.equal(answer.ok, true, 'the player still gets the score')
    assert.equal(db.dailies[0].state, 'issued')
    db.failUpdate = false
    assert.deepEqual(read().mine, { state: 'saved', pace: 'standard', points: 850, place: 1, of: 1 })
})

test('a score whose second step is not written yet counts at once for everybody', () => {
    const { run_id: runId } = start().data
    db.now += 100000
    db.failUpdate = true
    save(runId, 850)
    db.failUpdate = false
    assert.deepEqual(as('user-b', read).boards.standard.top, [{ place: 1, player: 'Name of user-a', points: 850 }])
})

/** Saves the score of a try, but the second write gets lost. */
function saveHalf(runId, score) {
    db.failUpdate = true
    assert.equal(save(runId, score).ok, true)
    db.failUpdate = false
}

test('a lost second step of a run over midnight, or of an older day, is put right too', () => {
    db.now = Date.UTC(2026, 11, 18, 6, 59) // 23:59 in Denver
    const over = start().data
    note('opened', over.run_id)
    db.now += 100000
    saveHalf(over.run_id, 850)
    const [day] = read().my_days
    assert.deepEqual([day.day, day.points, day.score, day.is_open], ['2026-12-17', 850, db.scores[0].sys_id, false])
    assert.equal(db.dailies[0].state, 'saved')

    const noon = start({ mode: 'live_queue' }).data // the note "opened" got lost as well
    db.now += 100000
    db.failUpdate = true
    assert.equal(api.saveScoreForPage({ run_id: noon.run_id, round: 1, score: { ...body(100), duration_ms: 40000, end_reason: 'budget_spent', best_length: 0, hours_finished: 2 } }).ok, true)
    db.failUpdate = false
    db.now += 72 * HOUR
    assert.deepEqual(read().my_days.map((one) => one.points), [100, 850])
    assert.equal(read().days_played, 2, 'the repair comes before the days are counted')
})

test('a place of the day counts a score whose second step got lost', () => {
    const other = as('user-b', () => start()).data
    db.now += 100000
    as('user-b', () => saveHalf(other.run_id, 900))
    const mine = start().data
    db.now += 100000
    assert.deepEqual([save(mine.run_id, 850).data.daily.place, db.dailies.map((row) => row.state)], [2, ['saved', 'saved']])
})

test('a try that cannot be put right does not close the Lobby', () => {
    const { run_id: runId } = start().data
    db.now += 100000
    saveHalf(runId, 850)
    db.failUpdate = true
    assert.equal(read().name, 'It Was DNS')
    assert.match(db.warnings.at(-1), /could not be put right/)
})

test('the player ends the try: no score can come, practice opens, the day still counts', () => {
    const { run_id: runId, seed } = start().data
    note('opened', runId)
    assert.equal(read().mine.state, 'open')
    assert.equal(read().my_days[0].is_open, true)
    assert.equal(note('left').ok, true) // from the Lobby, which does not know the run id
    assert.equal(save(runId, 850).code, 'run_not_found')
    assert.equal(start().seed, seed)
    const seen = read()
    assert.deepEqual([seen.mine.state, seen.streak, seen.days_played], ['ended', 1, 1])
    assert.equal(note('opened', runId).ok, true)
    assert.equal(db.dailies[0].state, 'left', 'a late note changes nothing')
})

test('a Lobby of yesterday ends the try of yesterday, and not the one of today', () => {
    db.now = Date.UTC(2026, 11, 18, 6, 55) // 23:55 in Denver
    const old = start().data
    note('opened', old.run_id)
    const { plan } = read()
    db.now += 10 * 60000
    const { run_id: runId } = start().data
    note('opened', runId)
    assert.equal(note('left', plan).data.state, 'left')
    assert.deepEqual(db.dailies.map((row) => [row.day, row.state]), [['2026-12-17', 'left'], ['2026-12-18', 'playing']])
    assert.ok(db.runs.some((run) => run.run_id === runId), 'the run of today can still be saved')
    assert.equal(note('left', 'daily-2026-12-01').code, 'run_not_found')
    assert.equal(as('user-b', () => note('left', `daily-${today()}`)).code, 'run_not_found', 'only the own try')
})

test('a note works only on an own try, and cannot undo a saved one', () => {
    const { run_id: runId } = start().data
    assert.equal(as('user-b', () => note('left', runId)).code, 'run_not_found')
    assert.equal(note('win', runId).code, 'invalid_body')
    db.now += 100000
    save(runId, 850)
    note('left', runId)
    note('opened', runId)
    assert.equal(db.dailies[0].state, 'saved')
})

// ---- the day ----

test('a page of yesterday, the wrong game and a bad pace start nothing', () => {
    const plan = `daily-${today()}`
    db.now += 14 * HOUR // after midnight in Denver
    assert.equal(start({ plan, mode: 'runbook' }).code, 'daily_over')
    assert.equal(start({ mode: 'runbook' }).code, 'daily_over', 'today is Live Queue')
    assert.equal(start({ pace: 'slow' }).code, 'invalid_body')
    assert.equal(start({ plan: 'daily-2026-12-19' }).code, 'daily_over')
    assert.deepEqual([db.runs.length, db.dailies.length], [0, 0])
})

test('a shift over midnight belongs to the day of its start, and the new day is open', () => {
    db.now = Date.UTC(2026, 11, 18, 6, 59, 30) // 23:59:30 in Denver
    const { run_id: runId } = start().data
    note('opened', runId)
    db.now += 100000
    assert.equal(today(), '2026-12-18')
    assert.equal(start().ok, true)
    assert.equal(save(runId, 850).data.daily.place, 1)
    const row = db.dailies.find((one) => one.run_id === runId)
    assert.deepEqual([row.day, row.state], ['2026-12-17', 'saved'])
    assert.equal(read().boards.standard.played, 0)
})

// ---- what the Lobby shows ----

test('the Lobby: three best of each pace, names without order, own place, tomorrow', () => {
    play('user-e', 100)
    play('user-d', 850)
    play('user-c', 850)
    play('user-b', 900)
    play('user-f', 4000, { pace: 'relaxed' })
    as('user-g', () => start())
    as('user-g', () => note('left'))
    const seen = as('user-e', read)
    assert.equal(seen.plan, 'daily-2026-12-17')
    assert.deepEqual(seen.next, { name: 'The Temporary Fix', mode: 'live_queue' })
    assert.deepEqual(seen.boards.standard, { played: 4, top: [
        { place: 1, player: 'Name of user-b', points: 900 }, { place: 2, player: 'Name of user-d', points: 850 }, { place: 2, player: 'Name of user-c', points: 850 },
    ] })
    assert.equal(seen.boards.relaxed.played, 1)
    assert.deepEqual(seen.mine, { state: 'saved', pace: 'standard', points: 100, place: 4, of: 4 })
    assert.deepEqual(seen.names, ['b', 'c', 'd', 'e', 'f'].map((one) => `Name of user-${one}`), 'nobody learns that user-g has no score')
    assert.deepEqual(read().mine, { state: 'none' })
    assert.equal(read().streak, 0)
})

test('the own days: newest first, a try with no score has no points, and nothing of others', () => {
    play('user-a', 850)
    play('user-b', 900)
    db.now += 24 * HOUR
    start()
    assert.equal(read().my_days.length, 1, 'a board that never opened is no day')
    note('left')
    const days = read().my_days
    assert.deepEqual(days.map((one) => [one.day, one.name, one.mode, one.points]), [
        ['2026-12-18', 'The Temporary Fix', 'live_queue', null], ['2026-12-17', 'It Was DNS', 'runbook', 850]])
    assert.deepEqual([days[0].score, days[1].score], ['', db.scores[0].sys_id])
    assert.deepEqual(days.map((one) => one.is_open), [false, false])
})

test('the framed game keeps its old answers', () => {
    const { run_id: runId } = start().data
    db.now += 100000
    const { body: answer } = call(api.saveScore, body(850), { run_id: runId })
    assert.deepEqual(Object.keys(answer).sort(), ['best', 'duplicate', 'is_best', 'number', 'rank', 'score'])
    assert.equal(db.dailies[0].state, 'saved')
})

// ---- the tables ----

test('Fluent: a unique claim, a number, no seed, and no way in for a player', () => {
    const file = (name) => readFileSync(new URL(`../../src/fluent/${name}`, import.meta.url), 'utf8')
    const table = /export const x_906694_opsfloor_daily = Table\(\{[\s\S]*?^\}\)/m.exec(file('tables.now.ts'))[0]
    assert.match(table, /claim: StringColumn\(\{[^}]*unique: true/)
    assert.match(table, /number: StringColumn/)
    assert.match(table, /autoNumber: \{ prefix: 'OFD'/)
    assert.doesNotMatch(table, /seed/)
    assert.match(table, /accessibleFrom: 'package_private'/)
    assert.match(table, /allowWebServiceAccess: false/)
    const rules = [...file('security.now.ts').matchAll(/^Acl\(\{[\s\S]*?^\}\)/gm)].map(([rule]) => rule).filter((rule) => rule.includes("'x_906694_opsfloor_daily'"))
    assert.deepEqual(rules.map((rule) => /operation: '(\w+)'/.exec(rule)[1]).sort(), ['create', 'delete', 'read', 'write'])
    for (const rule of rules) assert.match(rule, /roles: \['admin'\]/)
})
