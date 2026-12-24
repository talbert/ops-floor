// A small stand-in for Glide, with a unique index on run_id (and on claim of the ranked tries), so that the server code runs in Node.
// Import this file before src/server/score-api.ts.
import { createHash } from 'node:crypto'
import { registerHooks } from 'node:module'

export const db = {
    runs: [], scores: [], plans: [], dailies: [], counter: 1000, now: 0, user: 'user-a', isLead: false, isAdmin: false, errors: [], warnings: [], messages: [],
    beforeInsert: null, failInsert: false, throwOnRepeat: false, failUpdate: false,
}
const RUN = 'x_906694_opsfloor_run'
const SCORE = 'x_906694_opsfloor_score'
const PLAN = 'x_906694_opsfloor_plan'
const DAILY = 'x_906694_opsfloor_daily'
const TESTS = {
    '=': (a, b) => String(a) === String(b),
    '!=': (a, b) => String(a) !== String(b),
    '<': (a, b) => a < b,
    '>': (a, b) => a > b,
    '>=': (a, b) => a >= b,
    IN: (a, b) => b.split(',').includes(String(a)),
}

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
        return { [RUN]: db.runs, [SCORE]: db.scores, [PLAN]: db.plans, [DAILY]: db.dailies }[this.table]
    }
    addQuery(field, operator, value) {
        if (value === undefined) {
            ;[operator, value] = ['=', operator]
        }
        this.tests.push((row) => TESTS[operator](row[field], value))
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
        if (this.sort) this.found.sort((a, b) => (a[this.sort] < b[this.sort] ? 1 : a[this.sort] > b[this.sort] ? -1 : 0))
        this.found = this.found.slice(0, this.max)
    }
    next() {
        this.at += 1
        return this.at < this.found.length
    }
    /** Text, or null for an empty field, as on the platform. */
    getValue(field) {
        const value = this.found[this.at][field]
        return value === undefined || value === null || value === '' ? null : String(value)
    }
    /** The stand-in has no user table. A player is shown as `Name of <id>`. */
    getDisplayValue(field) {
        return `Name of ${this.getValue(field)}`
    }
    getUniqueValue() {
        return this.getValue('sys_id')
    }
    initialize() {}
    /** Takes the default values of the table: here only the number. */
    newRecord() {
        db.counter += 1
        this.found = [{ number: `OFP${db.counter}` }]
        this.at = 0
    }
    setValue(field, value) {
        this.values[field] = value
    }
    insert() {
        db.beforeInsert?.(this)
        if (db.failInsert) return null
        const key = this.table === DAILY ? 'claim' : 'run_id'
        if (this.all.some((row) => row[key] === this.values[key])) {
            if (db.throwOnRepeat) throw new Error('Unique Key violation')
            return null
        }
        const row = { ...this.values, number: 'OFS' + (1001 + this.all.length), sys_created_on: toText(db.now) }
        row.sys_id = (this.all.length + 1).toString(16).padStart(32, 'a')
        this.all.push(row)
        return row.sys_id
    }
    update() {
        if (db.failUpdate) throw new Error('No update')
        return Object.assign(this.found[this.at], this.values).sys_id
    }
    deleteMultiple() {
        this.query()
        for (const row of this.found) this.all.splice(this.all.indexOf(row), 1)
    }
}

let guids = 0
globalThis.__glide = {
    GlideRecord: Rows,
    // Without groupBy there is one group, also when no row fits.
    GlideAggregate: class extends Rows {
        fields = []
        groupBy(field) {
            this.fields.push(field)
        }
        query() {
            super.query()
            const groups = new Map(this.fields.length ? [] : [['', { rows: [] }]])
            for (const row of this.found) {
                const key = this.fields.map((field) => row[field]).join()
                if (!groups.has(key)) groups.set(key, { ...row, rows: [] })
                groups.get(key).rows.push(row)
            }
            this.found = [...groups.values()]
        }
        getAggregate(kind, field) {
            const { rows } = this.found[this.at]
            return String(kind === 'MAX' ? Math.max(...rows.map((row) => row[field])) : rows.length)
        }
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
    GlideDigest: class {
        getMD5Hex(text) {
            return createHash('md5').update(text).digest('hex')
        }
    },
    gs: {
        getUserID: () => db.user,
        generateGUID: () => (guids += 1).toString(16).padStart(32, '0'),
        error: (text) => db.errors.push(text),
        warn: (text) => db.warnings.push(text),
        addErrorMessage: (text) => db.messages.push(text),
        hasRole: (role) => db.isAdmin || (db.isLead && role !== 'admin'),
        // 2030-01-01 is a Tuesday, so its week began on 2029-12-31.
        beginningOfThisWeek: () => '2029-12-31 00:00:00',
    },
}
registerHooks({
    resolve(specifier, context, next) {
        if (specifier !== '@servicenow/glide') return next(specifier, context)
        const code = 'export const { gs, GlideRecord, GlideAggregate, GlideDateTime, GlideDigest } = globalThis.__glide'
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
        plans: [],
        dailies: [],
        counter: 1000,
        now: Date.UTC(2030, 0, 1),
        user: 'user-a',
        isLead: false,
        isAdmin: false,
        errors: [],
        warnings: [],
        messages: [],
        beforeInsert: null,
        failInsert: false,
        throwOnRepeat: false,
        failUpdate: false,
    })
}
