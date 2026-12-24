// The scripts of round 2 with a stand-in for the page and for the server. It proves the scripts, not the platform.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { test } from 'node:test';
import { PARTS } from '../scripts/p22.mjs';
import { parts } from '../scripts/kit2.mjs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const records = JSON.parse(read('records.json'));
const byId = new Map(records.map((r) => [r.sys_id, r]));
const pageOf = (route) => {
    const type = records.find((r) => r.table === 'sys_ux_app_route' && r.fields.route_type === route).fields.screen_type;
    return byId.get(records.find((r) => r.table === 'sys_ux_screen' && r.fields.screen_type === type).fields.macroponent).fields;
};

/** The core of the server with a table in memory. `index` is the unique index on run_id. */
function server({ index = true } = {}) {
    const rows = [];
    class GlideRecord {
        initialize() { this.row = {}; }
        setValue(k, v) { this.row[k] = v; }
        getValue(k) { return this.row[k] ?? null; }
        get(k, v) { this.row = rows.find((r) => r[k] === v); return Boolean(this.row); }
        insert() {
            if (index && rows.some((r) => r.run_id === this.row.run_id)) return null;
            rows.push({ ...this.row, number: `SAVE${rows.length + 1}` });
            return `id${rows.length}`;
        }
        addQuery(k, v) { this.filter = (r) => r[k] === v; }
        query() { this.found = rows.filter(this.filter ?? (() => true)); }
        getRowCount() { return this.found.length; }
    }
    const source = stripTypeScriptTypes(read('src/server/probe-core.ts')).replace(/^import .*$/m, '').replace(/^export /gm, '');
    const core = new Function('gs', 'GlideRecord', `${source}\nreturn { answer, save, count, saveRoute };`)({ generateGUID: () => 'f'.repeat(32) }, GlideRecord);
    return { ...core, rows, GlideRecord };
}

function open(route) {
    let now = 1_000_000;
    let order = 0;
    const jobs = [];
    const at = (ms, fn) => jobs.push({ id: (order += 1), when: now + ms, fn });
    const page = pageOf(route);
    const state = Object.fromEntries(page.state_properties.map((p) => [p.name, structuredClone(p.initialValue.value)]));
    const seen = { execute: [], http: [], focus: [] };
    const compile = (source, name) => new Function('Date', `${source}\nreturn ${name};`)({ now: () => now }, name);
    const makeApi = () => ({ state: Object.freeze({ ...state }), context: { props: {} },
        data: new Proxy({}, { get: (_, id) => ({ execute: (value) => seen.execute.push([id, value]) }) }),
        setState: (name, value) => {
            assert.ok(name in state, name);
            assert.equal(typeof value, 'function', 'function form only');
            at(1, () => { state[name] = value({ currentValue: state[name] }); });
        } });
    const helpers = { timing: { setTimeout: (fn, ms) => at(ms, fn) }, focus: (id) => seen.focus.push(id),
        snHttp: (address, options) => new Promise((done, fail) => seen.http.push({ address, options, done, fail })) };
    const run = (sysId, event) => {
        const row = byId.get(sysId).fields;
        const include = compile(byId.get(row.includes).fields.script, 'include');
        compile(row.script, 'handler')({ api: makeApi(), event, helpers,
            imports: { 'x_906694_ofprobe.probe_log': (api, h) => include({ imports: {} }, api, h) } });
    };
    const nodes = [];
    const walk = (list) => list.forEach((n) => { nodes.push(n); walk(n.overrides?.composition ?? []); walk((n.conditionals ?? []).map((c) => c.item)); });
    walk(page.composition);
    const fire = (list, elementId, name, payload = {}, context = {}) => {
        const m = list.find((n) => n.elementId === elementId).eventMappings.find((x) => x.sourceEventApiName.endsWith(name));
        assert.ok(m, `${elementId} has no ${name}`);
        m.targets.filter((t) => t.clientScript).forEach((t) => run(t.clientScript.sysId, { elementId, name: m.sourceEventApiName, payload, context }));
    };
    const wait = (ms) => {
        const until = now + ms;
        for (;;) {
            jobs.sort((a, b) => a.when - b.when || a.id - b.id);
            if (!jobs.length || jobs[0].when > until) break;
            const job = jobs.shift();
            now = job.when;
            job.fn();
        }
        now = until;
    };
    return { state, seen, nodes, page, wait, report: () => JSON.parse(state.game.report), fire: (...a) => { fire(nodes, ...a); wait(5); },
        answer: (id, name, output) => { fire(page.data, id, name, { data: { output } }); wait(5); } };
}
const settle = () => new Promise((done) => { setImmediate(done); });

test('every script, handler and data entry that a page names is there', () => {
    const scripts = new Set(records.filter((r) => r.table === 'sys_ux_client_script').map((r) => r.sys_id));
    const ids = Object.values(JSON.parse(read('scripts/ids.json')));
    assert.equal(new Set(ids).size, ids.length);
    for (const { fields, sys_id: id } of records.filter((r) => r.table === 'sys_ux_macroponent')) {
        const data = new Set((Array.isArray(fields.data) ? fields.data : []).map((d) => d.elementId));
        const names = [];
        JSON.stringify([fields.composition, fields.data, fields.internal_event_mappings], (key, value) => {
            const own = value?.clientScript?.sysId;
            if (own) assert.ok(scripts.has(own) && byId.get(own).fields.macroponent === id, `${fields.name}: script ${own}`);
            if (value?.operation?.parentResourceId) assert.ok(data.has(value.operation.parentResourceId), `${fields.name}: ${value.operation.parentResourceId}`);
            if (value?.type === 'DATA_OUTPUT_BINDING' && fields.category !== 'controller') assert.ok(data.has(value.binding.address[0]), `${fields.name}: ${value.binding.address}`);
            if (value?.elementId && value.propertyValues) names.push(value.elementId);
            return value;
        });
        assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), [], `${fields.name}: an element id twice`);
    }
});

test('the buttons of the first page open pages that are there', () => {
    const routes = new Set(records.filter((r) => r.table === 'sys_ux_app_route').map((r) => r.fields.route_type));
    const targets = open('round-2').nodes.flatMap((n) => n.eventMappings.flatMap((m) => m.targets.map((t) => t.event.payload.value.route)));
    assert.equal(targets.length, 17);
    targets.forEach((r) => assert.ok(routes.has(r), r));
});

test('P22 has each part of the list once', () => {
    assert.equal(new Set(PARTS).size, PARTS.length);
    PARTS.forEach((label) => assert.ok(parts[label], label));
});

test('P8 takes the right answer, drops an old one and closes a late round', () => {
    const p = open('p8-server');
    const { answer } = server();
    p.fire('ask_all', 'CLICKED');
    assert.deepEqual(p.seen.execute.map(([id]) => id), ['p8_require', 'p8_plain', 'p8_module']);
    for (const [id, input] of p.seen.execute) p.answer(id, 'DATA_OP_SUCCEEDED', answer(input, id));
    assert.deepEqual(p.report().missing, []);
    assert.equal(p.report().facts['p8_plain answered'][0], 'right shape');
    p.wait(11000);
    assert.equal(p.report().facts['result p8_plain'], 'answered');

    p.fire('ask_slow', 'CLICKED');
    const slow = p.seen.execute.at(-1)[1];
    p.wait(11000);
    assert.equal(p.report().facts['result p8_slow'], 'no answer in 10 seconds');
    p.answer('p8_slow', 'DATA_OP_SUCCEEDED', { ok: true, round: slow.round, data: {} });
    assert.equal(p.report().facts['result p8_slow'], 'no answer in 10 seconds');
    assert.equal(p.report().facts['dropped p8_slow'], 1);

    p.fire('ask_twice', 'CLICKED');
    const [[, first], [, second]] = p.seen.execute.slice(-2);
    assert.notEqual(first.round, second.round);
    p.answer('p8_module', 'DATA_OP_SUCCEEDED', { result: answer({ round: second.round, ms: 0 }, 'x') });
    p.answer('p8_module', 'DATA_OP_SUCCEEDED', { result: answer({ round: first.round, ms: 0 }, 'x') });
    assert.equal(p.report().facts['dropped p8_module'], 1);
    assert.equal(p.report().facts['p8_module answered'][1], 'data.output.result');
    p.answer('p8_plain', 'DATA_OP_FAILED', undefined);
    assert.equal(p.report().facts['result p8_plain'], 'error');
});

test('P7 server: the index stops the second row, and without it there are two', () => {
    const id = 'a'.repeat(32);
    const race = (s) => {
        // The second save runs while the first one is between its look and its insert.
        const insert = s.GlideRecord.prototype.insert;
        let second = null;
        s.GlideRecord.prototype.insert = function first() {
            s.GlideRecord.prototype.insert = insert;
            second = s.save(id, 'rest', 0);
            return insert.call(this);
        };
        return [s.save(id, 'broker', 0), second];
    };
    const good = server();
    const [a, b] = race(good);
    assert.deepEqual([a.result, a.stoppedBy, a.row.door, b.result], ['duplicate', 'unique index', 'rest', 'saved']);
    assert.equal(good.count(id).rows, 1);
    assert.equal(good.save(id, 'rest', 0).stoppedBy, 'look');
    assert.equal(good.save('x', 'rest', 0).code, 'invalid_run_id');
    const bad = server({ index: false });
    race(bad);
    assert.equal(bad.count(id).rows, 2);
});

test('P7 page: the verdict needs one row, two answers and saves that overlap', async () => {
    const p = open('p7-saves');
    p.fire('both_doors', 'CLICKED');
    const id = p.seen.execute[0][1].run_id;
    assert.match(id, /^[0-9a-f]{32}$/);
    assert.ok(p.seen.http[0].address.endsWith(`/saves/${id}`));
    assert.equal(p.seen.http[0].options.batch, false);
    const save = (result, from, to) => ({ ok: true, run_id: id, result, from, to });
    p.answer('p7_save', 'DATA_OP_SUCCEEDED', save('saved', 0, 1500));
    p.answer('p7_count', 'DATA_OP_SUCCEEDED', { run_id: id, rows: 1 });
    assert.equal(p.report().facts.verdict, 'waiting');
    p.seen.http[0].done({ response: { result: save('duplicate', 200, 1700) } });
    await settle(); p.wait(5);
    p.answer('p7_count', 'DATA_OP_SUCCEEDED', { run_id: id, rows: 1 });
    assert.deepEqual([p.report().facts.verdict, p.report().facts.overlapMs], ['pass', 1300]);
    p.answer('p7_count', 'DATA_OP_SUCCEEDED', { run_id: id, rows: 2 });
    assert.equal(p.report().facts.verdict, 'FAULT');

    p.fire('same_door', 'CLICKED');
    const next = p.seen.execute.at(-1)[1].run_id;
    assert.notEqual(next, id);
    p.answer('p7_save', 'DATA_OP_SUCCEEDED', { ok: true, run_id: next, result: 'saved', from: 0, to: 1500 });
    p.answer('p7_save_2', 'DATA_OP_SUCCEEDED', { ok: true, run_id: next, result: 'duplicate', from: 1600, to: 1601 });
    p.answer('p7_count', 'DATA_OP_SUCCEEDED', { run_id: next, rows: 1 });
    assert.match(p.report().facts.verdict, /one after the other/);
});

test('P4 again: letters, a held key, a paste, a deletion, a blur and a square', () => {
    const p = open('p4-keys-2');
    p.fire('focus_a', 'CLICKED');
    assert.deepEqual(p.seen.focus, ['pad_a']);
    const type = (data, fieldValue, ms = 100) => { p.fire('pad_a', '#INPUT', { name: 'pad_a', data, fieldValue }); p.wait(ms); };
    type('q', 'q'); type('W', 'qW'); type('q', 'qWq', 20); type('q', 'qWqq', 20); type('q', 'qWqqq');
    type(null, 'qWqqqpower'); type(null, 'qWqqqpowe'); type('?', 'qWqqqpowe?'); type(undefined, 'qWqqqpowe?a');
    const pad = () => p.report().facts.pad_a;
    assert.equal(pad().letters, 'qwqa');
    assert.deepEqual([pad().taken, pad().held, pad().pastes, pad().removed, pad().ignored, pad().noData], [4, 2, 1, 1, 1, 1]);
    p.fire('pad_a', 'INVALID_SET', { value: 'x' });
    p.fire('square', 'CLICKED', {}, { item: { value: p.state.squares[7], index: 7 } });
    assert.deepEqual([p.report().facts.squares.numbers, p.report().facts.squares.focusBack, p.report().facts.squares.noNumber], [[7], 1, 0]);
    assert.equal(p.seen.focus.length, 2);
    p.wait(1000);
    p.fire('square', 'CLICKED', {}, { item: { value: p.state.squares[2] } });
    assert.equal(p.seen.focus.length, 2, 'no focus after a longer time');
    p.fire('reset', 'CLICKED');
    assert.deepEqual(p.report().facts, {});
});

test('P17 controller and P16 titles', () => {
    const script = (name) => records.find((r) => r.fields.script && r.fields.name === name).fields.script;
    const handler = new Function(`${script('Ops Floor Probe score controller, next')}\nreturn handler;`)();
    const seen = [];
    const api = { context: { props: { start: 250 } }, state: { points: 250 }, setState: (k, v) => seen.push([k, typeof v === 'function' ? v({ currentValue: 250 }) : v]), emit: (...a) => seen.push(a) };
    handler({ api, event: { payload: {} } });
    handler({ api, event: { payload: { step: 300 } } });
    assert.deepEqual(seen, [['points', 250], ['points', 550], ['PROBE_CTRL#CHANGED', { points: 550 }]]);
    const transform = new Function(`${read('src/native/p16_titles.js')}\nreturn transform;`)();
    const rows = [{ title: { value: 'One' } }, { title: { value: 'Two' } }];
    assert.deepEqual(transform({ answer: { data: { GlideRecord_Query: { x_906694_ofprobe_item: { _results: rows } } } } }), { count: 2, line: 'One, Two' });
    assert.deepEqual(transform({}), { count: 0, line: '' });
});
