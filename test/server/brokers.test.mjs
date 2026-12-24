// Runs the scripts of the data brokers as they stand in src/fluent/native/brokers.now.ts, down to the score core.
// Only Glide and the module loader are stand-ins.
import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { call, db, resetDb, toText } from './glide-stand-in.mjs'
import { NUMBER_FACTS } from '../../src/server/run-facts.js'

const api = await import('../../src/server/score-api.ts')
const { PLAN_FIELDS, guardPlan } = await import('../../src/server/plan-rules.ts')
const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
const source = read('src/fluent/native/brokers.now.ts')
const security = read('src/fluent/security.now.ts')
const { name, version } = JSON.parse(read('package.json'))
const MODULE = `x_906694_opsfloor/${name}/${version}/src/server/score-api.ts`

const calls = [...source.matchAll(/^(?:ScriptInclude|Record|Acl)\(\{[\s\S]*?^\}\)/gm)].map(([text]) => text)
const scriptOf = (text) => /script: `([\s\S]*?)`/.exec(text)?.[1]
const include = scriptOf(calls.find((text) => text.startsWith('ScriptInclude')))
const brokers = Object.fromEntries(
    calls.filter((text) => text.includes("table: 'sys_ux_data_broker")).map((text) => {
        const props = JSON.parse(/props: `([\s\S]*?)`/.exec(text)[1])
        return [/ name: '([^']+)'/.exec(text)[1], { text, props, key: /Now\.ID\['(\w+)'\]/.exec(text)[1], script: scriptOf(text) }]
    })
)

/** Runs a broker with its default values, and passes input and answer through JSON as the platform does. */
function run(brokerName, input) {
    const { props, script } = brokers[brokerName]
    const loader = (path) => {
        assert.equal(path, MODULE, 'the path holds the name and version of package.json')
        return api
    }
    const defaults = Object.fromEntries(props.map((prop) => [prop.name, prop.defaultValue]))
    const transform = new Function('require', `${include}\n${script}\nreturn transform`)(loader)
    const answer = transform(JSON.parse(JSON.stringify({ ...defaults, ...input })))
    return JSON.parse(JSON.stringify(answer))
}
const start = (input) => run('Ops Floor Start run', { mode: 'runbook', pace: 'standard', round: 1, ...input })
const save = (runId, score, more) => run('Ops Floor Save score', { run_id: runId, score, round: 1, ...more })
const good = (change = {}) => ({
    score: 850, duration_ms: 94000, end_reason: 'three_failed', best_length: 7,
    hours_finished: 0, budget_left: 0, engine_version: 2, ...change,
})
const facts = (change = {}) => ({
    ...Object.fromEntries(NUMBER_FACTS.map((fact) => [fact, 0])),
    changes_closed: 1, changes_failed: 3, lost_by_adding: 100, backouts_saved: 50, worst_service: '', ...change,
})
const plan = (change = {}) => {
    const row = { sys_id: 'b'.repeat(32), owner: 'user-b', mode: 'runbook', pace: 'standard', state: 'ready', seed: '', ...change }
    db.plans.push(row)
    return row
}
const refused = (answer, code) => {
    assert.equal(answer.ok, false)
    assert.equal(answer.code, code)
    assert.ok(answer.message)
    assert.equal('data' in answer, false)
}
/** Starts a run and lets enough time pass for the score of good(). */
function started(input) {
    const { data } = start(input)
    db.now += 100000
    return data.run_id
}

beforeEach(resetDb)

const SERVER = ['Ops Floor Start run', 'Ops Floor Save score', 'Ops Floor My numbers', 'Ops Floor Daily note', 'Ops Floor Daily shift']
const READERS = ['Ops Floor Compare shifts', 'Ops Floor Plan rows', 'Ops Floor Plan filter', 'Ops Floor Plan cards']
test('each broker has the fields it needs and an execute rule for players', () => {
    assert.deepEqual(Object.keys(brokers).sort(), [...SERVER, ...READERS].sort())
    const rules = calls.filter((text) => text.startsWith('Acl'))
    for (const label of SERVER) {
        const { text, key } = brokers[label]
        assert.ok(text.includes(`api_name: 'x_906694_opsfloor.${label}'`))
        assert.match(text, /private: false/)
        assert.match(text, ['Ops Floor My numbers', 'Ops Floor Daily shift'].includes(label) ? /mutates_server_data: false/ : /mutates_server_data: true/)
        const rule = rules.filter((acl) => acl.includes(`dataBroker: '${key}'`))
        assert.equal(rule.length, 1)
        assert.match(rule[0], /type: 'ux_data_broker',\s+operation: 'execute'/)
        assert.match(rule[0], /roles: \[player\]/)
    }
    assert.match(brokers['Ops Floor My numbers'].text, /api_url: '\/api\/x_906694_opsfloor\/game\/numbers'/)
})

test('the brokers that only read change nothing, and the composite joins the two plan brokers', () => {
    for (const label of READERS) {
        const { text } = brokers[label]
        assert.ok(text.includes(`api_name: 'x_906694_opsfloor.${label}'`))
        assert.match(text, /private: false/)
        if (label !== 'Ops Floor Plan cards') assert.match(text, /mutates_server_data: false/)
    }
    const drivers = JSON.parse(/data_drivers: `([\s\S]*?)`/.exec(brokers['Ops Floor Plan cards'].text)[1])
    const used = Object.values(drivers).map(({ definition }) => [definition.id, definition.type])
    assert.deepEqual(used, [[brokers['Ops Floor Plan rows'].key, 'GRAPHQL'], [brokers['Ops Floor Plan filter'].key, 'SCRIPTLET']])
})

test('plan filter: the plans that fit the choice come first, and the order stays inside a group', () => {
    const transform = new Function(`${brokers['Ops Floor Plan filter'].script}\nreturn transform`)()
    const row = (name, mode, pace) => ({ name: { value: name }, mode: { value: mode }, pace: { value: pace } })
    const _results = [row('a', 'live_queue', 'relaxed'), row('b', 'runbook', 'relaxed'), row('c', 'runbook', 'standard'), row('d', 'runbook', 'relaxed')]
    const names = (plans) => transform({ plans, mode: 'runbook', pace: 'relaxed' }).map((plan) => plan.name).join('')
    assert.equal(names({ data: { GlideRecord_Query: { x_906694_opsfloor_plan: { _results } } } }), 'bdca')
    assert.equal(names({ GlideRecord_Query: { x_906694_opsfloor_plan: { _results } } }), 'bdca')
    assert.equal(names(''), '')
})

test('no access rule is without a role', () => {
    for (const [rule] of security.matchAll(/^(?:export const \w+ = )?Acl\(\{[\s\S]*?^\}\)/gm)) assert.match(rule, /roles: \[[^\]]+\]/)
})

test('the rules on stock rows are for players only, and open one search setup', () => {
    const rules = [...security.matchAll(/^(?:export const \w+ = )?Acl\(\{[\s\S]*?^\}\)/gm)].map(([rule]) => rule)
    const stock = rules.filter((rule) => /dataBroker: |table: '(?!x_906694_opsfloor_)/.test(rule))
    assert.equal(stock.length, 2)
    for (const rule of stock) assert.match(rule, /roles: \[player\]/)
    const setup = JSON.parse(readFileSync(new URL('../../src/native/ids.json', import.meta.url), 'utf8')).records.sys_search_context_config['Ops Floor']
    assert.match(stock[1], new RegExp(`operation: 'read',[\\s\\S]*condition: 'sys_id=${setup}\\^EQ'`))
})

test('start: the answer of the contract, and the round comes back', () => {
    const answer = start({ mode: 'live_queue', pace: 'relaxed', round: 7 })
    assert.deepEqual(Object.keys(answer), ['ok', 'round', 'data'])
    assert.equal(answer.ok, true)
    assert.equal(answer.round, 7)
    assert.deepEqual(Object.keys(answer.data), ['run_id', 'seed', 'best'])
    assert.match(answer.data.run_id, /^[0-9a-f]{32}$/)
    assert.equal(answer.data.best, null)
    assert.equal(db.runs[0].mode, 'live_queue')
    assert.equal(db.runs[0].pace, 'relaxed')
})

test('start: refuses a bad mode or pace and writes nothing', () => {
    refused(start({ mode: 'chess' }), 'invalid_body')
    refused(start({ pace: '' }), 'invalid_body')
    refused(start({ mode: { x: 1 } }), 'invalid_body')
    assert.equal(db.runs.length, 0)
})

test('the player comes from the session only', () => {
    const runId = started({ player: 'user-b' })
    assert.equal(db.runs[0].player, 'user-a')
    refused(save(runId, { ...good(), player: 'user-b' }), 'invalid_body')
    assert.equal(save(runId, good(), { player: 'user-b' }).ok, true)
    assert.equal(db.scores[0].player, 'user-a')
})

test('save: new row, then a repeat returns the stored row', () => {
    const runId = started()
    const first = save(runId, good(), { round: 4 })
    assert.deepEqual(first, {
        ok: true,
        round: 4,
        data: { duplicate: false, number: 'OFS1001', sys_id: db.scores[0].sys_id, score: 850, best: 850, is_best: true, rank: 1 },
    })
    const again = save(runId, good({ score: 900 }), { round: 4 })
    assert.deepEqual(again, { ...first, data: { ...first.data, duplicate: true } })
    assert.equal(db.scores.length, 1)
})

test('save: the score and the facts may come as text', () => {
    const answer = save(started(), JSON.stringify(good()), { facts: JSON.stringify(facts()) })
    assert.equal(answer.ok, true)
    assert.equal(db.scores[0].facts_ok, true)
})

for (const throwOnRepeat of [false, true]) {
    for (const [first, second] of [['rest', 'broker'], ['broker', 'rest'], ['broker', 'broker']]) {
        test(`save: ${first} and ${second} at the same moment give one row (refusal ${throwOnRepeat ? 'throws' : 'returns null'})`, () => {
            const doors = {
                rest: (runId) => call(api.saveScore, good(), { run_id: runId }).body,
                broker: (runId) => save(runId, good()).data,
            }
            const runId = started()
            db.throwOnRepeat = throwOnRepeat
            let winner
            // The other save lands between the look and the insert of this one.
            db.beforeInsert = () => {
                db.beforeInsert = null
                winner = doors[first](runId)
            }
            const late = doors[second](runId)
            assert.equal(winner.duplicate, false)
            assert.equal(late.duplicate, true)
            assert.equal(late.number, winner.number)
            assert.equal(db.scores.length, 1)
            assert.deepEqual(db.errors, [])
        })
    }
}

test('save: the errors of the contract', () => {
    const runId = started()
    refused(save(runId, ''), 'invalid_body')
    refused(save(runId, 'x'.repeat(3000)), 'invalid_body')
    refused(save(runId, null), 'invalid_body')
    refused(save('', good()), 'run_not_found')
    refused(save('f'.repeat(32), good()), 'run_not_found')
    refused(save(runId, good({ score: 6411 })), 'implausible')
    db.user = 'user-b'
    refused(save(runId, good()), 'run_not_found')
    db.user = 'user-a'
    db.now += 7200000
    refused(save(runId, good()), 'run_expired')
    assert.equal(db.scores.length, 0)
})

test('save: a refusal with no stored row is an error and is logged', () => {
    const runId = started()
    db.failInsert = true
    refused(save(runId, good()), 'save_failed')
    assert.equal(db.errors.length, 1)
})

test('facts: facts that fit are stored', () => {
    save(started(), good(), { facts: facts() })
    assert.equal(db.scores[0].facts_ok, true)
    assert.equal(db.scores[0].lost_by_adding, 100)
    assert.equal(db.scores[0].tickets_closed, 0)
    assert.equal('worst_service' in db.scores[0], false)
})

test('facts: facts that do not fit are dropped, and the score is still saved', () => {
    for (const bad of [facts({ changes_failed: 1 }), facts({ player: 'user-b' }), {}, 'not json', 7]) {
        resetDb()
        const answer = save(started(), good(), { facts: bad })
        assert.equal(answer.ok, true)
        assert.equal(answer.data.duplicate, false)
        assert.equal(db.scores[0].score, 850)
        assert.equal(db.scores[0].facts_ok, false)
        for (const fact of [...NUMBER_FACTS, 'worst_service']) assert.equal(fact in db.scores[0], false)
    }
})

test('facts: a save with none says nothing about facts', () => {
    save(started(), good())
    assert.equal('facts_ok' in db.scores[0], false)
})

test('plan: a ready plan counts, and the save sets it to played', () => {
    const ready = plan()
    const runId = started({ plan: ready.sys_id })
    assert.equal(db.runs[0].plan, ready.sys_id)
    assert.equal(ready.state, 'ready')
    assert.equal(save(runId, good()).ok, true)
    assert.equal(db.scores[0].plan, ready.sys_id)
    assert.equal(ready.state, 'played')
})

test('plan: a played plan can be played again, by its owner and by others', () => {
    const shared = plan()
    for (const user of ['user-a', 'user-a', 'user-c', 'user-b', 'user-c']) {
        db.user = user
        assert.equal(save(started({ plan: shared.sys_id }), good()).ok, true, user)
        assert.equal(shared.state, 'played')
    }
    assert.equal(db.scores.length, 5)
    assert.match(security, /condition: 'stateINready,played\^ORownerDYNAMIC/)
})

test('plan: a draft stays a draft after the owner played it, and its score does not name it', () => {
    const draft = plan({ state: 'draft', owner: 'user-a' })
    assert.equal(save(started({ plan: draft.sys_id }), good()).ok, true)
    assert.equal(db.runs[0].plan, draft.sys_id)
    assert.equal(db.scores.length, 1)
    assert.equal('plan' in db.scores[0], false, 'every player can read a score, and with it the name of its plan')
    assert.equal(draft.state, 'draft')
    db.user = 'user-c'
    refused(start({ plan: draft.sys_id }), 'plan_not_found')
})

test('plan: the state at the save decides if the score names the plan', () => {
    for (const [state, isNamed] of [['ready', true], ['played', true], ['draft', false], ['retired', false]]) {
        resetDb()
        const own = plan({ state: 'draft', owner: 'user-a' })
        const runId = started({ plan: own.sys_id })
        own.state = state
        assert.equal(save(runId, good()).ok, true)
        assert.equal('plan' in db.scores[0], isNamed, state)
    }
    // A plan that is gone costs only the reference.
    resetDb()
    const runId = started({ plan: plan().sys_id })
    db.plans = []
    assert.equal(save(runId, good()).ok, true)
    assert.equal('plan' in db.scores[0], false)
})

test('a run in one mode does not end the run of the other mode', () => {
    const runbook = started()
    start({ mode: 'live_queue' })
    assert.equal(db.runs.length, 2)
    assert.equal(save(runbook, good()).ok, true)
})

test('plan: a plan with a seed is for practice, so no run is written, and the answer has the seed', () => {
    const answer = start({ plan: plan({ seed: 42 }).sys_id })
    refused(answer, 'practice_plan')
    assert.equal(answer.seed, 42)
    db.plans = []
    refused(start({ plan: plan({ seed: 42, state: 'draft' }).sys_id }), 'plan_not_found')
    assert.equal('seed' in start({ plan: db.plans[0].sys_id }), false)
    refused(start({ plan: plan({ sys_id: 'c'.repeat(32), seed: 0 }).sys_id }), 'practice_plan')
    assert.equal(db.runs.length, 0)
})

test('plan: only plans that the player may read, of the same mode', () => {
    refused(start({ plan: 'x' }), 'invalid_body')
    refused(start({ plan: 'c'.repeat(32) }), 'plan_not_found')
    for (const change of [{ state: 'draft' }, { state: 'retired' }, { state: 'retired', owner: 'user-a' }, { mode: 'live_queue' }]) {
        db.plans = []
        refused(start({ plan: plan(change).sys_id }), 'plan_not_found')
    }
    assert.equal(db.runs.length, 0)
    db.plans = []
    assert.equal(start({ plan: plan({ state: 'draft', owner: 'user-a' }).sys_id }).ok, true)
})

test('plan: a plan that cannot be changed does not cost the score, and a retired plan stays retired', () => {
    const ready = plan()
    let runId = started({ plan: ready.sys_id })
    db.failUpdate = true
    assert.equal(save(runId, good()).ok, true)
    assert.equal(db.warnings.length, 1)
    db.failUpdate = false
    runId = started({ plan: ready.sys_id })
    ready.state = 'retired'
    assert.equal(save(runId, good()).ok, true)
    assert.equal(ready.state, 'retired')
})

/** A stored score of this season, or of another one. */
const add = (player, mode, pace, score, daysAgo, engine_version = 2) =>
    db.scores.push({ run_id: 'r' + db.scores.length, player, mode, pace, score, engine_version, sys_created_on: toText(db.now - daysAgo * 86400000) })

test('numbers: only the own scores, by mode and pace', () => {
    const none = { shifts: 0, best: null, latest: null }
    assert.deepEqual(call(api.myNumbers), {
        status: 200,
        body: { shifts: 0, shifts_this_week: 0, modes: { runbook: { standard: none, relaxed: none }, live_queue: { standard: none, relaxed: none } } },
    })
    add('user-a', 'runbook', 'standard', 900, 9)
    add('user-a', 'runbook', 'standard', 100, 0)
    add('user-a', 'live_queue', 'relaxed', 0, 5)
    add('user-b', 'runbook', 'relaxed', 5000, 0)
    assert.deepEqual(call(api.myNumbers).body, {
        shifts: 3,
        shifts_this_week: 1,
        modes: {
            runbook: { standard: { shifts: 2, best: 900, latest: 100 }, relaxed: none },
            live_queue: { standard: none, relaxed: { shifts: 1, best: 0, latest: 0 } },
        },
    })
})

test('numbers: shifts count every season, best and latest only this one', () => {
    add('user-a', 'runbook', 'standard', 9000, 1, 1)
    add('user-a', 'runbook', 'standard', 700, 3)
    add('user-a', 'runbook', 'standard', 500, 2)
    add('user-a', 'live_queue', 'standard', 40000, 0, 1)
    const { shifts, shifts_this_week, modes } = call(api.myNumbers).body
    assert.deepEqual([shifts, shifts_this_week], [4, 2])
    assert.deepEqual(modes.runbook.standard, { shifts: 3, best: 700, latest: 500 })
    assert.deepEqual(modes.live_queue.standard, { shifts: 1, best: null, latest: null })
    db.scores.reverse() // the order of the groups makes no difference
    assert.deepEqual(call(api.myNumbers).body.modes, modes)
})

/** A plan row before it is written. */
const pending = (values, isNew = true) => ({
    values,
    aborted: false,
    isNewRecord: () => isNew,
    getValue: (field) => (values[field] === undefined || values[field] === '' ? null : String(values[field])),
    setValue: (field, value) => (values[field] = value),
    setAbortAction(on) {
        this.aborted = on
    },
})

test('plan rule: the server sets the owner, and a new plan is a draft or ready', () => {
    for (const [sent, stored] of [['draft', 'draft'], ['ready', 'ready'], ['played', 'draft'], ['retired', 'draft'], ['', 'draft']]) {
        const row = pending({ owner: 'user-b', state: sent })
        guardPlan(row, null)
        assert.deepEqual([row.values.owner, row.values.state, row.aborted], ['user-a', stored, false])
    }
})

test('plan rule: the server sets the number, and only an admin may bring one', () => {
    const row = pending({ number: 'OFP9999999' })
    guardPlan(row, null)
    assert.equal(row.values.number, 'OFP1001')
    db.isAdmin = true
    const import_ = pending({ number: 'OFP0000007' })
    guardPlan(import_, null)
    assert.equal(import_.values.number, 'OFP0000007')
})

/** Is this change of a plan refused? `owner` has the plan, and user-a makes the change. */
const refuses = (owner, from, to, more = {}) => {
    const old = { number: 'OFP1', name: 'Plan', mode: 'runbook', pace: 'standard', seed: '', owner, state: from }
    const row = pending({ ...old, state: to, ...more }, false)
    guardPlan(row, pending(old, false))
    return row.aborted
}

test('plan rule: only a lead retires a plan', () => {
    assert.equal(refuses('user-a', 'draft', 'ready'), false)
    assert.equal(refuses('user-a', 'draft', 'retired'), true)
    assert.equal(db.messages.length, 1)
    db.isLead = true
    for (const from of ['draft', 'ready', 'played']) assert.equal(refuses('user-b', from, 'retired'), false)
})

test('plan rule: the owner of a draft can only keep it or mark it ready', () => {
    assert.deepEqual(['draft', 'ready', 'played', 'retired'].map((to) => refuses('user-a', 'draft', to)), [false, false, true, true])
    db.isLead = true
    assert.equal(refuses('user-a', 'draft', 'played'), true)
    assert.equal(refuses('user-a', 'draft', 'retired'), false, 'a lead may retire an own draft too')
})

test('plan rule: a lead cannot change the plan of another player, and nobody but an admin changes a plan after the draft', () => {
    db.isLead = true
    const changes = { name: 'x', mode: 'live_queue', pace: 'relaxed', seed: 7, owner: 'user-c', number: 'OFP2' }
    assert.deepEqual(Object.keys(changes).sort(), [...PLAN_FIELDS].sort())
    for (const [field, value] of Object.entries(changes)) {
        assert.equal(refuses('user-b', 'ready', 'ready', { [field]: value }), true, field)
        assert.equal(refuses('user-b', 'ready', 'retired', { [field]: value }), true, field)
        assert.equal(refuses('user-b', 'draft', 'draft', { [field]: value }), true, field)
        assert.equal(refuses('user-a', 'ready', 'ready', { [field]: value }), true, field)
    }
    for (const [from, to] of [['draft', 'ready'], ['ready', 'draft'], ['retired', 'ready'], ['played', 'ready'], ['draft', 'played']]) {
        assert.equal(refuses('user-b', from, to), true, `${from} to ${to}`)
    }
    assert.equal(refuses('user-a', 'draft', 'draft', { seed: 7, name: 'x' }), false)
    db.isLead = false
    assert.equal(refuses('user-b', 'ready', 'played'), false, 'the save of a score by any player')
    db.isAdmin = true
    assert.equal(refuses('user-b', 'retired', 'ready', { seed: 7 }), false)
})

test('plan rule: the list of fields is the list of the table', () => {
    const table = read('src/fluent/tables.now.ts').split("name: 'x_906694_opsfloor_plan'")[1].split('\n})')[0]
    const fields = [...table.matchAll(/^        (\w+): \w+Column\(/gm)].map(([, field]) => field)
    assert.deepEqual(fields.filter((field) => !['state', 'handover'].includes(field)).sort(), [...PLAN_FIELDS].sort())
})

test('plan rule: a seed is in the range of the engine', () => {
    const aborts = (seed) => {
        const row = pending({ seed })
        guardPlan(row, null)
        return row.aborted
    }
    assert.deepEqual(['', 1, 2147483646].map(aborts), [false, false, false])
    assert.deepEqual([0, -1, 2147483647].map(aborts), [true, true, true])
})
