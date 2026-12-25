// Plays the Shift page through its own rows: press a button of the page JSON, run the handler that it names, run the script,
// send the event on, load the sub-page, and look at what the bindings then show. The runtime here is a stand-in with a virtual
// clock, and the server is a stand-in too. So this proves our rows and our code, not the platform.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { ids, part } from '../../src/native/kit.mjs';
import { records as shiftRows } from '../../src/native/pages/page-shift.mjs';
import { records as subRows } from '../../src/native/pages/sub-shift.mjs';
import { records as collections } from '../../src/native/pages/collections.mjs';
import { SEASON } from '../../src/native/player-parts.js';
import { shiftOf } from '../../src/native/shift-page.js';
import { ENGINE_VERSION } from '../../src/client/game/engine/config.js';
import { GRADES, GRADE_AT, gradeOf } from '../../src/client/game/goals.js';
import { checkFacts } from '../../src/server/run-facts.js';
import { checkResult } from '../../src/server/score-rules.js';
import { SCOPE, importsFor, include, rows as includeRows, strangeNames } from './page.mjs';

const RECORDS = [...shiftRows, ...subRows];
const of = (table) => RECORDS.filter((r) => r.table === table);
const INCLUDES = [...includeRows(), ...of('sys_ux_client_script_include').map((r) => ({ sys_id: r.sys_id, ...r.fields }))]
    .filter((row, i, all) => all.findIndex((other) => other.sys_id === row.sys_id) === i);
const EVENT_NAMES = new Map(of('sys_ux_event').map((r) => [r.sys_id, r.fields.event_name]));
const SEED = 20261224;

/** Every node of a page, also inside other nodes. */
const nodesOf = (list) => list.flatMap((n) => [n, ...nodesOf(n.overrides?.composition ?? [])]);

/** Picks the screen of a route as the shell does: by its condition, the lowest order first. */
function screenFor(route, parent, fields) {
    const found = of('sys_ux_app_route').find((r) => r.fields.route_type === route && (!parent || r.fields.parent_macroponent === parent));
    if (!found) return null;
    const fits = ({ screen_condition: condition }) => !condition || condition.split('=')[1] === fields[condition.split('=')[0]];
    return of('sys_ux_screen').filter((r) => r.fields.screen_type === found.fields.screen_type && fits(r.fields) && (!parent || r.fields.parent_macroponent === parent))
        .sort((a, b) => a.fields.order - b.fields.order)[0];
}

/** Opens a page and gives the things that a player can do. `server` answers the brokers. */
function open(route, fields = {}, params = {}, server = {}) {
    let now = 1_766_000_000_000;
    let order = 0;
    const jobs = [];
    const seen = { calls: [], shell: [], focus: [], missed: [], aria: [], notices: [], dirty: [], tabs: [], windows: [], rules: [] };
    const after = (ms, fn) => { order += 1; jobs.push({ id: order, when: now + ms, fn }); return order; };
    const timing = { setTimeout: (fn, ms) => after(Math.max(0, ms), fn),
        clearTimeout: (id) => { const i = jobs.findIndex((job) => job.id === id); if (i >= 0) jobs.splice(i, 1); } };

    function mount(screen, props, parent) {
        const row = of('sys_ux_macroponent').find((r) => r.sys_id === screen.fields.macroponent);
        const { fields: page } = row;
        const state = Object.fromEntries(page.state_properties.map((s) => [s.name, structuredClone(s.initialValue.value)]));
        const all = nodesOf(page.composition);
        const me = { name: page.name, state, props, areas: {}, window: null };

        const value = (v, scope = {}) => {
            const at = (from, address) => address.reduce((x, key) => x?.[key], from);
            switch (v?.type) {
                case 'JSON_LITERAL': return v.value;
                case 'TRANSLATION_LITERAL': return v.value.message;
                case 'STATE_BINDING': assert.ok(v.binding.address[0] in state, `no state ${v.binding.address[0]}`); return at(state, v.binding.address);
                case 'CONTEXT_BINDING': return at(props, v.binding.address);
                case 'EVENT_PAYLOAD_BINDING': return at(scope.payload, v.binding.address);
                case 'REPEATER_ITEM_BINDING': return at(scope.item, v.binding.address);
                case 'MAP_CONTAINER': return Object.fromEntries(Object.entries(v.container).map(([k, x]) => [k, value(x, scope)]));
                case 'LIST_CONTAINER': return v.container.map((x) => value(x, scope));
                case 'UNARY': return !value(v.operation.operand, scope);
                case 'BINARY': {
                    const [a, b] = [value(v.operation.left, scope), value(v.operation.right, scope)];
                    return { EQUAL: () => a === b, OR: () => Boolean(a || b) }[v.operation.operator]();
                }
                case 'CLIENT_TRANSFORM': {
                    const parts = value(v.transform.operands, scope);
                    return { IF: () => (parts[0] ? parts[1] : parts[2]), CONCAT: () => parts.join('') }[v.transform.operator]();
                }
                default: throw new Error(`no such value: ${JSON.stringify(v)}`);
            }
        };

        /** An event for the page: one of the platform, one of our own, or a relay. */
        function send(name, payload) {
            const bare = name.replace(/^[a-z_0-9]+\./, '');
            if (bare === 'MACROPONENT_STATE_UPDATE_REQUESTED') { state[payload.propName] = payload.value; return; }
            if (bare === 'MACROPONENT_VIEWPORT_LOAD_REQUESTED') { load(payload); return; }
            if (bare === 'MODAL_SELECTED') { moveWindow(payload); return; }
            if (bare === 'NAV_ITEM_SELECTED') { seen.shell.push(payload); return; }
            if (bare === 'SEISMIC_ARIA_LIVE_REGION_UPDATE_REQUESTED') { seen.aria.push(payload); return; }
            if (bare.startsWith('NOW_UXF_PAGE#')) { seen.notices.push([bare.split('#')[1], payload]); return; }
            if (/_RELAY_[0-9a-f]{32}$/.test(bare)) {
                assert.ok(bare.endsWith(row.sys_id), 'the relay has the id of its own page');
                assert.ok((page.dispatched_events ?? '').split(',').some((id) => EVENT_NAMES.get(id) === bare), `${bare} is not dispatched`);
                const mapping = screen.fields.event_mappings.find((m) => m.sourceEventApiName === `${SCOPE}.${bare}`);
                assert.ok(mapping, `the screen has no mapping for ${bare}`);
                for (const { event } of mapping.targets) (event.apiName.startsWith(`${SCOPE}.`) ? parent : { send }).send(event.apiName, value(event.payload, { payload }));
                return;
            }
            assert.ok((page.handled_events ?? '').split(',').some((id) => EVENT_NAMES.get(id) === bare), `${page.name} does not handle ${bare}`);
            handle(page.internal_event_mappings[`${SCOPE}.${bare}`], { name: `${SCOPE}.${bare}`, payload });
        }

        /** A window opens at once. It tells the page that it is closed after its animation of a second. */
        function moveWindow({ modalId, showModal, ...rest }) {
            const [, elementId] = /^\[component-id\$='(\w+)'\]$/.exec(modalId);
            assert.equal(node(elementId).definition.id, part('Custom modal'));
            assert.ok(!page.layout.default.items.some((i) => i.element_id === elementId), 'a window has no place in the layout');
            assert.equal(typeof showModal, 'boolean');
            assert.deepEqual(rest, { bare: true, displayOptions: null, headerLabel: 'Paused', preserveState: false,
                viewportElementId: null, viewportFields: null, viewportParams: null, viewportRoute: null });
            seen.windows.push(showModal);
            // As in the shell: a second request puts a second window over the first, and a close takes away one of them.
            if (!showModal && !me.depth) return;
            me.depth = Math.max(0, (me.depth ?? 0) + (showModal ? 1 : -1));
            me.window = me.depth ? elementId : null;
            after(showModal ? 30 : 1000, () => me.fire(elementId, showModal ? 'CANVAS_MODAL#OPENED' : 'CANVAS_MODAL#CLOSED'));
        }

        function load({ viewportElementId, route: to, fields: f, params: p }) {
            assert.ok(all.some((n) => n.elementId === viewportElementId && n.definition.type === 'MACROPONENT_VIEWPORT_HEADLESS'));
            const { extensionPoints: [place] = [] } = node(viewportElementId);
            if (place) { // a page of a collection
                const there = collections.find((r) => r.table === 'sys_ux_app_route' && r.fields.route_type === to && r.fields.extension_point === place.sysId);
                assert.ok(there, `the collection has no page ${to}`);
                for (const key of Object.keys(p)) assert.ok(there.fields.optional_parameters.split(',').includes(key));
                seen.rules.push([to, p, me.window]);
                return;
            }
            const next = screenFor(to, row.sys_id, f ?? {});
            assert.ok(next, `${page.name} has no sub-page ${to}`);
            const known = of('sys_ux_app_route').find((r) => r.fields.route_type === to && r.fields.parent_macroponent === row.sys_id).fields;
            assert.equal(known.parent_macroponent_composition_element_id, viewportElementId);
            for (const key of Object.keys(p ?? {})) assert.ok(known.optional_parameters.split(',').includes(key), `${to} does not declare ${key}`);
            if (me.areas[viewportElementId]) me.areas[viewportElementId].gone = true;
            me.areas[viewportElementId] = mount(next, { ...f, ...JSON.parse(JSON.stringify(p ?? {})) }, me);
            const done = page.internal_event_mappings.MACROPONENT_VIEWPORT_LOAD_COMPLETED;
            if (done) after(5, () => handle(done, { name: 'MACROPONENT_VIEWPORT_LOAD_COMPLETED', payload: { viewportElementId, route: to } }));
        }

        function handle(targets, event) {
            for (const target of targets) {
                if (target.conditional && !value(target.conditional, { payload: event.payload })) continue;
                if (target.type === 'CLIENT_SCRIPT') script(target.clientScript.sysId, event);
                else if (target.type === 'EVENT') send(target.event.apiName, value(target.event.payload, { payload: event.payload }));
                else throw new Error(target.type);
            }
        }

        /** A part that is hidden or gone cannot take the focus, and by its code a Heading or a text never can. */
        function focusOn(elementId) {
            const can = !me.gone && shows(elementId) && [part('Button'), part('Button stateful'), part('Split button'), part('Input URL')].includes(node(elementId).definition.id);
            (can ? seen.focus : seen.missed).push(elementId);
        }

        function script(id, event) {
            const { fields: code } = of('sys_ux_client_script').find((r) => r.sys_id === id);
            assert.equal(code.macroponent, row.sys_id);
            const globals = { Date: { now: () => now }, console: { error: (e) => { throw e; } } };
            const api = {
                state: Object.freeze({ ...state }), context: { props },
                setState: (name, update) => {
                    assert.ok(name in state, `no state ${name}`);
                    assert.equal(typeof update, 'function');
                    const write = () => { state[name] = update({ currentValue: state[name] }); };
                    if (server.lag) after(server.lag, write); else write();
                },
                emit: (name, payload) => send(name, payload),
                data: Object.fromEntries((page.data ?? []).map((d) => [d.elementId, {
                    execute(input) {
                        seen.calls.push([d.elementId, input]);
                        const [ms, name, output] = (server[d.elementId] ?? (() => [1e9]))(input, seen.calls.filter(([c]) => c === d.elementId).length);
                        const mapping = d.eventMappings.find((m) => m.sourceEventApiName === `sn_uxf.${name}`);
                        if (mapping) after(ms, () => handle(mapping.targets, { name: `sn_uxf.${name}`, elementId: d.elementId, payload: { data: { output } } }));
                    },
                    results: server.plan, result: got[d.elementId],
                    refresh() { read(d); },
                }])),
            };
            const helpers = { timing, focus: focusOn, screen: { updateStatus: (status) => {
                if ('isDirty' in status) seen.dirty.push(status.isDirty); else seen.tabs.push(status);
            } } };
            const run = new Function('Date', 'console', `"use strict"; return (${code.script});`)(globals.Date, globals.console);
            run({ api, event, helpers, imports: importsFor(code.includes ? code.includes.split(',') : [], globals, undefined, INCLUDES) });
        }

        // The two reads of user preferences: the settings of the game, and the switch against motion. No row is an empty list.
        const got = {};
        const read = (d) => after(server.readMs?.[d.elementId] ?? (d.elementId === 'motion' ? 60 : 50), () => {
            got[d.elementId] = server[d.elementId] ?? { preferences: [] };
            const heard = d.eventMappings.find((m) => m.sourceEventApiName === 'sn_uxf.DATA_FETCH_SUCCEEDED');
            handle(heard.targets, { name: 'sn_uxf.DATA_FETCH_SUCCEEDED', payload: {} });
        });
        const node = (elementId) => all.find((n) => n.elementId === elementId) ?? assert.fail(`${page.name} has no ${elementId}`);
        /** Is it on the screen? A hidden parent hides it too. */
        const shows = (elementId, list = page.composition) => list.some((n) => !(n.isHidden && value(n.isHidden))
            && !(n.definition.id === part('Custom modal') && me.window !== n.elementId)
            && (n.elementId === elementId || shows(elementId, n.overrides?.composition ?? [])));
        Object.assign(me, {
            send, shows, node,
            get: (elementId, key, scope) => value(node(elementId).propertyValues[key], scope),
            fire(elementId, event, payload = {}, item) {
                const mapping = node(elementId).eventMappings.find((m) => m.sourceEventApiName.endsWith(event)) ?? assert.fail(`${elementId} has no ${event}`);
                handle(mapping.targets, { name: mapping.sourceEventApiName, elementId, payload, context: item && { item: { value: item } } });
            },
            click(elementId) {
                assert.ok(shows(elementId), `${elementId} is not on the screen`);
                const by = { [part('Button')]: 'NOW_BUTTON#CLICKED', [part('Button stateful')]: 'NOW_BUTTON_STATEFUL#SELECTED_SET', [part('Split button')]: 'NOW_SPLIT_BUTTON#ACTION_CLICKED', [part('Card Base Container')]: 'NOW_CARD#CLICKED' };
                me.fire(elementId, by[node(elementId).definition.id]);
            },
            /** Esc, or the X of the window. */
            closeWindow() { const elementId = me.window; me.depth = Math.max(0, me.depth - 1); me.window = me.depth ? elementId : null; after(1000, () => me.fire(elementId, 'CANVAS_MODAL#CLOSED')); },
            /** Alt and a key. The platform sends an event with no element and nothing in it. */
            command(key) {
                const { sys_id } = of('sys_ux_keyboard_shortcut').find((r) => JSON.parse(r.fields.shortcut).mac.key === key);
                const targets = page.keyboard_shortcuts[sys_id];
                if (targets) handle(targets, { name: `PAGE_LEVEL_SHORTCUT_${sys_id}`, payload: {} });
                return Boolean(targets);
            },
            pressSquare(i) { me.fire('square', 'NOW_CARD#CLICKED', {}, value(node('board').repeatWith)[i]); },
            /** An event that a part of the shell sends to this page. */
            hear(event, payload) {
                const known = { 'NOW_UXF_PAGE#NOTIFICATION_ACTION_CLICKED': '6288f9404ccdc73d40f5d3b13100ffb5', 'NOW_UXF_PAGE#RECORD_LINK_CLICKED': 'b94818a0cc2cebbe41369181e4c8d6a6' };
                assert.ok(page.handled_events.split(',').includes(known[event]));
                handle(page.internal_event_mappings[`sn_uxf_page.${event}`], { name: event, payload });
            },
            change(name, next) {
                props[name] = next;
                handle(page.internal_event_mappings.MACROPONENT_PROPERTY_CHANGED, { name: 'MACROPONENT_PROPERTY_CHANGED', payload: { name, value: next } });
            },
        });
        handle(page.internal_event_mappings.MACROPONENT_READY ?? [], { name: 'MACROPONENT_READY', payload: {} });
        for (const d of page.data ?? []) if (d.readEvaluationMode === 'EAGER') read(d);
        return me;
    }

    const wait = (ms) => {
        const until = now + ms;
        for (;;) {
            const job = jobs.filter((j) => j.when <= until).sort((a, b) => a.when - b.when || a.id - b.id)[0];
            if (!job) break;
            jobs.splice(jobs.indexOf(job), 1);
            now = Math.max(now, job.when);
            job.fn();
        }
        now = until;
    };
    const page = mount(screenFor(route, null, fields), { ...fields, ...params });
    wait(server.openMs ?? 300);
    return Object.assign(page, { seen, wait, now: () => now });
}

const OK = 'DATA_OP_SUCCEEDED';
const BAD = 'DATA_OP_FAILED';
const started = ({ round }) => [120, OK, { ok: true, round, data: { run_id: 'a'.repeat(32), seed: SEED, best: 40 } }];
const saved = ({ round, score }) => [90, OK, { ok: true, round, data: { duplicate: false, number: 'OFS0001001', sys_id: 'b'.repeat(32),
    score: score.score, best: Math.max(40, score.score), is_best: score.score >= 40, rank: 3 } }];
const noted = ({ round, note }) => [60, OK, { ok: true, round, data: { state: note === 'left' ? 'left' : 'playing' } }];
const GOOD = { start_run: started, save_score: saved, daily_note: noted };
const MODES = ['runbook', 'live_queue'];
const { CALLERS } = include('floor_text');
const until = (page, screen) => { for (let i = 0; i < 4000 && page.state.game.screen !== screen; i += 1) page.wait(100); assert.equal(page.state.game.screen, screen); };
const calls = (page, name) => page.seen.calls.filter(([c]) => c === name).map(([, input]) => input);

for (const mode of MODES) {
    test(`${mode}: start, play, end, save, and play again from Handover`, () => {
        const page = open('shift', { mode }, { pace: 'relaxed' }, GOOD);
        assert.equal(page.areas.side.name, `Ops Floor Briefing ${mode === 'runbook' ? 'Runbook' : 'Live Queue'}`);
        assert.match(page.get('title', 'label'), /, Relaxed$/);
        assert.deepEqual(page.seen.focus, ['start_button']);
        assert.equal(page.state.game.view.squares.length, 12);
        assert.deepEqual(page.state.game.view.tone, []);
        assert.equal(page.seen.tabs.at(-1).title, mode === 'runbook' ? 'Runbook' : 'Live Queue');
        assert.equal(page.seen.dirty.at(-1), false);
        assert.equal(page.get('key_pad', 'readonly'), true);
        for (const [id, on] of [['start_button', true], ['pause_button', false], ['paused_window', false], ['end_part', false], ['count', false], ['services', true]]) {
            assert.equal(page.shows(id), on, id);
        }

        page.click('start_button');
        const first = page.state.game.round;
        assert.equal(page.state.game.screen, 'starting');
        until(page, 'playing'); // after a short count
        assert.equal(page.state.game.run.seed, SEED);
        assert.equal(page.seen.focus.at(-1), 'key_pad');
        assert.equal(page.get('key_pad', 'readonly'), false);
        assert.equal(page.seen.dirty.at(-1), true);
        assert.deepEqual(calls(page, 'start_run'), [{ mode, pace: 'relaxed', plan: '', round: page.state.game.round }]);
        assert.ok(page.shows('pause_button') && !page.shows('start_button'));

        // Live Queue: press what is open. Runbook: the time runs out three times.
        for (let i = 0; i < 20000 && page.state.game.screen === 'playing'; i += 1) {
            page.wait(20);
            if (mode === 'live_queue' && i < 1500) page.state.game.view.squares.forEach((s, n) => { if (/incident|major|problem/.test(s.name)) page.pressSquare(n); });
        }
        assert.equal(page.state.game.screen, 'over');
        page.wait(50);
        assert.match(page.get('save_line', 'text'), /^[\d,]+ points?\. Saving the score\.$/, 'the points stand here too: Handover can be far below');
        assert.equal(page.areas.side.state.sheet.save, 'Saving the score.');
        page.wait(2000);

        const [sent] = calls(page, 'save_score');
        assert.equal(calls(page, 'save_score').length, 1);
        assert.equal(sent.run_id, 'a'.repeat(32));
        const { score: body, facts } = sent;
        assert.deepEqual(checkResult({ mode, pace: 'relaxed', elapsedMs: body.duration_ms + 100, body }), { ok: true });
        assert.deepEqual(checkFacts({ mode, body, facts }), { ok: true });
        if (mode === 'live_queue') assert.ok(body.score > 0);

        const { side } = page.areas;
        assert.equal(side.name, `Ops Floor Handover ${mode === 'runbook' ? 'Runbook' : 'Live Queue'}`);
        assert.match(side.get('handover_saved', 'text'), /^Score saved\./);
        assert.ok(side.shows('handover_saved') && !side.shows('handover_save'), 'the box is only for a run that is not saved');
        assert.deepEqual(side.state.sheet.facts.map((n) => n.label).slice(0, 2), ['Your best', 'Rank']);
        assert.equal(side.state.sheet.facts.length, 5);
        assert.ok(side.state.sheet.lesson && side.state.sheet.heading);
        assert.equal(side.shows('handover_save_again'), false);
        const { rows, times } = side.areas.log_area.props;
        assert.equal(rows.length, page.state.game.log.length);
        const drawn = times.ranges.flatMap((r) => r.ranges);
        assert.equal(drawn.length, rows.length, 'each change or hour is in the Timeline');
        for (const { formattedStart, formattedEnd } of drawn) assert.ok(times.start <= formattedStart && formattedStart < formattedEnd && formattedEnd <= times.end);
        assert.match(side.get('handover_result', 'label'), /^(Complete|Reached hour \d|\d of 6 changes closed)$/);
        assert.equal(side.get('handover_stars', 'rating'), gradeOf(mode, 'relaxed', body.score));
        assert.deepEqual(side.get('handover_score', 'items'), [{ label: body.score.toLocaleString('en-US') }]);
        assert.match(side.areas.log_area.name, mode === 'runbook' ? /^Ops Floor Log Runbook$/ : /^Ops Floor Log Live Queue$/);
        assert.equal(page.get('key_pad', 'readonly'), true, 'the letters of the run go away');
        assert.equal(page.seen.focus.at(-1), 'again_button');
        assert.deepEqual([page.shows('again_button'), page.get('again_button', 'variant'), page.shows('save_again_button')], [true, 'primary', false]);
        assert.deepEqual([side.get('handover_change_mode', 'label'), side.get('handover_change_mode', 'variant')], ['Change mode', 'secondary'], 'one main button at the end');
        assert.equal(page.seen.dirty.at(-1), false);
        assert.ok(page.seen.aria.some((a) => a.message === `Score ${body.score.toLocaleString('en-US')}. ${page.state.save.message}`));

        side.fire('handover_change_mode', '#ITEM_CLICKED', { item: { id: 'again' } });
        page.wait(200);
        assert.equal(page.state.game.screen, 'playing', 'with no count');
        assert.equal(page.state.save.state, 'none');
        assert.deepEqual(calls(page, 'start_run').map((c) => c.round), [first, first + 1]);
    });
}

for (const [why, answer] of Object.entries({
    'a refusal': ({ round }) => [50, OK, { ok: false, round, code: 'save_failed', message: 'No.' }],
    'an error': () => [50, BAD],
    'a bad seed': ({ round }) => [50, OK, { ok: true, round, data: { run_id: 'a', seed: 0 } }],
    'no answer in 10 seconds': () => [1e9],
    'an answer after 12 seconds': (input) => [12000, started(input)[1], started(input)[2]],
})) {
    test(`${why} from start_run gives a practice run that is not sent`, () => {
        const page = open('shift', { mode: 'runbook' }, {}, { ...GOOD, start_run: answer });
        page.click('start_button');
        page.wait(10100);
        until(page, 'playing');
        page.wait(5000);
        assert.deepEqual([page.state.ticket.practice, page.state.ticket.run_id], [true, '']);
        until(page, 'over');
        page.wait(100);
        assert.equal(page.state.save.state, 'practice');
        assert.equal(calls(page, 'save_score').length, 0);
        assert.equal(page.areas.side.state.sheet.facts.length, 3, 'no best and no rank');
        assert.equal(page.areas.side.shows('handover_stamp'), false);
        assert.equal(page.get('save_line', 'text'), '0 points. Practice run. The score will not be saved.');
        assert.equal(page.shows('save_again_button'), false);
    });
}

for (const [why, answer, words] of [
    ['a refusal that can go better', ({ round }) => [50, OK, { ok: false, round, code: 'save_failed', message: 'The score could not be saved.' }], /not saved\. The score could not be saved/],
    ['an error', () => [50, BAD], /not saved\. Something went wrong/],
    ['no answer', () => [1e9], /not saved\. No answer from the server/],
]) {
    test(`${why} from save_score, then Save again sends the same numbers`, () => {
        const page = open('shift', { mode: 'runbook' }, {}, { ...GOOD, save_score: (input, n) => (n === 1 ? answer(input) : saved(input)) });
        page.click('start_button');
        until(page, 'over');
        page.wait(11000);
        assert.equal(page.state.save.state, 'failed');
        assert.match(page.get('save_line', 'text'), words);
        assert.equal(page.seen.notices.at(-1)[0], 'ADD_NOTIFICATIONS');
        assert.equal(page.seen.dirty.at(-1), true);
        assert.ok(page.shows('save_again_button') && page.areas.side.shows('handover_save_again'));
        assert.ok(page.areas.side.shows('handover_save') && !page.areas.side.shows('handover_saved'));
        assert.equal(page.seen.focus.at(-1), 'save_again_button');
        assert.deepEqual(['save_again_button', 'again_button'].map((id) => page.get(id, 'variant')), ['primary', 'secondary'], 'one main button, and now it is Save again');
        assert.equal(page.areas.side.get('handover_save_again', 'variant'), 'secondary');
        page.areas.side.click('handover_save_again');
        page.wait(50);
        assert.deepEqual([page.state.save.state, page.shows('save_again_button')], ['saving', false]);
        page.wait(60);
        assert.equal(page.seen.focus.at(-1), 'again_button', 'the pressed button is gone, so the focus goes to the one that stays');
        page.wait(15000);
        assert.equal(page.state.save.state, 'saved');
        assert.equal(page.seen.focus.at(-1), 'again_button');
        assert.equal(page.state.save.number, 'OFS0001001');
        const [first, second] = calls(page, 'save_score');
        assert.deepEqual(first, second);
        page.click('again_button');
        page.wait(200);
        assert.equal(page.state.game.screen, 'playing');
    });
}

test('the page also plays when each state update comes a moment later', () => {
    for (const start_run of [started, () => [50, BAD]]) {
        const page = open('shift', { mode: 'live_queue' }, {}, { ...GOOD, start_run, lag: 3 });
        page.click('start_button');
        until(page, 'playing');
        page.wait(500);
        page.click('pause_button');
        page.wait(200);
        page.click('resume_button');
        until(page, 'over');
        page.wait(2000);
        assert.equal(page.state.save.state, start_run === started ? 'saved' : 'practice');
        assert.equal(page.areas.side.state.sheet.save, page.state.save.message);
        assert.ok(page.areas.side.state.sheet.box.length <= 14, 'the header of the box is one line');
        assert.equal(page.areas.side.get('handover_save', 'caption'), page.areas.side.state.sheet.save);
        page.click('again_button');
        page.wait(500);
        assert.equal(page.state.game.screen, 'playing');
        assert.equal(page.state.save.state, 'none');
    }
});

test('a save that answers after the limit still counts as saved', () => {
    const page = open('shift', { mode: 'runbook' }, {}, { ...GOOD, save_score: (input) => [10500, ...saved(input).slice(1)] });
    page.click('start_button');
    until(page, 'over');
    page.wait(10100);
    assert.equal(page.state.save.state, 'failed');
    page.wait(1000);
    assert.equal(page.state.save.state, 'saved');
});

test('Play again during a save waits for the save, and then starts by itself', () => {
    for (const lag of [0, 3]) {
        const page = open('shift', { mode: 'runbook' }, {}, { ...GOOD, lag, save_score: (input) => [3000, ...saved(input).slice(1)] });
        page.click('start_button');
        until(page, 'over');
        page.wait(700);
        page.click('again_button');
        page.wait(50);
        page.areas.side.fire('handover_change_mode', '#ITEM_CLICKED', { item: { id: 'again' } });
        page.wait(1500);
        assert.equal(page.state.game.screen, 'over');
        assert.equal(calls(page, 'start_run').length, 1, 'the server still needs the old run');
        assert.equal(page.get('save_line', 'text'), '0 points. Saving the score. Then the next shift starts.');
        page.wait(1500);
        assert.equal(page.state.game.screen, 'playing');
        assert.equal(calls(page, 'start_run').length, 2);
        assert.equal(page.state.save.state, 'none');
        assert.match(page.areas.side.name, /Briefing/);
        assert.equal(page.seen.dirty.at(-1), true);
        page.wait(2000);
        assert.equal(page.seen.focus.at(-1), 'key_pad', 'the end does not take the focus from the new run');
    }
});

test('the pulse repeats only while it sounds, the banner stands in the part with the hours, and each mode has the life meter', () => {
    for (const mode of MODES) {
        const page = open('shift', { mode }, {}, GOOD);
        assert.deepEqual([page.get('pulse_player', 'sources'), page.get('pulse_player', 'loop'), page.get('pulse_player', 'autoplay')], [[], false, true]);
        page.state.game = { ...page.state.game, view: { ...page.state.game.view, pulse: { level: 3, sources: ['data:x'] } } };
        assert.deepEqual([page.get('pulse_player', 'sources'), page.get('pulse_player', 'loop')], [['data:x'], true]);
        const inside = (id) => nodesOf(page.node(id).overrides.composition).map((n) => n.elementId);
        assert.ok(inside('progress_part').includes('banner') && !inside('services').includes('banner'));
        assert.ok(inside('numbers').includes('lives'));
        assert.match(page.get('lives', 'text'), mode === 'runbook' ? /^Failed 0 of 3$/ : /^Error budget 5 of 5$/);
        assert.equal(page.node('banner').styles.default['pointer-events'], 'none');
    }
});

test('the second press of a double click on the board does not start a new run, and a fast Play again keeps the focus on the board', () => {
    const page = open('shift', { mode: 'runbook' }, {}, GOOD);
    page.click('start_button');
    until(page, 'over');
    page.wait(400);
    page.click('again_button');
    page.wait(300);
    assert.equal(page.state.game.screen, 'over');
    page.click('again_button');
    page.wait(3000);
    assert.equal(page.state.game.screen, 'playing');
    assert.equal(page.seen.focus.at(-1), 'key_pad', 'the focus for the end of the old run does not come');
    assert.ok(![...page.seen.focus, ...page.seen.missed].includes('again_button'), 'it is not even asked for');
});

test('Play again during a save, and then another page: no run starts on the hidden page, and Handover shows', () => {
    for (const mode of MODES) for (const lag of [0, 3]) {
        const page = open('shift', { mode }, {}, { ...GOOD, lag, save_score: (input) => [4000, ...saved(input).slice(1)] });
        page.click('start_button');
        until(page, 'over');
        page.wait(700);
        page.click('again_button');
        page.wait(300);
        page.change('screen', { isActive: false });
        page.wait(60000);
        assert.deepEqual([page.state.game.screen, page.state.save.state, page.state.save.again], ['over', 'saved', false]);
        assert.deepEqual([calls(page, 'start_run').length, calls(page, 'save_score').length], [1, 1]);
        assert.match(page.areas.side.name, /Handover/);
        assert.equal(page.areas.side.state.sheet.save, page.state.save.message);
        assert.equal(page.seen.dirty.at(-1), false);
        page.change('screen', { isActive: true });
        page.wait(1000);
        assert.equal(page.state.game.screen, 'over', 'the wish is over too');
        page.click('again_button');
        page.wait(500);
        assert.equal(page.state.game.screen, 'playing');
    }
    // The player is back before the save has answered: then the run starts as asked.
    const back = open('shift', { mode: 'runbook' }, {}, { ...GOOD, save_score: (input) => [4000, ...saved(input).slice(1)] });
    back.click('start_button');
    until(back, 'over');
    back.wait(700);
    back.click('again_button');
    for (const isActive of [false, true]) { back.change('screen', { isActive }); back.wait(500); }
    back.wait(4000);
    assert.equal(back.state.game.screen, 'playing');
});

test('no start on a hidden page: a press on Play in the Lobby waits until the page shows, and an old one starts nothing', () => {
    const starts = (page) => calls(page, 'start_run').length;
    // The page opens or gets the press while it is still hidden.
    for (const hidden of [
        () => open('shift', { mode: 'runbook' }, { go: String(T0), screen: { isActive: false } }, GOOD),
        () => { const page = open('shift', { mode: 'runbook' }, { screen: { isActive: false } }, GOOD); page.change('pace', 'relaxed'); page.change('go', String(page.now())); return page; },
    ]) {
        for (const [ms, count] of [[2000, 1], [20000, 0]]) {
            const page = hidden();
            page.wait(ms);
            assert.deepEqual([page.state.game.screen, starts(page)], ['ready', 0]);
            page.change('screen', { isActive: true });
            page.wait(3000);
            assert.deepEqual([page.state.game.screen, starts(page)], [count ? 'playing' : 'ready', count]);
            assert.equal(page.state.game.pace, page.props.pace ?? 'standard');
        }
    }
    const page = open('shift', { mode: 'runbook' }, { screen: { isActive: false } }, GOOD);
    page.click('start_button');
    page.wait(1000);
    assert.equal(starts(page), 0);
});

test('a refusal for good: Play again is the main button, and nothing offers Save again', () => {
    const page = open('shift', { mode: 'runbook' }, {}, { ...GOOD, save_score: ({ round }) => [50, OK, { ok: false, round, code: 'run_expired', message: 'This run is too old to save.' }] });
    page.click('start_button');
    until(page, 'over');
    page.wait(3000);
    assert.deepEqual([page.state.save.state, page.state.save.final], ['failed', true]);
    assert.deepEqual([page.shows('save_again_button'), page.get('again_button', 'variant'), page.seen.focus.at(-1)], [false, 'primary', 'again_button']);
    assert.ok(!page.areas.side.shows('handover_save_again') && page.areas.side.shows('handover_save'));
    assert.match(page.get('save_line', 'text'), /not saved\. This run is too old/);
    const { items: [notice] } = page.seen.notices.at(-1)[1];
    assert.deepEqual([notice.id, notice.action], ['opsfloor_save', { type: 'dismiss' }]);
    assert.equal(page.seen.dirty.at(-1), false, 'there is nothing to lose');
    page.areas.side.fire('handover_save_again', 'NOW_BUTTON#CLICKED');
    page.wait(1000);
    assert.equal(calls(page, 'save_score').length, 1);
    page.change('go', String(page.now()));
    until(page, 'playing');
    const first = of('sys_ux_macroponent').find((r) => r.fields.name === 'Ops Floor Shift Runbook').fields.state_properties.find((s) => s.name === 'save').initialValue.value;
    assert.equal(first.final, false);
});

test('Play again during a save that fails starts nothing, and Save again works', () => {
    const page = open('shift', { mode: 'runbook' }, {}, { ...GOOD, save_score: (input, n) => (n === 1 ? [3000, BAD] : saved(input)) });
    page.click('start_button');
    until(page, 'over');
    page.wait(700);
    page.click('again_button');
    page.wait(5000);
    assert.equal(page.state.game.screen, 'over');
    assert.equal(page.state.save.state, 'failed');
    page.click('save_again_button');
    page.wait(5000);
    assert.equal(page.state.save.state, 'saved');
    assert.equal(page.state.game.screen, 'over', 'the wish to play again is over');
    assert.equal(calls(page, 'start_run').length, 1);
});

for (const [why, late] of Object.entries({
    'a failure': () => [12000, BAD],
    'a refusal': ({ round }) => [12000, OK, { ok: false, round, code: 'run_not_found', message: 'This run was not found.' }],
    'an answer that nobody knows': () => [12000, OK, 7],
    'a success': (input) => [12000, ...saved(input).slice(1)],
})) {
    test(`${why} of an old save changes nothing in the new run`, () => {
        const page = open('shift', { mode: 'runbook' }, {}, { ...GOOD, save_score: late });
        page.click('start_button');
        until(page, 'over');
        page.wait(10500); // no answer in 10 seconds
        assert.equal(page.state.save.state, 'failed');
        page.click('again_button');
        until(page, 'playing');
        page.wait(2000);
        assert.equal(page.state.save.state, 'none');
        assert.match(page.areas.side.name, /Briefing/);
        assert.equal(page.seen.dirty.at(-1), true);
        assert.equal(page.seen.notices.at(-1)[0], 'CLEAR_NOTIFICATIONS');
    });
}

test('pause hides the board; stay, resume and leave work; another page pauses the run', () => {
    const page = open('shift', { mode: 'live_queue' }, {}, GOOD);
    page.click('start_button');
    until(page, 'playing');
    page.click('pause_button');
    page.wait(200);
    assert.ok(page.shows('paused_window') && !page.shows('services') && !page.shows('leave_window'));
    assert.equal(page.seen.focus.at(-1), 'resume_button');
    assert.deepEqual(page.seen.rules, [['help-rules', { mode: 'live_queue' }, null]], 'the rules load before the window opens');
    page.click('ask_leave_button');
    assert.ok(page.shows('leave_window') && !page.shows('resume_button'));
    assert.equal(page.seen.aria.at(-1).message, 'Leave the run? The score is not saved.');
    page.wait(100);
    assert.equal(page.seen.focus.at(-1), 'stay_button');
    page.click('stay_button');
    page.wait(100);
    assert.equal(page.seen.focus.at(-1), 'resume_button');
    page.closeWindow(); // Esc: the page has the same buttons
    page.wait(1200);
    assert.equal(page.seen.focus.at(-1), 'page_resume_button');
    page.click('page_leave_button');
    page.wait(200);
    assert.ok(page.shows('leave_window'));
    assert.equal(page.seen.focus.at(-1), 'stay_button');
    page.closeWindow();
    page.wait(1200);
    assert.equal(page.state.asking, false);
    page.click('page_resume_button');
    assert.equal(page.state.game.run.t, 0, 'the pause came before the first moment of the run');
    assert.ok(page.shows('services') && page.get('board_frame', 'text') === '3', 'there is nothing to study yet');
    page.wait(3100);
    page.wait(1000);
    page.click('pause_button');
    page.wait(1200);
    page.closeWindow();
    page.wait(1200);
    page.click('page_resume_button');
    assert.ok(page.shows('count') && !page.shows('services'), 'a count after a pause hides the tickets');
    assert.equal(page.get('count', 'label'), '3');
    page.wait(3100);
    assert.equal(page.state.game.screen, 'playing');
    page.change('screen', { isActive: false });
    page.wait(10);
    assert.equal(page.state.game.screen, 'paused');
    assert.equal(page.shows('paused_window'), false, 'no window over another page');
    const asked = page.seen.windows.length;
    // The shell sends `screen` more than once at a return, and again for each press of the player.
    page.change('screen', { isActive: true });
    page.change('screen', { isActive: true, isUserInteracting: true });
    assert.equal(page.state.game.screen, 'paused');
    page.wait(200);
    assert.ok(page.shows('paused_window'));
    page.click('ask_leave_button');
    page.change('screen', { isActive: true, isUserInteracting: false });
    page.wait(100);
    page.click('leave_button');
    page.wait(200);
    assert.deepEqual([page.seen.windows.slice(asked), page.shows('paused_window')], [[true, false], false], 'one window, and Leave run closes it');
    assert.equal(page.state.game.screen, 'ready');
    assert.equal(page.state.asking, false);
    assert.equal(page.seen.dirty.at(-1), false);
    assert.ok(page.areas.side.shows('briefing_root') && page.shows('start_button'));
    assert.equal(page.seen.focus.at(-1), 'start_button');
    assert.deepEqual(page.seen.missed, []);
});

test('the key pad, the sound, the choice and the settings reach the game', () => {
    const page = open('shift', { mode: 'runbook' }, {}, GOOD);
    const { propertyValues } = page.node('key_pad');
    assert.deepEqual(['manageInvalid', 'invalid', 'manageValue', 'value'].map((k) => propertyValues[k]),
        [true, false, true, ''].map((value) => ({ type: 'JSON_LITERAL', value })));
    page.click('start_button');
    until(page, 'playing');
    const type = (data) => page.fire('key_pad', 'NOW_INPUT_URL#INPUT', { name: '', data, fieldValue: data });
    type('m');
    page.wait(10);
    assert.equal(page.state.settings.muted, true);
    assert.deepEqual([page.get('sound_button', 'tooltipContent'), page.get('sound_button_word', 'text'), page.get('sound_button', 'selected')], ['Sound: off', 'Sound: off', false]);
    assert.equal(page.get('sound_button', 'configAria').button['aria-label'], 'Sound: off');
    page.click('sound_button');
    assert.equal(page.get('tone_player', 'muted'), false);
    page.click('steps_button');
    assert.ok(page.shows('step'));

    // Three right steps open the choice.
    const letters = 'QWERASDFZXCV';
    const steps = [];
    for (let i = 0; i < 200 && !page.shows('choices'); i += 1) {
        const lit = page.state.game.view.squares.findIndex((s) => / lit$|, lit/.test(s.name));
        const { phase } = page.state.game.run.runbook;
        if (phase !== 'input' && lit >= 0 && steps.at(-1) !== lit) steps.push(lit);
        if (phase === 'input' && steps.length) type(letters[steps.shift()]);
        page.wait(100);
    }
    assert.ok(page.shows('choices'));
    assert.match(page.get('close_button', 'configAria').button['aria-label'], /30/);
    assert.match(page.get('close_button_text', 'text'), /30/);
    page.wait(500); // the game takes no choice in the first moment, so that a late press does not choose
    page.seen.focus.length = 0;
    page.click('close_button');
    page.wait(100);
    assert.equal(page.state.game.log[0].good, true);
    assert.deepEqual(page.seen.focus, ['key_pad'], 'the choice buttons are gone');
    for (const button of ['sound_button', 'steps_button']) {
        page.wait(600);
        page.fire('key_pad', 'NOW_INPUT_URL#INVALID_SET', { value: true });
        page.click(button);
        page.wait(5);
        assert.equal(page.seen.focus.at(-1), 'key_pad', button);
        page.seen.focus.length = 0;
        page.wait(600);
        page.click(button); // with Tab and Enter
        page.wait(5);
        assert.deepEqual(page.seen.focus, []);
    }

    page.fire('key_pad', 'NOW_INPUT_URL#INVALID_SET', { value: true });
    page.pressSquare(0);
    page.wait(5);
    assert.equal(page.seen.focus.at(-1), 'key_pad');
});

const settingsOf = (value) => ({ preferences: [{ name: 'x_906694_opsfloor.settings', value: JSON.stringify(value) }] });
test('the settings of the Lobby count in a shift, and the buttons and the letter M save them', () => {
    for (const mode of MODES) {
        const server = { ...GOOD, save_settings: () => [20, OK, {}], preferences: settingsOf({ muted: true, say_steps: true, skip_notice: false, lit: 'blue', more: 1 }) };
        const page = open('shift', { mode }, {}, server);
        assert.deepEqual(page.state.settings, { muted: true, say_steps: true, skip_notice: false, lit: 'blue', knows_runbook: false, knows_live_queue: false });
        assert.equal(page.state.game.lit, 'blue');
        page.click('start_button');
        until(page, 'playing');
        assert.equal(page.get('tone_player', 'muted'), true);
        assert.equal(page.get('alert_player', 'muted'), true);
        assert.equal(page.get('pulse_player', 'muted'), true);
        assert.equal(page.state.game.lit, 'blue', 'the start keeps the look');
        if (mode === 'runbook') {
            for (let i = 0; i < 100 && !page.state.game.view.squares.some((s) => / lit$|, lit/.test(s.name)); i += 1) page.wait(50);
            assert.ok(page.state.game.view.squares.some((s) => s.css.includes('0, 63, 106')), 'a lit square is blue');
        }
        page.fire('key_pad', 'NOW_INPUT_URL#INPUT', { name: '', data: 'm', fieldValue: 'm' });
        page.wait(10);
        page.click('sound_button');
        page.wait(10);
        const sent = calls(page, 'save_settings');
        assert.deepEqual(sent.map((c) => [c.name, JSON.parse(c.value).muted, JSON.parse(c.value).lit]), [['x_906694_opsfloor.settings', false, 'blue'], ['x_906694_opsfloor.settings', true, 'blue']]);
        // The Lobby changes a setting while this page stays open.
        page.change('screen', { isActive: false });
        server.preferences = settingsOf({ muted: false, lit: 'green' });
        page.change('screen', { isActive: true });
        page.wait(200);
        assert.deepEqual([page.state.settings.muted, page.state.game.lit, page.state.game.screen], [false, 'green', 'paused']);
    }
    const early = open('shift', { mode: 'runbook' }, {}, { ...GOOD, save_settings: () => [20, BAD] });
    early.click('sound_button');
    early.wait(100);
    assert.equal(JSON.parse(calls(early, 'save_settings')[0].value).muted, true);
    assert.match(early.seen.notices.at(-1)[1].items[0].content, /not saved/);
});

test('a setting that changes before the saved ones come is kept, and saved together with them', () => {
    const old = { muted: false, say_steps: false, skip_notice: true, lit: 'green', knows_runbook: true, knows_live_queue: true };
    const server = { ...GOOD, save_settings: () => [20, OK, {}], preferences: settingsOf(old) };
    const page = open('shift', { mode: 'runbook' }, {}, server);
    const sent = () => calls(page, 'save_settings').map((c) => JSON.parse(c.value));
    // The first read is still out.
    Object.assign(page.state, { settings: { muted: false, say_steps: false, skip_notice: false, lit: 'column', knows_runbook: false, knows_live_queue: false }, settings_known: false });
    page.click('sound_button');
    assert.deepEqual([page.state.settings.muted, sent()], [true, []]);
    page.change('screen', { isActive: false });
    page.change('screen', { isActive: true });
    page.wait(200);
    assert.deepEqual([page.state.settings, sent()], [{ ...old, muted: true }, [{ ...old, muted: true }]]);
    // A change while a later read is out: the answer does not take it back.
    server.preferences = settingsOf({ ...old, muted: true, lit: 'blue' });
    page.change('screen', { isActive: false });
    page.change('screen', { isActive: true });
    page.wait(1);
    page.click('steps_button');
    page.wait(200);
    assert.deepEqual([page.state.settings, sent().at(-1)], [{ ...old, muted: true, lit: 'blue', say_steps: true }, { ...old, muted: true, lit: 'blue', say_steps: true }]);
});

test('a practice plan gives a notice, and the player can turn it off', () => {
    const plan = [{ name: { value: 'x' }, seed: { value: '77' } }];
    const notices = (page) => page.seen.notices.filter(([, p]) => p.items?.[0].id === 'opsfloor_practice');
    const page = open('shift', { mode: 'runbook' }, { plan: 'c'.repeat(32) }, { ...GOOD, plan, preferences: settingsOf({ lit: 'ink' }) });
    assert.equal(notices(page).length, 1);
    assert.equal(notices(page)[0][1].items[0].action.type, 'acknowledge');
    page.send('sn_uxf_page.NOW_UXF_PAGE#ADD_NOTIFICATIONS', { items: [{ id: 'x' }] });
    page.hear('NOW_UXF_PAGE#NOTIFICATION_ACTION_CLICKED', { alertId: 'uid1_opsfloor_practice', action: { type: 'acknowledge' } });
    page.wait(200);
    assert.equal(JSON.parse(calls(page, 'save_settings')[0].value).skip_notice, true);
    assert.equal(page.seen.focus.at(-1), 'start_button');
    const next = open('shift', { mode: 'runbook' }, { plan: 'c'.repeat(32) }, { ...GOOD, plan, preferences: settingsOf({ skip_notice: true }) });
    assert.equal(notices(next).length, 0);
});

test('the message of a saved score opens its score sheet, and the message of a failed save saves again', () => {
    const page = open('shift', { mode: 'runbook' }, {}, { ...GOOD, save_score: (input, n) => (n === 1 ? [50, BAD] : saved(input)) });
    page.click('start_button');
    until(page, 'over');
    page.wait(2000);
    const last = () => page.seen.notices.at(-1)[1].items[0];
    assert.deepEqual([last().id, last().action], ['opsfloor_save', { type: 'acknowledge', label: 'Save again' }]);
    page.hear('NOW_UXF_PAGE#NOTIFICATION_ACTION_CLICKED', { alertId: 'uid1_opsfloor_save', action: { type: 'acknowledge', label: 'Save again' } });
    page.wait(2000);
    assert.equal(page.state.save.state, 'saved');
    assert.equal(last().textLinkProps.href, `/x_906694_opsfloor_score.do?sys_id=${'b'.repeat(32)}`);
    page.hear('NOW_UXF_PAGE#RECORD_LINK_CLICKED', { table: 'x_906694_opsfloor_score', sys_id: 'b'.repeat(32) });
    assert.deepEqual(page.seen.shell.at(-1), { route: 'record', fields: { table: 'x_906694_opsfloor_score', sysId: 'b'.repeat(32) }, params: {} });
    page.hear('NOW_UXF_PAGE#NOTIFICATION_ACTION_CLICKED', { alertId: 'uid1_opsfloor_saved', action: { type: 'dismiss' } });
    assert.equal(calls(page, 'save_score').length, 2);
});

test('while the run starts, a loader stands in the place of the board, and Stop waiting gives a practice run', () => {
    const page = open('shift', { mode: 'live_queue' }, {}, { ...GOOD, start_run: (input) => [4000, ...started(input).slice(1)] });
    page.click('start_button');
    page.wait(500);
    assert.ok(page.shows('wait_loader') && !page.shows('services'));
    page.click('stop_waiting_button');
    page.wait(100);
    assert.deepEqual([page.state.ticket.practice, page.shows('wait')], [true, false]);
    until(page, 'playing');
    assert.ok(page.shows('services'));
    page.wait(5000);
    assert.equal(page.state.ticket.run_id, '', 'the late answer changes nothing');
});

test('a plan with a fixed seed is a practice run with that seed, and the server is not asked', () => {
    const page = open('shift', { mode: 'live_queue' }, { plan: 'c'.repeat(32) }, { ...GOOD, plan: [{ name: { value: 'x' }, seed: { value: '77' } }] });
    assert.equal(page.get('line', 'text'), 'Practice run. The score will not be saved. Press Start the shift.', 'before the start');
    assert.equal(page.seen.aria.at(-1).message, page.get('line', 'text'));
    page.click('start_button');
    page.wait(100);
    assert.equal(page.state.game.run.seed, 77);
    assert.equal(calls(page, 'start_run').length, 0);
    assert.equal(page.state.ticket.practice, true);
});

test('a plan without a seed goes to the server; a new pace in the address draws a new board', () => {
    const plan = 'c'.repeat(32);
    const page = open('shift', { mode: 'live_queue' }, { plan }, { ...GOOD, plan: [{ seed: { value: '' } }] });
    page.change('pace', 'relaxed');
    page.click('start_button');
    page.wait(200);
    assert.deepEqual(calls(page, 'start_run'), [{ mode: 'live_queue', pace: 'relaxed', plan, round: page.state.game.round }]);
    assert.equal(page.state.game.pace, 'relaxed');
});

test('the board of a plan with a fixed seed also comes when Start is quicker than the plan', () => {
    const refusal = ({ round }) => [50, OK, { ok: false, round, code: 'practice_plan', message: 'This plan has a fixed seed, so it is for practice only.', seed: 77 }];
    const page = open('shift', { mode: 'runbook' }, { plan: 'c'.repeat(32) }, { ...GOOD, start_run: refusal, plan: [] });
    page.click('start_button');
    page.wait(100);
    assert.equal(page.state.game.run.seed, 77);
    assert.equal(page.get('line', 'text'), 'This plan has a fixed seed, so it is for practice only. Practice run. The score will not be saved.');
});

test('a new plan in the address after a run: the next run has the board of that plan', () => {
    const server = { ...GOOD, plan: [{ seed: { value: '' } }] };
    const page = open('shift', { mode: 'runbook' }, { plan: 'a'.repeat(32) }, server);
    page.click('start_button');
    until(page, 'over');
    page.wait(2000);
    server.plan = [{ seed: { value: '77' } }];
    page.change('plan', 'b'.repeat(32));
    page.wait(200);
    assert.equal(page.state.game.screen, 'ready');
    assert.match(page.get('line', 'text'), /^Practice run/);
    assert.ok(page.areas.side.shows('briefing_root') && page.shows('start_button'));
    page.click('start_button');
    until(page, 'playing');
    assert.equal(page.state.game.run.seed, 77);
    assert.equal(calls(page, 'start_run').length, 1);
});

test('a new pace in the address never drops a run, and the next run takes it', () => {
    for (const end of ['leave', 'finish']) {
        const page = open('shift', { mode: 'runbook' }, {}, GOOD);
        page.click('start_button');
        until(page, 'playing');
        page.wait(2000);
        page.change('screen', { isActive: false });
        page.wait(200);
        assert.equal(page.shows('paused_window'), false);
        page.change('screen', { isActive: true });
        page.wait(200);
        page.click('ask_leave_button');
        page.wait(200);
        const { run } = page.state.game;
        page.change('pace', 'relaxed');
        page.wait(200);
        assert.equal(page.state.game.run, run);
        assert.match(page.get('title', 'label'), /Standard$/);
        assert.match(page.seen.notices.at(-1)[1].items[0].content, /still open/);
        assert.equal(page.seen.dirty.at(-1), true);
        if (end === 'leave') {
            page.click('leave_button');
            page.wait(200);
            assert.match(page.get('title', 'label'), /Relaxed$/);
            assert.equal(page.seen.notices.at(-1)[0], 'CLEAR_NOTIFICATIONS');
            page.click('start_button');
        } else {
            page.click('stay_button');
            page.wait(100);
            page.click('resume_button');
            until(page, 'over');
            page.wait(2000);
            assert.equal(page.state.save.state, 'saved');
            page.click('again_button');
        }
        until(page, 'playing');
        assert.equal(page.state.game.pace, 'relaxed');
        assert.equal(calls(page, 'start_run').at(-1).pace, 'relaxed');
        page.click('pause_button');
        page.wait(200);
        assert.ok(page.shows('resume_button'));
        assert.equal(page.seen.focus.at(-1), 'resume_button');
        assert.deepEqual(page.seen.missed, []);
    }
});

test('a new pace in the address leaves a failed save alone, and clears a saved one', () => {
    const page = open('shift', { mode: 'runbook' }, {}, { ...GOOD, save_score: (input, n) => (n === 1 ? [50, BAD] : saved(input)) });
    page.click('start_button');
    until(page, 'over');
    page.wait(2000);
    page.change('pace', 'relaxed');
    page.wait(200);
    assert.ok(page.shows('save_again_button'));
    page.areas.side.click('handover_save_again');
    page.wait(2000);
    assert.equal(page.state.save.state, 'saved');
    page.change('plan', 'd'.repeat(32));
    page.wait(200);
    assert.equal(page.state.game.screen, 'ready');
    assert.equal(page.state.game.pace, 'relaxed');
    assert.equal(page.state.save.state, 'none');
    assert.equal(page.seen.dirty.at(-1), false);
    assert.match(page.areas.side.name, /Briefing/);
});

test('a fault gives a safe message and Start', () => {
    const page = open('shift', { mode: 'runbook' }, {}, GOOD);
    page.send('OPSFLOOR_SHIFT#FAULT', { round: 1 });
    page.wait(10);
    assert.equal(page.seen.dirty.at(-1), false);
    assert.equal(page.seen.aria.at(-1).type, 'assertive');
    page.wait(200);
    assert.equal(page.seen.focus.at(-1), 'start_button');
});

test('each mode and pace has its page, an unknown mode has its own page, and Change mode goes to the lobby', () => {
    for (const [mode, pace] of [['runbook', 'standard'], ['runbook', 'relaxed'], ['live_queue', 'standard'], ['live_queue', 'relaxed']]) {
        const { route, fields, params } = shiftOf(mode, pace); // what the lobby sends
        const board = open(route, fields, params, GOOD);
        assert.match(board.name, mode === 'runbook' ? /Runbook$/ : /Live Queue$/);
        assert.equal(board.state.game.pace, pace);
    }
    const missing = open('shift', { mode: 'chess' });
    assert.equal(missing.name, 'Ops Floor Shift not found');
    missing.click('missing_lobby');
    assert.equal(missing.seen.shell.at(-1).route, 'play');

    const page = open('shift', { mode: 'runbook' }, {}, GOOD);
    page.click('start_button');
    until(page, 'over');
    page.wait(500);
    page.areas.side.click('handover_change_mode');
    assert.deepEqual(page.seen.shell.map((s) => s.route), ['play']);
});

test('the rows keep the names of the contract, and the texts keep the writing rules', () => {
    const fixed = ['shift_root', 'head', 'line', 'services', 'board', 'square', 'square_text', 'key_pad', 'start_button', 'pause_button', 'sound_button', 'side',
        'tone_player', 'alert_player', 'count', 'paused_window', 'leave_window', 'board_stage', 'board_frame', 'chase', 'chase_goal', 'chase_bar',
        'banner', 'lives', 'pulse_player'];
    for (const [name, more] of [['Runbook', ['step', 'choices', 'close_button', 'extend_button', 'time_line', 'caller']], ['Live Queue', ['combo']]]) {
        const { composition } = of('sys_ux_macroponent').find((r) => r.sys_id === ids.records.sys_ux_macroponent[`Ops Floor Shift ${name}`]).fields;
        const there = nodesOf(composition).map((n) => n.elementId);
        assert.equal(new Set(there).size, there.length);
        for (const id of [...fixed, ...more]) assert.ok(there.includes(id), `${name} has no ${id}`);
    }
    // A page under two parents showed "No content available" under the second one.
    const pages = of('sys_ux_screen').map((r) => r.fields.macroponent);
    assert.equal(new Set(pages).size, pages.length, 'each page has one screen');
    for (const id of pages) assert.ok(of('sys_ux_macroponent').some((r) => r.sys_id === id));
    const all = RECORDS.map((r) => r.sys_id);
    assert.equal(new Set(all).size, all.length);
    const own = ['shift-page.js', 'pages/page-shift.mjs', 'pages/sub-shift.mjs']
        .map((f) => readFileSync(new URL(`../../src/native/${f}`, import.meta.url), 'utf8')).join('') + of('sys_ux_client_script').map((r) => r.fields.script).join('');
    assert.doesNotMatch(own, /[\u2013\u2014\u{1F300}-\u{1FAFF}]/u);
    assert.deepEqual(strangeNames(), []);
});

test('the board, the lines and the buttons fit in 650 px, and nothing moves during a run', () => {
    // Heights of the parts, from their own style sheets: medium buttons, the key pad with its label and margins, a first
    // heading, a small Stepper with one label line, a small Progress bar with a label, and one row of label and value.
    const PX = { button: 32, keyPad: 8 + 18 + 32 + 8, heading: 30, stepper: 24 + 4 + 16, bar: 26, pair: 54 - 16, timeLine: 14 + 8 };
    for (const mode of MODES) {
        const { fields } = of('sys_ux_macroponent').find((r) => r.sys_id === screenFor('shift', null, { mode }).fields.macroponent);
        const find = (elementId) => nodesOf(fields.composition).find((n) => n.elementId === elementId);
        const gapOf = (elementId) => parseInt(find(elementId).overrides.layout.default.styles.gap ?? find(elementId).overrides.layout.default.styles['grid-gap'], 10);
        const cssOf = (elementId) => find(elementId).styles.default;
        const text = (elementId) => { const [, size] = /font-size: (\d+)px/.exec(find(elementId).propertyValues.css.value); return size * 1.4; };
        assert.equal(find('head').propertyValues.align.value, 'horizontal');
        const { css } = fields.state_properties.find((x) => x.name === 'game').initialValue.value.view.squares[0];
        const square = Number(/min-height: clamp\(\d+px, 15vh, (\d+)px\)/.exec(css)[1]) + 8; // the small card has 4 px above and below
        const board = 3 * square + 2 * gapOf('board');
        const [, height] = /min-height: (.*?);/.exec(css);
        const actions = Math.max(parseInt(cssOf('actions')['min-height'], 10), PX.keyPad, PX.button + 4 + 14 * 1.4);
        const padding = 2 * parseInt(cssOf('shift_root').padding, 10);
        const total = padding + Math.max(PX.button, PX.heading) + Math.max(PX.pair, ...(mode === 'runbook' ? [PX.stepper] : [PX.bar, parseInt(cssOf('combo').height, 10)]))
            + Math.max(...(mode === 'runbook' ? ['line', 'step'] : ['line']).map(text)) + (mode === 'runbook' ? PX.timeLine : 0) + board + actions
            + 3 * gapOf('shift_root') + gapOf('board_area');
        if (process.env.OPSFLOOR_HEIGHT) console.log(mode, total);
        assert.ok(total <= 650, `${mode}: ${total} px`);
        const order = find('board_area').overrides.composition.map((n) => n.elementId);
        assert.deepEqual(order, ['services', 'cover', 'actions'], 'nothing stands between the board and its buttons');
        assert.equal(cssOf('cover')['min-height'], `calc(3 * ${height} + ${40 + (mode === 'runbook' ? PX.timeLine : 0)}px)`, 'the cover is as high as the board with its bar');
        const services = find('services').overrides.composition.map((n) => n.elementId);
        assert.deepEqual(services, mode === 'runbook' ? ['time_line', 'board_stage'] : ['board_stage']);
        assert.equal(gapOf('services'), 8);
        assert.deepEqual(find('board_stage').overrides.composition.map((n) => n.elementId), ['board', 'board_frame']);
        assert.equal(cssOf('board_frame')['pointer-events'], 'none', 'the frame over the board takes no press');
    }
});

test('a shortcut acts only on the boards, and takes no keys of the platform', () => {
    const keys = shiftRows.filter((r) => r.table === 'sys_ux_keyboard_shortcut');
    const definitions = shiftRows.filter((r) => r.table === 'sys_ux_keyboard_shortcut_definition');
    assert.ok(keys.length >= 1);
    assert.equal(definitions.length, keys.length);
    const scripts = new Set(shiftRows.filter((r) => r.table === 'sys_ux_client_script').map((r) => r.sys_id));
    const pages = shiftRows.filter((r) => r.table === 'sys_ux_macroponent');
    const used = new Set(pages.flatMap((p) => Object.keys(p.fields.keyboard_shortcuts ?? {})));
    const seen = new Set();
    for (const { sys_id, fields } of keys) {
        assert.equal(fields.type, 'page_level', 'any other type listens on every page of the instance');
        assert.ok(used.has(sys_id));
        assert.ok(definitions.some((d) => d.sys_id === fields.definition && d.fields.action_key.startsWith('OPSFLOOR_')));
        const { mac, windows } = JSON.parse(fields.shortcut);
        assert.deepEqual([mac.altKey, mac.shiftKey, mac.metaKey, windows.altKey, windows.shiftKey, windows.ctrlKey], [true, false, false, true, false, false]);
        assert.equal(mac.key, windows.key);
        assert.match(mac.key, /^[A-Z1-9]$/);
        assert.notEqual(mac.key, 'Q', 'Alt+Q closes a tab');
        assert.ok(!seen.has(mac.key));
        seen.add(mac.key);
    }
    for (const page of pages) {
        for (const targets of Object.values(page.fields.keyboard_shortcuts ?? {})) {
            for (const t of targets.filter((x) => x.type === 'CLIENT_SCRIPT')) {
                assert.ok(scripts.has(t.clientScript.sysId), 'the script belongs to these pages');
                // Seen on the instance: the page is sent without the code of a script that only a shortcut names.
                const rest = JSON.stringify({ ...page.fields, keyboard_shortcuts: null });
                assert.ok(rest.includes(t.clientScript.sysId), 'something else on the page names the script too');
            }
        }
    }
});

test('Alt+P, Alt+1 and Alt+2 do the work of the buttons, and cost nothing at a wrong moment', () => {
    /** Plays the change of this moment to the choice. */
    const toChoice = (page) => {
        const steps = [];
        for (let i = 0; i < 300 && !page.shows('choices'); i += 1) {
            const lit = page.state.game.view.squares.findIndex((s) => / lit$|, lit/.test(s.name));
            const { phase } = page.state.game.run.runbook;
            if (phase !== 'input' && lit >= 0 && steps.at(-1) !== lit) steps.push(lit);
            if (phase === 'input' && steps.length) page.fire('key_pad', 'NOW_INPUT_URL#INPUT', { name: '', data: 'QWERASDFZXCV'[steps.shift()] });
            page.wait(100);
        }
        assert.ok(page.shows('choices'));
        page.wait(500);
    };
    const page = open('shift', { mode: 'runbook' }, {}, GOOD);
    for (const key of ['P', '1', '2']) assert.equal(page.command(key), true);
    page.wait(100);
    assert.equal(page.state.game.screen, 'ready', 'no run, nothing to do');
    page.click('start_button');
    until(page, 'playing');
    const { run } = page.state.game;
    page.command('1');
    page.command('2');
    assert.deepEqual([page.state.game.run.runbook.phase, page.state.game.run.score], [run.runbook.phase, run.score], 'no choice is open');

    toChoice(page);
    // In a pause the window keeps the focus, and a choice waits.
    page.fire('key_pad', 'NOW_INPUT_URL#INVALID_SET', { value: true });
    page.command('P');
    page.wait(50);
    assert.deepEqual([page.state.game.screen, page.seen.windows.at(-1)], ['paused', true]);
    page.command('P');
    page.wait(50);
    assert.equal(page.state.game.screen, 'paused', 'the same key does not go on');
    page.seen.focus.length = 0;
    page.seen.missed.length = 0;
    page.command('1');
    page.wait(300);
    assert.deepEqual([...new Set([...page.seen.focus, ...page.seen.missed])], ['resume_button'], 'the key pad behind the window does not ask for the focus');
    assert.equal(page.state.game.log.filter((line) => line.kind === 'change').length, 0);
    page.click('resume_button');
    page.wait(4000);
    assert.equal(page.state.game.screen, 'playing');
    assert.ok(page.shows('choices'));

    page.command('2');
    page.wait(100);
    assert.equal(page.shows('choices'), false);
    assert.equal(page.state.game.log.filter((line) => line.kind === 'change').length, 0, 'the change goes on with one step more');
    toChoice(page);
    page.command('1');
    page.wait(100);
    assert.equal(page.state.game.log.filter((line) => line.kind === 'change').at(-1).good, true);

    const queue = open('shift', { mode: 'live_queue' }, {}, GOOD);
    assert.deepEqual(['P', '1', '2'].map((key) => queue.command(key)), [true, false, false]);
});

// ---- one press to play: `go` in the address ----

const T0 = 1_766_000_000_000; // the clock of open() at its start
const isOn = (page) => !['ready', 'over', 'fault'].includes(page.state.game.screen);

test('a press on Play in the Lobby starts the run by itself, with a count and with no second press', () => {
    for (const mode of MODES) {
        const page = open('shift', { mode }, { pace: 'relaxed', go: String(T0 - 2000) }, GOOD);
        assert.ok(isOn(page), 'after 300 ms the run is on its way');
        assert.equal(page.state.go_used, String(T0 - 2000));
        until(page, 'playing');
        assert.deepEqual(calls(page, 'start_run'), [{ mode, pace: 'relaxed', plan: '', round: page.state.game.round }]);
        assert.deepEqual([page.state.game.pace, page.state.game.run.seed, page.state.ticket.run_id], ['relaxed', SEED, 'a'.repeat(32)]);
        assert.equal(page.state.ticket.round, page.state.game.round);
        assert.equal(page.seen.focus.at(-1), 'key_pad');
        assert.equal(page.seen.focus.includes('start_button'), false);
        assert.deepEqual(page.seen.missed, []);
        until(page, 'over');
        page.wait(2000);
        assert.equal(page.state.save.state, 'saved');
    }
});

test('an old, a future, a broken or a missing `go` starts nothing', () => {
    for (const go of [String(T0 - 16000), String(T0 + 60000), 'now', '', undefined]) {
        const page = open('shift', { mode: 'runbook' }, go === undefined ? {} : { go }, GOOD);
        assert.equal(page.state.game.screen, 'ready', `go ${go}`);
        assert.equal(calls(page, 'start_run').length, 0);
        assert.equal(page.seen.focus.at(-1), 'start_button');
        assert.equal(page.state.go_used, go || '', 'it is dealt with, so it cannot start a run later');
    }
});

test('one press starts one run: the same `go` does not start a second one, and a new one does', () => {
    const go = String(T0 - 1000);
    const page = open('shift', { mode: 'runbook' }, { go }, GOOD);
    page.change('go', go);
    page.wait(100);
    until(page, 'playing');
    page.click('pause_button');
    page.wait(200);
    page.click('ask_leave_button');
    page.wait(200);
    page.click('leave_button');
    page.wait(1200);
    page.change('go', go);
    page.wait(200);
    assert.equal(page.state.game.screen, 'ready');
    assert.equal(calls(page, 'start_run').length, 1);
    page.change('go', String(page.now()));
    until(page, 'playing');
    assert.equal(calls(page, 'start_run').length, 2);
});

test('Play in the Lobby with another pace: one run with the new pace, in both orders of the two changes', () => {
    for (const order of [['pace', 'go'], ['go', 'pace']]) {
        const page = open('shift', { mode: 'live_queue' }, {}, GOOD);
        const next = { pace: 'relaxed', go: String(page.now()) };
        // The shell writes all values first, and then tells the page about each one.
        Object.assign(page.props, next);
        for (const name of order) page.change(name, next[name]);
        until(page, 'playing');
        assert.deepEqual(calls(page, 'start_run').map((c) => c.pace), ['relaxed'], order.join());
        assert.equal(page.state.game.pace, 'relaxed');
    }
    // Nobody has proved that the shell does so. It may also write and tell one value after the other, `go` first.
    const page = open('shift', { mode: 'live_queue' }, {}, GOOD);
    page.change('go', String(page.now()));
    page.change('pace', 'relaxed');
    until(page, 'playing');
    assert.deepEqual(calls(page, 'start_run').map((c) => c.pace), ['relaxed']);
    assert.equal(page.seen.notices.some(([name]) => name === 'ADD_NOTIFICATIONS'), false, 'no word about an open shift');
});

test('Play in the Lobby never drops an open run, nor a score that is not saved', () => {
    const page = open('shift', { mode: 'runbook' }, {}, { ...GOOD, save_score: () => [50, BAD] });
    page.click('start_button');
    until(page, 'playing');
    const { round } = page.state.game;
    page.change('go', String(page.now()));
    page.wait(200);
    assert.deepEqual([page.state.game.round, isOn(page)], [round, true]);
    assert.match(page.seen.notices.at(-1)[1].items[0].content, /still open/);
    until(page, 'over');
    page.wait(2000);
    assert.equal(page.state.save.state, 'failed');
    page.change('go', String(page.now()));
    page.wait(200);
    assert.equal(page.state.save.state, 'failed');
    assert.match(page.seen.notices.at(-1)[1].items[0].content, /not saved yet/);
    assert.equal(calls(page, 'start_run').length, 1);
    page.click('again_button');
    until(page, 'playing');
    assert.equal(calls(page, 'start_run').length, 2);
});

// ---- beside the board ----

test('Briefing: rules before a run, rules in the first run, and nothing once the player knows them', () => {
    const page = open('shift', { mode: 'runbook' }, {}, GOOD);
    const { side } = page.areas;
    assert.ok(side.shows('briefing_root') && page.shows('start_button'));
    page.click('start_button');
    assert.equal(page.areas.side.props.running, 'first');
    assert.ok(page.areas.side.shows('briefing_root'));
    until(page, 'over');
    page.wait(2000);
    assert.equal(page.state.settings.knows_runbook, true);
    assert.equal(page.state.settings.knows_live_queue, false);
    const sent = calls(page, 'save_settings');
    assert.equal(sent.length, 1);
    assert.equal(JSON.parse(sent[0].value).knows_runbook, true);
    page.click('again_button');
    assert.equal(page.areas.side.props.running, 'yes');
    assert.equal(page.areas.side.shows('briefing_root'), false);
    until(page, 'over');
    page.wait(2000);
    assert.equal(calls(page, 'save_settings').length, 1, 'one save for each mode');
});

test('a player who knows the rules gets no Briefing in a run, also when the settings come after the start', () => {
    const preferences = settingsOf({ knows_live_queue: true });
    const page = open('shift', { mode: 'live_queue' }, { go: String(T0) }, { ...GOOD, preferences });
    assert.equal(page.areas.side.props.running, 'yes');
    assert.equal(page.areas.side.shows('briefing_root'), false);
    const other = open('shift', { mode: 'runbook' }, { go: String(T0) }, { ...GOOD, preferences });
    assert.equal(other.areas.side.props.running, 'first', 'each mode has its own rules');
});

test('the chase stands beside the board from the count to the end, and each choice says what it does', () => {
    for (const mode of MODES) {
        const page = open('shift', { mode }, {}, GOOD);
        assert.equal(page.shows('chase'), false);
        page.click('start_button');
        assert.equal(page.shows('chase'), true);
        until(page, 'playing');
        assert.equal(page.shows('chase'), true);
        assert.equal(typeof page.get('chase_bar', 'value'), 'number');
        assert.ok(page.get('chase_bar', 'max') >= 1);
        until(page, 'over');
        page.wait(50);
        assert.equal(page.shows('chase'), false, 'Handover has the place');
    }
});

test('less motion: the switch of the platform reaches the game, and the score does not roll', () => {
    const motion = { preferences: [{ name: 'glide.polaris.animation_disabled', value: 'true' }] };
    for (const [server, calm] of [[{}, false], [{ motion }, true], [{ motion: { preferences: [{ name: 'glide.polaris.animation_disabled', value: 'false' }] } }, false]]) {
        const page = open('shift', { mode: 'runbook' }, {}, { ...GOOD, ...server });
        assert.equal(Boolean(page.state.game.calm), calm);
        page.click('start_button');
        until(page, 'playing');
        assert.equal(Boolean(page.state.game.calm), calm, 'the start keeps it');
    }
});

/** Handover alone, with the facts of a run that never was. */
const RESULT = { runbook: { mode: 'runbook', score: 0, endReason: 'all_changes_used', bestLength: 5, hoursFinished: 0,
    runbook: { changesClosed: 6, changesFailed: 0, lostByAdding: 0, backoutsSaved: 0 } },
live_queue: { mode: 'live_queue', score: 0, endReason: 'shift_complete', bestLength: 0, hoursFinished: 8,
    live: { problemsFixed: 1, problemsEscalated: 0, bestStreak: 12, holdsPressed: 0, worstSquare: null } } };
function handoverOf(mode, { pace = 'standard', result, save, ...more } = {}) {
    const page = open('shift', { mode }, {}, GOOD);
    const facts = { round: 1, pace, calm: false, caller: 'Printer is on fire.', practice: false, best: 40, before: 1000000, log: [], result: { ...RESULT[mode], ...result },
        save: { state: 'saved', number: 'OFS1', sys_id: 'b', rank: 1, is_best: false, message: 'Score saved.', ...save }, ...more };
    page.send('MACROPONENT_VIEWPORT_LOAD_REQUESTED', { viewportElementId: 'side', route: 'handover', fields: { mode }, params: { facts } });
    return Object.assign(page.areas.side, { wait: page.wait, facts });
}

test('Handover: the grade, its stars and the way to the next one, on each limit and one point below', () => {
    const num = (n) => n.toLocaleString('en-US');
    for (const mode of MODES) {
        for (const pace of ['standard', 'relaxed']) {
            GRADE_AT[mode][pace].forEach((limit, i, limits) => {
                const at = (score) => { const side = handoverOf(mode, { pace, result: { score } }); return [side.get('handover_stars', 'rating'), side.get('handover_grade', 'text')]; };
                assert.deepEqual(at(limit - 1), [i + 1, `${GRADES[i]}. 1 more for ${GRADES[i + 1]}.`]);
                assert.deepEqual(at(limit), [i + 2, i === 3 ? 'Major incident manager. The top grade.' : `${GRADES[i + 1]}. ${num(limits[i + 1] - limit)} more for ${GRADES[i + 2]}.`]);
            });
        }
    }
});

test('Handover: the score rolls from 0 once, and stands still for a player who wants less motion', () => {
    const side = handoverOf('runbook', { result: { score: 1240 } });
    const shown = () => side.get('handover_score', 'items')[0].label;
    assert.equal(shown(), '0');
    side.wait(310);
    assert.equal(shown(), '1,240');
    side.change('facts', { ...side.facts, save: { ...side.facts.save, message: 'Score saved. Your best so far.' } });
    assert.equal(shown(), '1,240', 'an answer of the save does not start it again');
    const calm = handoverOf('runbook', { calm: true, result: { score: 1240 } });
    assert.equal(calm.get('handover_score', 'items')[0].label, '1,240');
});

test('Handover: NEW BEST only for a saved best, and with less motion it does not pop', () => {
    const best = handoverOf('live_queue', { before: 849, result: { score: 850 }, save: { is_best: true } });
    assert.equal(best.shows('handover_stamp'), true);
    assert.equal(best.get('handover_stamp', 'text'), 'NEW BEST');
    assert.match(best.get('handover_stamp', 'css'), /animation: pop [^;]*;.*prefers-reduced-motion/);
    assert.doesNotMatch(best.get('handover_stamp', 'css'), /infinite/);
    assert.doesNotMatch(handoverOf('live_queue', { calm: true, before: 849, result: { score: 850 }, save: { is_best: true } }).get('handover_stamp', 'css'), /animation/);
    assert.equal(handoverOf('live_queue').shows('handover_stamp'), false);
    assert.equal(handoverOf('live_queue', { practice: true, before: 849, result: { score: 850 }, save: { is_best: true } }).shows('handover_stamp'), false);
    // The server says is_best when no score is higher, so also for an equal one and for a first shift of 0 points.
    for (const [before, score, isBest] of [[850, 850, false], [850, 851, true], [null, 0, false], [0, 0, false], [null, 1, true]]) {
        const side = handoverOf('runbook', { before, result: { score, endReason: 'three_failed' }, save: { is_best: true } });
        side.wait(400);
        assert.deepEqual([side.shows('handover_stamp'), side.state.cheer.map((one) => one.name)], [isBest, isBest ? ['best'] : []], `${score} after ${before}`);
    }
    assert.equal(handoverOf('live_queue', { practice: true }).shows('handover_save'), true, 'a practice run says so in the box');
});

test('Handover: one picture for a run, the rarest reason first', () => {
    const early = { score: 40, endReason: 'budget_spent', hoursFinished: 1 };
    const cheer = (more) => { const side = handoverOf('live_queue', more); side.wait(400); return side.state.cheer.map((one) => one.name).join(); };
    assert.equal(cheer({ before: null, result: { score: 3000 }, save: { is_best: true } }), 'grade');
    assert.equal(cheer({ before: 2999, result: { score: 3000 }, save: { is_best: true } }), 'grade');
    assert.equal(cheer({ before: 3000, result: { score: 3001 }, save: { is_best: true } }), 'best');
    assert.equal(cheer({ before: null, result: early, save: { is_best: true } }), 'best', 'the first score of a player');
    assert.equal(cheer({ before: 9000, result: early, daily: true }), 'daily');
    assert.equal(cheer({ before: 9000 }), 'shift_done');
    assert.equal(cheer({ before: 9000, result: early }), '', 'a short shift has no picture, and no sad one');
    assert.equal(cheer({ before: 9000, save: { state: 'saving' } }), '', 'it waits for the save');
    assert.equal(cheer({ before: 9000, save: { state: 'failed' } }), '', 'no party beside "not saved"');
    assert.equal(cheer({ before: null, result: { score: 3000 }, practice: true, save: { state: 'practice', is_best: true } }), 'shift_done', 'practice wins no grade');
    assert.equal(cheer({ before: null, calm: true, result: { score: 3000 }, save: { is_best: true } }), '', 'less motion');
});

test('Handover: the picture leaves the page before the next one comes, and the same facts do not play it again', () => {
    const side = handoverOf('live_queue', { before: 849, result: { score: 850 }, save: { state: 'failed' } });
    const src = () => side.state.cheer.map((one) => side.get('handover_cheer', 'src', { item: one })).join();
    const URL_OF = (name) => `/api/x_906694_opsfloor/game/animations/${name}?v=1`;
    side.wait(400);
    assert.equal(src(), '');
    // Save again works, and it was a best score.
    const won = { ...side.facts, save: { ...side.facts.save, state: 'saved', is_best: true } };
    side.change('facts', won);
    assert.equal(src(), '', 'not at once');
    side.wait(400);
    assert.equal(src(), URL_OF('best'));
    assert.deepEqual([side.get('handover_cheer', 'autoplay'), side.get('handover_cheer', 'loop')], [true, false]);
    side.change('facts', { ...won });
    assert.equal(src(), URL_OF('best'), 'the same facts leave it alone');
    // The next run on the same page: away at once, and then its own picture, also when it is the same one.
    const next = { ...side.facts, round: 2, save: { ...side.facts.save, state: 'saving' } };
    side.change('facts', next);
    assert.equal(src(), '');
    side.change('facts', { ...next, save: { ...next.save, state: 'saved', is_best: true } });
    side.wait(400);
    assert.equal(src(), URL_OF('best'));
    side.fire('handover_cheer', '#FETCH_FAILED', {});
    assert.equal(src(), '', 'a file that does not come is taken away');
});

test('Handover: the Animation stands in a repeater and is never hidden, or the platform does not play it', () => {
    // It reads its file at COMPONENT_DOM_READY, once for each element. isHidden keeps the element: see src/native/cheer.js.
    const side = handoverOf('live_queue');
    const { definition, repeatWith, overrides } = side.node('handover_cheer_list');
    assert.equal(definition.type, 'REPEATER');
    assert.deepEqual(repeatWith.binding.address, ['cheer']);
    assert.deepEqual(overrides.composition.map((n) => [n.elementId, n.isHidden?.value ?? null]), [['handover_cheer', null]]);
    assert.equal(side.shows('handover_picture'), true, 'its place is there from the start');
    assert.equal(handoverOf('live_queue', { calm: true }).shows('handover_picture'), false);
});

test('Handover: a new grade stands in words too, and a whole run brings the old best with it', () => {
    assert.match(handoverOf('live_queue', { before: 2999, result: { score: 3000 }, save: { is_best: true } }).get('handover_grade', 'text'), /^New grade: Analyst\. /);
    assert.doesNotMatch(handoverOf('live_queue', { before: 3000, result: { score: 3001 } }).get('handover_grade', 'text'), /New grade/);
    const page = open('shift', { mode: 'live_queue' }, {}, GOOD);
    page.click('start_button');
    until(page, 'over');
    page.wait(3000);
    assert.equal(page.areas.side.props.facts.before, page.state.ticket.before);
});

test('Handover: how far the shift came, with no blame', () => {
    const label = (mode, more) => { const side = handoverOf(mode, more); return [side.get('handover_result', 'label'), side.get('handover_result', 'color')]; };
    assert.deepEqual(label('runbook'), ['Complete', 'positive']);
    assert.deepEqual(label('live_queue'), ['Complete', 'positive']);
    assert.deepEqual(label('runbook', { result: { endReason: 'three_failed', runbook: { ...RESULT.runbook.runbook, changesClosed: 2, changesFailed: 3 } } }), ['2 of 6 changes closed', 'low']);
    assert.deepEqual(label('live_queue', { result: { endReason: 'budget_spent', hoursFinished: 5 } }), ['Reached hour 6', 'low']);
    assert.deepEqual(label('runbook', { practice: true }), ['PRACTICE', 'info']);
});

test('Handover: the order of the parts, and one caller with a line of his own', () => {
    const side = handoverOf('live_queue');
    const all = nodesOf(side.node('handover_root').overrides.composition).map((n) => n.elementId);
    const order = ['handover_heading', 'handover_score', 'handover_stamp', 'handover_stars', 'handover_grade', 'handover_saved', 'handover_save', 'handover_change_mode', 'handover_lesson',
        'handover_caller', 'handover_facts', 'handover_more'];
    assert.deepEqual(all.filter((id) => order.includes(id)), order);
    assert.equal(side.get('handover_caller', 'text'), 'Printer is on fire.');
    for (const mode of MODES) {
        const page = open('shift', { mode }, {}, GOOD);
        page.click('start_button');
        until(page, 'over');
        page.wait(2000);
        const caller = page.areas.side.get('handover_caller', 'text');
        assert.equal(caller, mode === 'live_queue' ? CALLERS[SEED % CALLERS.length] : page.state.game.view.caller[0].label);
        assert.ok(caller || mode === 'runbook');
    }
});

test('a best score is only looked for in this season', async () => {
    assert.equal(SEASON, `^engine_version=${ENGINE_VERSION}`);
    const lists = readFileSync(new URL('../../src/fluent/native/lists.now.ts', import.meta.url), 'utf8');
    assert.equal(/^const SEASON = '(.*)'$/m.exec(lists)[1], SEASON, 'the Fluent file has a text of its own');
    const files = readdirSync(new URL('../../src/native/pages/', import.meta.url)).filter((f) => f.endsWith('.mjs'));
    const reads = [];
    for (const file of files) {
        const { records } = await import(new URL(`../../src/native/pages/${file}`, import.meta.url));
        for (const { table, fields } of records) {
            if (table === 'sys_ux_macroponent') for (const d of fields.data ?? []) reads.push([`${fields.name}, ${d.elementId}`, JSON.stringify(d.inputValues), fields]);
            if (/^par_/.test(table)) reads.push([fields.name, JSON.stringify(fields).replaceAll('\\"', '"'), fields]);
        }
    }
    const best = reads.filter(([, text]) => /"orderBy[^:]*":\{[^}]*"value":"score"|"aggregateFunction":"(MAX|AVG|BOXPLOT)"[^}]*"score"|"score"[^}]*"aggregateFunction":"(MAX|AVG|BOXPLOT)"/.test(text));
    // These three read the shifts that the player has picked, by their ids.
    const picked = ['Ops Floor Debrief, picked_score', 'Ops Floor Debrief, compare_rows', 'Ops Floor Score sheet, this_shift'];
    const rest = best.filter(([name]) => !picked.includes(name));
    assert.ok(rest.length >= 12, `only ${rest.length} reads of a best score`);
    for (const [name, text, fields] of rest) {
        const byState = text.includes('list_query') && fields.state_properties.some((x) => x.name === 'season' && x.initialValue.value === SEASON);
        assert.ok(byState || text.includes('engine_version='), `${name} mixes the seasons`);
    }
    assert.equal(lists.match(/fixedQuery: `mode=\w+\^pace=\w+\$\{SEASON\}`/g).length, 4);
});

// ---- the shift of the day ----

const DAY = 'daily-2026-12-17';
const daily = (server = {}, params = {}) => open('shift', { mode: 'runbook' }, { plan: DAY, ...params }, { ...GOOD, ...server });

test('daily: the ranked try tells the server that its board has opened, and the save tells the place of the day', () => {
    const page = daily({ save_score: (input) => { const [ms, name, out] = saved(input); return [ms, name, { ...out, data: { ...out.data, daily: { place: 2, of: 7, streak: 3 } } }]; } });
    page.click('start_button');
    until(page, 'playing');
    assert.equal(calls(page, 'start_run')[0].plan, DAY);
    assert.deepEqual(calls(page, 'daily_note'), [{ run_id: 'a'.repeat(32), note: 'opened', round: page.state.game.round }]);
    until(page, 'over');
    page.wait(2000);
    assert.match(page.state.save.message, /Shift of the day: place 2 of 7\.$/);
    assert.equal(calls(page, 'daily_note').length, 1);
    assert.deepEqual(page.areas.side.state.cheer, [{ name: 'daily' }], 'the picture of the day');
});

for (const [why, answer] of Object.entries({
    'no answer': () => [1e9],
    'an error': () => [50, BAD],
    'a refusal with no seed': ({ round }) => [50, OK, { ok: false, round, code: 'daily_open', message: 'Your ranked try is still open.' }],
    'an answer after 12 seconds': (input) => [12000, started(input)[1], started(input)[2]],
})) {
    test(`daily: ${why} starts no run, sends no note, and a new start works`, () => {
        const page = daily({ start_run: (input, n) => (n === 1 ? answer(input) : started(input)) });
        page.click('start_button');
        page.wait(11000);
        assert.equal(page.state.game.screen, 'ready');
        page.wait(5000);
        assert.equal(page.state.game.screen, 'ready');
        assert.deepEqual(page.state.game.view.tone, []);
        assert.equal(calls(page, 'daily_note').length, 0);
        const told = page.seen.notices.filter(([name]) => name === 'ADD_NOTIFICATIONS').at(-1)[1].items[0];
        assert.match(told.content, /still open|not used up/);
        page.click('start_button');
        until(page, 'playing');
        assert.equal(calls(page, 'daily_note').length, 1);
    });
}

for (const [why, answer] of Object.entries({
    'no answer': () => [1e9],
    'an error': () => [50, BAD],
    'a refusal that can go better': ({ round }) => [50, OK, { ok: false, round, code: 'save_failed', message: 'No.' }],
})) {
    test(`daily: ${why} to the note "opened": the run does not wait, and the note goes out again until the server has it`, () => {
        const page = daily({ daily_note: (input, n) => (n < 4 ? answer(input) : noted(input)) });
        page.click('start_button');
        page.wait(250);
        assert.equal(page.state.game.screen, 'counting', 'the run has begun');
        const notes = () => calls(page, 'daily_note').length;
        assert.equal(notes(), 1);
        page.wait(3000);
        assert.equal(notes(), 2, 'before the server allows a second start');
        until(page, 'over');
        page.wait(60000);
        assert.equal(notes(), 4);
        assert.ok(calls(page, 'daily_note').every((c) => c.note === 'opened' && c.run_id === 'a'.repeat(32)));
        assert.equal(page.state.telling.note, '', 'the server has it');
    });
}

test('daily: the note of an old run stops when the next one starts', () => {
    const page = daily({ daily_note: () => [1e9], start_run: (input, n) => (n === 1 ? started(input) : [50, OK, { ok: false, round: input.round, code: 'daily_used', message: 'Your ranked try of today is done.', seed: SEED }]) });
    page.click('start_button');
    until(page, 'over');
    page.wait(2000);
    page.click('again_button');
    page.wait(500);
    const { length } = calls(page, 'daily_note');
    page.wait(3600000);
    assert.equal(calls(page, 'daily_note').length, length);
});

test('daily: after the ranked try each start is practice on the board of the day', () => {
    const page = daily({ start_run: ({ round }) => [50, OK, { ok: false, round, code: 'daily_used', message: 'Your ranked try of today is done.', seed: SEED }] });
    page.click('start_button');
    until(page, 'playing');
    assert.deepEqual([page.state.game.screen, page.state.game.run.seed, page.state.ticket.practice], ['playing', SEED, true]);
    until(page, 'over');
    page.wait(100);
    assert.equal(page.state.save.state, 'practice');
    assert.equal(calls(page, 'daily_note').length, 0);
});

test('daily: leaving the ranked try ends it on the server', () => {
    const page = daily();
    page.click('start_button');
    until(page, 'playing');
    page.click('pause_button');
    page.wait(1100);
    page.click('ask_leave_button');
    page.wait(100);
    assert.match(page.seen.aria.at(-1).message, /one ranked try/);
    page.click('leave_button');
    page.wait(1500);
    assert.equal(page.state.game.screen, 'ready');
    assert.deepEqual(calls(page, 'daily_note').map((c) => c.note), ['opened', 'left']);
});

/** Presses Pause and leaves the run. */
const leaveRun = (page) => {
    page.click('pause_button');
    page.wait(1100);
    page.click('ask_leave_button');
    page.wait(100);
    page.click('leave_button');
};

test('daily: the note "left" goes out until the server has it, and "opened" never follows it', () => {
    for (const lag of [0, 3]) for (const lost of [() => [1e9], () => [50, BAD], ({ round }) => [50, OK, { ok: false, round, code: 'save_failed', message: 'No.' }]]) {
        // The notes that are lost: the first ones of both kinds, or only "left".
        for (const isLost of [(input, n) => n <= 5, (input, n) => input.note === 'left' && n <= 4]) {
            const page = daily({ lag, daily_note: (input, n) => (isLost(input, n) ? lost(input) : noted(input)) });
            page.click('start_button');
            page.wait(2500);
            leaveRun(page);
            page.wait(600000);
            const notes = calls(page, 'daily_note').map((c) => c.note);
            assert.match(notes.join(), /^(opened,)+left(,left)+$/);
            assert.ok(calls(page, 'daily_note').every((c) => c.run_id === 'a'.repeat(32)));
            assert.ok(notes.length <= 6 && page.state.telling.note === '', 'it stops with the answer');
        }
    }
    // The answer to "opened" is late. It must not count as the answer to "left".
    const late = daily({ daily_note: (input, n) => (n === 1 ? [4100, ...noted(input).slice(1)] : n < 4 ? [50, BAD] : noted(input)) });
    late.click('start_button');
    late.wait(2000);
    leaveRun(late);
    late.wait(60000);
    assert.equal(calls(late, 'daily_note').at(-1).note, 'left');
    assert.equal(late.state.telling.note, '');
});

test('daily: a new start sends a lost "left" once more and does not wait for it', () => {
    let isLeft = false;
    const page = daily({ daily_note: (input, n) => { if (input.note === 'left' && n < 3) return [50, BAD]; isLeft = isLeft || input.note === 'left'; return noted(input); },
        start_run: (input, n) => (n === 1 ? started(input) : [50, OK, { ok: false, round: input.round, ...(isLeft ? { code: 'daily_used', message: 'Done.', seed: SEED } : { code: 'daily_open', message: 'Still open.' }) }]) });
    page.click('start_button');
    page.wait(2500);
    leaveRun(page);
    page.wait(500);
    page.click('start_button');
    assert.deepEqual(page.seen.calls.slice(-2).map(([name, input]) => input.note ?? name), ['left', 'start_run'], 'both at once');
    until(page, 'playing');
    assert.equal(page.state.ticket.practice, true);
    page.wait(60000);
    assert.deepEqual(calls(page, 'daily_note').map((c) => c.note), ['opened', 'left', 'left']);
    // A server that never answers a note holds up no start.
    const silent = daily({ daily_note: () => [1e9] });
    silent.click('start_button');
    silent.wait(2500);
    leaveRun(silent);
    silent.wait(100);
    silent.click('start_button');
    until(silent, 'playing');
});

test('daily: Play again cannot drop a ranked score that is not saved yet', () => {
    const page = daily({ save_score: (input, n) => (n === 1 ? [50, BAD] : saved(input)) });
    page.click('start_button');
    until(page, 'over');
    page.wait(2000);
    assert.equal(page.state.save.state, 'failed');
    page.click('again_button');
    page.wait(500);
    assert.deepEqual([page.state.game.screen, page.state.save.state, calls(page, 'start_run').length], ['over', 'failed', 1]);
    page.areas.side.click('handover_save_again');
    page.wait(1000);
    assert.equal(page.state.save.state, 'saved');
});

test('daily: another shift from the Lobby while the ranked score is not saved: the advice works', () => {
    const page = daily({ save_score: (input, n) => (n === 1 ? [50, BAD] : saved(input)) });
    page.click('start_button');
    until(page, 'over');
    page.wait(2000);
    page.change('plan', '');
    const { content } = page.seen.notices.filter(([name]) => name === 'ADD_NOTIFICATIONS').at(-1)[1].items[0];
    assert.equal(content, 'The score of your ranked try is not saved yet. Press Save again first. Then Play again starts the new shift.');
    page.areas.side.click('handover_save_again');
    page.wait(1000);
    assert.equal(page.state.save.state, 'saved');
    page.click('again_button');
    until(page, 'playing');
    assert.deepEqual(calls(page, 'start_run').map((c) => c.plan), [DAY, '']);
});

test('daily: a refusal for good ends the try, and Play again is practice', () => {
    const page = daily({ save_score: ({ round }) => [50, OK, { ok: false, round, code: 'run_expired', message: 'This run is too old to save.' }],
        start_run: (input, n) => (n === 1 ? started(input) : [50, OK, { ok: false, round: input.round, code: 'daily_used', message: 'Your ranked try of today is done.', seed: SEED }]) });
    page.click('start_button');
    until(page, 'over');
    page.wait(2000);
    assert.equal(page.state.save.state, 'failed');
    assert.deepEqual(calls(page, 'daily_note').map((c) => c.note), ['opened', 'left']);
    assert.equal(page.shows('save_again_button'), false);
    page.click('again_button');
    until(page, 'playing');
    assert.deepEqual([page.state.ticket.practice, page.state.ticket.ranked], [true, false]);
});

test('daily: after a reload the page says what Start does, and a normal page says nothing', () => {
    const told = (page) => page.seen.notices.filter(([name]) => name === 'ADD_NOTIFICATIONS').map(([, payload]) => payload.items[0].content).join();
    assert.match(told(daily()), /Start uses your one ranked try/);
    assert.equal(told(open('shift', { mode: 'runbook' }, {}, GOOD)), '');
});

test('daily: a press in the Lobby starts the ranked try at once', () => {
    const page = daily({}, { go: String(T0 - 1000) });
    until(page, 'playing');
    assert.deepEqual([calls(page, 'start_run')[0].plan, calls(page, 'daily_note').length], [DAY, 1]);
});

test('an early setting holds when the switch against motion answers after the settings', () => {
    const OLD = { muted: false, say_steps: false, skip_notice: true, lit: 'green', knows_runbook: true, knows_live_queue: true };
    const preferences = { preferences: [{ name: 'x_906694_opsfloor.settings', value: JSON.stringify(OLD) }] };
    for (const motion of [1900, 2000, 2100]) {
        for (const lag of [0, 3]) {
            const page = open('shift', { mode: 'runbook' }, {}, { ...GOOD, lag, openMs: 500, readMs: { preferences: 2000, motion }, preferences, save_settings: () => [20, OK, {}] });
            page.click('sound_button');
            page.wait(3000);
            assert.equal(page.state.settings.muted, true, `motion ${motion}, lag ${lag}`);
            page.click('steps_button');
            page.wait(100);
            assert.deepEqual(JSON.parse(calls(page, 'save_settings').at(-1).value), { ...OLD, muted: true, say_steps: true });
        }
    }
});

test('one press on Play in the Lobby starts one run, in whatever order the address and the page come', () => {
    const orders = [['screen', 'pace', 'plan', 'go'], ['go', 'plan', 'pace', 'screen'], ['plan', 'go', 'screen', 'pace'], ['pace', 'plan', 'screen', 'go']];
    for (const plan of ['', DAY]) for (const lag of [0, 3]) for (const together of [true, false]) for (const order of orders) {
        const page = open('shift', { mode: 'runbook' }, { screen: { isActive: true }, pace: 'standard', plan: '' }, { ...GOOD, lag });
        page.change('screen', { isActive: false });
        page.wait(3000);
        const next = { go: String(page.now()), pace: 'relaxed', plan, screen: { isActive: true } };
        if (together) Object.assign(page.props, next);
        for (const name of order) page.change(name, next[name]);
        page.wait(5000);
        assert.deepEqual([calls(page, 'start_run').length, page.state.game.screen, page.state.game.pace], [1, 'playing', 'relaxed'], `${plan} lag ${lag} ${order}`);
    }
});

test('Save again pressed twice, or a key that stays down, starts no new run', () => {
    for (const gaps of [[150], [500], [150, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90]]) {
        const page = open('shift', { mode: 'runbook' }, {}, { ...GOOD, save_score: (input, n) => (n === 1 ? [50, BAD] : [1500, ...saved(input).slice(1)]) });
        page.click('start_button');
        until(page, 'over');
        page.wait(3000);
        page.click('save_again_button');
        for (const gap of gaps) {
            page.wait(gap);
            page.click(page.seen.focus.at(-1));
        }
        page.wait(4000);
        assert.deepEqual([calls(page, 'start_run').length, page.state.game.screen, page.state.save.state], [1, 'over', 'saved'], String(gaps));
        page.click('again_button');
        until(page, 'playing');
    }
});

test('daily: a press that got too old on a hidden page says what Start will use, and says it once', () => {
    const said = (page) => page.seen.notices.filter(([, sent]) => /one ranked try/.test(sent.items?.[0]?.content)).length;
    const page = open('shift', { mode: 'runbook' }, { plan: DAY, pace: 'standard', go: String(T0), screen: { isActive: false } }, GOOD);
    page.wait(20000);
    assert.equal(said(page), 0);
    for (const isActive of [true, false, true]) {
        page.change('screen', { isActive });
        page.wait(1000);
    }
    assert.deepEqual([said(page), page.state.game.screen, calls(page, 'start_run').length], [1, 'ready', 0]);
    // A reload with an old press in the address says it when the page opens, and not again after a visit to another page.
    const late = open('shift', { mode: 'runbook' }, { plan: DAY, pace: 'standard', go: String(T0 - 60000), screen: { isActive: true } }, GOOD);
    for (const isActive of [false, true]) {
        late.change('screen', { isActive });
        late.wait(1000);
    }
    assert.equal(said(late), 1);
});
