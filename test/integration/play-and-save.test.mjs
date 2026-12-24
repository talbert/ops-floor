// The parts together: the real game page and engine against the real score API handlers.
// Only Glide and the page model are stand-ins.
import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { call, db, resetDb } from '../server/glide-stand-in.mjs'
import { KEYS, open, toEnd, watch } from '../client/harness/open-game.mjs'
import { MODES, PACES, playMixed, playPerfectQueue, playRandom, playRunbook, start } from '../engine/helpers.mjs'
import { toScoreBody } from '../../src/client/game/api.js'
import { checkResult, isScoreBody } from '../../src/server/score-rules.js'

const { saveScore, startRun } = await import('../../src/server/score-api.ts')

/** Sends the requests of the page to the handlers, in the envelope of the platform. */
async function serverFetch(url, { method, headers, body }) {
    assert.equal(method, 'POST')
    assert.equal(headers['X-UserToken'], 'test-token')
    const [, runId] = /^\/api\/x_906694_opsfloor\/game\/runs(?:\/([^/]+)\/score)?$/.exec(url)
    const answer = runId ? call(saveScore, body, { run_id: runId }) : call(startRun, body)
    return {
        ok: answer.status < 300,
        status: answer.status,
        json: async () => JSON.parse(JSON.stringify({ result: answer.body })),
    }
}

beforeEach(resetDb)

test('a played run is started, saved and ranked by the real handlers', async () => {
    const game = open({ fetch: serverFetch })
    await game.click('Start')
    assert.equal(db.runs.length, 1)
    const steps = watch(game)
    for (const s of steps) {
        game.run(100)
        game.key(KEYS[s])
    }
    game.run(1100)
    game.key('Digit1')
    db.now += 600000
    await toEnd(game)
    assert.equal(game.status(), 'Score saved. Your best so far.')
    assert.equal(db.scores.length, 1)
    assert.equal(db.scores[0].score, 30)
    assert.equal(db.scores[0].player, 'user-a')
    assert.match(game.one('.of-facts').textContent, /Your best30Rank1/)
    assert.deepEqual(game.errors, [])
    assert.deepEqual(db.errors, [])
})

test('a refused score shows the reason of the server', async () => {
    const game = open({ fetch: serverFetch })
    await game.click('Start')
    db.now += 3 * 3600000
    await toEnd(game)
    assert.equal(game.status(), 'The score was not saved. This run is too old to save.')
    assert.equal(db.scores.length, 0)
})

for (const mode of MODES) {
    for (const pace of PACES) {
        test(`${mode}, ${pace}: the server accepts every real result, with no time to spare`, () => {
            for (let seed = 1; seed <= 100; seed += 1) {
                const runs = [
                    playMixed(start(mode, pace, seed), seed),
                    playRandom(start(mode, pace, seed), { beat: 250, seed }),
                    mode === 'runbook'
                        ? playRunbook(start(mode, pace, seed), { goal: () => 3 + (seed % 14) })
                        : playPerfectQueue(start(mode, pace, seed)),
                ]
                for (const run of runs) {
                    const body = JSON.parse(JSON.stringify(toScoreBody(run.result())))
                    assert.ok(isScoreBody(body))
                    const elapsedMs = body.duration_ms
                    assert.deepEqual(checkResult({ mode, pace, elapsedMs, body }), { ok: true }, `seed ${seed}`)
                }
            }
        })
    }
}
