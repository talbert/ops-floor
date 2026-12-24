import { gs, GlideRecord } from '@servicenow/glide'

// The server code of probes P7, P8 and P16. One core, two doors: the REST route and the data brokers.

const SAVES = 'x_906694_ofprobe_save'
const ITEMS = 'x_906694_ofprobe_item'

/** Busy for `ms`, at most 20 seconds. A scoped script has no sleep. */
function busy(ms: number): void {
    const end = Date.now() + Math.min(Math.max(Number(ms) || 0, 0), 20000)
    while (Date.now() < end) {
        // Nothing to do. The probe needs two saves that overlap, and an answer that comes too late.
    }
}

/** P8. The answer has the shape { ok, round, data }. */
export function answer(input: any, door: string): any {
    const from = Date.now()
    busy(input.ms)
    return { ok: true, round: Number(input.round), data: { door, run_id: String(gs.generateGUID()), took_ms: Date.now() - from } }
}

function find(runId: string): any {
    const saved = new GlideRecord(SAVES)
    return saved.get('run_id', runId) ? { number: String(saved.getValue('number')), door: String(saved.getValue('door')) } : null
}

/**
 * P7. One row for each run id. It looks, waits and then inserts, so two saves at the same moment both find nothing.
 * Only the unique index on run_id can stop the second row.
 */
export function save(runId: string, door: string, waitMs: number): any {
    const answer = (more: any) => ({ run_id: runId, from, to: Date.now(), ...more })
    const from = Date.now()
    if (!/^[0-9a-f]{32}$/.test(String(runId))) return { ok: false, code: 'invalid_run_id' }
    const before = find(runId)
    if (before) return answer({ ok: true, result: 'duplicate', stoppedBy: 'look', row: before })
    busy(waitMs)
    const saved = new GlideRecord(SAVES)
    saved.initialize()
    saved.setValue('run_id', runId)
    saved.setValue('door', door)
    const id = saved.insert()
    const row = find(runId)
    if (id && row) return answer({ ok: true, result: 'saved', stoppedBy: '', row })
    if (row) return answer({ ok: true, result: 'duplicate', stoppedBy: 'unique index', row })
    return answer({ ok: false, code: 'not_saved' })
}

/** P7. The number of rows of one run id. */
export function count(runId: string): any {
    const saved = new GlideRecord(SAVES)
    saved.addQuery('run_id', runId)
    saved.query()
    return { run_id: runId, rows: saved.getRowCount() }
}

/** POST /probe/saves/{run_id} */
export function saveRoute(request: any, response: any): void {
    let wait = 0
    try {
        wait = Number(JSON.parse(String(request.body.dataString)).wait_ms) || 0
    } catch (e) {
        wait = 0
    }
    response.setStatus(200)
    response.setBody(save(String(request.pathParams.run_id), 'rest', wait))
}

/** GET /probe/items, for the REST broker of P16. */
export function itemsRoute(_request: any, response: any): void {
    const items = new GlideRecord(ITEMS)
    items.orderBy('number')
    items.setLimit(5)
    items.query()
    const rows: any[] = []
    while (items.next()) rows.push({ number: String(items.getValue('number')), title: String(items.getValue('title')) })
    response.setStatus(200)
    response.setBody({ rows })
}
