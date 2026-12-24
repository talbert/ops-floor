import { gs, GlideAggregate, GlideDateTime, GlideRecord } from '@servicenow/glide'
import { MAX_RUN_AGE_MS, checkResult, isScoreBody, isStartBody } from './score-rules.js'

const RUN_TABLE = 'x_906694_opsfloor_run'
const SCORE_TABLE = 'x_906694_opsfloor_score'
const RUN_ID = /^[0-9a-f]{32}$/
const MAX_BODY_CHARS = 2000
const MAX_SEED = 2147483646
const OLD_RUN_MS = 24 * 60 * 60 * 1000

const ERRORS: Record<string, { status: number; message: string }> = {
    invalid_body: { status: 400, message: 'The request is not valid.' },
    run_not_found: { status: 404, message: 'This run was not found.' },
    run_expired: { status: 409, message: 'This run is too old to save.' },
    implausible: { status: 422, message: 'This score does not fit the rules.' },
    save_failed: { status: 500, message: 'The score could not be saved.' },
}

/** POST /runs: issue a run id and a seed. */
export function startRun(request: any, response: any): void {
    try {
        const body = readBody(request)
        if (!isStartBody(body)) {
            sendError(response, 'invalid_body')
            return
        }
        const player = gs.getUserID()
        const runId = String(gs.generateGUID())
        const seed = 1 + Math.floor(Math.random() * MAX_SEED)

        const run: any = new GlideRecord(RUN_TABLE as any)
        run.initialize()
        run.setValue('run_id', runId)
        run.setValue('player', player)
        run.setValue('mode', body.mode)
        run.setValue('pace', body.pace)
        run.setValue('seed', seed)
        run.setValue('started_at', new GlideDateTime().getValue())
        if (!run.insert()) {
            gs.error('Ops Floor: a run row could not be inserted.')
            sendError(response, 'save_failed')
            return
        }
        deleteOldRuns(player)

        response.setStatus(201)
        response.setBody({
            run_id: runId,
            mode: body.mode,
            pace: body.pace,
            seed,
            best: bestScore(player, body.mode, body.pace),
        })
    } catch (e) {
        gs.error('Ops Floor: start a run failed. ' + e)
        sendError(response, 'save_failed')
    }
}

/** POST /runs/{run_id}/score: save the score of a finished run, once. */
export function saveScore(request: any, response: any): void {
    try {
        const body = readBody(request)
        if (!isScoreBody(body)) {
            sendError(response, 'invalid_body')
            return
        }
        const runId = String(request.pathParams.run_id)
        if (!RUN_ID.test(runId)) {
            sendError(response, 'run_not_found')
            return
        }
        const player = gs.getUserID()

        // Only a quick answer for a repeat. The unique index on run_id is what refuses a second row.
        if (sendStoredScore(response, runId, player)) {
            return
        }

        const run: any = new GlideRecord(RUN_TABLE as any)
        run.addQuery('run_id', runId)
        run.addQuery('player', player)
        run.setLimit(1)
        run.query()
        if (!run.next()) {
            sendError(response, 'run_not_found')
            return
        }
        const mode = String(run.getValue('mode'))
        const pace = String(run.getValue('pace'))
        const elapsedMs = nowMs() - new GlideDateTime(run.getValue('started_at')).getNumericValue()
        if (elapsedMs > MAX_RUN_AGE_MS) {
            sendError(response, 'run_expired')
            return
        }
        const check = checkResult({ mode, pace, elapsedMs, body })
        if (!check.ok) {
            sendError(response, 'implausible')
            return
        }

        if (insertScore(runId, player, mode, pace, body)) {
            const row = findScore(runId)
            if (row) {
                sendScore(response, 201, false, row)
                return
            }
        } else if (sendStoredScore(response, runId, player)) {
            // Another request with the same run id was first.
            return
        }
        gs.error('Ops Floor: the score row for run ' + runId + ' could not be inserted.')
        sendError(response, 'save_failed')
    } catch (e) {
        gs.error('Ops Floor: save a score failed. ' + e)
        sendError(response, 'save_failed')
    }
}

/** The parsed JSON body, or null when it is missing, too long or not JSON. */
function readBody(request: any): any {
    try {
        const text = String(request.body.dataString)
        return text.length > MAX_BODY_CHARS ? null : JSON.parse(text)
    } catch (e) {
        return null
    }
}

function sendError(response: any, code: string): void {
    const error = ERRORS[code]!
    response.setStatus(error.status)
    response.setBody({ error: { code, message: error.message } })
}

function nowMs(): number {
    return new GlideDateTime().getNumericValue()
}

function deleteOldRuns(player: string): void {
    const cutoff = new GlideDateTime()
    cutoff.setNumericValue(nowMs() - OLD_RUN_MS)
    const old: any = new GlideRecord(RUN_TABLE as any)
    old.addQuery('player', player)
    old.addQuery('started_at', '<', cutoff.getValue())
    old.deleteMultiple()
}

/** False when the row was refused, for example by the unique index on run_id. */
function insertScore(runId: string, player: string, mode: string, pace: string, body: any): boolean {
    try {
        const row: any = new GlideRecord(SCORE_TABLE as any)
        row.initialize()
        row.setValue('run_id', runId)
        row.setValue('player', player)
        row.setValue('mode', mode)
        row.setValue('pace', pace)
        row.setValue('score', body.score)
        row.setValue('best_length', body.best_length)
        row.setValue('hours_finished', body.hours_finished)
        row.setValue('budget_left', body.budget_left)
        row.setValue('end_reason', body.end_reason)
        row.setValue('duration_ms', body.duration_ms)
        row.setValue('engine_version', body.engine_version)
        return Boolean(row.insert())
    } catch (e) {
        return false
    }
}

function findScore(runId: string): any {
    const row: any = new GlideRecord(SCORE_TABLE as any)
    row.addQuery('run_id', runId)
    row.setLimit(1)
    row.query()
    return row.next() ? row : null
}

/** Answers a repeat. Returns false, and sends nothing, when no row has this run id. */
function sendStoredScore(response: any, runId: string, player: string): boolean {
    const row = findScore(runId)
    if (!row) {
        return false
    }
    if (String(row.getValue('player')) === player) {
        sendScore(response, 200, true, row)
    } else {
        sendError(response, 'run_not_found')
    }
    return true
}

function sendScore(response: any, status: number, duplicate: boolean, row: any): void {
    const mode = String(row.getValue('mode'))
    const pace = String(row.getValue('pace'))
    const score = Number(row.getValue('score'))
    const best = bestScore(String(row.getValue('player')), mode, pace)
    response.setStatus(status)
    response.setBody({
        duplicate,
        number: String(row.getValue('number')),
        score,
        best,
        is_best: score === best,
        rank: 1 + countHigher(mode, pace, score),
    })
}

function bestScore(player: string, mode: string, pace: string): number | null {
    const row: any = new GlideRecord(SCORE_TABLE as any)
    row.addQuery('player', player)
    row.addQuery('mode', mode)
    row.addQuery('pace', pace)
    row.orderByDesc('score')
    row.setLimit(1)
    row.query()
    return row.next() ? Number(row.getValue('score')) : null
}

function countHigher(mode: string, pace: string, score: number): number {
    const rows: any = new GlideAggregate(SCORE_TABLE as any)
    rows.addQuery('mode', mode)
    rows.addQuery('pace', pace)
    rows.addQuery('score', '>', score)
    rows.addAggregate('COUNT')
    rows.query()
    return rows.next() ? Number(rows.getAggregate('COUNT')) : 0
}
