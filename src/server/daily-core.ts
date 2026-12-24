import { gs, GlideDateTime, GlideDigest, GlideRecord } from '@servicenow/glide'
import { clockOf, dayOf, dayOfPlan, msToNextDay, nextDay, shiftOf, streakOf } from './daily-rules.js'
import { DAILY_TABLE, RUN_TABLE, SCORE_TABLE, bestScore, failure, findScore, insertRow, nowMs } from './score-core.ts'
import type { Answer } from './score-core.ts'
import { ENGINE_VERSION, MAX_RUN_AGE_MS, isStartBody } from './score-rules.js'

// The shift of the day: one seed for everybody, one ranked try for each player, then practice on the same board.
//
// One row of x_906694_opsfloor_daily is one ranked try. Its state:
//   issued   the server gave out a run. The page has not said yet that the board opened.
//   playing  the board has opened, so the player knows the start of the shift.
//   saved    the score is saved.
//   left     the player ended the try without a score.
// The unique index on `claim` (day and player) decides who has a try, and the one on `run_id` decides who starts a lost try
// again. Code only reads the answer of the database.

const MAX_SEED = 2147483646
/** A page waits 10 seconds for the answer of a start. A second start before that comes from another tab, or a double press. */
export const REISSUE_AFTER_MS = 8000

/** Gives out the ranked try of today. A player who had it gets a refusal, with the seed when practice is open. */
export function startDailyCore(input: { mode: unknown; pace: unknown; day: string }): Answer {
    try {
        const { mode, pace, day } = input
        if (!isStartBody({ mode, pace })) {
            return failure('invalid_body')
        }
        // The Lobby can be open since yesterday.
        if (day !== dayOf(nowMs()) || shiftOf(day).mode !== mode) {
            return failure('daily_over')
        }
        const player = gs.getUserID()
        const seed = seedOf(day, String(mode))
        if (!seed) {
            return failure('save_failed')
        }
        const claim = `${day}/${player}`
        const runId = String(gs.generateGUID())
        const isFirst = insertRow(DAILY_TABLE, {
            claim, player, day, mode, pace, name: shiftOf(day).name, state: 'issued', run_id: runId, started_at: new GlideDateTime().getValue(),
        })
        if (isFirst) {
            // Without its run row the try stays "issued", so the player can start it again.
            return insertRun(player, runId, String(mode), String(pace), seed)
                ? issued(player, runId, String(mode), String(pace), seed) : failure('save_failed')
        }
        const own = findTry('claim', claim, player)
        if (!own) {
            gs.error('Ops Floor: the ranked try ' + claim + ' could not be inserted.')
            return failure('save_failed')
        }
        return startAgain(own, player, String(pace), seed)
    } catch (e) {
        gs.error('Ops Floor: start the shift of the day failed. ' + e)
        return failure('save_failed')
    }
}

/** This player has the row of today already. */
function startAgain(own: any, player: string, pace: string, seed: number): Answer {
    healed(own)
    const state = String(own.getValue('state'))
    const age = nowMs() - startOf(own)
    if (state === 'issued') {
        if (age < REISSUE_AFTER_MS) {
            return failure('daily_starting')
        }
        // The answer got lost on its way, so nobody has seen the board. The try goes out once more, under a new run id.
        const mode = String(own.getValue('mode'))
        const last = String(own.getValue('run_id'))
        const runId = insertNextRun(last, player, mode, pace, seed)
        if (!runId) {
            return failure('daily_starting')
        }
        own.setValue('run_id', runId)
        own.setValue('pace', pace)
        own.setValue('started_at', new GlideDateTime().getValue())
        own.update()
        deleteRun(last)
        return issued(player, runId, mode, pace, seed)
    }
    // With the seed in hand, a player could practice in one tab while the ranked try waits in another.
    if (state === 'playing' && age <= MAX_RUN_AGE_MS) {
        return failure('daily_open')
    }
    return Object.assign(failure('daily_used'), { seed }) as Answer
}

/**
 * Two browsers can ask for the lost try at the same moment. Each run id is made from the one before it, so both write the
 * same id, and the unique index on run_id lets one of them through. An empty text means that the other one was first.
 */
function insertNextRun(last: string, player: string, mode: string, pace: string, seed: number): string {
    let runId = last
    for (;;) {
        runId = new GlideDigest().getMD5Hex(runId)
        if (insertRun(player, runId, mode, pace, seed)) {
            return runId
        }
        // An old row with this id is left from a request that broke off. The id after it is free.
        const other = findRun(runId)
        if (!other || nowMs() - startOf(other) < REISSUE_AFTER_MS) {
            return ''
        }
    }
}

const insertRun = (player: string, runId: string, mode: string, pace: string, seed: number): boolean =>
    insertRow(RUN_TABLE, { run_id: runId, player, mode, pace, seed, started_at: new GlideDateTime().getValue() })

const issued = (player: string, runId: string, mode: string, pace: string, seed: number): Answer =>
    ({ ok: true, status: 201, data: { run_id: runId, mode, pace, seed, best: bestScore(player, mode, pace, ENGINE_VERSION) } })

/** Without its run row no score can come any more. */
function deleteRun(runId: string): void {
    const run: any = new GlideRecord(RUN_TABLE as any)
    run.addQuery('run_id', runId)
    run.deleteMultiple()
}

/**
 * The seed of a day. It does not exist before the first start of that day, so nobody can read it early. It stands in the
 * run table, which no player, page or web service can read. The unique index on run_id keeps one seed when two players
 * start first at the same moment: both read the row that won.
 */
function seedOf(day: string, mode: string): number {
    const key = 'day-' + day
    const row = findRun(key)
    if (row) {
        return Number(row.getValue('seed'))
    }
    insertRow(RUN_TABLE, { run_id: key, mode, seed: 1 + Math.floor(Math.random() * MAX_SEED), started_at: new GlideDateTime().getValue() })
    const won = findRun(key)
    return won ? Number(won.getValue('seed')) : 0
}

/**
 * `opened`: the board is on the screen. `left`: the player ends the try. The Lobby does not know the run id. It sends the day of
 * its card, such as "daily-2026-12-24", because a Lobby can be open since yesterday. An empty run id means the try of today.
 */
export function noteDailyCore(input: { run_id?: unknown; note?: unknown }): Answer {
    try {
        const { run_id: runId, note } = input
        if (note !== 'opened' && note !== 'left') {
            return failure('invalid_body')
        }
        const player = gs.getUserID()
        const day = runId ? dayOfPlan(runId) : dayOf(nowMs())
        const own = day ? findTry('claim', `${day}/${player}`, player) : findTry('run_id', String(runId), player)
        if (!own) {
            return failure('run_not_found')
        }
        healed(own)
        const state = String(own.getValue('state'))
        if (note === 'opened' && state === 'issued') {
            own.setValue('state', 'playing')
            own.update()
        } else if (note === 'left' && (state === 'issued' || state === 'playing')) {
            own.setValue('state', 'left')
            own.update()
            deleteRun(String(own.getValue('run_id'))) // so practice may open
        }
        return { ok: true, status: 200, data: { state: String(own.getValue('state')) } }
    } catch (e) {
        gs.error('Ops Floor: a note on a ranked try failed. ' + e)
        return failure('save_failed')
    }
}

/** After each saved score: when the run was a ranked try, its row gets the points, and the answer gets the place of the day. */
export function settleDaily(answer: Answer, runId: string): Answer {
    if (!answer.ok) {
        return answer
    }
    try {
        const player = gs.getUserID()
        const own = findTry('run_id', runId, player)
        if (own) {
            healed(own)
            const day = String(own.getValue('day'))
            healTries({ day })
            answer.data.daily = { ...placeOf(boardsOf(day)[String(own.getValue('pace'))], player), streak: streakOf(daysOf(player), day) }
        }
    } catch (e) {
        // The score is safe. The next read of the Lobby puts the row right.
        gs.warn('Ops Floor: the ranked try of run ' + runId + ' could not be settled. ' + e)
    }
    return answer
}

/** What the Lobby, High scores and the Wallboard show. No seed, no run id, and no word about a try of another player that has no score. */
export function dailyCore(): Answer {
    try {
        const player = gs.getUserID()
        const now = nowMs()
        const today = dayOf(now)
        healTries({ day: today })
        healTries({ player }) // of each day, before the days are counted
        const own = findTry('claim', `${today}/${player}`, player)
        const boards = boardsOf(today)
        const shown: any = {}
        for (const pace of Object.keys(boards)) {
            shown[pace] = {
                played: boards[pace].length,
                top: boards[pace].slice(0, 3).map((one: any) => ({ place: one.place, player: one.name, points: one.points })),
            }
        }
        const names = [...boards.standard, ...boards.relaxed].map((one) => one.name).sort()
        const days = daysOf(player)
        const next = shiftOf(nextDay(today))
        return {
            ok: true,
            status: 200,
            data: {
                ...shiftOf(today),
                plan: 'daily-' + today,
                next_in_ms: msToNextDay(now),
                next: { name: next.name, mode: next.mode },
                boards: shown,
                names,
                mine: mineOf(own, boards, player),
                streak: streakOf(days, today),
                days_played: days.length,
                my_days: myDays(player),
            },
        }
    } catch (e) {
        gs.error('Ops Floor: read the shift of the day failed. ' + e)
        return { ok: false, status: 500, code: 'read_failed', message: 'The shift of the day could not be read.' }
    }
}

/** `state` is none (the ranked try waits), open, saved or ended. */
function mineOf(own: any, boards: any, player: string): object {
    const state = own ? String(own.getValue('state')) : 'issued'
    if (state === 'issued') {
        return { state: 'none' }
    }
    const pace = String(own.getValue('pace'))
    if (state === 'saved') {
        return { state, pace, points: Number(own.getValue('points')), ...placeOf(boards[pace], player) }
    }
    return { state: isOpen(own) ? 'open' : 'ended', pace, started: clockOf(startOf(own)) }
}

/** The board has opened, and a score can still come. */
const isOpen = (own: any): boolean => String(own.getValue('state')) === 'playing' && nowMs() - startOf(own) <= MAX_RUN_AGE_MS

/** A score is saved first and the try second. When the second step was lost, the score row still says what to write. */
function healed(own: any): void {
    const state = String(own.getValue('state'))
    const score = state === 'saved' || state === 'left' ? null : findScore(String(own.getValue('run_id')))
    if (score) {
        own.setValue('state', 'saved')
        own.setValue('points', Number(score.getValue('score')))
        own.setValue('score', score.getUniqueValue())
        own.update()
    }
}

/**
 * The open tries of a day, or of a player on any day, whose score is there already. The Record Watcher of a page hears of a score
 * a moment before the row of the try is written, and this makes the answer right in that moment too. A try without a score stays
 * open in the table, so one query looks for all their scores. A row that cannot be written must not close the Lobby.
 */
function healTries(query: Record<string, string>): void {
    try {
        const tries: any = new GlideRecord(DAILY_TABLE as any)
        for (const field of Object.keys(query)) {
            tries.addQuery(field, query[field])
        }
        tries.addQuery('state', 'IN', 'issued,playing')
        tries.query()
        const runs: string[] = []
        while (tries.next()) {
            runs.push(String(tries.getValue('run_id')))
        }
        if (runs.length === 0) {
            return
        }
        const scores: any = new GlideRecord(SCORE_TABLE as any)
        scores.addQuery('run_id', 'IN', runs.join(','))
        scores.query()
        while (scores.next()) {
            const own = first(DAILY_TABLE, { run_id: String(scores.getValue('run_id')) })
            if (own) {
                healed(own)
            }
        }
    } catch (e) {
        gs.warn('Ops Floor: a ranked try with a saved score could not be put right. ' + e)
    }
}

/** The saved tries of a day, best first, for each pace. Equal points share a place. */
function boardsOf(day: string): any {
    const boards: any = { standard: [], relaxed: [] }
    const rows: any = new GlideRecord(DAILY_TABLE as any)
    rows.addQuery('day', day)
    rows.addQuery('state', 'saved')
    rows.orderByDesc('points')
    rows.query()
    while (rows.next()) {
        const board = boards[String(rows.getValue('pace'))]
        const points = Number(rows.getValue('points'))
        const above = board[board.length - 1]
        const place = above && above.points === points ? above.place : board.length + 1
        board.push({ place, points, id: String(rows.getValue('player')), name: String(rows.getDisplayValue('player')) })
    }
    return boards
}

function placeOf(board: any[], player: string): { place: number | null; of: number } {
    const own = board.find((one) => one.id === player)
    return { place: own ? own.place : null, of: board.length }
}

/** The days on which the board opened for this player. A lost connection after that does not cost the day. */
function daysOf(player: string): string[] {
    const days: string[] = []
    const rows: any = new GlideRecord(DAILY_TABLE as any)
    rows.addQuery('player', player)
    rows.addQuery('state', '!=', 'issued')
    rows.query()
    while (rows.next()) {
        days.push(String(rows.getValue('day')))
    }
    return days
}

/** The last 31 days of this player, newest first. A try with no score has the points null, and `is_open` while one can still come. */
function myDays(player: string): object[] {
    const found: object[] = []
    const rows: any = new GlideRecord(DAILY_TABLE as any)
    rows.addQuery('player', player)
    rows.addQuery('state', '!=', 'issued')
    rows.orderByDesc('day')
    rows.setLimit(31)
    rows.query()
    while (rows.next()) {
        const points = rows.getValue('points')
        found.push({ day: String(rows.getValue('day')), name: String(rows.getValue('name')), mode: String(rows.getValue('mode')),
            pace: String(rows.getValue('pace')), points: points === null ? null : Number(points), is_open: isOpen(rows),
            score: String(rows.getValue('score') || '') })
    }
    return found
}

const startOf = (own: any): number => new GlideDateTime(own.getValue('started_at')).getNumericValue()

const findRun = (runId: string): any => first(RUN_TABLE, { run_id: runId })
const findTry = (field: string, value: string, player: string): any => first(DAILY_TABLE, { [field]: value, player })

function first(table: string, query: Record<string, string>): any {
    const row: any = new GlideRecord(table as any)
    for (const field of Object.keys(query)) {
        row.addQuery(field, query[field])
    }
    row.setLimit(1)
    row.query()
    return row.next() ? row : null
}
