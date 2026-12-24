// The pages for leads: Ops review, Shift desk and Theme check. It proves our records and scripts, not the platform.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ids } from '../../src/native/kit.mjs';
import { records as review } from '../../src/native/pages/dashboard.mjs';
import { records as desk } from '../../src/native/pages/page-desk.mjs';
import { records as theme } from '../../src/native/pages/page-theme-check.mjs';

const SCORE = 'x_906694_opsfloor_score';
const PLAN = 'x_906694_opsfloor_plan';
const all = [...review, ...desk, ...theme];
const of = (table, list = all) => list.filter((r) => r.table === table);
const json = (value) => (typeof value === 'string' ? JSON.parse(value) : value);
const id = (n) => n.toString(16).padStart(32, '0');
const flush = () => new Promise((done) => { setImmediate(done); });

/** Every node of a page, also the ones inside other nodes. */
function nodes(list) {
    return list.flatMap((n) => [n, ...nodes(n.overrides?.composition ?? [])]);
}

/** Runs one script as the page does. setState writes at once; api.data keeps what a script asked for. */
function pageFor(folder, first, data = {}) {
    const did = { emit: [], calls: [], status: [] };
    const api = { state: structuredClone(first), data: {}, emit: (name, payload) => did.emit.push([name, payload]),
        setState: (name, value) => { assert.ok(name in api.state, `no state ${name}`); api.state[name] = value; } };
    api.data = new Proxy(data, { get: (rows, name) => ({ ...rows[name], refresh: () => did.calls.push([name, 'refresh']), execute: (input) => did.calls.push([name, input]) }) });
    const helpers = { translate: async (text, ...values) => text.replace(/\{(\d)\}/g, (_, i) => values[i]), screen: { updateStatus: (s) => did.status.push(s) },
        timing: { setTimeout: (fn) => fn() } };
    const run = async (name, event = {}) => {
        const code = readFileSync(new URL(`../../src/native/scripts/${folder}/${name}.js`, import.meta.url), 'utf8');
        new Function(`"use strict"; return (${code.slice(code.indexOf('function handler('))})`)()({ api, event, helpers, imports: {} });
        await flush();
    };
    return { api, did, run };
}
const cell = (value) => ({ value, displayValue: value });
const planRow = (n, name) => ({ _row_data: { uniqueValue: id(n) }, number: cell(`OFP${n}`), name: cell(name), mode: cell('Runbook'), pace: cell('Standard'), owner: cell('Player One') });

test('each row is there once and each spare id is used for one row', () => {
    const seen = all.map((r) => r.sys_id);
    assert.equal(new Set(seen).size, seen.length);
    const spares = ids.spare.F_leads_and_charts;
    const used = seen.map((i) => spares.indexOf(i)).filter((i) => i >= 0).sort((a, b) => a - b);
    assert.deepEqual(used, used.map((_, i) => i), 'spare ids are taken from the top');
});

test('no name, no address of another host, no em dash and no emoji', () => {
    const text = JSON.stringify(all);
    assert.doesNotMatch(text, /[\u2014\u2013]|\p{Extended_Pictographic}/u);
    assert.doesNotMatch(text, /https?:\/\//);
    assert.doesNotMatch(text, /Luddy|servicenow\.com|dev\d{5}|password/i);
});

test('a script holds one handler and comments before it', () => {
    for (const { fields } of of('sys_ux_client_script')) assert.match(fields.script, /^(\/\*\*[\s\S]*?\*\/\s*)?function handler\(/, fields.name);
});

test('element ids are lower case and there once on a page, and each target exists', () => {
    for (const { fields } of of('sys_ux_macroponent')) {
        const list = nodes(json(fields.composition));
        const names = list.map((n) => n.elementId);
        for (const name of names) assert.match(name, /^[a-z][a-z0-9_]*$/);
        assert.equal(new Set(names).size, names.length, fields.name);
        const resources = new Set(json(fields.data).map((d) => d.elementId));
        const states = new Set(json(fields.state_properties).map((s) => s.name));
        const scripts = new Set(of('sys_ux_client_script').map((s) => s.sys_id));
        JSON.stringify([fields.composition, fields.data, fields.internal_event_mappings], (key, v) => {
            if (v?.type === 'DATABROKER_OP') assert.ok(resources.has(v.operation.parentResourceId), v.operation.parentResourceId);
            if (v?.type === 'DATA_OUTPUT_BINDING') assert.ok(resources.has(v.binding.address[0]), v.binding.address[0]);
            if (v?.type === 'STATE_BINDING') assert.ok(states.has(v.binding.address[0]), v.binding.address[0]);
            if (v?.type === 'CLIENT_SCRIPT') assert.ok(scripts.has(v.clientScript.sysId));
            const window = /component-id\$='(.*)'/.exec(typeof v === 'string' ? v : '');
            if (window) assert.ok(names.includes(window[1]), window[1]);
            return v;
        });
    }
});

test('every widget stands in its canvas, over no other one, with all shared settings', () => {
    const canvases = new Map();
    for (const { fields } of of('par_dashboard_widget')) {
        const props = json(fields.component_props);
        const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((k) => Number(json(fields.position ?? 'null')?.[k] ?? fields[k] ?? fields[k[0]]));
        for (const n of [x, y, w, h]) assert.ok(Number.isFinite(n), JSON.stringify(fields).slice(0, 200));
        assert.ok(x >= 0 && w > 0 && x + w <= 48 && h > 0);
        for (const o of canvases.get(fields.canvas) ?? []) assert.ok(x >= o.x + o.w || o.x >= x + w || y >= o.y + o.h || o.y >= y + h, 'two widgets overlap');
        canvases.set(fields.canvas, [...(canvases.get(fields.canvas) ?? []), { x, y, w, h }]);
        assert.ok(JSON.stringify(props).length < 8000);
        for (const source of props.dataSources ?? []) {
            assert.equal(source.tableOrViewName, SCORE);
            for (const m of props.metrics) assert.equal(m.dataSource, source.id);
        }
    }
    assert.ok(canvases.size >= 5);
});

test('each saved chart is shared with the player role, for reading only', () => {
    const [{ fields: { role } }] = of('par_dashboard_permission');
    const shares = of('par_visualization_permission').map((r) => r.fields);
    assert.deepEqual(shares.map((s) => s.component), of('par_visualization').map((r) => r.sys_id));
    for (const s of shares) assert.deepEqual([s.role, s.write, s.can_share, s.owner], [role, false, false, false]);
});

test('a press on a mark opens the list, a press on a row opens the record, and no other table opens', async () => {
    const open = async (payload) => { const p = pageFor('dashboard', {}); await p.run('review_open', { payload }); return p.did.emit; };
    const bar = { eventOrigin: 'NOW_VIS_WRAPPER#CLICKED', title: 'Shifts', params: { table: SCORE, query: 'mode=runbook', dataSourceType: 'table' } };
    assert.deepEqual(await open(bar), [['NAV_ITEM_SELECTED', { route: 'simplelist', fields: { table: SCORE },
        params: { query: 'mode=runbook', listTitle: 'Shifts', disableInlineEditing: 'true' }, title: 'Shifts' }]]);
    const [[, record]] = await open({ eventOrigin: 'NOW_RECORD_LIST_CONNECTED#ROW_CLICKED', table: SCORE, row: { sys_id: { value: id(1) } } });
    assert.deepEqual([record.route, record.fields], ['record', { table: SCORE, sysId: id(1) }]);
    const [[, more]] = await open({ eventOrigin: 'NOW_RECORD_LIST_CONNECTED#VIEW_ALL_CLICKED', table: SCORE, query: 'a=1',
        componentProps: { fixedQuery: 'b=2' }, currentTabParFilters: { encodedQueries: { [SCORE]: 'pace=relaxed' } } });
    assert.equal(more.params.query, 'pace=relaxed^a=1^b=2');
    assert.deepEqual(await open({ ...bar, params: { table: 'sys_user', query: '', dataSourceType: 'table' } }), []);
    assert.deepEqual(await open({}), []);
    assert.deepEqual(await open(undefined), []);
});

// ---- Shift desk ----

const [deskPage] = of('sys_ux_macroponent', desk);
const deskFirst = Object.fromEntries(json(deskPage.fields.state_properties).map((s) => [s.name, s.initialValue.value]));
const READS = ['draft_plans', 'ready_plans', 'played_plans', 'retired_plans', 'my_drafts'];
const boardData = () => ({ draft_plans: { results: [planRow(1, 'Morning')] }, played_plans: { results: [planRow(2, 'Patch night'), planRow(3, '')] },
    my_drafts: { results: [planRow(1, 'Morning')] } });

test('the board shows the plans of each state, also before all reads have ended', async () => {
    const p = pageFor('page-desk', deskFirst, boardData());
    await p.run('desk_board');
    const { board } = p.api.state;
    assert.deepEqual([board.draft.count, board.ready.count, board.played.count, board.retired.count, board.mine.count], [1, 0, 2, 0, 1]);
    assert.deepEqual(board.draft.plans[0], { id: id(1), name: 'Morning', about: 'OFP1, Runbook, Standard, Player One' });
    assert.equal(board.played.plans[1].name, 'OFP3', 'a plan with no name shows its number');
});

test('retire all: the question gives the number, a yes changes just those plans, and the result is counted', async () => {
    const data = boardData();
    const p = pageFor('page-desk', deskFirst, data);
    await p.run('desk_board');
    await p.run('desk_ask', { elementId: 'retire_all_button' });
    assert.equal(p.api.state.ask.text, 'Retire the 2 played plans? A retired plan stays retired.');
    assert.deepEqual(p.did.calls, [], 'a question writes nothing');
    await p.run('desk_do');
    await p.run('desk_do'); // a second press
    assert.deepEqual(p.did.calls, [['retire_plans', { table: PLAN, query: `sys_idIN${id(2)},${id(3)}^state!=retired`, templateFields: 'state=retired' }]]);
    await p.run('desk_written');
    assert.equal(p.api.state.left_query, `sys_idIN${id(2)},${id(3)}^state!=retired`);
    data.plans_left = { results: [planRow(3, '')] };
    await p.run('desk_result', { name: 'DATA_FETCH_SUCCEEDED' });
    assert.equal(p.did.emit[0][1].items[0].content, 'Retired: 1. Not retired: 1.');
    assert.equal(p.did.emit[0][1].items[0].status, 'critical');
    assert.deepEqual(p.did.calls.slice(1), READS.map((name) => [name, 'refresh']));
    await p.run('desk_result', { name: 'DATA_FETCH_SUCCEEDED' });
    assert.equal(p.did.emit.length, 1, 'a later read says nothing');
});

test('delete my drafts: only own drafts, and the picked plan goes away with them', async () => {
    const data = { ...boardData(), plans_left: { results: [] } };
    const p = pageFor('page-desk', { ...deskFirst, picked: { id: id(1), name: 'Morning' } }, data);
    await p.run('desk_board');
    await p.run('desk_ask', { elementId: 'delete_drafts_button' });
    assert.equal(p.api.state.ask.text, 'Delete your one draft? It cannot be brought back.');
    await p.run('desk_do');
    assert.deepEqual(p.did.calls, [['delete_plans', { table: PLAN, query: `sys_idIN${id(1)}^state=draft^ownerDYNAMIC90d1921e5f510100a9ad2572f2b477fe` }]]);
    await p.run('desk_written');
    await p.run('desk_result', { name: 'DATA_FETCH_SUCCEEDED' });
    assert.equal(p.did.emit[0][1].items[0].content, 'Deleted: 1.');
    assert.equal(p.api.state.picked.id, null);
});

test('one card asks for one plan, the same question again reads again, and a failed check says so', async () => {
    const p = pageFor('page-desk', deskFirst, { ...boardData(), plans_left: {} });
    const one = { elementId: 'ready_retire', context: { item: { value: { id: id(9), name: 'Quiet night' } } } };
    for (const round of [1, 2]) {
        await p.run('desk_ask', one);
        assert.match(p.api.state.ask.text, /Quiet night/);
        await p.run('desk_do');
        await p.run('desk_written');
        await p.run('desk_result', { name: 'DATA_FETCH_FAILED' });
        assert.equal(p.did.emit.at(-1)[1].items[0].content, 'The page could not check the result. Look at the board.');
        assert.equal(p.did.calls.filter(([name]) => name === 'plans_left').length, round - 1);
    }
});

test('with no plans, or with no question, there is no write', async () => {
    const p = pageFor('page-desk', deskFirst, {});
    await p.run('desk_do');
    await p.run('desk_board');
    await p.run('desk_ask', { elementId: 'delete_drafts_button' });
    await p.run('desk_do');
    await p.run('desk_written');
    await p.run('desk_result', {});
    assert.deepEqual(p.did.calls, []);
    // The stored inputs match no row either, for a call with no input.
    for (const name of ['retire_plans', 'delete_plans']) {
        const entry = json(deskPage.fields.data).find((d) => d.elementId === name);
        assert.equal(entry.inputValues.query.value, 'sys_id=none');
        assert.equal(entry.readEvaluationMode, 'EXPLICIT');
    }
});

test('the filter goes to the list and to the rules, and a filter that is no text is left out', async () => {
    const p = pageFor('page-desk', deskFirst);
    await p.run('desk_filter', { payload: { value: 'mode=runbook^score>500' } });
    assert.equal(p.api.state.desk_query, 'mode=runbook^score>500');
    await p.run('desk_filter', { payload: { value: null } });
    await p.run('desk_filter', {});
    assert.equal(p.api.state.desk_query, 'mode=runbook^score>500');
    await p.run('desk_filter', { payload: { value: '' } });
    assert.equal(p.api.state.desk_query, '');
});

test('the feed and the last shifts become lines, and an empty answer becomes no lines', async () => {
    const field = (name, value) => ({ name, value, displayValue: value });
    const data = {
        feed: { output: { data: { GlideMultiDatasource_Query: { getMultiDatasourceData: { items: [
            { table: PLAN, sys_id: id(1), fields: [field('name', 'Morning'), field('number', 'OFP1'), field('state', 'Draft'), field('sys_created_on', 'today')] },
            { table: SCORE, sys_id: id(2), fields: [field('number', 'OFS2'), field('score', '640'), field('mode', 'Runbook'), field('pace', 'Relaxed')] }] } } } } },
        last_shifts: { output: { data: { GlideRecord_Query: { [SCORE]: { _results: [{ _row_data: { uniqueValue: id(2) }, number: cell('OFS2'), score: cell('640'), player: cell('Player One'),
            mode: cell('Runbook'), pace: cell('Relaxed'), sys_created_on: cell('today') }] } } } } },
    };
    const p = pageFor('page-desk', deskFirst, data);
    await p.run('desk_feed');
    await p.run('desk_last');
    assert.deepEqual(p.api.state.feed.rows.map((r) => r.text), ['Plan, Morning, Draft', 'Shift, Runbook, Relaxed, 640 points']);
    assert.deepEqual(p.api.state.last.rows, [{ id: id(2), table: SCORE, number: 'OFS2', when: 'today', text: 'Player One, Runbook, Relaxed, 640 points' }]);
    await p.run('desk_open', { context: { item: { value: p.api.state.feed.rows[0] } } });
    assert.deepEqual(p.did.emit, [['NAV_ITEM_SELECTED', { route: 'record', fields: { table: PLAN, sysId: id(1) }, params: {} }]]);
    await p.run('desk_open', { payload: { table: 'sys_user', sys_id: id(1) } });
    assert.equal(p.did.emit.length, 1);
    const empty = pageFor('page-desk', deskFirst);
    await empty.run('desk_feed');
    await empty.run('desk_last');
    assert.deepEqual([empty.api.state.feed.count, empty.api.state.last.count], [0, 0]);
});

test('Under the floor shows only to an admin, because the picker runs only for one', async () => {
    const [check] = of('sys_ux_macroponent').flatMap((r) => r.fields.data ?? []).filter((d) => d.elementId === 'builder_check');
    assert.equal(check.inputValues.roleNames.value, 'admin');
    for (const [roles, seen] of [[[], false], [undefined, false], [['admin'], true]]) {
        const p = pageFor('page-desk', deskFirst, { builder_check: { output: { matchedRoles: roles } } });
        await p.run('desk_roles');
        assert.equal(p.api.state.is_builder, seen);
        assert.equal(p.did.calls.length, seen ? 1 : 0);
    }
    assert.equal(deskFirst.is_builder, false);
});

test('each text that a script asks for is in its row', () => {
    const texts = (script) => [...script.matchAll(/'((?:[A-Z][^'\n]*)[.?]|(?:Delete|Retire) (?:drafts|plans?))'/g)].map((m) => m[1]);
    for (const { fields } of of('sys_ux_client_script').filter((s) => /translate/.test(s.fields.script))) {
        const known = json(fields.required_translations).map((t) => t.message);
        const wanted = texts(fields.script);
        assert.ok(wanted.length, fields.name);
        for (const text of wanted) assert.ok(known.includes(text), `${fields.name}: ${text}`);
        for (const text of known) assert.ok(wanted.includes(text), `${fields.name} does not use: ${text}`);
    }
});

// ---- Theme check ----

test('Theme check paints the picked color and counts its contrast', async () => {
    const first = Object.fromEntries(json(of('sys_ux_macroponent', theme)[0].fields.state_properties).map((s) => [s.name, s.initialValue.value]));
    const p = pageFor('page-theme-check', first);
    await p.run('theme_color', { payload: { value: first.tried.color } });
    assert.deepEqual(p.api.state.tried, first.tried, 'the first words are true');
    await p.run('theme_color', { payload: { value: '#000000' } });
    assert.equal(p.api.state.tried.words, 'White words have a contrast of 21 to 1. That is enough.');
    await p.run('theme_color', { payload: { value: '#FFFF00' } });
    assert.match(p.api.state.tried.words, /too little/);
    await p.run('theme_color', { payload: { value: 'red; } body { display: none' } });
    assert.equal(p.api.state.tried.color, '#FFFF00', 'only a color of six letters goes into the style');
});

test('no page for leads and no part of the dashboard takes raw HTML, and Theme check still shows a paragraph', () => {
    const rich = JSON.parse(readFileSync(new URL('../../src/native/parts.json', import.meta.url), 'utf8'))['Rich text'];
    for (const page of of('sys_ux_macroponent')) {
        for (const n of nodes(json(page.fields.composition))) {
            assert.notEqual(n.definition.id, rich, `${page.fields.name}: ${n.elementId}`);
            assert.ok(!('html' in (n.propertyValues ?? {})), `${page.fields.name}: ${n.elementId}`);
        }
    }
    const widgets = of('par_dashboard_widget');
    for (const { fields } of widgets) assert.ok(fields.component !== rich && !JSON.stringify(fields).includes('<p>'), fields.name);
    assert.equal(widgets.filter(({ fields }) => fields.name.startsWith('What to look for') && json(fields.component_props).label.length > 40).length, 4);
    const shown = nodes(json(of('sys_ux_macroponent', theme)[0].fields.composition));
    assert.match(shown.find((n) => n.elementId === 'theme_paragraph').propertyValues.text.value.message, /^Paragraph text/);
});

test('Theme check compares with the dark looks that the Lobby offers now', async () => {
    const { records } = await import('../../src/native/pages/page-lobby.mjs');
    const offered = JSON.stringify(of('sys_ux_macroponent', records)[0].fields);
    const shown = nodes(json(of('sys_ux_macroponent', theme)[0].fields.composition));
    const byId = (name) => JSON.stringify(shown.find((n) => n.elementId === name).propertyValues);
    const looks = shown.map((n) => /^look_(\w+)_square$/.exec(n.elementId)?.[1]).filter((name) => name && name !== 'tried');
    assert.deepEqual(looks, ['plain', 'blue', 'green']);
    for (const look of looks) {
        const [, label, hex] = new RegExp(`"id":"${look}","label":"(.*?)","hex":"(.*?)"`).exec(offered.replaceAll('\\"', '"'));
        assert.ok(byId(`look_${look}_square`).includes(hex), `${look} has another color in the Lobby`);
        assert.ok(byId(`look_${look}_name`).includes(label), `${look} has another name in the Lobby`);
    }
});

// ---- what a filter may tell ----

test('a player sorts and filters plans by plain columns only, so a count tells nothing about the drafts of others', () => {
    const source = (path) => readFileSync(new URL(`../../src/fluent/${path}`, import.meta.url), 'utf8');
    const rules = [...source('security.now.ts').matchAll(/^Acl\(\{[\s\S]*?^\}\)/gm)].map(([rule]) => rule).filter((rule) => /operation: 'query_/.test(rule));
    const columns = rules.map((rule) => /field: '(.*?)'/.exec(rule)[1]);
    assert.deepEqual(columns.toSorted(), ['mode', 'owner', 'pace', 'seed', 'state', 'sys_created_on', 'sys_updated_on']);
    for (const rule of rules) assert.match(rule, /operation: 'query_range',[\s\S]*table: 'x_906694_opsfloor_plan',[\s\S]*roles: \[player\]/);
    const keys = rules.map((rule) => /Now\.ID\['(\w+)'\]/.exec(rule)[1]);
    assert.equal(new Set(keys).size, 7);
    // Every column of the plan lists has a rule, apart from the name: it holds free text.
    const lists = source('native/lists.now.ts');
    for (const name of ['PLANS', 'EVERY_PLAN']) {
        const shown = new RegExp(`^const ${name} = '(.*)'$`, 'm').exec(lists)[1].split(',');
        assert.deepEqual(shown.filter((column) => !columns.includes(column)), ['name'], name);
    }
});
