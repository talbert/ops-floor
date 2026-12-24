// Works Debrief, the Logbook and the record pages through their own rows: press a part of the page JSON, run the handler that
// it names, run the script, and look at what the bindings then hold. The runtime and the server are stand-ins. So this proves
// our rows and our code, not the platform.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ids } from '../../src/native/kit.mjs';
import { files as actionFiles, records as actions } from '../../src/native/pages/actions.mjs';
import { records as debrief } from '../../src/native/pages/page-debrief.mjs';
import { records as desk } from '../../src/native/pages/page-desk.mjs';
import { records as record } from '../../src/native/pages/page-record.mjs';
import { files as ribbonFiles, records as ribbon } from '../../src/native/pages/ribbon.mjs';
import { SCOPE, importsFor, rows as includeRows } from './page.mjs';

const RECORDS = [...debrief, ...record, ...ribbon, ...actions];
const of = (table) => RECORDS.filter((r) => r.table === table);
const INCLUDES = includeRows();
const [SCORE, PLAN] = ['x_906694_opsfloor_score', 'x_906694_opsfloor_plan'];
const [A, B, C] = ['a', 'b', 'c'].map((x) => x.repeat(32));
const pageOf = (name) => of('sys_ux_macroponent').find((r) => r.sys_id === ids.records.sys_ux_macroponent[name]);
const PAGES = ['Ops Floor Debrief', 'Ops Floor Logbook', 'Ops Floor Score sheet', 'Ops Floor Shift plan'];

const at = (from, address) => address.reduce((x, key) => x?.[key], from);
function each(tree, visit) {
    if (tree === null || typeof tree !== 'object') return;
    visit(tree);
    for (const value of Object.values(tree)) each(value, visit);
}
/** Every node of a page, also inside other nodes, the choices of a repeater and the slots. */
function nodesOf(tree) {
    const found = [];
    each(tree, (x) => { if (x.elementId && x.definition && 'propertyValues' in x) found.push(x); });
    return found;
}

function open(name, { props = {}, data: given = {} } = {}) {
    const { sys_id: pageId, fields: page } = pageOf(name);
    const state = Object.fromEntries(page.state_properties.map((s) => [s.name, structuredClone(s.initialValue.value)]));
    const nodes = nodesOf(page.composition);
    const data = structuredClone(given);
    const seen = { shell: [], focus: [], calls: [], loads: [] };
    const later = [];

    const value = (v, payload) => {
        if (v === null || v === undefined || typeof v !== 'object') return v;
        const parts = () => value(v.transform.operands, payload);
        switch (v.type) {
            case 'JSON_LITERAL': return v.value;
            case 'TRANSLATION_LITERAL': return v.value.message;
            case 'STATE_BINDING': return at(state, v.binding.address);
            case 'DATA_OUTPUT_BINDING': return at(data, v.binding.address);
            case 'CONTEXT_BINDING': return at(props, v.binding.address);
            case 'EVENT_PAYLOAD_BINDING': return at(payload, v.binding.address);
            case 'MAP_CONTAINER': return Object.fromEntries(Object.entries(v.container).map(([k, x]) => [k, value(x, payload)]));
            case 'LIST_CONTAINER': return v.container.map((x) => value(x, payload));
            case 'UNARY': return !value(v.operation.operand, payload);
            case 'BINARY': {
                const [left, right] = [value(v.operation.left, payload), value(v.operation.right, payload)];
                return { EQUAL: left === right || (left == null && right == null), OR: Boolean(left || right), AND: Boolean(left && right) }[v.operation.operator];
            }
            case 'CLIENT_TRANSFORM': return {
                IF: () => { const [holds, yes, no] = parts(); return holds ? yes : no; },
                CONCAT: () => parts().join(''), LEN: () => parts()[0].length, STRING: () => String(parts()[0]),
            }[v.transform.operator]();
            default: throw new Error(`no such value: ${JSON.stringify(v).slice(0, 200)}`);
        }
    };
    const handle = (targets, payload) => {
        for (const t of targets) {
            if (t.type === 'CLIENT_SCRIPT') script(t.clientScript.sysId, payload);
            else if (t.type === 'EVENT') send(t.event.apiName, value(t.event.payload, payload));
            else seen.calls.push([t.operation.parentResourceId, t.operation.operationName]);
        }
    };
    function send(apiName, payload) {
        if (apiName.endsWith('MACROPONENT_STATE_UPDATE_REQUESTED')) { assert.ok(payload.propName in state); state[payload.propName] = payload.value; return; }
        if (apiName.endsWith('MACROPONENT_VIEWPORT_LOAD_REQUESTED')) { seen.loads.push(payload); return; }
        if (apiName.endsWith('NAV_ITEM_SELECTED')) { seen.shell.push(payload); return; }
        const heard = page.internal_event_mappings[apiName];
        assert.ok(heard, `nobody hears ${apiName}`);
        const made = Object.entries(ids.records.sys_ux_event).find(([event]) => `${SCOPE}.${event}` === apiName);
        assert.ok(made && String(page.handled_events).includes(made[1]), `${apiName} is not in the handled events of the page`);
        handle(heard, payload);
    }
    function script(id, payload) {
        const { fields: code } = of('sys_ux_client_script').find((r) => r.sys_id === id);
        assert.equal(code.macroponent, pageId, `${code.name} belongs to another page`);
        const api = {
            state: Object.freeze({ ...state }), context: { props }, emit: send,
            data: Object.fromEntries(page.data.map((d) => [d.elementId, { ...data[d.elementId], refresh: () => { seen.calls.push([d.elementId, 'refresh']); } }])),
            setState: (key, update) => { assert.ok(key in state, `no state ${key}`); state[key] = update({ currentValue: state[key] }); },
        };
        const helpers = { timing: { setTimeout: (fn) => later.push(fn) }, focus: (e) => seen.focus.push(e) };
        new Function(`"use strict"; return (${code.script});`)()({ api, helpers, event: { payload } });
    }
    const node = (elementId) => nodes.find((n) => n.elementId === elementId) ?? assert.fail(`${name} has no ${elementId}`);
    const me = {
        state, seen, data, nodes, node, page, value,
        read: (elementId, key) => value(node(elementId).propertyValues[key]),
        shows: (elementId) => !value(node(elementId).isHidden),
        query: (elementId) => {
            const { inputValues: given_ } = page.data.find((d) => d.elementId === elementId);
            return value(given_.encodedQuery ?? given_.queryConditions ?? given_.query);
        },
        fire(elementId, end, payload = {}) {
            const found = [...nodes, ...page.data].find((n) => n.elementId === elementId).eventMappings.filter((m) => m.sourceEventApiName.endsWith(end));
            assert.ok(found.length, `${elementId} has no handler ${end}`);
            for (const m of found) handle(m.targets, payload);
        },
        ready: () => handle(page.internal_event_mappings.MACROPONENT_READY ?? [], {}),
        change: (next) => {
            Object.assign(props, next);
            for (const name_ of Object.keys(next)) handle(page.internal_event_mappings.MACROPONENT_PROPERTY_CHANGED ?? [], { name: name_, value: next[name_] });
        },
        tick: () => { while (later.length) later.shift()(); },
        send,
    };
    return me;
}

const cell = (value, displayValue = value) => ({ value: String(value), displayValue: String(displayValue) });
const shift = (id, more = {}) => ({ _row_data: { uniqueValue: id }, number: cell(`OFS${id[0]}`), player: cell('p', 'Player'), mode: cell('runbook', 'Runbook'), pace: cell('standard', 'Standard'),
    score: cell(120), engine_version: cell(2), end_reason: cell('three_failed', 'Three failed changes'), changes_closed: cell(9), tickets_closed: cell(0), hours_finished: cell(''), ...more });
const CLICK = 'BUTTON#CLICKED';
const TICKS = 'SELECTED_RECORD_COUNT_UPDATED';

test('every binding, script and own event of the four pages points at something that is there', () => {
    for (const name of PAGES) {
        const { sys_id: pageId, fields: page } = pageOf(name);
        const states = page.state_properties.map((s) => s.name);
        const data = page.data.map((d) => d.elementId);
        const nodes = nodesOf(page.composition).map((n) => n.elementId);
        assert.equal(new Set([...nodes, ...data]).size, nodes.length + data.length, `${name} has two elements with one id`);
        each([page.composition, page.data, page.internal_event_mappings], (x) => {
            if (x.type === 'STATE_BINDING') assert.ok(states.includes(x.binding.address[0]), `${name}: no state ${x.binding.address}`);
            if (x.type === 'DATA_OUTPUT_BINDING') assert.ok(data.includes(x.binding.address[0]), `${name}: no data ${x.binding.address}`);
            if (x.type === 'CLIENT_SCRIPT') {
                const found = of('sys_ux_client_script').find((r) => r.sys_id === x.clientScript.sysId);
                assert.equal(found?.fields.macroponent, pageId, `${name}: script ${x.clientScript.sysId}`);
            }
            if (x.type === 'DATABROKER_OP') assert.ok(data.includes(x.operation.parentResourceId), `${name}: no resource ${x.operation.parentResourceId}`);
        });
    }
});

test('the bundles of one page have their own instance numbers, and every bundle link names one of them', () => {
    for (const name of PAGES) {
        const { fields: page } = pageOf(name);
        const known = page.bundles.map((b) => b.instanceId);
        assert.equal(new Set(known).size, known.length);
        each([page.composition, page.data], (x) => { if (x.bundleInstanceId) assert.ok(known.includes(x.bundleInstanceId), `${name}: ${x.bundleInstanceId}`); });
    }
});

test('Debrief opens on the newest shift, and a pressed row takes its place', () => {
    const page = open('Ops Floor Debrief', { data: { newest_score: { results: [] }, debrief_list_ctrl: { table: SCORE } } });
    page.ready();
    assert.ok(page.shows('sheet_empty') && !page.shows('sheet_body'));
    page.data.newest_score.results = [shift(A)];
    assert.ok(!page.shows('sheet_empty') && page.shows('sheet_body'));
    assert.equal(page.query('picked_score'), `sys_id=${A}`);
    page.fire('debrief_list', 'ROW_CLICKED', { context: { row: { key: B } } });
    assert.equal(page.query('picked_score'), `sys_id=${B}`);
    assert.deepEqual(page.seen.shell, []);
    page.data.debrief_list_ctrl.table = PLAN;
    page.fire('debrief_list', 'ROW_CLICKED', { context: { row: { key: C } } });
    assert.deepEqual(page.seen.shell, [{ route: 'record', fields: { table: PLAN, sysId: C }, params: {} }]);
});

test('Debrief compares two ticked shifts, keeps the order of the ticks, and closes again', () => {
    const page = open('Ops Floor Debrief', { data: { newest_score: { results: [shift(A)] }, compare_shifts: { results: [] }, debrief_list_ctrl: { table: SCORE } } });
    page.ready();
    assert.equal(page.read('pick_button', 'disabled'), true);
    const ticked = page.nodes.concat(page.page.data).find((n) => n.eventMappings?.some((m) => m.sourceEventApiName.endsWith(TICKS) && m.targets.some((t) => t.type === 'CLIENT_SCRIPT')));
    page.fire(ticked.elementId, TICKS, { selectedRecords: [B] });
    assert.equal(page.read('pick_button', 'disabled'), true);
    page.fire(ticked.elementId, TICKS, { selectedRecords: [B, A] });
    assert.equal(page.read('pick_button', 'disabled'), false);
    page.fire('pick_button', CLICK);
    page.tick();
    assert.ok(page.shows('compare_area') && !page.shows('pick_bar') && page.shows('compare_wait') && !page.shows('compare_table'));
    assert.deepEqual(page.seen.focus, ['compare_close']);
    assert.equal(page.query('compare_shifts'), `sys_idIN${B},${A}`);
    const answer = (...rows) => { page.data.compare_shifts.output = { data: { GlideRecord_Query: { [SCORE]: { _results: rows.map(({ _row_data: { uniqueValue }, ...row }) => ({ sys_id: { value: uniqueValue }, ...row })) } } } }; };
    answer(shift(A));
    page.fire('compare_shifts', 'DATA_FETCH_SUCCEEDED');
    assert.deepEqual(page.seen.calls, [['compare_rows', 'refresh']], 'the stock look-up tries once more');
    assert.match(page.state.compare_note, /^Reading/);
    page.data.compare_rows = { results: [] };
    page.fire('compare_rows', 'DATA_FETCH_SUCCEEDED');
    assert.match(page.state.compare_note, /cannot be read/);
    assert.equal(page.seen.calls.length, 1);
    answer(shift(A), shift(B, { score: cell(300), plan: cell('x', 'Patch night') }));
    page.fire('compare_shifts', 'DATA_FETCH_SUCCEEDED');
    const lines = page.read('compare_table', 'comparisonData');
    assert.deepEqual(lines.slice(0, 4), [
        { name: 'number', contentType: 'string', heading: 'Shift', originalContent: 'OFSb', changedContent: 'OFSa' },
        { name: 'player', contentType: 'string', heading: 'Player', originalContent: 'Player', changedContent: 'Player' },
        { name: 'plan', contentType: 'string', heading: 'Shift plan', originalContent: 'Patch night', changedContent: 'None' },
        { name: 'score', contentType: 'string', heading: 'Score', originalContent: '300', changedContent: '120' },
    ]);
    page.fire('facts_picker', 'SELECTED_ITEM_SET', { items: [[{ id: 'hours_finished', label: 'Hours finished' }]] });
    assert.deepEqual(page.state.compared.map((x) => x.heading), ['Shift', 'Player', 'Shift plan', 'Hours finished']);
    assert.equal(page.state.compared[3].originalContent, 'None');
    page.fire(ticked.elementId, TICKS, { selectedRecords: [] });
    assert.deepEqual(page.state.pair, [B, A], 'ticks do not change an open comparison');
    page.fire('compare_close', CLICK);
    assert.ok(!page.shows('compare_area') && page.shows('pick_bar'));
    assert.match(page.read('pick_text', 'text'), /^Tick two shifts/, 'the bar says what the list shows');
    assert.equal(page.read('pick_button', 'disabled'), true);
});

test('Debrief compares with my best, and opens from an address with one or two shifts', () => {
    const page = open('Ops Floor Debrief', { data: { newest_score: { results: [shift(A)] }, picked_score: { results: [shift(A)] }, my_best: { results: [] } } });
    assert.equal(page.read('best_button', 'disabled'), true);
    assert.match(page.query('my_best'), new RegExp(`\\^mode=runbook\\^pace=standard\\^engine_version=2\\^sys_id!=${A}$`));
    page.data.picked_score.results = [shift(A, { engine_version: cell(1) })];
    assert.match(page.query('my_best'), /\^engine_version=1\^/, 'an old shift stands beside old shifts');
    page.data.my_best.results = [shift(C)];
    page.fire('best_button', CLICK);
    assert.deepEqual([page.state.pair, page.state.picked], [[A, C], []]);
    const two = open('Ops Floor Debrief', { props: { sysId: A, other: B } });
    two.ready();
    assert.deepEqual([two.state.shown, two.state.comparing, two.state.pair_query], [A, true, `sys_idIN${A},${B}`]);
    const one = open('Ops Floor Debrief', { props: { sysId: A } });
    one.ready();
    assert.deepEqual([one.state.shown, one.state.comparing], [A, false]);
    // The page stays open in its tab, and another page opens it again with a new address.
    one.change({ screen: { isActive: true } });
    one.change({ sysId: B });
    assert.deepEqual([one.state.shown, one.state.comparing], [B, false]);
    one.change({ sysId: A, other: C });
    assert.deepEqual([one.state.shown, one.state.comparing, one.state.pair_query], [A, true, `sys_idIN${A},${C}`]);
    one.change({ other: undefined });
    assert.deepEqual([one.state.shown, one.state.comparing], [A, false]);
    const bad = open('Ops Floor Debrief', { props: { sysId: `${A}^ORscore>0`, other: B } });
    bad.ready();
    assert.deepEqual([bad.state.shown, bad.state.pair_query], ['', 'sys_id=-1']);
});

test('the broker of the comparison reads every fact that the page can show', () => {
    const brokers = readFileSync(new URL('../../src/fluent/native/brokers.now.ts', import.meta.url), 'utf8');
    const [, query] = /x_906694_opsfloor_score\(queryConditions[\s\S]*?_results \{([\s\S]*?)\n            \}/.exec(brokers);
    const page = open('Ops Floor Debrief');
    for (const name of ['number', 'player', 'plan', ...Object.keys(page.state.fact_names.facts)]) assert.match(query, new RegExp(`\\b${name} \\{ value displayValue \\}`), name);
    assert.match(query, /sys_id \{ value \}/);
});

test('the menu of the lists is the part of the stock list page, with its preset', () => {
    for (const name of ['Ops Floor Debrief', 'Ops Floor Logbook']) {
        const { definition, preset } = open(name).node('list_menu');
        assert.deepEqual([definition.id, preset.id], ['9c14401e25035251d5ea66326d73bdfb', '259c0fea9323ce154fa0d7f25995808e']);
    }
});

test('no page makes a main region: the shell has one around every page', () => {
    for (const name of PAGES) assert.deepEqual(open(name).nodes.filter((n) => n.propertyValues?.type?.value === 'main'), [], name);
    for (const name of ['Ops Floor Debrief', 'Ops Floor Logbook']) assert.ok(open(name).nodes.some((n) => n.propertyValues?.ariaRegionName?.value?.message === name.slice(10)), name);
});

test('the Logbook buttons open Debrief', () => {
    const page = open('Ops Floor Logbook');
    page.send(`${SCOPE}.OPSFLOOR_LIST#COMPARE_REQUESTED`, { sys_ids: `${A},${B}` });
    page.send(`${SCOPE}.OPSFLOOR_LIST#COMPARE_REQUESTED`, { sys_ids: A });
    page.send(`${SCOPE}.OPSFLOOR_LIST#COMPARE_REQUESTED`, { sys_ids: '' });
    assert.deepEqual(page.seen.shell, [{ route: 'debrief', fields: {}, params: { sysId: A, other: B } }, { route: 'debrief', fields: {}, params: { sysId: A } }]);
});

test('the Rules tab of a score sheet shows the help page of the mode', () => {
    const at = (mode) => open('Ops Floor Score sheet', { props: { table: SCORE, sysId: A }, data: { record: { form: { fields: { mode: { value: mode } } } } } });
    const page = at('live_queue');
    page.fire('my_best', 'DATA_FETCH_SUCCEEDED');
    page.fire('contextual_sidebar', '#TAB_SELECTED');
    page.tick();
    assert.equal(page.seen.loads.length, 2);
    assert.deepEqual(page.seen.loads.at(-1), { viewportElementId: 'help_area', route: 'help-rules', fields: {}, params: { mode: 'live_queue' } });
    assert.equal(page.node('help_area').extensionPoints[0].name, 'Ops Floor help');
    const early = at(undefined);
    early.fire('my_best', 'DATA_FETCH_SUCCEEDED');
    early.tick();
    assert.equal(early.seen.loads.length, 0);
});

test('the two templates hold values that the plan table takes, and only players read them', () => {
    const forms = readFileSync(new URL('../../src/fluent/native/forms.now.ts', import.meta.url), 'utf8');
    const found = [...forms.matchAll(/table: 'sys_template',[\s\S]*?name: '([^']+)'[\s\S]*?template: '([^']+)',\s+roles: '([^']+)'/g)];
    assert.deepEqual(found.map(([, name]) => name), ['Monday morning', 'Patch night']);
    for (const [, , template, role] of found) {
        assert.match(template, /\^mode=(runbook|live_queue)\^pace=(standard|relaxed)\^.*\^EQ$/);
        assert.equal(role, `${SCOPE}.player`);
    }
});

test('Play on a record opens the right shift', () => {
    const event = `${SCOPE}.OPSFLOOR_RECORD#PLAY_REQUESTED`;
    const form = (mode, pace) => ({ record: { form: { fields: { mode: { value: mode }, pace: { value: pace } } } } });
    const plan = open('Ops Floor Shift plan', { props: { table: PLAN, sysId: A }, data: form('live_queue', 'standard') });
    plan.send(event, { table: PLAN, sys_id: A, pace: '' });
    plan.send(event, { table: PLAN, sys_id: A, pace: 'relaxed' });
    assert.deepEqual(plan.seen.shell, [
        { route: 'shift', fields: { mode: 'live_queue' }, params: { pace: 'standard', plan: A } },
        { route: 'shift', fields: { mode: 'live_queue' }, params: { pace: 'relaxed', plan: A } },
    ]);
    const score = open('Ops Floor Score sheet', { props: { table: SCORE, sysId: A }, data: form('runbook', 'relaxed') });
    score.send(event, { table: SCORE, sys_id: A });
    assert.deepEqual(score.seen.shell, [{ route: 'shift', fields: { mode: 'runbook' }, params: { pace: 'relaxed' } }]);
    const empty = open('Ops Floor Score sheet', { props: { table: SCORE, sysId: A } });
    empty.send(event, {});
    assert.deepEqual(empty.seen.shell, []);
});

test('Compare with my best on a score sheet opens Debrief', () => {
    const page = open('Ops Floor Score sheet', { props: { table: SCORE, sysId: A }, data: { my_best: { results: [shift(B)] } } });
    page.fire('compare_button', CLICK);
    assert.deepEqual(page.seen.shell, [{ route: 'debrief', fields: {}, params: { sysId: A, other: B } }]);
});

test('the lesson controller says the same facts and lesson as the game', () => {
    const { fields: code } = of('sys_ux_client_script').find((r) => r.fields.script.includes('floor_text'));
    const wanted = code.includes.split(',');
    const lessonOf = (values) => {
        const state = {};
        const fields = Object.fromEntries(Object.entries(values).map(([k, value]) => [k, { value: String(value) }]));
        new Function(`"use strict"; return (${code.script});`)()({ imports: importsFor(wanted, { Date, console }, undefined, INCLUDES),
            api: { context: { props: { fields } }, setState: (key, fn) => { state[key] = fn({}); } } });
        return state.sheet;
    };
    assert.equal(lessonOf({}), undefined);
    const runbook = lessonOf({ mode: 'runbook', score: 1200, end_reason: 'three_failed', facts_ok: 'true', best_length: 7, changes_closed: 6, changes_failed: 3, lost_by_adding: 0, backouts_saved: 40 });
    assert.equal(runbook.facts[0].value, '1,200');
    assert.notEqual(runbook.heading, 'The shift');
    assert.ok(runbook.lesson.length > 10 && runbook.facts.length > 2);
    const queue = lessonOf({ mode: 'live_queue', score: 10, end_reason: 'budget_spent', facts_ok: '1', worst_service: '' });
    assert.ok(queue.lesson.length > 10);
    for (const { label, value } of [...runbook.facts, ...queue.facts]) assert.ok(label && !/undefined|NaN|null/.test(`${label}${value}`), `${label}: ${value}`);
    assert.match(lessonOf({ mode: 'runbook', score: 5, facts_ok: 'false' }).lesson, /no facts/);
});

// ---- the scripts of the buttons ----

const scriptOf = (name) => readFileSync(new URL(`../../src/native/scripts/actions/${name}.js`, import.meta.url), 'utf8');
const gs = (said = []) => ({ getUserID: () => 'me', getMessage: (text, more = []) => more.reduce((t, x, i) => t.replace(`{${i}}`, x), text),
    addErrorMessage: (m) => said.push(m), addInfoMessage: (m) => said.push(m) });

/** A small table of plans. A row can refuse a change, as an access rule does. */
function glide(rows) {
    return class {
        constructor(table) { assert.equal(table, PLAN); this.filters = []; }
        get(id) { this.row = rows.find((r) => r.sys_id === id); return Boolean(this.row); }
        initialize() { this.row = {}; }
        addQuery(field, a, b) { this.filters.push((r) => (b === undefined ? r[field] === a : b.split(',').includes(r[field]))); }
        query() { this.found = rows.filter((r) => this.filters.every((f) => f(r))); }
        next() { this.row = this.found.shift(); return Boolean(this.row); }
        getValue(name) { return this.row[name] ?? null; }
        setValue(name, value) { this.row[name] = value; }
        update() { return this.row.locked ? null : this.row.sys_id; }
        insert() { rows.push({ sys_id: C, ...this.row }); return C; }
    };
}

test('Mark ready changes only the own drafts of the player', () => {
    const rows = [{ sys_id: A, owner: 'me', state: 'draft' }, { sys_id: B, owner: 'other', state: 'draft' }, { sys_id: C, owner: 'me', state: 'played' }];
    const go = (inputs) => new Function('inputs', 'gs', 'GlideRecordSecure', `return ${scriptOf('mark_ready')}`)(inputs, gs(), glide(rows));
    const done = go({ table: PLAN, sysIDs: [A, B, C].join(',') });
    assert.deepEqual(rows.map((r) => r.state), ['ready', 'draft', 'played']);
    assert.equal(done.updated, true);
    assert.equal(done.message, '1 plan is ready. Not changed: 2. Only your own drafts can become ready.');
    assert.equal(go({ table: 'sys_user', sysIDs: A }).updated, false);
    assert.equal(go({ table: PLAN, sysIDs: '' }).updated, false);
});

test('Copy plan makes a draft with the same mode, pace and seed, and says when it cannot', () => {
    const rows = [{ sys_id: A, name: 'x'.repeat(100), mode: 'runbook', pace: 'relaxed', seed: '7', owner: 'other', state: 'ready' }];
    const said = [];
    let opened;
    const go = (id) => new Function('current', 'action', 'gs', 'GlideRecordSecure', scriptOf('copy_plan_server'))({ getUniqueValue: () => id }, { setRedirectURL: (r) => { opened = r.row; } }, gs(said), glide(rows));
    go(A);
    assert.equal(opened.name.length, 100);
    assert.deepEqual([opened.mode, opened.pace, opened.seed, opened.owner, opened.state], ['runbook', 'relaxed', '7', undefined, undefined]);
    go(B);
    assert.equal(said.at(-1), 'You cannot copy this plan.');
    assert.equal(rows.length, 2);
});

test('New seed gives a number that the table takes, and Retire sets the state', () => {
    const seeds = [0, 0.5, 0.9999999999].map((n) => {
        let seed;
        new Function('g_form', 'Math', `${scriptOf('new_seed')}; onClick();`)({ setValue: (_, v) => { seed = Number(v); } }, { floor: Math.floor, random: () => n });
        return seed;
    });
    assert.ok(seeds.every((n) => Number.isInteger(n) && n >= 1 && n <= 2147483646));
    const current = { setValue(name, value) { this[name] = value; }, update: () => true };
    const said = [];
    new Function('current', 'gs', scriptOf('retire'))(current, gs(said));
    assert.equal(current.state, 'retired');
    assert.equal(said.length, 1);
});

test('the XML files hold what the page files say', async () => {
    const { xmlOf } = await import('../../src/native/assets/make-theme-files.mjs');
    for (const rows of [...actionFiles, ...ribbonFiles]) {
        const file = new URL(`../../src/native/assets/metadata/update/${rows[0].table}_${rows[0].sys_id}.xml`, import.meta.url);
        assert.equal(readFileSync(file, 'utf8'), xmlOf(rows), 'run src/native/scripts/actions/make-files.mjs again');
    }
});

test('the warnings of the record page follow the hide rule of their preset', () => {
    const RULED = ['e61aa04a', 'bb47e409', 'abde2a17', 'abceeaa7', '83581462', 'e8db8b59'];
    for (const name of ['Ops Floor Score sheet', 'Ops Floor Shift plan']) {
        const nodes = nodesOf(pageOf(name).fields.composition);
        for (const n of nodes.filter((x) => RULED.some((start) => x.preset?.id?.startsWith(start)))) {
            assert.equal(JSON.parse(JSON.stringify(n)).isHidden, undefined, `${name}: ${n.elementId} turns off the rule of its preset`);
        }
        for (const start of ['abde2a17', 'abceeaa7']) assert.ok(nodes.some((n) => n.preset?.id?.startsWith(start)), `${name} has no ${start}`);
    }
});

test('the form inside Debrief and Shift desk follows the hide rule of its preset too', () => {
    const forms = [...debrief, ...desk].filter((r) => r.table === 'sys_ux_macroponent').flatMap((r) => nodesOf(r.fields.composition ?? []))
        .filter((n) => ['form_default', 'domain_form_layout'].includes(n.elementId));
    assert.equal(forms.length, 4);
    for (const n of forms) assert.equal(JSON.parse(JSON.stringify(n)).isHidden, undefined, n.elementId);
});

test('Score sheet: the best shift is one of the same season', () => {
    const RECORD = { mode: 'runbook', pace: 'relaxed' };
    const at = (data) => open('Ops Floor Score sheet', { props: { table: SCORE, sysId: A }, data }).query('my_best');
    const page = pageOf('Ops Floor Score sheet').fields;
    // The controller of the form gives the fields, so the test reads where the page looks for them.
    const fields = {};
    each(page.data.find((d) => d.elementId === 'my_best').inputValues, (v) => {
        const address = v.type === 'DATA_OUTPUT_BINDING' ? v.binding.address : [];
        const name = address.find((x) => x in RECORD);
        if (name) address.reduce((to, key, i) => (to[key] ??= i === address.length - 1 ? RECORD[name] : {}), fields);
    });
    assert.equal(at({ ...fields, this_shift: { results: [] } }), 'sys_id=-1', 'nothing before the version is known');
    assert.match(at({ ...fields, this_shift: { results: [shift(A)] } }), new RegExp(`\\^mode=runbook\\^pace=relaxed\\^engine_version=2\\^sys_id!=${A}$`));
    assert.match(at({ ...fields, this_shift: { results: [shift(A, { engine_version: cell(1) })] } }), /\^engine_version=1\^/);
});

test('Shift plan: the tab Record history shows only for itil, because the broker of the platform behind it runs only for itil', () => {
    const page = pageOf('Ops Floor Shift plan').fields;
    const check = page.data.find((d) => d.elementId === 'history_check');
    assert.deepEqual([check.definition.id, check.readEvaluationMode, check.inputValues.roleNames.value], ['585971d1ff5032100856ffffffffff7f', 'EAGER', 'itil']);
    let tab;
    each(page.composition, (x) => { if (x.id === 'recordHistory') tab = x; });
    /** `conditional` of a tab is true when the tab is away. */
    const isAway = (form, matchedRoles) => {
        const data = { history_check: { output: matchedRoles && { matchedRoles } } };
        each(tab.conditional, (v) => {
            const address = v.type === 'DATA_OUTPUT_BINDING' ? v.binding.address : [];
            if (address.at(-1) in form) address.reduce((to, key, k) => (to[key] ??= k === address.length - 1 ? form[key] : {}), data);
        });
        return open('Ops Floor Shift plan', { data }).value(tab.conditional);
    };
    const old = { isNew: false, isAudited: true };
    assert.deepEqual([isAway(old, ['itil']), isAway(old, []), isAway(old, undefined)], [false, true, true], 'also away until the check has answered');
    assert.deepEqual([isAway({ ...old, isNew: true }, ['itil']), isAway({ ...old, isAudited: false }, ['itil'])], [true, true]);
});

test('the header of each record page has its facts, and the history tab has the id that the controller knows', () => {
    const facts = of('sys_aw_form_header_secondary_values').map((r) => r.fields);
    assert.equal(facts.length, 8);
    // The platform makes a link of a reference, and the link would open a user on the score sheet.
    for (const { field } of facts) assert.ok(!['player', 'owner', 'plan'].includes(field), `${field} is a reference`);
    assert.equal(new Set(facts.map((f) => f.form_header)).size, 2);
    assert.ok(nodesOf(pageOf('Ops Floor Shift plan').fields.composition).some((n) => n.items?.some?.((t) => t.id === 'recordHistory')));
});

test('a choice column shows its label, and the header search has a title for each result', () => {
    const tables = readFileSync(new URL('../../src/fluent/tables.now.ts', import.meta.url), 'utf8');
    assert.equal(tables.split('ChoiceColumn({').length, tables.split("dropdown: 'dropdown_with").length);
    for (const [table, first] of [[SCORE, 'title'], [PLAN, 'name']]) {
        assert.match(tables, new RegExp(`List\\(\\{\\s+table: '${table}',\\s+view: 'text_search',\\s+columns: \\['${first}'`));
        assert.match(tables.split(`name: '${table}'`)[1].split('schema:')[0], /textIndex: true/);
    }
    const [, body] = /calculatedValue: `([\s\S]*?)`/.exec(tables);
    const choice = (shown) => ({ getDisplayValue: () => shown });
    assert.equal(new Function('current', `return ${body}`)({ mode: choice('Live Queue'), pace: choice('Standard'), score: 1240 }),
        'Live Queue shift, Standard pace, 1240 points');
});
