// A page that stays open for days: the script of the Wallboard and of the Lobby, with the real answer of the server and one clock
// for both. The page runtime and Glide are stand-ins. So this proves the timer and our code, not the platform.
import test from 'node:test'
import assert from 'node:assert/strict'
import { call, db, resetDb } from '../server/glide-stand-in.mjs'
import { importsFor, rows } from '../native/page.mjs'
import { id } from '../../src/native/kit.mjs'
import { records as lobby } from '../../src/native/pages/page-lobby.mjs'
import { records as wallboard } from '../../src/native/pages/wallboard.mjs'

const { dailyShift } = await import('../../src/server/score-api.ts')
const HOUR = 3600000
const PAGES = { 'Ops Floor Wall': wallboard, 'Ops Floor Lobby': lobby }

/** Opens a page at a moment. `answers` may stand in for the server. It gets the number of the call and may give null: no answer. */
function open(name, start, answers = () => call(dailyShift, '').body) {
    resetDb()
    db.now = start
    const records = PAGES[name]
    const page = records.find((r) => r.table === 'sys_ux_macroponent' && r.sys_id === id('sys_ux_macroponent', name)).fields
    const daily = page.data.find((d) => d.elementId === 'daily')
    const { sysId } = daily.eventMappings.find((m) => m.sourceEventApiName === 'sn_uxf.DATA_FETCH_SUCCEEDED').targets[0].clientScript
    const { script, includes } = records.find((r) => r.sys_id === sysId).fields
    const clock = { now: () => db.now }
    const run = new Function('Date', `"use strict"; return (${script});`)(clock)
    const state = Object.fromEntries(page.state_properties.map((s) => [s.name, structuredClone(s.initialValue.value)]))
    const timers = new Map()
    const reads = []
    let count = 0
    const read = () => {
        reads.push(db.now)
        const result = answers(reads.length)
        if (!result) return
        const api = { state: { ...state }, emit() {}, data: { motion: {}, daily: { output: { result: JSON.parse(JSON.stringify(result)) }, refresh: read } },
            setState: (key, update) => { state[key] = update({ currentValue: state[key] }) } }
        const helpers = { timing: { setTimeout: () => assert.fail('a long timer stops while a computer sleeps'), clearTimeout() {},
            setInterval: (fn, ms) => { count += 1; timers.set(count, { fn, ms, next: db.now + ms }); return count }, clearInterval: (key) => timers.delete(key) } }
        run({ api, event: { name: 'sn_uxf.DATA_FETCH_SUCCEEDED', payload: {} }, helpers, imports: importsFor(includes.split(','), { Date: clock, console }, undefined, rows()) })
    }
    read()
    return {
        state, timers, reads, read,
        wait(ms) {
            const until = db.now + ms
            for (;;) {
                const [timer] = [...timers.values()].filter((t) => t.next <= until).sort((a, b) => a.next - b.next)
                if (!timer) break
                db.now = timer.next
                timer.next += timer.ms
                timer.fn()
            }
            db.now = until
        },
        /** The computer sleeps: time goes on and no timer runs. Then each timer comes once, and a second time at once. */
        sleep(ms) {
            db.now += ms
            for (const timer of [...timers.values()]) {
                timer.next = db.now + timer.ms
                timer.fn()
                timer.fn()
            }
        },
    }
}

for (const name of Object.keys(PAGES)) {
    test(`${name}: each midnight in Denver brings the new shift, with one read for each day`, () => {
        const page = open(name, Date.UTC(2026, 11, 18, 6, 50)) // 23:50 in Denver on the 17th
        assert.equal(page.state.daily.name, 'It Was DNS')
        page.wait(10 * 60000 - 1)
        assert.equal(page.state.daily.name, 'It Was DNS')
        assert.equal(page.reads.length, 1)
        page.wait(31000)
        assert.equal(page.state.daily.name, 'The Temporary Fix')
        assert.match(page.state.daily.game, /Live Queue/)
        for (let day = 3; day <= 10; day += 1) {
            page.wait(24 * HOUR)
            assert.equal(page.reads.length, day)
            assert.equal(page.state.daily.plan, `daily-2026-12-${day + 16}`)
            assert.equal(page.timers.size, 1)
        }
    })
}

test('the day of a change of the clock has 23 or 25 hours', () => {
    for (const [start, next] of [[Date.UTC(2027, 2, 14, 8), Date.UTC(2027, 2, 15, 6)], [Date.UTC(2026, 10, 1, 7), Date.UTC(2026, 10, 2, 7)]]) {
        const page = open('Ops Floor Wall', start)
        page.wait(next - start - 1)
        assert.equal(page.reads.length, 1)
        page.wait(31000)
        assert.equal(page.reads.length, 2)
        page.wait(2 * HOUR)
        assert.equal(page.reads.length, 2)
    }
})

test('many scores leave one timer, so midnight brings one read', () => {
    const page = open('Ops Floor Wall', Date.UTC(2026, 11, 18, 5))
    for (let i = 0; i < 50; i += 1) {
        page.read()
        page.wait(1000)
    }
    assert.equal(page.timers.size, 1)
    page.wait(3 * HOUR)
    assert.equal(page.reads.length, 52)
})

test('a computer that slept over two midnights reads once when it wakes', () => {
    const page = open('Ops Floor Wall', Date.UTC(2026, 11, 17, 17))
    page.sleep(40 * HOUR)
    assert.equal(page.reads.length, 2)
    assert.equal(page.state.daily.plan, 'daily-2026-12-19')
    page.wait(HOUR)
    assert.equal(page.reads.length, 2)
})

test('a read that fails comes again in ten minutes, and not at once', () => {
    const page = open('Ops Floor Wall', Date.UTC(2026, 11, 18, 6, 50), (n) => (n === 2 || n === 3 ? null : call(dailyShift, '').body))
    page.sleep(20 * 60000)
    assert.equal(page.reads.length, 2)
    assert.equal(page.state.daily.name, 'It Was DNS')
    page.wait(9 * 60000)
    assert.equal(page.reads.length, 2)
    page.wait(12 * 60000)
    assert.equal(page.reads.length, 4)
    assert.equal(page.state.daily.name, 'The Temporary Fix')
})
