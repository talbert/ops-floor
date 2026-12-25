// Works the Lobby, High scores, How to play and the pages of the collections through their own rows: press a part of the page
// JSON, run the handler that it names, run the script, and look at what the bindings then hold. The runtime here is a stand-in,
// and so is the server. So this proves our rows and our code, not the platform.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { ids } from '../../src/native/kit.mjs';
import { records as collections } from '../../src/native/pages/collections.mjs';
import { ABOUT, records as guide } from '../../src/native/pages/page-guide.mjs';
import { records as lobby } from '../../src/native/pages/page-lobby.mjs';
import { records as scores } from '../../src/native/pages/page-scores.mjs';
import { SEASON } from '../../src/native/player-parts.js';
import { ACCESS, JOB, NEEDS, ONE_CHANGE, RULES, TICKETS } from '../../src/native/rules-text.js';
import { SCOPE, importsFor, rows as includeRows, strangeNames } from './page.mjs';

const RECORDS = [...lobby, ...scores, ...guide, ...collections];
const of = (table) => RECORDS.filter((r) => r.table === table);
const PAGES = of('sys_ux_macroponent');
const INCLUDES = [...includeRows(), ...of('sys_ux_client_script_include').map((r) => ({ sys_id: r.sys_id, ...r.fields }))];
const PARTS = JSON.parse(readFileSync(new URL('../../probes/scripts/parts.json', import.meta.url), 'utf8'));
const EVENTS = new Map(Object.values(PARTS).map((p) => [p.id, p.events]));
/** Events of parts that the probe pages did not use, read from the component rows of the platform. */
const MORE_EVENTS = ['sn_animation.NOW_ANIMATION#FETCH_FAILED', 'sn_uxf_page.CANVAS_MODAL#CLOSED', 'sn_canvas_chrome.NOW_CONFIRM_MODAL#POSITIVE_BUTTON_CLICKED', 'sn_canvas_chrome.NOW_CONFIRM_DESTROY_MODAL#CONFIRM_CLICKED', 'sn_audio_player.SN_AUDIO_PLAYER#PLAYED',
    'sn_input.NOW_INPUT#VALUE_SET', 'sn_input.NOW_INPUT#INPUT', 'sn_input.NOW_INPUT#ENTER_KEYDOWN', 'now_vis_extensions.NOW_VIS_WRAPPER#CLICKED', 'sn_par_saved_data.SN_PAR_SAVED_DATA_VISUALIZATION#ITEM_CLICKED'];
const SEARCH_VIEW = '97a574ea53c0130084acddeeff7b12a6';
const PLATFORM = /^sn_(uxf|uxf_page|canvas_core)\./;

const nodesOf = (list) => list.flatMap((n) => [n, ...nodesOf(n.overrides?.composition ?? [])]);
/** Every value object in a tree. */
function each(tree, visit) {
    if (tree === null || typeof tree !== 'object') return;
    visit(tree);
    for (const value of Object.values(tree)) each(value, visit);
}
const pageOf = (name) => PAGES.find((r) => r.sys_id === ids.records.sys_ux_macroponent[name]);

/** Opens a page. `server` holds the rows that its reads give. */
function open(name, { props = {}, server = {}, width = 1280 } = {}) {
    const row = pageOf(name);
    const { fields: page } = row;
    const screen = of('sys_ux_screen').find((r) => r.fields.macroponent === row.sys_id);
    const state = Object.fromEntries(page.state_properties.map((s) => [s.name, structuredClone(s.initialValue.value)]));
    const nodes = nodesOf(page.composition);
    const later = [];
    const seen = { shell: [], notices: [], loads: [], windows: [], calls: [], focus: [], titles: [], popovers: [], said: [], timers: 0 };
    const at = (from, address) => address.reduce((x, key) => x?.[key], from);
    const session = { user: { firstName: 'Player' } };
    const data = Object.fromEntries(page.data.map((d) => [d.elementId, {
        ...server[d.elementId],
        refresh: () => { seen.calls.push([d.elementId, 'refresh']); }, execute: (input) => { seen.calls.push([d.elementId, input]); },
    }]));

    const value = (v, scope = {}) => {
        if (v === null || v === undefined) return v;
        const parts = v.transform && value(v.transform.operands, scope);
        switch (v.type) {
            case 'JSON_LITERAL': return v.value;
            case 'TRANSLATION_LITERAL': return v.value.message;
            case 'STATE_BINDING': return at(state, v.binding.address);
            case 'DATA_OUTPUT_BINDING': return at(data, v.binding.address);
            case 'CONTEXT_BINDING': return at(v.binding.category === 'session' ? session : props, v.binding.address);
            case 'EVENT_PAYLOAD_BINDING': return at(scope.payload, v.binding.address);
            case 'REPEATER_ITEM_BINDING': return at(scope.item, v.binding.address);
            case 'MAP_CONTAINER': return Object.fromEntries(Object.entries(v.container).map(([k, x]) => [k, value(x, scope)]));
            case 'LIST_CONTAINER': return v.container.map((x) => value(x, scope));
            case 'UNARY': return !value(v.operation.operand, scope);
            case 'BINARY': return { EQUAL: (a, b) => a === b, OR: (a, b) => Boolean(a || b) }[v.operation.operator](value(v.operation.left, scope), value(v.operation.right, scope));
            case 'CLIENT_TRANSFORM': return { IF: () => (parts[0] ? parts[1] : parts[2]), CONCAT: () => parts.join('') }[v.transform.operator]();
            case 'CLIENT_RESPONSIVE_QUERY': {
                assert.deepEqual([Object.keys(v), Object.keys(v.value)], [['type', 'value'], ['default', 'queries']], 'the server stops at any other shape');
                const query = v.value.queries.find(({ queryId }) => { assert.ok(queryId in page.form_factors, queryId); return width <= page.form_factors[queryId]['max-width']; });
                return value(query ? query.value : v.value.default, scope);
            }
            case 'CLIENT_TRANSFORM_SCRIPT': return byScript(v.script, scope);
            default: throw new Error(`no such value: ${JSON.stringify(v)}`);
        }
    };

    /** A script that gives a value. It gets the state and the data to read, and nothing to write with. */
    function byScript({ scriptSysId, inlineScript }, scope) {
        if (inlineScript) {
            const asked = new Function(`"use strict"; return (${inlineScript});`)();
            assert.equal(asked.name, 'evaluateEvent');
            return asked({ api: { state: structuredClone(state), context: { props, session } }, event: { payload: scope.payload } });
        }
        const { fields: made } = of('sys_ux_client_script').find((r) => r.sys_id === scriptSysId);
        assert.deepEqual([made.type, made.macroponent, made.includes], ['transform', row.sys_id, undefined], made.name);
        const helpers = { translateSync: (message, ...values) => {
            assert.ok(made.required_translations.some((one) => one.message === message), `${made.name} does not list: ${message}`);
            return message.replace(/\{(\d)\}/g, (_, i) => { assert.equal(typeof values[i], 'string'); return values[i]; });
        } };
        const readOnly = structuredClone({ state, props, data: JSON.parse(JSON.stringify(data)) });
        const api = { state: readOnly.state, data: readOnly.data, context: { props: readOnly.props, session } };
        const before = JSON.stringify(readOnly);
        const answer = new Function(`"use strict"; return (${made.script});`)()({ api, helpers });
        assert.equal(JSON.stringify(readOnly), before, `${made.name} writes`);
        return answer;
    }

    function send(name_, payload) {
        const bare = name_.replace(/^[a-z_0-9]+\./, '');
        if (bare === 'MACROPONENT_STATE_UPDATE_REQUESTED') { assert.ok(payload.propName in state); state[payload.propName] = payload.value; return; }
        if (bare === 'MACROPONENT_VIEWPORT_LOAD_REQUESTED') { seen.loads.push(payload); return; }
        if (bare === 'MACROPONENT_POPOVER_OPEN_REQUESTED') { seen.popovers.push(payload); return; }
        if (bare === 'NAV_ITEM_SELECTED') { seen.shell.push(payload); return; }
        if (bare === 'MODAL_SELECTED') { seen.windows.push(payload); return; }
        if (bare === 'SEISMIC_ARIA_LIVE_REGION_UPDATE_REQUESTED') { seen.said.push(payload.message); return; }
        if (bare === 'NOW_UXF_PAGE#ADD_NOTIFICATIONS') { seen.notices.push(payload.items[0]); return; }
        const relay = /_RELAY_([0-9a-f]{32})$/.exec(bare);
        assert.ok(relay, `nobody hears ${name_}`);
        assert.equal(relay[1], row.sys_id, 'the relay has the id of its own page');
        const made = of('sys_ux_event').find((r) => r.fields.event_name === bare);
        assert.ok(page.dispatched_events.split(',').includes(made.sys_id), `${bare} is not dispatched`);
        const mapping = screen.fields.event_mappings.find((m) => m.sourceEventApiName === `${SCOPE}.${bare}`);
        assert.ok(mapping, `the screen has no mapping for ${bare}`);
        for (const { event } of mapping.targets) send(event.apiName, value(event.payload, { payload }));
    }

    function script(id, event) {
        const { fields: code } = of('sys_ux_client_script').find((r) => r.sys_id === id);
        assert.equal(code.macroponent, row.sys_id, `${code.name} belongs to another page`);
        const globals = { Date, console: { error: (e) => { throw e; } } };
        const imports = importsFor((code.includes ?? '').split(',').filter(Boolean), globals, undefined, INCLUDES);
        const api = {
            state: Object.freeze({ ...state }), context: { props, session }, data,
            setState: (key, update) => { assert.ok(key in state, `no state ${key}`); assert.equal(typeof update, 'function'); state[key] = update({ currentValue: state[key] }); },
            emit: send,
        };
        const helpers = { timing: { setTimeout: (fn) => later.push(fn), clearTimeout() {}, setInterval: () => (seen.timers += 1), clearInterval() {} }, focus: (e) => seen.focus.push(e),
            screen: { updateStatus: (s) => seen.titles.push(s.title) } };
        const run = new Function(`"use strict"; return (${code.script});`)();
        run({ api, event, helpers, imports });
    }

    const handle = (targets, event, item) => {
        for (const target of targets) {
            if (target.conditional && !value(target.conditional, { payload: event.payload, item })) continue;
            if (target.type === 'CLIENT_SCRIPT') script(target.clientScript.sysId, { ...event, context: { item: { value: item } } });
            else if (target.type === 'EVENT') send(target.event.apiName, value(target.event.payload, { payload: event.payload, item }));
            else if (target.type === 'DATABROKER_OP') seen.calls.push([target.operation.parentResourceId, target.operation.operationName]);
            else throw new Error(target.type);
        }
    };
    const node = (elementId) => {
        const found = nodes.find((n) => n.elementId === elementId);
        assert.ok(found, `${name} has no ${elementId}`);
        return found;
    };
    const me = {
        state, seen, data, nodes, value, node,
        read: (elementId, key, item) => value(node(elementId).propertyValues[key], { item }),
        shows: (elementId, item) => !value(node(elementId).isHidden, { item }),
        /** Fires an event of a part. `end` is the end of its name. */
        fire(elementId, payload = {}, { end = '', item } = {}) {
            const mapping = node(elementId).eventMappings.find((m) => m.sourceEventApiName.endsWith(end));
            assert.ok(mapping, `${elementId} has no handler ${end}`);
            handle(mapping.targets, { name: mapping.sourceEventApiName, elementId, payload }, item);
        },
        /** The answer of a data resource. */
        answer(elementId, output, { event = 'DATA_FETCH_SUCCEEDED', payload = {} } = {}) {
            Object.assign(data[elementId], output);
            const mapping = page.data.find((d) => d.elementId === elementId).eventMappings.find((m) => m.sourceEventApiName.endsWith(event));
            if (mapping) handle(mapping.targets, { name: event, payload });
        },
        page: (event, payload) => handle(page.internal_event_mappings[event], { name: event, payload }),
        /** The shell gives an open page other properties. */
        change(next) {
            Object.assign(props, next);
            for (const [key, value_] of Object.entries(next)) me.page('MACROPONENT_PROPERTY_CHANGED', { name: key, value: value_ });
        },
        tick: () => { while (later.length) later.shift()(); },
    };
    me.page('MACROPONENT_READY', {});
    return me;
}

const cell = (value, displayValue = value) => ({ value: String(value), displayValue: String(displayValue) });
const rowOf = (sys_id, fields) => ({ _row_data: { uniqueValue: sys_id }, ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, Array.isArray(v) ? cell(...v) : cell(v)])) });
const CARD = (sys_id, more = {}) => ({ sys_id, name: 'Friday night', number: 'OFP0001001', mode: 'live_queue', pace: 'relaxed', seed: '', state: 'ready', ...more });
const PLAN = (sys_id, more = {}) => rowOf(sys_id, { name: 'Friday night', number: 'OFP0001001', mode: 'live_queue', pace: 'relaxed', seed: '', state: 'ready', ...more });

// ---- the rows ----

test('every id stands once, and every id that a row names is there', () => {
    const all = RECORDS.map((r) => r.sys_id);
    assert.equal(new Set(all).size, all.length);
    for (const page of PAGES) {
        const names = nodesOf(page.fields.composition).map((n) => n.elementId);
        assert.equal(new Set(names).size, names.length, `${page.fields.name}: ${names.filter((n, i) => names.indexOf(n) !== i)}`);
    }
});

test('every handler names an event of its part, a script of its page, a state and a resource that exist', () => {
    for (const { sys_id, fields: page } of PAGES) {
        const states = page.state_properties.map((s) => s.name);
        const resources = page.data.map((d) => d.elementId);
        const inputs = page.props.map((p) => p.name);
        const own = of('sys_ux_client_script').filter((r) => r.fields.macroponent === sys_id).map((r) => r.sys_id);
        const used = new Set();
        each([page.composition, page.data, page.internal_event_mappings], (v) => {
            const [first] = v.binding?.address ?? [];
            if (v.type === 'STATE_BINDING') assert.ok(states.includes(first), `${page.name}: no state ${first}`);
            if (v.type === 'DATA_OUTPUT_BINDING') assert.ok(resources.includes(first), `${page.name}: no resource ${first}`);
            if (v.type === 'CONTEXT_BINDING' && v.binding.category === 'props') assert.ok(inputs.includes(first), `${page.name}: no input ${first}`);
            if (v.type === 'CLIENT_SCRIPT') { assert.ok(own.includes(v.clientScript.sysId), `${page.name}: a script of another page`); used.add(v.clientScript.sysId); }
            if (v.type === 'CLIENT_TRANSFORM_SCRIPT' && !v.script.inlineScript) { assert.ok(own.includes(v.script.scriptSysId), `${page.name}: a value script of another page`); used.add(v.script.scriptSysId); }
        });
        assert.deepEqual(own.filter((script) => !used.has(script)), [], `${page.name} has a script that nothing runs`);
        for (const node of nodesOf(page.composition)) {
            for (const { sourceEventApiName: event } of node.eventMappings) {
                assert.ok(EVENTS.get(node.definition.id)?.includes(event) || MORE_EVENTS.includes(event), `${node.elementId}: ${event}`);
            }
        }
        each([page.composition, page.internal_event_mappings], ({ event, type }) => {
            if (type === 'EVENT') assert.ok(PLATFORM.test(event.apiName) || event.apiName.includes(`_RELAY_${sys_id}`), event.apiName);
        });
    }
});

test('the pages of the collections have no app configuration, and their tabs stand in order', () => {
    const routes = collections.filter((r) => r.table === 'sys_ux_app_route');
    for (const { fields } of routes) {
        assert.equal(fields.app_config, '');
        assert.match(fields.route_type, /^[a-z-]+$/);
        const page = collections.find((r) => r.table === 'sys_ux_screen' && r.fields.screen_type === fields.screen_type);
        assert.equal(page.fields.app_config, '');
        assert.equal(page.fields.parent_macroponent, fields.parent_macroponent);
        assert.equal(collections.find((r) => r.sys_id === page.fields.macroponent).fields.extension_point, fields.extension_point);
    }
    const tabs = routes.filter((r) => r.fields.extension_point === ids.records.sys_ux_extension_point['Ops Floor guide']);
    assert.deepEqual(tabs.map((r) => [r.fields.name, r.fields.order]), [['Runbook', 100], ['Live Queue', 200], ['Keys', 300], ['Pace', 400], ['Access', 500], ['What is true', 600], ['Next season', 700]]);
    assert.ok(tabs.every((r) => r.fields.icon));
    const off = of('sys_ux_screen').filter((r) => r.fields.active === false).map((r) => r.fields.name);
    assert.deepEqual(off, ['Ops Floor Lobby closed', 'Ops Floor Guide Next season']);
});

test('texts are plain, and the scripts use only what the page runtime gives them', () => {
    const files = ['player-parts.js', 'daily-parts.js', 'rules-text.js', ...['page-lobby', 'page-scores', 'page-guide', 'collections'].map((f) => `pages/${f}.mjs`)]
        .map((f) => readFileSync(new URL(`../../src/native/${f}`, import.meta.url), 'utf8'));
    const code = of('sys_ux_client_script').map((r) => r.fields.script);
    const values = of('sys_ux_client_script').filter((r) => r.fields.type === 'transform').map((r) => r.fields.script);
    const own = [...files, ...code, readFileSync(new URL('../../src/native/scripts/page-scores/floor_scores.js', import.meta.url), 'utf8')].join('\n');
    assert.doesNotMatch(own, /[\u2013\u2014\u{1F300}-\u{1FAFF}]/u);
    for (const text of code) {
        assert.match(text, values.includes(text) ? /^function evaluateProperty\(\{ api, helpers \}\) \{/ : /^function handler\(\{ api, event, helpers, imports \}\) \{/);
        const bare = text.replace(/\/\/ .*$/gm, ''); // without the comments
        assert.doesNotMatch(bare, /\b(window|document|fetch|localStorage)\b|(?<!helpers\.timing\.)setTimeout/);
    }
    each(RECORDS.map((r) => r.fields.composition), (v) => { if (v.type === 'TRANSLATION_LITERAL') assert.doesNotMatch(v.value.message, /\$\{|\{\d/); });
    const root = new URL('../../src/native/scripts/', import.meta.url);
    const folders = ['page-lobby', 'page-scores', 'page-guide', 'page-top-three', 'daily'].flatMap((f) => readdirSync(new URL(`${f}/`, root)).map((name) => `${f}/${name}`));
    const used = [...of('sys_ux_client_script'), ...of('sys_ux_client_script_include')].map((r) => r.fields.script);
    each(PAGES.map((r) => r.fields.composition), (v) => {
        if (v.type !== 'CLIENT_TRANSFORM_SCRIPT' || !v.script.inlineScript) return;
        assert.match(v.script.inlineScript, /^function evaluateEvent\(\{ api, event \}\) \{/);
        used.push(v.script.inlineScript);
    });
    const unused = folders.filter((f) => !used.includes(readFileSync(new URL(f, root), 'utf8')));
    assert.deepEqual(unused, [], 'a script file that no page uses');
});

// ---- the Lobby ----

for (const name of ['Ops Floor Lobby', 'Ops Floor Lobby lead']) {
    test(`${name}: one press on Play leads to the floor, and the three best scores follow the choice`, () => {
        const page = open(name);
        page.tick();
        assert.equal(page.seen.titles.at(-1), 'Play');
        assert.deepEqual(page.seen.loads.at(-1), { viewportElementId: 'top_area', route: 'top-three', fields: {}, params: { mode: 'runbook', pace: 'standard' } });
        assert.equal(page.read('runbook_card', 'selected'), true);
        /** A press says when it was, and the floor starts only for a new press. */
        const press = (elementId) => {
            const before = Date.now();
            page.fire(elementId);
            const { go, ...params } = page.seen.shell.at(-1).params;
            assert.match(go, /^\d{13}$/);
            assert.ok(Number(go) >= before && Number(go) <= Date.now());
            return [page.seen.shell.at(-1).route, page.seen.shell.at(-1).fields.mode, params];
        };
        assert.deepEqual(press('play_now'), ['shift', 'runbook', { pace: 'standard' }]);
        page.fire('pace_choice', { value: 'relaxed' });
        assert.equal(page.read('pace_choice', 'value'), 'relaxed');
        assert.deepEqual(page.seen.loads.at(-1).params, { mode: 'runbook', pace: 'relaxed' });
        page.fire('live_queue_card', { value: true });
        assert.deepEqual(press('play_now'), ['shift', 'live_queue', { pace: 'relaxed' }]);
        assert.equal(page.read('runbook_card', 'selected'), false);
        assert.deepEqual(page.seen.loads.at(-1).params, { mode: 'live_queue', pace: 'relaxed' });
        const before = page.seen.loads.length;
        page.fire('pace_choice', { value: 'warp' });
        page.fire('live_queue_card', { value: false }); // a second press on the same card
        assert.deepEqual([page.state.mode, page.state.pace], ['live_queue', 'relaxed']);
        assert.equal(page.seen.loads.length, before);
        const { nodes } = page;
        for (const gone of ['mode_choice', 'chosen', 'go_button', 'play_runbook', 'play_live_queue']) assert.ok(!nodes.some((n) => n.elementId === gone), gone);
    });
}

test('Lobby: each card tells the own best and its grade, for the pace of the choice', () => {
    const page = open('Ops Floor Lobby');
    const lines = () => ['runbook_card', 'live_queue_card'].map((id) => page.read(id, 'tagline').label);
    const first = lines();
    assert.ok(first.every(Boolean));
    page.answer('my_numbers', { output: { result: { shifts: 7, modes: { runbook: { standard: { shifts: 6, best: 2391 }, relaxed: { shifts: 1, best: 90 } } } } } });
    assert.deepEqual(lines(), ['Your best 2,391. Shift lead.', first[1]]);
    page.fire('pace_choice', { value: 'relaxed' });
    assert.deepEqual(lines(), ['Your best 90. Trainee.', first[1]]);
});

/** The settings of a player who has finished a game. */
const known = (page) => page.answer('preferences', { result: { preferences: [{ name: 'x_906694_opsfloor.settings', value: '{"knows_runbook":true}' }] } });

test('Lobby: a new player gets the welcome, and a known one gets a number', () => {
    const page = open('Ops Floor Lobby');
    page.answer('preferences', {}, { event: 'DATA_FETCH_FAILED' }); // then the number of shifts decides
    assert.equal(page.shows('welcome_part'), false);
    page.answer('my_numbers', { output: {} });
    assert.equal(page.shows('shift_badge'), false);
    page.answer('my_numbers', { output: { result: { shifts: 0, modes: {} } } });
    assert.equal(page.shows('welcome_part'), true);
    page.answer('my_numbers', { output: { result: { shifts: 7, modes: {} } } });
    assert.equal(page.shows('welcome_part'), false);
    assert.equal(page.read('shift_badge', 'value'), 7);
});

test('Lobby: one button starts a game, and a new player sees the lesson only', () => {
    const START = ['start_lesson', 'play_now'];
    const GAMES = ['games_top', 'lobby_modes', 'lobby_choice'];
    const REST = ['daily_fold', 'lobby_name', 'lobby_lists', 'lobby_more', 'services_part'];
    const settings = (page) => page.answer('preferences', { result: { preferences: [] } });
    const answers = (page, shifts, mine) => {
        page.answer('daily', daily({ mine }));
        page.answer('my_numbers', { output: { result: { shifts, modes: {} } } });
    };
    for (const name of ['Ops Floor Lobby', 'Ops Floor Lobby lead']) {
        const page = open(name);
        const rest = name.endsWith('lead') ? [...REST, 'today_part'] : REST;
        const shown = (ids) => ids.filter((id) => page.shows(id));
        const loud = () => START.filter((id) => page.shows({ start_lesson: 'welcome_part', play_now: 'lobby_choice' }[id]) && page.read(id, 'variant') === 'primary');
        // Until both answers are here, no part shows, so nothing jumps.
        assert.deepEqual([loud(), shown([...GAMES, ...rest])], [[], []]);
        answers(page, 0, { state: 'none' });
        assert.deepEqual([loud(), shown([...GAMES, ...rest])], [[], []]);
        settings(page);
        assert.deepEqual([loud(), shown([...GAMES, ...rest])], [['start_lesson'], []]);
        page.fire('start_lesson');
        assert.equal(page.seen.shell.at(-1).route, 'how-to-play');
        page.fire('skip_lesson');
        page.tick();
        assert.deepEqual([loud(), shown([...GAMES, ...rest]), page.seen.focus.at(-1)], [['play_now'], [...GAMES, ...rest], 'play_now']);
    }
    const page = open('Ops Floor Lobby');
    known(page);
    answers(page, 1, { state: 'none' });
    assert.equal(page.shows('welcome_part'), false);
    // The one Play starts the chosen game.
    for (const [card, label, mode] of [['live_queue_card', 'Play Live Queue', 'live_queue'], ['runbook_card', 'Play Runbook', 'runbook']]) {
        page.fire(card, { value: true });
        assert.equal(page.read('play_now', 'label'), label);
        page.fire('play_now');
        const { route, fields, params } = page.seen.shell.at(-1);
        assert.deepEqual([route, fields, params.pace, params.plan, /^\d{13}$/.test(params.go)], ['shift', { mode }, 'standard', undefined, true]);
    }
    page.fire('learn_again');
    assert.equal(page.seen.shell.at(-1).route, 'how-to-play', 'the lesson stays one press away');
    assert.deepEqual([page.read('daily_fold', 'collapsed'), page.read('play_daily', 'variant'), page.read('daily_once', 'text')],
        [true, 'secondary', 'This is your one ranked try of today, at the pace Standard.']);
    const all = page.nodes.map((n) => n.elementId);
    for (const id of REST) assert.ok(all.indexOf('welcome_part') < all.indexOf('play_now') && all.indexOf('play_now') < all.indexOf(id), id);
    // A new player who opened the ranked try sees the way to end it.
    const tried = open('Ops Floor Lobby');
    settings(tried);
    answers(tried, 0, { state: 'open', pace: 'standard', started: '9:14 AM' });
    assert.deepEqual([tried.shows('daily_fold'), tried.read('daily_fold', 'collapsed'), tried.shows('ask_end_daily')], [true, false, true]);
    // No answer at all: the page does not wait for ever.
    const lost = open('Ops Floor Lobby');
    lost.tick();
    assert.deepEqual([lost.shows('lobby_choice'), lost.shows('welcome_part')], [true, false]);
    // Both answers are faults: also the page with Play.
    const broken = open('Ops Floor Lobby');
    broken.answer('my_numbers', {}, { event: 'DATA_FETCH_FAILED' });
    broken.answer('preferences', {}, { event: 'DATA_FETCH_FAILED' });
    assert.deepEqual([broken.shows('lobby_choice'), broken.shows('welcome_part')], [true, false]);
});

test('Lobby: a finished lesson, or a finished game without a saved score, opens the games', () => {
    const numbers = (page) => page.answer('my_numbers', { output: { result: { shifts: 0, modes: {} } } });
    const taught = open('Ops Floor Lobby');
    numbers(taught);
    taught.answer('preferences', { result: { preferences: [] } });
    assert.equal(taught.shows('welcome_part'), true);
    taught.answer('lesson_read', { result: { preferences: [{ name: 'x_906694_opsfloor.lesson', value: 'done' }] } });
    assert.deepEqual([taught.shows('welcome_part'), taught.shows('play_now')], [false, true]);
    const played = open('Ops Floor Lobby');
    numbers(played);
    known(played);
    assert.deepEqual([played.shows('welcome_part'), played.shows('play_now')], [false, true]);
});

test('Lobby: an answer after the page has shown the games does not take them away', () => {
    const page = open('Ops Floor Lobby');
    page.tick();
    page.answer('my_numbers', { output: { result: { shifts: 0, modes: {} } } });
    page.answer('preferences', { result: { preferences: [] } });
    assert.deepEqual([page.shows('welcome_part'), page.shows('play_now')], [false, true]);
    const quick = open('Ops Floor Lobby');
    quick.answer('my_numbers', { output: { result: { shifts: 0, modes: {} } } });
    quick.answer('preferences', { result: { preferences: [] } });
    quick.tick();
    assert.equal(quick.shows('welcome_part'), true);
});

test('Lobby: an open ranked try can go on, and its part stays open after the end', () => {
    const page = open('Ops Floor Lobby');
    known(page);
    page.answer('my_numbers', { output: { result: { shifts: 3, modes: {} } } });
    const mine = (value) => page.answer('daily', daily({ mine: value }));
    mine({ state: 'open', pace: 'relaxed', started: '9:14 AM' });
    assert.deepEqual([page.read('daily_fold', 'collapsed'), page.shows('go_on_daily'), page.read('go_on_daily', 'variant'), page.read('play_now', 'variant')], [false, true, 'primary', 'secondary']);
    page.fire('go_on_daily');
    const { route, fields, params } = page.seen.shell.at(-1);
    assert.deepEqual([route, fields.mode, params], ['shift', page.state.daily.mode, { pace: 'relaxed', plan: page.state.daily.plan }], 'no `go`, so nothing starts anew');
    mine({ state: 'ended' });
    assert.deepEqual([page.read('daily_fold', 'collapsed'), page.shows('go_on_daily'), page.shows('play_daily')], [false, false, true]);
});

test('Lobby: saved shifts do not make a player who has never finished a game', () => {
    const saved = (value) => ({ result: { preferences: [{ name: 'x_906694_opsfloor.settings', value: JSON.stringify(value) }] } });
    const page = open('Ops Floor Lobby');
    page.answer('my_numbers', { output: { result: { shifts: 22, modes: {} } } });
    page.answer('preferences', saved({ knows_runbook: false, knows_live_queue: false }));
    assert.equal(page.shows('welcome_part'), true);
    page.answer('preferences', saved({ knows_runbook: false, knows_live_queue: true }));
    assert.equal(page.shows('welcome_part'), false);
    const lost = open('Ops Floor Lobby');
    lost.answer('preferences', {}, { event: 'DATA_FETCH_FAILED' });
    assert.equal(lost.shows('welcome_part'), false);
});

test('Lobby: settings are read, checked and saved', () => {
    const page = open('Ops Floor Lobby');
    const NAME = 'x_906694_opsfloor.settings';
    page.answer('preferences', { result: { preferences: [{ name: NAME, value: '{"muted":true,"lit":"pink","more":1}' }] } });
    assert.deepEqual(page.state.settings, { muted: true, say_steps: false, skip_notice: false, lit: 'column', knows_runbook: false, knows_live_queue: false });
    assert.equal(page.read('sound_toggle', 'checked'), false);
    page.answer('preferences', { result: { preferences: [{ name: NAME, value: '{"muted":true,"lit":"ink","knows_live_queue":true}' }] } });
    assert.deepEqual([page.state.settings.lit, page.state.settings.knows_live_queue], ['column', true], 'an old record says ink, also for a player who never chose');
    for (const value of ['not json', '', 'null', '3']) page.answer('preferences', { result: { preferences: [{ name: NAME, value }] } });
    assert.equal(page.state.settings.muted, true);
    assert.equal(page.seen.calls.length, 0, 'a read saves nothing');
    page.fire('sound_toggle', { value: true });
    page.fire('steps_toggle', { value: true });
    page.fire('notice_box', { name: 'skip_notice', value: true });
    page.fire('lit_color', { footerAction: 'cancel', selectedColor: { id: 'blue' } });
    assert.equal(page.state.settings.lit, 'column');
    page.fire('lit_color', { footerAction: { actionId: 'apply' }, selectedColor: { id: 'blue', hex: '#003F6A' } });
    const [, saved] = page.seen.calls.at(-1);
    assert.equal(saved.name, NAME);
    assert.deepEqual(JSON.parse(saved.value), { muted: false, say_steps: true, skip_notice: true, lit: 'blue', knows_runbook: false, knows_live_queue: true });
    assert.deepEqual(page.read('lit_color', 'initialColor'), { type: 'id', value: 'blue' });
});

test('Lobby: a setting that changes before the saved ones come is kept, and saved together with them', () => {
    const OLD = { muted: true, say_steps: false, skip_notice: true, lit: 'blue', knows_runbook: true, knows_live_queue: true };
    const answer = { result: { preferences: [{ name: 'x_906694_opsfloor.settings', value: JSON.stringify(OLD) }] } };
    const early = () => {
        const page = open('Ops Floor Lobby');
        const saves = () => page.seen.calls.filter(([key]) => key === 'save_settings').map(([, input]) => JSON.parse(input.value));
        page.fire('steps_toggle', { value: true });
        page.fire('sound_toggle', { value: true });
        assert.deepEqual([page.state.settings.say_steps, page.state.settings.muted, saves()], [true, false, []], 'the page shows the change, and nothing is saved over the old ones');
        return { page, saves };
    };
    const MERGED = { ...OLD, say_steps: true, muted: false };
    const { page, saves } = early();
    page.answer('preferences', answer);
    assert.deepEqual([page.state.settings, saves()], [MERGED, [MERGED]]);
    assert.equal(page.read('lit_color', 'initialColor').value, 'blue');
    page.fire('notice_box', { value: false });
    assert.deepEqual(saves()[1], { ...MERGED, skip_notice: false }, 'from now on each change is saved at once');

    // A player with no saved settings.
    const fresh = early();
    fresh.page.answer('preferences', { result: { preferences: [] } });
    assert.deepEqual(fresh.saves().map((s) => [s.say_steps, s.lit]), [[true, 'column']]);

    // The read fails: the page says so, and the next change asks again. Then all of them are saved.
    for (const [output, event] of [[{}, 'DATA_FETCH_FAILED'], [{}, 'DATA_FETCH_SUCCEEDED']]) {
        const late = early();
        late.page.answer('preferences', output, { event });
        assert.match(late.page.seen.notices.at(-1).content, /not saved yet/);
        assert.equal(late.page.state.settings.say_steps, true);
        late.page.fire('notice_box', { value: false });
        assert.deepEqual([late.page.seen.calls, late.saves()], [[['preferences', 'refresh']], []]);
        late.page.answer('preferences', answer);
        assert.deepEqual(late.saves(), [{ ...MERGED, skip_notice: false }]);
    }
    const quiet = open('Ops Floor Lobby');
    quiet.answer('preferences', {}, { event: 'DATA_FETCH_FAILED' });
    assert.deepEqual(quiet.seen.notices, [], 'no word when nothing was changed');

    // Back in the Lobby the settings are read again. A change before that answer loses nothing that the board has saved.
    const back = open('Ops Floor Lobby');
    back.answer('preferences', { result: { preferences: [{ name: 'x_906694_opsfloor.settings', value: '{"muted":true}' }] } });
    back.fire('sound_toggle', { value: true });
    for (const isActive of [false, true]) back.change({ screen: { isActive } });
    back.fire('steps_toggle', { value: true });
    back.answer('preferences', answer);
    assert.deepEqual(back.state.settings, { ...OLD, say_steps: true }, 'an older change does not come back');
    assert.deepEqual(JSON.parse(back.seen.calls.at(-1)[1].value), { ...OLD, say_steps: true });
});

test('Lobby: the first saved shift ends the welcome, and later a score of anybody costs one read', () => {
    for (const name of ['Ops Floor Lobby', 'Ops Floor Lobby lead']) {
        const page = open(name);
        const numbers = (shifts) => page.answer('my_numbers', { output: { result: { shifts, modes: {} } } });
        const scored = () => { page.seen.calls.length = 0; page.answer('daily_watcher', {}, { event: 'MESSAGE_RECEIVED' }); return page.seen.calls; };
        assert.deepEqual(scored(), [['daily', 'REFRESH']], 'the number is on its way already');
        page.answer('daily', daily());
        page.answer('preferences', {}, { event: 'DATA_FETCH_FAILED' });
        numbers(0);
        assert.deepEqual([page.shows('welcome_part'), page.shows('daily_fold')], [true, false]);
        assert.deepEqual(scored(), [['daily', 'REFRESH'], ['my_numbers', 'REFRESH']]);
        numbers(1);
        assert.deepEqual([page.shows('welcome_part'), page.shows('daily_fold'), page.read('shift_badge', 'value')], [false, true, 1]);
        assert.deepEqual(scored(), [['daily', 'REFRESH']]);
    }
});

test('Lobby: the looks of the Color selector are the looks of the board', () => {
    const view = readFileSync(new URL('../../src/native/includes/floor-view.js', import.meta.url), 'utf8');
    const [, names] = /const LIT = \{([\s\S]*?)\n    \};/.exec(view);
    const page = open('Ops Floor Lobby');
    const colors = page.read('lit_color', 'colorGroups')[0].subGroups[0].colors;
    assert.deepEqual(colors.map((c) => c.id), ['column', 'plain', 'blue', 'green']);
    for (const { id, hex } of colors) {
        assert.match(names, new RegExp(`\\b${id}:`));
        assert.ok(names.includes([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')), `${id} has another color on the board`);
    }
});

test('Lobby: a player who comes back sees what the shift has changed', () => {
    for (const [name, more] of [['Ops Floor Lobby', []], ['Ops Floor Lobby lead', ['today_count', 'ready_count']]]) {
        const page = open(name);
        page.change({ screen: { isActive: true } });
        assert.deepEqual([page.seen.calls.length, page.seen.loads.length, page.read('latest_list', 'refreshRequested')], [0, 1, 0]);
        page.change({ screen: { isActive: false } });
        page.change({ screen: { isActive: true } });
        assert.deepEqual(page.seen.calls.map(([key]) => key), ['daily', 'my_numbers', 'plan_cards', 'preferences', 'lesson_read', ...more]);
        assert.deepEqual(page.seen.loads.at(-1).params, { mode: 'runbook', pace: 'standard', seen: '1' });
        assert.equal(page.read('latest_list', 'refreshRequested'), 1);
    }
    const top = open('Ops Floor Top three', { props: { mode: 'runbook', pace: 'standard' } });
    top.change({ seen: '1' });
    assert.deepEqual(top.seen.calls, [['high_scores', 'refresh']]);
});

test('Lobby: the plans come from our own broker, and the look-up steps in once', () => {
    const page = open('Ops Floor Lobby');
    const ours = page.data.plan_cards;
    page.answer('plan_cards', {}, { event: 'DATA_FETCH_FAILED' });
    assert.deepEqual(page.seen.calls, [['ready_plans', 'refresh']]);
    page.answer('ready_plans', { results: [PLAN('a'.repeat(32))] });
    assert.equal(page.state.plans[0].title, 'Friday night');
    assert.equal(page.seen.calls.length, 1);
    page.answer('plan_cards', { cards: { output: [{ sys_id: 'b'.repeat(32), name: '', number: 'OFP0001002', mode: 'runbook', pace: 'standard', seed: '', state: 'draft' }] } });
    const [plan] = page.state.plans;
    assert.ok(ours.cards);
    assert.deepEqual([plan.title, plan.is_draft, plan.is_practice], ['OFP0001002', true, false]);
    for (const [button, text] of [['play_plan', 'Open this plan'], ['why_practice', 'Why practice'], ['mark_ready', 'Mark ready'], ['delete_plan', 'Delete']]) {
        assert.equal(page.read(button, 'configAria', plan).button['aria-label'], `${text}: OFP0001002`);
    }
    page.fire('week_chart', { type: 'x', payload: {} });
    assert.equal(page.seen.shell.at(-1).route, 'simplelist');
});

test('Lobby: a plan is saved, marked ready, played and deleted', () => {
    const page = open('Ops Floor Lobby');
    page.answer('plan_cards', { cards: [] });
    assert.equal(page.shows('plans_none'), true);
    page.fire('save_plan');
    assert.match(page.seen.notices.at(-1).content, /name first/);
    assert.equal(page.seen.calls.length, 0);
    page.fire('plan_name', { name: 'name', value: ' Friday^state=retired ' });
    page.fire('plan_note', { name: 'note', value: 'Mind the DNS.' });
    page.fire('save_plan');
    assert.deepEqual(page.seen.calls.at(-1), ['create_plan', { table: 'x_906694_opsfloor_plan', useSetDisplayValue: false,
        templateFields: 'name=Friday state=retired^mode=runbook^pace=standard^state=draft^handover=Mind the DNS.' }]);
    page.answer('create_plan', {}, { event: 'DATA_OP_SUCCEEDED', payload: { data: { output: { errors: [{ message: 'no' }] } } } });
    assert.match(page.seen.notices.at(-1).content, /refused/);
    assert.notEqual(page.state.plan_name, '');
    page.answer('create_plan', {}, { event: 'DATA_OP_SUCCEEDED', payload: { data: { output: { data: { GlideRecord_Mutation: { insert_x_906694_opsfloor_plan: {} } } } } } });
    assert.match(page.seen.notices.at(-1).content, /saved as a draft/);
    assert.equal(page.state.plan_name + page.state.plan_note, '');
    assert.deepEqual(page.seen.calls.at(-1), ['plan_cards', 'refresh']);

    page.answer('plan_cards', { cards: [CARD('a'.repeat(32), { seed: '42' }), CARD('b'.repeat(32), { state: 'draft', mode: 'runbook', pace: 'standard' }), CARD('c'.repeat(32), { mode: 'chess' })] });
    const [ready, draft, ...others] = page.state.plans;
    assert.equal(others.length, 0);
    assert.equal(page.shows('plans_none'), false);
    assert.deepEqual([page.shows('delete_plan', ready), page.shows('why_practice', ready), page.shows('delete_plan', draft), page.shows('why_practice', draft)], [false, true, true, false]);
    page.fire('play_plan', {}, { item: ready });
    assert.deepEqual(page.seen.shell.at(-1), { route: 'shift', fields: { mode: 'live_queue' }, params: { pace: 'relaxed', plan: ready.sys_id } });
    page.fire('mark_ready', {}, { item: draft });
    assert.deepEqual(page.seen.calls.at(-1), ['update_plan', { table: 'x_906694_opsfloor_plan', recordId: draft.sys_id, templateFields: 'state=ready', useSetDisplayValue: false }]);

    const calls = page.seen.calls.length;
    page.fire('delete_plan', {}, { item: draft });
    assert.equal(page.seen.calls.length, calls, 'nothing is deleted before the answer');
    assert.equal(page.seen.windows.at(-1).modalId, "[component-id$='delete_window']");
    assert.equal(page.seen.windows.at(-1).showModal, true);
    assert.equal(page.read('delete_window', 'content'), 'This draft goes away for good: Friday night. Scores stay.');
    page.fire('delete_window');
    assert.deepEqual(page.seen.calls.at(-1), ['remove_plan', { table: 'x_906694_opsfloor_plan', recordId: draft.sys_id }]);
    page.fire('delete_window');
    assert.equal(page.seen.calls.length, calls + 1, 'one press deletes one plan');
    for (const [resource, key] of [['remove_plan', 'delete'], ['update_plan', 'update']]) {
        page.seen.focus.length = 0;
        page.answer(resource, {}, { event: 'DATA_OP_SUCCEEDED', payload: { data: { output: { data: { GlideRecord_Mutation: { [`${key}_x_906694_opsfloor_plan`]: {} } } } } } });
        page.tick();
        assert.deepEqual(page.seen.focus, ['plans_again'], 'the pressed button is gone');
    }
});

test('Lobby: the Rules window opens and closes, the focus comes back, and a row opens its score sheet', () => {
    const page = open('Ops Floor Lobby');
    page.fire('lobby_rules');
    assert.deepEqual([page.seen.windows.at(-1).showModal, page.seen.windows.at(-1).headerLabel], [true, 'Rules']);
    page.fire('rules_close');
    assert.equal(page.seen.windows.at(-1).showModal, false);
    page.fire('rules_window');
    page.tick();
    assert.equal(page.seen.focus.at(-1), 'lobby_rules');
    page.fire('latest_list', { sys_id: 'd'.repeat(32) });
    assert.deepEqual(page.seen.shell.at(-1), { route: 'record', fields: { table: 'x_906694_opsfloor_score', sysId: 'd'.repeat(32) }, params: {} });
});

test('Lobby: the three variants stand on one route, in the right order', () => {
    const screens = of('sys_ux_screen').filter((r) => r.fields.name.startsWith('Ops Floor Lobby'));
    assert.deepEqual(screens.map((r) => [r.fields.name, r.fields.order, r.fields.active]),
        [['Ops Floor Lobby', 1000, true], ['Ops Floor Lobby lead', 100, true], ['Ops Floor Lobby closed', 10, false]]);
    assert.equal(new Set(screens.map((r) => r.fields.screen_type)).size, 1);
    const [link] = of('sys_ux_applicability_m2m_screen');
    assert.equal(link.fields.screen, screens[1].sys_id);
    const lead = open('Ops Floor Lobby lead');
    lead.fire('desk_button');
    assert.equal(lead.seen.shell.at(-1).route, 'shift-desk');
    lead.data.today_count.output = { data: { GlideAggregate_Query: [{ count: 3 }] } };
    assert.equal(lead.read('today_shifts_value', 'text'), 3);
});

// ---- High scores ----

const SCORE = (sys_id, more = {}) => rowOf(sys_id, { player: ['u1', 'Player One'], mode: ['runbook', 'Runbook'], pace: ['standard', 'Standard'], score: 1491, engine_version: 2, sys_created_on: ['x', '2026-01-05 09:00:00'], ...more });

test('High scores: every filter goes into one query, and a pill takes it away', () => {
    const page = open('Ops Floor High scores');
    assert.equal(page.state.list_query, `mode=runbook^pace=standard${SEASON}`);
    page.fire('mode_filter', { value: ['live_queue'] });
    page.fire('pace_filter', { value: ['relaxed'], items: [] });
    assert.equal(page.state.list_query, `mode=live_queue^pace=relaxed${SEASON}`);
    assert.deepEqual(page.read('mode_filter', 'selectedItems'), ['live_queue']);
    page.fire('mode_filter', { value: ['all'] });
    page.fire('pace_filter', { value: ['all'] });
    assert.equal(page.state.list_query, SEASON.slice(1), 'a list by score never mixes the seasons');
    page.fire('quick_filter', { value: [{ worst_service: [{ value: 'dns', displayValue: 'DNS' }, { value: 'email', displayValue: 'Email' }], dataType: 'x' }, {}] });
    page.fire('place_filter', { value: 'week' });
    page.fire('day_filter', { value: '2026-01-05' });
    page.fire('number_filter', { name: 'number', value: 'ofs00^01042' });
    assert.equal(page.state.list_query, "sys_created_onONThis week@javascript:gs.beginningOfThisWeek()@javascript:gs.endOfThisWeek()^worst_serviceINdns,email"
        + "^sys_created_onON2026-01-05@javascript:gs.dateGenerate('2026-01-05','start')@javascript:gs.dateGenerate('2026-01-05','end')^numberENDSWITHOFS0001042" + SEASON);
    assert.deepEqual(page.state.pills.map((p) => p.pillText), ['This week', 'DNS', 'Email', '2026-01-05', 'Number OFS0001042']);
    for (const pillValue of ['worst_service:dns', 'day', 'place', 'number']) page.fire('used_filters', { pillId: 'x', pillValue, value: true });
    assert.equal(page.state.list_query, `worst_serviceINemail${SEASON}`);
    page.fire('clear_filters');
    assert.equal(page.state.list_query, `pace=standard${SEASON}`);
});

test('High scores: a value that is no filter cannot get into the query', () => {
    const page = open('Ops Floor High scores', { props: { mode: 'x^ORscore>0', pace: 'relaxed', tab: 'nothing' } });
    assert.equal(page.state.list_query, `mode=runbook^pace=relaxed${SEASON}`);
    page.fire('quick_filter', { value: [{ end_reason: [{ value: 'a^b', displayValue: 'x' }], player: [{ value: 'me' }] }] });
    page.fire('day_filter', { value: "2026'^x" });
    assert.equal(page.state.list_query, `mode=runbook^pace=relaxed${SEASON}`);
    assert.equal(page.state.tab, 'scores');
});

test('High scores: the address gives the mode and the tab, also while the page is open', () => {
    const page = open('Ops Floor High scores', { props: { mode: 'live_queue', tab: 'stats' } });
    page.tick();
    assert.equal(page.seen.titles.at(-1), 'High scores');
    assert.equal(page.state.list_query, `mode=live_queue^pace=standard${SEASON}`);
    assert.equal(page.read('score_tabs', 'selectedTab'), 'stats');
    page.fire('score_tabs', { selectedTab: 'mine' });
    page.page('MACROPONENT_PROPERTY_CHANGED', { name: 'screen' });
    page.page('MACROPONENT_PROPERTY_CHANGED', { name: 'mode' });
    assert.equal(page.state.tab, 'mine');
});

test('High scores: cards, pages, an empty list and a fault', () => {
    const page = open('Ops Floor High scores');
    assert.equal(page.shows('score_loader'), true);
    page.answer('score_count', { output: { data: { GlideAggregate_Query: [{ count: '23' }] } } });
    assert.strictEqual(page.read('score_pages', 'total'), 23);
    page.answer('high_scores', { results: [SCORE('a'.repeat(32)), SCORE('b'.repeat(32), { score: 90 })] });
    assert.equal(page.shows('score_area'), true);
    assert.equal(page.state.rows[0].heading.label, '1. Player One');
    assert.match(page.state.rows[0].caption.label, /^1,491 points/);
    page.fire('score_card', {}, { item: page.state.rows[1] });
    assert.equal(page.seen.shell.at(-1).fields.sysId, 'b'.repeat(32));

    page.fire('score_pages', { value: 2 });
    assert.equal(page.state.offset, '20');
    page.tick();
    assert.deepEqual(page.seen.calls.at(-1), ['high_scores', 'refresh']);
    page.answer('high_scores', { results: [SCORE('c'.repeat(32))] });
    assert.equal(page.state.rows[0].heading.label, '21. Player One');
    page.fire('pace_filter', { value: ['relaxed'] }); // back to the first page
    assert.deepEqual([page.state.offset, page.state.page_number], ['0', 0]);

    page.answer('high_scores', { results: [] });
    assert.deepEqual([page.shows('score_empty'), page.shows('score_area')], [true, false]);
    // Play opens the board of the filters: an empty list asks for its first score.
    const before = Date.now();
    page.fire('score_empty', { action: { id: 'play' } });
    const { route, fields, params: { go, ...params } } = page.seen.shell.at(-1);
    assert.deepEqual([route, fields, params], ['shift', { mode: 'runbook' }, { pace: 'relaxed' }]);
    assert.ok(Number(go) >= before && Number(go) <= Date.now(), 'the board uses a press only in its first seconds');
    page.fire('pace_filter', { value: ['all'] });
    page.fire('race_button');
    assert.equal(page.seen.shell.at(-1).params.pace, 'standard');
    page.fire('mode_filter', { value: ['all'] });
    page.fire('score_empty', { action: { id: 'play' } });
    assert.deepEqual([page.seen.shell.at(-1).route, page.seen.shell.at(-1).params], ['play', {}], 'both modes are no board');
    page.fire('clear_filters');
    page.fire('mode_filter', { value: ['runbook'] });
    page.answer('high_scores', {}, { event: 'DATA_FETCH_FAILED' });
    assert.equal(page.shows('score_fault'), true);
    page.fire('again_button');
    assert.equal(page.shows('score_loader'), true);

    page.fire('view_choice', { value: ['list'] });
    assert.deepEqual([page.shows('score_cards_area'), page.shows('score_list')], [false, true]);
    page.fire('score_list', { sys_id: 'e'.repeat(32) });
    assert.equal(page.seen.shell.at(-1).fields.sysId, 'e'.repeat(32));
});

test('High scores: a line says how far the first place is, only while the list shows it', () => {
    const page = open('Ops Floor High scores');
    const line = () => (page.shows('race_line') ? page.read('race_text', 'text') : null);
    assert.equal(line(), null, 'nothing before the scores are here');
    page.answer('high_scores', { results: [SCORE('a'.repeat(32)), SCORE('b'.repeat(32), { score: 90 })] });
    assert.equal(line(), 'First place has 1,491 points.', 'nobody knows the own numbers yet');
    page.answer('my_numbers', { output: { result: { error: { code: 'read_failed' } } } });
    assert.equal(line(), 'First place has 1,491 points.');
    page.answer('my_numbers', { output: { result: { shifts: 0, modes: { runbook: { standard: { shifts: 0, best: null } } } } } });
    assert.equal(line(), 'First place has 1,491 points. You have no score here yet.');
    page.answer('my_numbers', { output: { result: { modes: { runbook: { standard: { shifts: 3, best: 1240 }, relaxed: { shifts: 0, best: null } }, live_queue: {} } } } });
    assert.equal(line(), 'First place has 1,491 points. Your best is 1,240. 251 to go.');
    page.answer('my_numbers', { output: { result: { modes: { runbook: { standard: { shifts: 4, best: 1491 } } } } } });
    assert.equal(line(), 'First place is yours, with 1,491 points.');
    page.fire('pace_filter', { value: ['relaxed'] });
    assert.equal(line(), null, 'the old list is not the first place of the new filter');
    page.answer('high_scores', { results: [SCORE('c'.repeat(32), { score: 700, pace: ['relaxed', 'Relaxed'] })] });
    assert.equal(line(), 'First place has 700 points. You have no score here yet.');
    // The top row of each of these is not the first place of a board.
    for (const [elementId, payload, back] of [['score_pages', { value: 1 }, ['score_pages', { value: 0 }]], ['place_filter', { value: 'mine' }, ['place_filter', { value: 'all' }]],
        ['mode_filter', { value: ['all'] }, ['mode_filter', { value: ['runbook'] }]], ['quick_filter', { value: [{ worst_service: [{ value: 'dns' }] }] }, ['quick_filter', { value: [] }]]]) {
        page.fire(elementId, payload);
        page.answer('high_scores', { results: [SCORE('d'.repeat(32), { score: 5 })] });
        assert.equal(line(), null, elementId);
        page.fire(...back);
        page.answer('high_scores', { results: [SCORE('c'.repeat(32), { score: 700 })] });
        assert.ok(line(), `${elementId}, taken away again`);
    }
});

test('High scores: a control that says the same again starts nothing', () => {
    const page = open('Ops Floor High scores');
    page.answer('high_scores', { results: [SCORE('a'.repeat(32))] });
    page.fire('quick_filter', { value: [] });
    page.fire('mode_filter', { value: ['runbook'] });
    page.tick();
    assert.equal(page.state.status, 'ready');
    assert.equal(page.seen.calls.length, 0);
});

test('High scores: a new shift gives a note, and the list waits for the player', () => {
    const page = open('Ops Floor High scores');
    page.answer('high_scores', { results: [SCORE('a'.repeat(32))] });
    const before = page.state.rows;
    const watch = pageOf('Ops Floor High scores').fields.data.find((d) => d.elementId === 'score_watcher');
    assert.equal(watch.eventMappings.length, 1);
    page.answer('score_watcher', {}, { event: 'MESSAGE_RECEIVED', payload: { data: { operation: 'update' } } });
    assert.equal(page.shows('news_line'), false);
    page.answer('score_watcher', {}, { event: 'MESSAGE_RECEIVED', payload: { data: { operation: 'insert' } } });
    assert.equal(page.shows('news_line'), true);
    assert.equal(page.state.rows, before);
    page.tick();
    const OWN = ['my_shifts', 'my_numbers', 'score_cards'];
    const calls = () => page.seen.calls.splice(0).map(([name]) => name);
    assert.deepEqual(calls(), ['daily', 'daily', ...OWN], 'the new shift can be one of my own');
    page.fire('news_button');
    page.tick();
    assert.equal(page.shows('news_line'), false);
    assert.deepEqual(calls(), ['high_scores', 'score_count', ...OWN]);
    // The player goes away, plays a shift, and comes back to the open tab.
    for (const isActive of [true, false, true, true]) page.change({ screen: { isActive } });
    page.tick();
    assert.deepEqual(calls(), ['daily', ...OWN], 'once, when the player comes back');
});

test('My shifts: tiles, mode and calendar change the list', () => {
    const page = open('Ops Floor High scores');
    page.answer('my_shifts', { results: [SCORE('a', { score: 100 }), SCORE('b', { score: 300 }), SCORE('old', { score: 5000, engine_version: 1 }), SCORE('c', { mode: ['live_queue', 'Live Queue'], score: 9000 })] });
    assert.deepEqual([page.state.mine.shifts, page.state.mine.best, page.state.mine.average], ['3', '300', '200'], 'an old shift counts as a shift, and not as a score');
    page.answer('my_numbers', { output: { result: { shifts: 12, modes: { runbook: { standard: { shifts: 8, best: 1491 }, relaxed: { shifts: 3, best: 700 } }, live_queue: { standard: { shifts: 1, best: 9000 } } } } } });
    assert.deepEqual([page.state.mine.shifts, page.state.mine.best, page.state.mine.average], ['11', '1,491', '200']);
    assert.equal(page.state.mine_query, 'mode=runbook^ORDERBYDESCsys_created_on');
    page.fire('tile_average');
    assert.equal(page.state.mine_query, `mode=runbook^score>=200${SEASON}^ORDERBYDESCscore`);
    assert.deepEqual(['count', 'best', 'average'].map((t) => page.shows(`tile_${t}_mark`)), [false, false, true]);
    page.fire('player_card', { item: { id: 'best' } });
    page.fire('mine_mode', { value: ['live_queue'] });
    assert.equal(page.state.mine_query, `mode=live_queue${SEASON}^ORDERBYDESCscore`);
    assert.equal(page.shows('all_days'), false);
    page.fire('mine_calendar', { value: '2026-01-05' });
    assert.match(page.state.mine_query, /^mode=live_queue\^sys_created_onON2026-01-05@/);
    page.fire('all_days');
    assert.equal(page.state.mine_query, `mode=live_queue${SEASON}^ORDERBYDESCscore`);
});

test('Stats: one filter for all charts, and a press on a bar opens its shifts', () => {
    const page = open('Ops Floor High scores', { props: { tab: 'stats' } });
    page.fire('stats_mode', { value: ['live_queue'] });
    page.fire('stats_days', { value: '2026-01-01' }, { end: 'VALUE_START_SET' });
    page.fire('stats_days', { value: '2026-01-31' }, { end: 'VALUE_END_SET' });
    const span = "sys_created_on>=javascript:gs.dateGenerate('2026-01-01','start')^sys_created_on<=javascript:gs.dateGenerate('2026-01-31','end')";
    const query = `mode=live_queue^${span}`;
    const charts = page.nodes.filter((n) => n.propertyValues.dataSources);
    assert.equal(charts.length, 11);
    for (const chart of charts) {
        const [from] = page.read(chart.elementId, 'dataSources');
        const mode = chart.elementId.endsWith('_runbook') ? 'runbook' : 'live_queue';
        const byScore = page.read(chart.elementId, 'metrics')[0].aggregateFunction !== 'COUNT';
        assert.ok(from.filterQuery.endsWith(`mode=${mode}^${span}${byScore ? SEASON : ''}`), `${chart.elementId}: only the charts of points keep to one season`);
        assert.equal(from.filterQuery.startsWith('player'), chart.elementId.startsWith('my_'));
        assert.equal(page.shows(`${chart.elementId}_box`), mode === 'live_queue', 'only the charts of the chosen mode');
        const [metric] = page.read(chart.elementId, 'metrics');
        assert.equal(metric.dataSource, from.id);
        assert.equal(metric.numberFormat.decimalPrecision, 0);
        if (metric.aggregateFunction !== 'COUNT') assert.match(chart.elementId, /_(runbook|live_queue)$/, 'a score chart never mixes the modes');
        assert.match(chart.styles.default.height, /^\d+px$/, 'a chart with no height draws nothing');
    }
    const list = () => { assert.equal(page.state.tab, 'scores'); page.state.tab = 'stats'; return page.state.list_query; };
    const DAY = "sys_created_onON2026-01-05@javascript:gs.dateGenerate('2026-01-05','start')@javascript:gs.dateGenerate('2026-01-05','end')";
    page.fire('shifts_by_mode', { params: { query } });
    assert.equal(list(), `${query}${SEASON}`, 'the mode and the days of the tab');
    assert.deepEqual(page.state.pills.map((p) => p.pillText), ['Live Queue', 'From 2026-01-01', 'To 2026-01-31']);
    page.fire('shifts_by_day', { params: { query: `${query}^${DAY}` } });
    assert.equal(list(), `mode=live_queue^${DAY}${SEASON}`, 'one day');
    page.fire('shifts_by_day', { params: { query: `${query}^sys_created_on>=javascript:gs.dateGenerate('2026-01-05','00:00:00')^sys_created_on<=x` } });
    assert.equal(list(), `mode=live_queue^${DAY}${SEASON}`, 'another way to write one day');
    page.fire('my_live_queue', { params: { query: `${page.state.stats_queries.my_live_queue}^${DAY}` } });
    assert.match(list(), /^mode=live_queue\^playerDYNAMIC\w+\^sys_created_onON2026-01-05@/);
    page.fire('shifts_by_pace', { params: { query: `${query}^pace=relaxed` } });
    assert.equal(list(), `${query.replace('live_queue', 'live_queue^pace=relaxed')}${SEASON}`);
    page.fire('used_filters', { pillValue: 'from' });
    page.fire('used_filters', { pillValue: 'to' });
    assert.equal(page.state.list_query, `mode=live_queue^pace=relaxed${SEASON}`);
    page.fire('week_chart', { type: 'x', payload: {} });
    assert.match(list(), /^sys_created_onONThis week@/);
});

test('High scores: the search field opens the search page of the game', () => {
    const page = open('Ops Floor High scores');
    const shell = readFileSync(new URL('../../src/native/pages/shell.mjs', import.meta.url), 'utf8');
    const target = (word) => ({ route: 'search', fields: { globalSearchViewConfigId: SEARCH_VIEW }, params: { searchTerm: word } });
    page.fire('find_button');
    page.tick();
    assert.equal(page.seen.shell.length, 0, 'an empty field opens nothing');
    assert.equal(page.seen.focus.at(-1), 'find_field');
    page.fire('find_button');
    page.fire('find_field', { fieldValue: 'OFS0001002' }, { end: '#INPUT' });
    page.tick();
    assert.deepEqual(page.seen.shell, [target('OFS0001002')], 'the word came a moment after the press');
    page.fire('find_button');
    assert.equal(page.seen.shell.length, 1, 'the page still holds the word of the last search');
    page.fire('find_field', { fieldValue: 'OFS0001003' }, { end: '#INPUT' });
    page.tick();
    assert.deepEqual(page.seen.shell.slice(1), [target('OFS0001003')], 'only the new word is searched');
    page.fire('find_field', { fieldValue: '' }, { end: '#INPUT' });
    page.fire('find_field', { fieldValue: ' OFS0001001 ' }, { end: '#INPUT' });
    page.fire('find_button');
    page.tick();
    assert.deepEqual(page.seen.shell.at(-1), target('OFS0001001'));
    page.fire('find_field', { fieldValue: ' ' }, { end: '#ENTER_KEYDOWN' });
    page.tick();
    assert.deepEqual(page.seen.shell.at(-1), target('OFS0001001'), 'Enter in an empty field opens nothing');
    page.fire('find_field', { fieldValue: 'Friday night' }, { end: '#ENTER_KEYDOWN' });
    assert.deepEqual(page.seen.shell.at(-1), target('Friday night'), 'Enter does not wait for the state');
    assert.ok(shell.includes(`const SEARCH_VIEW = '${SEARCH_VIEW}'`), 'the same search view as in the header');
});

// ---- the rules in words ----

test('the rules of the season stand in the Lobby, the guide and the help', () => {
    const text = JSON.stringify(RULES);
    for (const words of ['3, 3, 4, 4, 5 and 5 steps', 'Longer runbooks pay more', 'The last change counts double', 'for 2 seconds', '10 tickets', '25, 45 and 75', 'A miss costs one level',
        'It is DNS', 'Patch night', 'Monday', 'VIP', 'The last hour pays double', 'Rollback drill', 'Copy and paste', 'Not documented', 'Emergency change', 'Two of the changes 2 to 5',
        'hour 2 or 3 is busy']) assert.ok(text.includes(words), words);
    assert.doesNotMatch(text + JSON.stringify(ACCESS), /block|dot\b|3 seconds/);
});

// ---- How to play ----

test('How to play: the three ways to pick a service show the same words', () => {
    const page = open('Ops Floor How to play', { props: { tab: 'keys' } });
    assert.equal(page.read('guide_tabs', 'selectedTabIndex'), 2);
    assert.deepEqual([page.shows('service_none'), page.shows('service_about')], [true, false]);
    page.fire('service_tree', { item: { id: 'front', label: 'What people use' } });
    assert.equal(page.state.has_word, false);
    page.fire('service_find', { name: 'service', value: 'dns', item: { id: 'dns' } });
    assert.equal(page.read('service_name', 'label'), 'DNS');
    assert.equal(page.read('service_needs', 'text'), 'It needs: Network.');
    assert.deepEqual([page.shows('service_none'), page.shows('service_about')], [false, true]);
    page.fire('service_tree', { item: { id: 'power' } });
    assert.match(page.read('service_needs', 'text'), /nothing else/);
    page.fire('service_map', { node: { id: 'payroll' }, edge: null });
    assert.equal(page.state.word, 'payroll');
    page.fire('service_map', { node: null, edge: { id: 'power_network' } });
    assert.equal(page.state.word, 'payroll');
});

test('How to play: a phone has no map of the services, and no word about one', () => {
    const at = (width) => { const page = open('Ops Floor How to play', { width }); return [page.shows('services_map_part'), page.read('service_none', 'text')]; };
    assert.deepEqual(at(1280), [true, 'Pick a service in the list, the tree or the map.']);
    assert.deepEqual(at(641), at(1280));
    assert.deepEqual(at(640), [false, 'Pick a service in the list or the tree.']);
    const { required_translations: texts } = pageOf('Ops Floor How to play').fields;
    assert.ok(texts.some(({ message }) => message === 'Pick a service in the list or the tree.'), 'both texts can be translated');
});

test('How to play: each service has its words, and nothing needs itself', () => {
    const codes = Object.keys(ABOUT);
    assert.equal(codes.length, 12);
    for (const code of codes) {
        assert.ok(JOB[code] && NEEDS[code]);
        const reach = new Set();
        const go = (one) => NEEDS[one].forEach((next) => { assert.ok(codes.includes(next)); if (!reach.has(next)) { reach.add(next); go(next); } });
        go(code);
        assert.ok(!reach.has(code), `${code} needs itself`);
    }
});

/** Opens the lesson. `press` names a service, `lit` gives the services of the board that are not empty. */
function lessonPage() {
    const page = open('Ops Floor How to play');
    const NAMES = page.state.lesson.squares.map((one) => one.text.split('\n')[0]);
    return Object.assign(page, {
        press: (name) => { page.fire('lesson_square', {}, { item: { square: NAMES.indexOf(name) } }); page.tick(); },
        // A player who reads the words first. A press at once is for the words before.
        slow: () => { page.state.lesson = { ...page.state.lesson, since: 0 }; },
        go: () => { page.slow(); page.fire('lesson_go'); page.tick(); },
        other: () => { page.slow(); page.fire('lesson_other'); page.tick(); },
        title: () => page.read('lesson_heading', 'label'),
        words: () => page.read('lesson_text', 'text'),
        marked: () => page.state.lesson.squares.filter((one) => one.text.includes('\n')).map((one) => one.text.replace('\n', ' ')),
        buttons: () => ['lesson_go', 'lesson_other'].map((id) => (page.shows(id) ? page.read(id, 'label') : '')),
    });
}

test('How to play: the first words of the lesson are those of its script, and the board stands there at once', () => {
    const page = lessonPage();
    assert.equal(page.state.lesson.squares.length, 12);
    const before = [page.title(), page.words(), page.buttons()];
    assert.deepEqual(before[2], ['Show me', '']);
    page.fire('lesson_mode', { value: ['live_queue'] });
    page.tick();
    assert.match(page.title(), /^Live Queue/);
    page.fire('lesson_mode', { value: ['runbook'] });
    page.tick();
    assert.deepEqual([page.title(), page.words(), page.buttons()], before);
});

test('How to play: the lesson of Runbook, with a miss, with the longer change, and on to the game', () => {
    const page = lessonPage();
    page.press('DNS'); // before the start a press does nothing
    assert.equal(page.state.lesson.at, 'start');
    page.go();
    assert.equal(page.title(), 'Your turn');
    assert.deepEqual(page.seen.said.filter((one) => ['Network', 'DNS', 'Email', 'Power'].includes(one)), ['Network', 'DNS', 'Email']);
    page.press('Network');
    page.press('Power');
    assert.equal(page.words(), 'Not that one. The next one is DNS. Here you can go on. In a real game, a wrong press fails the round.');
    assert.deepEqual(page.marked(), ['DNS THIS ONE']);
    page.press('DNS');
    assert.deepEqual([page.words(), page.marked()], ['Right. 1 to go.', []]);
    page.press('Email');
    assert.deepEqual(page.buttons(), ['Keep 30', 'Try for 110']);
    assert.equal(page.seen.focus.at(-1), 'lesson_go');
    page.other();
    for (const name of ['Network', 'DNS', 'Email', 'Power']) page.press(name);
    assert.match(page.words(), /^You kept 110 points in place of 30\./);
    assert.deepEqual(page.buttons(), ['Play Runbook', 'Learn Live Queue']);
    assert.equal(page.shows('lesson_note'), false, 'the real game has a clock');
    assert.equal(page.seen.shell.length, 0);
    page.go();
    const { route, fields, params } = page.seen.shell.at(-1);
    assert.deepEqual([route, fields, params.pace, /^\d{13}$/.test(params.go)], ['shift', { mode: 'runbook' }, 'standard', true]);
    page.other();
    assert.match(page.title(), /^Live Queue/);
    // The short way.
    const short = lessonPage();
    short.go();
    for (const name of ['Network', 'DNS', 'Email']) short.press(name);
    short.go();
    assert.match(short.words(), /^You kept 30 points\. A real game has 6 rounds/);
});

test('How to play: the lesson of Live Queue has all four kinds of tickets, and HOLD stays alone', () => {
    const page = lessonPage();
    page.fire('lesson_mode', { value: ['live_queue'] });
    page.tick();
    page.go();
    assert.deepEqual(page.marked(), ['Email INCIDENT']);
    page.press('Power');
    assert.deepEqual([page.words(), page.marked()], ['No ticket there. Press the INCIDENT.', ['Email INCIDENT']]);
    page.press('Email');
    assert.deepEqual(page.marked(), ['Payroll MAJOR']);
    for (let i = 0; i < 3; i += 1) { assert.equal(page.state.lesson.left, 3 - i); page.press('Payroll'); }
    assert.deepEqual(page.marked(), ['Website INCIDENT', 'Web Server HOLD']);
    page.press('Web Server');
    assert.match(page.words(), /^That was HOLD/);
    page.press('Website');
    assert.deepEqual(page.marked(), ['Database PROBLEM']);
    for (let i = 0; i < 5; i += 1) page.press('Database');
    assert.deepEqual(page.buttons(), ['Play Live Queue', 'Learn Runbook']);
    page.go();
    assert.deepEqual(page.seen.shell.at(-1).fields, { mode: 'live_queue' });
});

test('How to play: Start again ends the watching, and the lesson follows the settings of the player', () => {
    const page = lessonPage();
    page.fire('lesson_go');
    assert.deepEqual(page.buttons(), ['', 'Start again']);
    page.slow();
    page.fire('lesson_other'); // the timers of the watching are still on their way
    page.tick();
    assert.deepEqual([page.state.lesson.at, page.buttons()], ['start', ['Show me', '']]);
    page.answer('preferences', { result: { preferences: [{ name: 'x_906694_opsfloor.settings', value: '{"muted":true,"lit":"blue"}' }] } });
    page.answer('motion', { result: { preferences: [] } });
    assert.deepEqual(page.state.look, { muted: true, lit: 'blue', calm: false });
    page.go();
    assert.deepEqual(page.state.lesson.tone, [], 'no sound for a player who turned it off');
    page.answer('preferences', { result: { preferences: [{ value: 'not json' }] } });
    assert.equal(page.state.look.lit, 'column');
});

test('How to play: the second press of a double click does nothing', () => {
    const page = lessonPage();
    page.slow();
    page.fire('lesson_go');
    page.fire('lesson_other'); // Start again stands now where Show me was
    page.tick();
    assert.equal(page.state.lesson.at, 'turn');
    for (const name of ['Network', 'DNS', 'Email']) page.press(name);
    page.slow();
    page.fire('lesson_go');
    page.fire('lesson_go'); // Keep 30 is Play Runbook now
    page.tick();
    assert.deepEqual([page.state.lesson.at, page.seen.shell.length], ['over', 0]);
    page.go();
    assert.equal(page.seen.shell.at(-1).route, 'shift');
});

test('How to play: a finished lesson is saved, and starts from the front at the next visit, with the settings of now', () => {
    const page = lessonPage();
    page.go();
    for (const name of ['Network', 'DNS', 'Email']) page.press(name);
    const saves = () => page.seen.calls.filter(([key]) => key === 'save_lesson').map(([, value]) => value);
    assert.deepEqual(saves(), []);
    page.go();
    assert.deepEqual(saves(), [{ name: 'x_906694_opsfloor.lesson', value: 'done' }]);
    page.seen.calls.length = 0;
    const visit = (isActive) => { page.change({ screen: { isActive } }); page.tick(); };
    visit(true); // a press of the player on the page
    assert.deepEqual([page.state.lesson.at, page.seen.calls], ['over', []]);
    visit(false);
    visit(true);
    assert.deepEqual([page.state.lesson.at, page.buttons(), page.seen.calls.map(([key]) => key)], ['start', ['Show me', ''], ['preferences', 'motion']]);
    // In the middle of the lesson the player goes on.
    page.go();
    visit(false);
    visit(true);
    assert.equal(page.state.lesson.at, 'turn');
});

test('How to play: a good press takes the words about a miss away', () => {
    const page = lessonPage();
    page.fire('lesson_mode', { value: ['live_queue'] });
    page.tick();
    page.go();
    page.press('Email');
    page.press('Power');
    assert.match(page.words(), /^No ticket there/);
    page.press('Payroll');
    assert.equal(page.words(), 'The dots show how many presses are left.');
});

test('How to play: the numbers and the words of the lesson are those of the game', () => {
    const code = readFileSync(new URL('../../src/native/scripts/page-guide/lesson.js', import.meta.url), 'utf8');
    const presses = [...code.matchAll(/kind: '(\w+)', on: '\w+', presses: (\d)/g)].map(([, kind, n]) => [kind, n]);
    assert.equal(presses.length, 4);
    for (const [kind, n] of presses) assert.ok(TICKETS.find((t) => t.id === kind).presses.startsWith(`${n} press`), kind);
    assert.match(ONE_CHANGE[1].text, /30 points/);
    assert.match(ONE_CHANGE[2].text, /80 more/);
});

test('How to play: the sound check plays one tone after the other', () => {
    const page = open('Ops Floor How to play');
    assert.deepEqual(page.read('tone_player', 'sources'), []);
    const heard = [];
    for (let i = 0; i < 13; i += 1) {
        page.fire('sound_play');
        assert.match(page.state.tone[0], /^data:audio\/wav;base64,/);
        heard.push(page.state.tone[0]);
        page.fire('tone_player');
    }
    assert.equal(new Set(heard.slice(0, 12)).size, 12);
    assert.match(page.state.sound_note, /The tone started: Website/);
});

test('The guide pages: the stepper, the example and the word help', () => {
    const own = pageOf('Ops Floor Guide Runbook').fields;
    assert.equal(own.internal_event_mappings.MACROPONENT_READY, undefined);
    own.internal_event_mappings.MACROPONENT_READY = [];
    pageOf('Ops Floor Guide Live Queue').fields.internal_event_mappings.MACROPONENT_READY = [];
    const page = open('Ops Floor Guide Runbook');
    assert.deepEqual([page.shows('step_watch'), page.shows('step_choose')], [true, false]);
    // The example is in the page all the time. The part Collapse opens it, and keeps it from a screen reader while it is shut.
    const example = () => [page.read('example', 'expanded'), page.read('example', 'ariaHidden')];
    assert.deepEqual(example(), [false, 'true']);
    page.fire('change_steps', { value: 'choose', item: {} });
    assert.deepEqual([page.shows('step_watch'), page.shows('step_choose')], [false, true]);
    page.fire('clear_answer', { button: 'THUMBS_DOWN', isSelected: true });
    assert.deepEqual(example(), [true, 'false']);
    assert.deepEqual(page.node('example').overrides.composition.map((n) => n.elementId), ['example_part']);
    page.fire('clear_answer', { button: 'THUMBS_UP', isSelected: true });
    assert.deepEqual(example(), [false, 'true']);
    const queue = open('Ops Floor Guide Live Queue');
    queue.fire('budget_help');
    assert.equal(queue.seen.popovers[0].popoverElementId, "[component-id$='budget_word']");
});

test('Top three: the mode comes from the page that shows it', () => {
    const page = open('Ops Floor Top three', { props: { mode: 'live_queue', pace: 'relaxed' } });
    assert.equal(page.state.list_query, `mode=live_queue^pace=relaxed${SEASON}`);
    page.answer('high_scores', { results: [SCORE('a'), SCORE('b', { score: 12 })] });
    assert.deepEqual(page.state.rows, [{ place: '1.', player: 'Player One', score: '1,491' }, { place: '2.', player: 'Player One', score: '12' }]);
    page.answer('high_scores', { results: [] });
    assert.equal(page.shows('top_empty'), true);
    assert.equal(page.read('top_empty', 'text'), 'New season. Be the first.');
    assert.equal(page.read('top_face', 'userName', { player: 'Player One' }), 'Player One');
    assert.equal(open('Ops Floor Top three', { props: { mode: 'x^y' } }).state.list_query, `mode=runbook^pace=standard${SEASON}`);
    const { list_query: first } = Object.fromEntries(pageOf('Ops Floor Top three').fields.state_properties.map((x) => [x.name, x.initialValue.value]));
    assert.equal(first, `mode=runbook^pace=standard${SEASON}`, 'the first read, before the script, asks for the same');
});

test('The help shows the rules of the mode, or of both', () => {
    for (const name of ['Ops Floor Help Rules', 'Ops Floor Help Keys']) pageOf(name).fields.internal_event_mappings.MACROPONENT_READY = [];
    const shown = (props) => { const page = open('Ops Floor Help Rules', { props }); return [page.shows('help_runbook'), page.shows('help_live_queue')]; };
    assert.deepEqual([shown({ mode: 'runbook' }), shown({ mode: 'live_queue' }), shown({})], [[true, false], [false, true], [true, true]]);
});

test('the scripts asked for no name that the page runtime does not have', () => assert.deepEqual(strangeNames(), []));

// ---- the shift of the day ----

const NOBODY = { standard: { played: 0, top: [] }, relaxed: { played: 0, top: [] } };
/** An answer in the shape of dailyCore() in src/server/daily-core.ts. */
const daily = (more = {}) => ({ output: { result: { day: '2026-12-17', next_in_ms: 5 * 3600000, mode: 'runbook', name: 'It Was DNS', line: 'It is always DNS.', plan: 'daily-2026-12-17',
    next: { name: 'The Temporary Fix', mode: 'live_queue' }, boards: NOBODY, names: [], mine: { state: 'none' }, streak: 0, days_played: 0, my_days: [], ...more } } });
const TOP = [{ place: 1, player: 'A', points: 2400 }, { place: 2, player: 'B', points: 900 }, { place: 2, player: 'C', points: 900 }];

for (const name of ['Ops Floor Lobby', 'Ops Floor Lobby lead']) {
    test(`${name}: the shift of the day starts with one press, for the pace of the choice`, () => {
        const page = open(name);
        assert.equal(page.shows('daily_part'), false, 'nothing shows before the answer');
        page.answer('daily', daily());
        page.answer('my_numbers', { output: { result: { shifts: 7, modes: {} } } });
        assert.equal(page.shows('daily_part'), true);
        assert.deepEqual([page.read('daily_name', 'label'), page.read('play_daily', 'label')], ['It Was DNS', 'Play the shift of the day']);
        assert.equal(page.read('daily_played', 'text'), 'Nobody has a score yet. You can be the first.');
        assert.equal(page.read('daily_next', 'text'), 'Next: The Temporary Fix, Live Queue. It opens at midnight, Denver time.');
        assert.deepEqual(['play_daily', 'ask_end_daily', 'daily_streak', 'daily_standard'].map((id) => page.shows(id)), [true, false, false, false]);
        page.fire('pace_choice', { value: 'relaxed' });
        page.fire('play_daily');
        const { route, fields, params } = page.seen.shell.at(-1);
        assert.deepEqual([route, fields, params.pace, params.plan], ['shift', { mode: 'runbook' }, 'relaxed', 'daily-2026-12-17']);
        assert.match(params.go, /^\d{13}$/);
    });
}

test('Lobby: after the ranked try the card shows the own place, the three best and practice', () => {
    const page = open('Ops Floor Lobby');
    page.answer('daily', daily({ boards: { ...NOBODY, standard: { played: 8, top: TOP } }, names: [...'ABCDEFGH'], streak: 4, days_played: 9,
        mine: { state: 'saved', pace: 'standard', points: 1, place: 8, of: 8 } }));
    assert.equal(page.read('daily_own', 'text'), 'You have 1 point: place 8 of 8, Standard. Practice is open.');
    assert.equal(page.read('daily_played', 'text'), 'Played today: A, B, C, D, E, F and 2 more.');
    assert.deepEqual(page.state.daily.standard.map((r) => [r.who, r.points]), [['1. A', '2,400'], ['2. B', '900'], ['2. C', '900']]);
    assert.deepEqual([page.shows('daily_standard'), page.shows('daily_relaxed')], [true, false]);
    assert.equal(page.read('play_daily', 'label'), 'Practice this board');
    assert.match(page.read('daily_streak', 'text'), /^4 shifts of the day in a row/);
});

test('Lobby: the calendar with the tick stands on the card only while the ranked try of today is saved', () => {
    const pictures = (mine, preferences) => {
        const page = open('Ops Floor Lobby');
        page.answer('daily', daily({ mine }));
        assert.deepEqual(page.state.cheer, [], 'it waits for the switch against motion');
        page.answer('motion', { result: { preferences } });
        return page;
    };
    const saved = { state: 'saved', pace: 'standard', points: 1, place: 1, of: 1 };
    const page = pictures(saved, []);
    assert.deepEqual(page.state.cheer, [{ name: 'daily' }]);
    const { cheer } = page.state;
    page.answer('daily', daily({ mine: saved }));
    assert.equal(page.state.cheer, cheer, 'a new read does not play it again');
    page.answer('daily', daily());
    assert.deepEqual(page.state.cheer, [], 'a new day');
    assert.deepEqual(pictures(saved, [{ name: 'glide.polaris.animation_disabled', value: 'true' }]).state.cheer, []);
    for (const state of ['none', 'ended']) assert.deepEqual(pictures({ state }, []).state.cheer, []);
});

test('Lobby: an open ranked try can be ended after a question, and no word blames', () => {
    const page = open('Ops Floor Lobby');
    page.answer('daily', daily({ mine: { state: 'open', pace: 'standard', started: '9:14 AM' }, days_played: 1 }));
    assert.deepEqual([page.shows('play_daily'), page.shows('ask_end_daily')], [false, true]);
    assert.match(page.read('daily_own', 'text'), /9:14 AM, Denver time/);
    page.fire('ask_end_daily');
    assert.equal(page.seen.windows.at(-1).modalId, "[component-id$='end_daily']");
    page.fire('end_daily', {}, { end: 'CONFIRM_CLICKED' });
    assert.deepEqual(page.seen.calls.at(-1), ['daily_note', { run_id: 'daily-2026-12-17', note: 'left', round: 0 }]);
    page.answer('daily_note', {}, { event: 'DATA_OP_SUCCEEDED' });
    assert.deepEqual(page.seen.calls.at(-1), ['daily', 'REFRESH']);
    for (const state of ['none', 'ended']) {
        page.answer('daily', daily({ mine: { state } }));
        assert.doesNotMatch(JSON.stringify(page.state.daily), /lost|missed|fail|broke/i);
    }
});

test('Lobby: the question is about the try on the card, also when a new day begins while it is open', () => {
    const page = open('Ops Floor Lobby');
    page.answer('daily', daily({ mine: { state: 'open', pace: 'standard', started: '11:55 PM' } }));
    page.fire('ask_end_daily');
    page.answer('daily', daily({ day: '2026-12-18', plan: 'daily-2026-12-18', mode: 'live_queue', mine: { state: 'open', pace: 'standard', started: '12:01 AM' } }));
    page.fire('end_daily', {}, { end: 'CONFIRM_CLICKED' });
    assert.equal(page.seen.calls.at(-1)[1].run_id, 'daily-2026-12-17');
});

test('Lobby: with no saved score, the words fit the own try', () => {
    const page = open('Ops Floor Lobby');
    const days = (is_open) => [{ day: '2026-12-17', name: 'It Was DNS', mode: 'runbook', pace: 'standard', points: null, is_open, score: '' }];
    page.answer('daily', daily({ mine: { state: 'open', pace: 'standard', started: '9:14 AM' }, my_days: days(true) }));
    assert.equal(page.read('daily_played', 'text'), 'Nobody has a score yet. You can be the first.');
    assert.equal(page.state.daily.days[0].points, 'Still open');
    page.answer('daily', daily({ mine: { state: 'ended', pace: 'standard', started: '9:14 AM' }, my_days: days(false) }));
    assert.equal(page.read('daily_played', 'text'), 'Nobody has a score yet.');
    assert.equal(page.state.daily.days[0].points, 'Played, no score');
});

test('Lobby: a score of anybody reads the card again, and an answer that is no answer changes nothing', () => {
    const page = open('Ops Floor Lobby');
    page.answer('daily_watcher', {}, { event: 'MESSAGE_RECEIVED' });
    assert.deepEqual(page.seen.calls.at(-1), ['daily', 'REFRESH']);
    for (const output of [undefined, {}, { result: { error: { code: 'read_failed' } } }]) {
        page.answer('daily', { output });
        assert.equal(page.state.daily.is_known, false);
    }
});

test('High scores: the tab of the shift of the day has the board of today and the own days', () => {
    const page = open('Ops Floor High scores', { props: { tab: 'today' } });
    assert.equal(page.read('score_tabs', 'selectedTab'), 'today');
    page.answer('daily', daily());
    assert.deepEqual([page.shows('days_none'), page.shows('daily_part')], [true, true]);
    page.answer('daily', daily({ my_days: [{ day: '2026-12-17', name: 'It Was DNS', mode: 'runbook', pace: 'standard', points: 850, score: 'f'.repeat(32) },
        { day: '2026-12-16', name: 'Change Board Bingo', mode: 'live_queue', pace: 'relaxed', points: null, score: '' }] }));
    const [first, second] = page.state.daily.days;
    assert.deepEqual([first.what, first.how, first.points], ['2026-12-17, It Was DNS', 'Runbook, Standard', '850 points']);
    assert.deepEqual([second.points, page.shows('days_open', first), page.shows('days_open', second), page.shows('days_none')], ['Played, no score', true, false, false]);
    page.fire('days_open', {}, { item: first });
    assert.deepEqual(page.seen.shell.at(-1).fields, { table: 'x_906694_opsfloor_score', sysId: 'f'.repeat(32) });
});

test('Lobby: a second answer from before the save does not take an early setting back', () => {
    const OLD = { muted: false, say_steps: false, skip_notice: true, lit: 'blue', knows_runbook: true, knows_live_queue: true };
    const answer = { result: { preferences: [{ name: 'x_906694_opsfloor.settings', value: JSON.stringify(OLD) }] } };
    const page = open('Ops Floor Lobby', { props: { screen: { isActive: true } } });
    page.fire('sound_toggle', { value: false });
    for (const isActive of [false, true]) page.change({ screen: { isActive } });
    for (let i = 0; i < 2; i += 1) {
        page.answer('preferences', answer);
        assert.deepEqual(page.state.settings, { ...OLD, muted: true }, `answer ${i + 1}`);
    }
});

test('the bodies of our tabs keep their space, and the words of a filter fit on its buttons', async () => {
    const { group, tab, tabs } = await import('../../src/native/player-parts.js');
    const set = tabs('t', 'T', [tab('a', 'A', 'star-outline', []), tab('b', 'B', 'star-outline', [])]);
    for (const body of set.overrides.composition) assert.deepEqual(body.styles.default, { display: 'block', padding: '16px 0' });
    // Seen live: `Live Queue` needs 81 pixels, and a button keeps 34 for its own edges.
    assert.ok(parseInt(group('g', 'G', [1, 2, 3], []).styles.default.width, 10) / 3 >= 81 + 34);
});
