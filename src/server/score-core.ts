import { gs, GlideAggregate, GlideDateTime, GlideRecord } from '@servicenow/glide'
import { NUMBER_FACTS, checkFacts } from './run-facts.js'
import { ENGINE_VERSION, MAX_RUN_AGE_MS, checkResult, isScoreBody, isStartBody } from './score-rules.js'

// The one place that reads and writes runs and scores. The REST routes and the data brokers both call it, so
// both doors have the same checks. The player always comes from the session, never from the input.

export type Answer =
    | { ok: true; status: number; data: any }
    | { ok: false; status: number; code: string; message: string; seed?: number }

export const RUN_TABLE = 'x_906694_opsfloor_run'
export const SCORE_TABLE = 'x_906694_opsfloor_score'
export const DAILY_TABLE = 'x_906694_opsfloor_daily'
const PLAN_TABLE = 'x_906694_opsfloor_plan'
const ID = /^[0-9a-f]{32}$/
const MAX_SEED = 2147483646

const ERRORS: Record<string, { status: number; message: string }> = {
    invalid_body: { status: 400, message: 'The request is not valid.' },
    run_not_found: { status: 404, message: 'This run was not found.' },
    plan_not_found: { status: 404, message: 'This plan was not found.' },
    practice_plan: { status: 409, message: 'This plan has a fixed seed, so it is for practice only.' },
    run_expired: { status: 409, message: 'This run is too old to save.' },
    implausible: { status: 422, message: 'This score does not fit the rules.' },
    save_failed: { status: 500, message: 'The score could not be saved.' },
    daily_over: { status: 409, message: 'This shift of the day is over. The new one is in the Lobby.' },
    daily_starting: { status: 409, message: 'Your ranked try has just started. If no board opened, wait ten seconds and press Start again.' },
    daily_open: { status: 409, message: 'Your ranked try is still open. Finish it, or end it in the Lobby. Practice opens after that.' },
    daily_used: { status: 409, message: 'Your ranked try of today is done.' },
}

export function failure(code: string): Answer {
    const error = ERRORS[code]!
    return { ok: false, status: error.status, code, message: error.message }
}

/** Issues a run id and a seed. `plan` is the sys_id of a shift plan, or empty. */
export function startRunCore(input: { mode: unknown; pace: unknown; plan?: unknown }): Answer {
    try {
        const { mode, pace, plan } = input
        if (!isStartBody({ mode, pace })) {
            return failure('invalid_body')
        }
        const player = gs.getUserID()
        if (plan) {
            const refused = refusePlan(plan, String(mode), player)
            if (refused) {
                return refused
            }
        }
        const runId = String(gs.generateGUID())
        const seed = 1 + Math.floor(Math.random() * MAX_SEED)

        const values: Record<string, unknown> = { run_id: runId, player, mode, pace, seed, started_at: new GlideDateTime().getValue() }
        if (plan) {
            values.plan = plan
        }
        if (!insertRow(RUN_TABLE, values)) {
            gs.error('Ops Floor: a run row could not be inserted.')
            return failure('save_failed')
        }
        deleteOtherRuns(player, String(mode), runId)

        const best = bestScore(player, String(mode), String(pace), ENGINE_VERSION)
        return { ok: true, status: 201, data: { run_id: runId, mode, pace, seed, best } }
    } catch (e) {
        gs.error('Ops Floor: start a run failed. ' + e)
        return failure('save_failed')
    }
}

/**
 * Saves the score of a finished run, once.
 * `facts` is undefined when the caller has none. Facts that do not fit are dropped, and the score is still saved.
 */
export function saveScoreCore(runId: string, body: any, facts?: unknown): Answer {
    try {
        if (!isScoreBody(body)) {
            return failure('invalid_body')
        }
        if (!ID.test(runId)) {
            return failure('run_not_found')
        }
        const player = gs.getUserID()

        // Only a quick answer for a repeat. The unique index on run_id is what refuses a second row.
        const stored = storedAnswer(runId, player)
        if (stored) {
            return stored
        }

        const run: any = new GlideRecord(RUN_TABLE as any)
        run.addQuery('run_id', runId)
        run.addQuery('player', player)
        run.setLimit(1)
        run.query()
        if (!run.next()) {
            return failure('run_not_found')
        }
        const mode = String(run.getValue('mode'))
        const pace = String(run.getValue('pace'))
        const plan = sharedPlan(run.getValue('plan'))
        const elapsedMs = nowMs() - new GlideDateTime(run.getValue('started_at')).getNumericValue()
        if (elapsedMs > MAX_RUN_AGE_MS) {
            return failure('run_expired')
        }
        const check = checkResult({ mode, pace, elapsedMs, body })
        if (!check.ok) {
            return failure('implausible')
        }

        const values: Record<string, unknown> = {
            run_id: runId,
            player,
            mode,
            pace,
            score: body.score,
            best_length: body.best_length,
            hours_finished: body.hours_finished,
            budget_left: body.budget_left,
            end_reason: body.end_reason,
            duration_ms: body.duration_ms,
            engine_version: body.engine_version,
        }
        if (plan) {
            values.plan = plan
        }
        if (facts !== undefined) {
            Object.assign(values, factValues(mode, body, facts))
        }

        if (insertRow(SCORE_TABLE, values)) {
            const row = findScore(runId)
            if (row) {
                if (plan) {
                    markPlayed(plan)
                }
                return scoreAnswer(201, false, row)
            }
        } else {
            // The database refused the row. When another request with the same run id was first, this is a repeat.
            const first = storedAnswer(runId, player)
            if (first) {
                return first
            }
        }
        gs.error('Ops Floor: the score row for run ' + runId + ' could not be inserted.')
        return failure('save_failed')
    } catch (e) {
        gs.error('Ops Floor: save a score failed. ' + e)
        return failure('save_failed')
    }
}

/**
 * The player's own numbers: shifts, best and latest score for each mode and pace, and shifts this week.
 * Shifts count every season. Best and latest are of this season, because the points of two seasons do not compare.
 */
export function myNumbersCore(): Answer {
    try {
        const player = gs.getUserID()
        const none = () => ({ shifts: 0, best: null, latest: null })
        const modes: any = {
            runbook: { standard: none(), relaxed: none() },
            live_queue: { standard: none(), relaxed: none() },
        }
        let shifts = 0

        const groups: any = new GlideAggregate(SCORE_TABLE as any)
        groups.addQuery('player', player)
        groups.addAggregate('COUNT')
        groups.addAggregate('MAX', 'score')
        groups.groupBy('mode')
        groups.groupBy('pace')
        groups.groupBy('engine_version')
        groups.query()
        while (groups.next()) {
            const mode = String(groups.getValue('mode'))
            const pace = String(groups.getValue('pace'))
            const count = Number(groups.getAggregate('COUNT'))
            shifts += count
            const numbers = modes[mode] && modes[mode][pace]
            if (numbers) {
                numbers.shifts += count
                if (Number(groups.getValue('engine_version')) === ENGINE_VERSION) {
                    numbers.best = Number(groups.getAggregate('MAX', 'score'))
                    numbers.latest = firstScore(player, mode, pace, ENGINE_VERSION, 'sys_created_on')
                }
            }
        }

        const week: any = new GlideAggregate(SCORE_TABLE as any)
        week.addQuery('player', player)
        week.addQuery('sys_created_on', '>=', gs.beginningOfThisWeek())
        week.addAggregate('COUNT')
        week.query()
        const thisWeek = week.next() ? Number(week.getAggregate('COUNT')) : 0
        return { ok: true, status: 200, data: { shifts, shifts_this_week: thisWeek, modes } }
    } catch (e) {
        gs.error('Ops Floor: read the numbers of a player failed. ' + e)
        return { ok: false, status: 500, code: 'read_failed', message: 'Your numbers could not be read.' }
    }
}

/** The refusal when this player may not start a counted run from this plan, or null. */
function refusePlan(planId: unknown, mode: string, player: string): Answer | null {
    if (typeof planId !== 'string' || !ID.test(planId)) {
        return failure('invalid_body')
    }
    const plan: any = new GlideRecord(PLAN_TABLE as any)
    plan.addQuery('sys_id', planId)
    plan.setLimit(1)
    plan.query()
    if (!plan.next()) {
        return failure('plan_not_found')
    }
    // The same rows that the access rules show to a player, without the retired ones. A played plan can be played again.
    const state = String(plan.getValue('state'))
    const isOwn = String(plan.getValue('owner')) === player
    if (state === 'retired' || (state === 'draft' && !isOwn) || String(plan.getValue('mode')) !== mode) {
        return failure('plan_not_found')
    }
    // The player could have learned a fixed seed, so such a run never counts. The page plays it as a practice run.
    const seed = plan.getValue('seed')
    return seed ? (Object.assign(failure('practice_plan'), { seed: Number(seed) }) as Answer) : null
}

/**
 * The plan when every player may see it, or an empty text. Every player can read a score, and the row shows the name
 * of its plan, so the score of a draft has no plan.
 */
function sharedPlan(planId: unknown): string {
    if (!planId) {
        return ''
    }
    const plan: any = new GlideRecord(PLAN_TABLE as any)
    plan.addQuery('sys_id', String(planId))
    plan.addQuery('state', 'IN', 'ready,played')
    plan.setLimit(1)
    plan.query()
    return plan.next() ? String(planId) : ''
}

/**
 * The first saved score of a ready plan. A draft stays a draft, because other players can read a played plan.
 * A plan that cannot be changed must not cost the player a score.
 */
function markPlayed(planId: string): void {
    try {
        const plan: any = new GlideRecord(PLAN_TABLE as any)
        plan.addQuery('sys_id', planId)
        plan.addQuery('state', 'ready')
        plan.setLimit(1)
        plan.query()
        if (plan.next()) {
            plan.setValue('state', 'played')
            plan.update()
        }
    } catch (e) {
        gs.warn('Ops Floor: plan ' + planId + ' could not be set to played. ' + e)
    }
}

function factValues(mode: string, body: any, facts: any): Record<string, unknown> {
    if (!checkFacts({ mode, body, facts }).ok) {
        return { facts_ok: false }
    }
    const values: Record<string, unknown> = { facts_ok: true }
    for (const name of NUMBER_FACTS) {
        values[name] = facts[name]
    }
    if (facts.worst_service) {
        values.worst_service = facts.worst_service
    }
    return values
}

export function nowMs(): number {
    return new GlideDateTime().getNumericValue()
}

/**
 * One open run for each player and mode, so that a paused run on the other board can still be saved.
 * Saved runs answer from the score table, so nothing is lost. The ranked try of the day stays too, or a practice run
 * could cost the player its score.
 */
function deleteOtherRuns(player: string, mode: string, runId: string): void {
    const others: any = new GlideRecord(RUN_TABLE as any)
    others.addQuery('player', player)
    others.addQuery('mode', mode)
    others.addQuery('run_id', '!=', runId)
    const ranked: any = new GlideRecord(DAILY_TABLE as any)
    ranked.addQuery('player', player)
    ranked.addQuery('state', 'IN', 'issued,playing')
    ranked.orderByDesc('day')
    ranked.setLimit(2) // around midnight there can be two
    ranked.query()
    while (ranked.next()) {
        others.addQuery('run_id', '!=', String(ranked.getValue('run_id')))
    }
    others.deleteMultiple()
}

/** False when the row was refused, for example by a unique index: on run_id of a run and a score, on claim of a ranked try. */
export function insertRow(table: string, values: Record<string, unknown>): boolean {
    try {
        const row: any = new GlideRecord(table as any)
        row.initialize()
        for (const name of Object.keys(values)) {
            row.setValue(name, values[name])
        }
        return Boolean(row.insert())
    } catch (e) {
        return false
    }
}

export function findScore(runId: string): any {
    const row: any = new GlideRecord(SCORE_TABLE as any)
    row.addQuery('run_id', runId)
    row.setLimit(1)
    row.query()
    return row.next() ? row : null
}

/** The answer for a repeat, or null when no row has this run id. */
function storedAnswer(runId: string, player: string): Answer | null {
    const row = findScore(runId)
    if (!row) {
        return null
    }
    return String(row.getValue('player')) === player ? scoreAnswer(200, true, row) : failure('run_not_found')
}

function scoreAnswer(status: number, duplicate: boolean, row: any): Answer {
    const mode = String(row.getValue('mode'))
    const pace = String(row.getValue('pace'))
    const score = Number(row.getValue('score'))
    // A repeat can answer with a row of an older season. That row stands among its own.
    const version = Number(row.getValue('engine_version'))
    const best = bestScore(String(row.getValue('player')), mode, pace, version)
    return {
        ok: true,
        status,
        data: {
            duplicate,
            number: String(row.getValue('number')),
            sys_id: String(row.getUniqueValue()),
            score,
            best,
            is_best: score === best,
            rank: 1 + countHigher(mode, pace, version, score),
        },
    }
}

export function bestScore(player: string, mode: string, pace: string, version: number): number | null {
    return firstScore(player, mode, pace, version, 'score')
}

/** The score of the player's row with the highest value in this field, or null. */
function firstScore(player: string, mode: string, pace: string, version: number, field: string): number | null {
    const row: any = new GlideRecord(SCORE_TABLE as any)
    row.addQuery('player', player)
    row.addQuery('mode', mode)
    row.addQuery('pace', pace)
    row.addQuery('engine_version', version)
    row.orderByDesc(field)
    row.setLimit(1)
    row.query()
    return row.next() ? Number(row.getValue('score')) : null
}

function countHigher(mode: string, pace: string, version: number, score: number): number {
    const rows: any = new GlideAggregate(SCORE_TABLE as any)
    rows.addQuery('mode', mode)
    rows.addQuery('pace', pace)
    rows.addQuery('engine_version', version)
    rows.addQuery('score', '>', score)
    rows.addAggregate('COUNT')
    rows.query()
    return rows.next() ? Number(rows.getAggregate('COUNT')) : 0
}
