import { failure, myNumbersCore, saveScoreCore, startRunCore } from './score-core.ts'
import type { Answer } from './score-core.ts'
import { isStartBody } from './score-rules.js'

// The two doors to the score core. The REST routes serve the framed game and the REST broker. The page functions
// serve the Transform brokers of the native pages, through the script include OpsFloorServer.

const MAX_CHARS = 2000

// ---- REST routes ----

/** POST /runs: issue a run id and a seed. */
export function startRun(request: any, response: any): void {
    const body = readBody(request)
    send(response, isStartBody(body) ? startRunCore(body) : failure('invalid_body'))
}

/** POST /runs/{run_id}/score: save the score of a finished run, once. */
export function saveScore(request: any, response: any): void {
    const answer = saveScoreCore(String(request.pathParams.run_id), readBody(request))
    if (answer.ok) {
        // The framed game does not know this field, so the route keeps its old answer.
        delete answer.data.sys_id
    }
    send(response, answer)
}

/** GET /numbers: the player's own numbers. */
export function myNumbers(_request: any, response: any): void {
    send(response, myNumbersCore())
}

function readBody(request: any): any {
    try {
        return readJson(String(request.body.dataString))
    } catch (e) {
        return null
    }
}

function send(response: any, answer: Answer): void {
    response.setStatus(answer.status)
    response.setBody(answer.ok === true ? answer.data : { error: { code: answer.code, message: answer.message } })
}

// ---- Data brokers ----

/** Broker start_run. */
export function startRunForPage(input: any): object {
    const { mode, pace, plan } = input
    const answer = startRunCore({ mode, pace, plan })
    if (answer.ok) {
        const { run_id, seed, best } = answer.data
        answer.data = { run_id, seed, best }
    }
    return forPage(input, answer)
}

/** Broker save_score. */
export function saveScoreForPage(input: any): object {
    const { run_id: runId, score, facts } = input
    const sentFacts = facts === undefined || facts === null || facts === '' ? undefined : readJson(facts)
    return forPage(input, saveScoreCore(String(runId), readJson(score), sentFacts))
}

/** The page drops an answer of another round, so the round goes back as it came. */
function forPage(input: any, answer: Answer): object {
    const round = Number.isSafeInteger(Number(input.round)) ? Number(input.round) : null
    if (answer.ok === true) {
        return { ok: true, round, data: answer.data }
    }
    const { code, message, seed } = answer
    return seed ? { ok: false, round, code, message, seed } : { ok: false, round, code, message }
}

/** A plain copy of a JSON value, sent as text or as an object. Null when it is missing, too long or not JSON. */
function readJson(value: any): any {
    try {
        const text = typeof value === 'string' ? value : JSON.stringify(value)
        return text.length > MAX_CHARS ? null : JSON.parse(text)
    } catch (e) {
        return null
    }
}
