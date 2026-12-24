// A small stand-in for Glide, with a unique index on run_id, so that the REST handlers run in Node.
// Import this file before src/server/score-api.ts.
import { registerHooks } from 'node:module'

export const db = { runs: [], scores: [], now: 0, user: 'user-a', errors: [], beforeInsert: null, failInsert: false }
const RUN = 'x_906694_opsfloor_run'
const SCORE = 'x_906694_opsfloor_score'

export const toText = (ms) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ')
const toMs = (text) => Date.parse(text.replace(' ', 'T') + 'Z')

class Rows {
    constructor(table) {
        this.table = table
        this.tests = []
        this.values = {}
        this.max = Infinity
        this.at = -1
    }
    get all() {
        return this.table === RUN ? db.runs : db.scores
    }
    addQuery(field, operator, value) {
        if (value === undefined) {
            ;[operator, value] = ['=', operator]
        }
        this.tests.push((row) => {
            if (operator === '=') return String(row[field]) === String(value)
            return operator === '<' ? row[field] < value : row[field] > value
        })
    }
    addAggregate() {}
    orderByDesc(field) {
        this.sort = field
    }
    setLimit(n) {
        this.max = n
    }
    query() {
        this.found = this.all.filter((row) => this.tests.every((t) => t(row)))
        if (this.sort) this.found.sort((a, b) => b[this.sort] - a[this.sort])
        this.found = this.found.slice(0, this.max)
    }
    next() {
        this.at += 1
        return this.isCount ? this.at === 0 : this.at < this.found.length
    }
    getValue(field) {
        return String(this.found[this.at][field])
    }
    getAggregate() {
        return String(this.found.length)
    }
    initialize() {}
    setValue(field, value) {
        this.values[field] = value
    }
    insert() {
        db.beforeInsert?.(this)
        if (db.failInsert || this.all.some((row) => row.run_id === this.values.run_id)) return null
        this.all.push({ ...this.values, number: 'OFS' + (1001 + this.all.length) })
        return 'sys_id'
    }
    deleteMultiple() {
        this.query()
        for (const row of this.found) this.all.splice(this.all.indexOf(row), 1)
    }
}

globalThis.__glide = {
    GlideRecord: Rows,
    GlideAggregate: class extends Rows {
        isCount = true
    },
    GlideDateTime: class {
        constructor(text) {
            this.ms = text === undefined ? db.now : toMs(text)
        }
        getValue() {
            return toText(this.ms)
        }
        getNumericValue() {
            return this.ms
        }
        setNumericValue(ms) {
            this.ms = ms
        }
    },
    gs: {
        getUserID: () => db.user,
        generateGUID: () => (db.runs.length + 1).toString(16).padStart(32, '0'),
        error: (text) => db.errors.push(text),
    },
}
registerHooks({
    resolve(specifier, context, next) {
        if (specifier !== '@servicenow/glide') return next(specifier, context)
        const code = 'export const { gs, GlideRecord, GlideAggregate, GlideDateTime } = globalThis.__glide'
        return { url: 'data:text/javascript,' + encodeURIComponent(code), shortCircuit: true }
    },
})

/** Calls a REST handler. Returns its status and body. */
export function call(handler, body, pathParams = {}) {
    const answer = {}
    handler(
        { body: { dataString: typeof body === 'string' ? body : JSON.stringify(body) }, pathParams },
        { setStatus: (s) => (answer.status = s), setBody: (b) => (answer.body = b) }
    )
    return answer
}
/** An empty database, for the start of each test. */
export function resetDb() {
    Object.assign(db, {
        runs: [],
        scores: [],
        now: Date.UTC(2030, 0, 1),
        user: 'user-a',
        errors: [],
        beforeInsert: null,
        failInsert: false,
    })
}
