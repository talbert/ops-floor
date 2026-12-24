// Runs the client scripts of each probe page with a stand-in for the page: a virtual clock, a first in, first
// out queue for setState, and an api.state copy that is as old as the script. It proves the scripts, not the platform.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const records = JSON.parse(read('records.json'));
const INCLUDE = 'x_906694_ofprobe.probe_tools';
const page = (route) => {
    const type = records.find((r) => r.table === 'sys_ux_app_route' && r.fields.route_type === route).fields.screen_type;
    const id = records.find((r) => r.table === 'sys_ux_screen' && r.fields.screen_type === type).fields.macroponent;
    return records.find((r) => r.sys_id === id).fields;
};

/** The stand-in. `delay` is the time from setState to its update function, `slow` makes timers late, `stale` gives
 * update functions the old copy, as a broken platform would. */
function open(route, { delay = 1, slow = () => 0, stale = false } = {}) {
    let now = 1_000_000;
    let order = 0;
    const jobs = [];
    const at = (ms, fn) => { const id = (order += 1); jobs.push({ id, when: now + Math.max(0, ms), fn }); return id; };
    const fake = { now: () => now };
    const { state_properties, composition, internal_event_mappings } = page(route);
    const state = Object.fromEntries(state_properties.map((p) => [p.name, structuredClone(p.initialValue.value)]));
    const seen = { emit: [], focus: [], dirty: [], console: [], writes: 0 };
    const props = {};
    const helpers = {
        timing: { setTimeout: (fn, ms) => at(ms + slow(), fn), clearTimeout: (id) => {
            const i = jobs.findIndex((j) => j.id === id);
            if (i >= 0) jobs.splice(i, 1);
        } },
        focus: (id) => seen.focus.push(id),
        screen: { updateStatus: (s) => seen.dirty.push(s) },
    };
    const compile = (source, name) => new Function('Date', 'console', 'setTimeout', 'globalThis', 'process', `${source}\nreturn ${name};`)(
        fake, { info: (m) => seen.console.push(m) }, undefined, undefined, undefined);
    const makeApi = () => {
        const copy = Object.freeze({ ...state });
        const api = { state: copy, context: { props }, emit: (...a) => seen.emit.push(a) };
        api.setState = (name, value) => {
            assert.ok(name in state, `unknown state ${name}`);
            // Same delay for all, so the order of the calls stays.
            at(delay, () => {
                const next = typeof value === 'function' ? value({ currentValue: stale ? copy[name] : state[name], api: makeApi() }) : value;
                if (next !== state[name]) seen.writes += 1;
                state[name] = next;
            });
        };
        return api;
    };
    const script = (sysId, event) => {
        const row = records.find((r) => r.sys_id === sysId).fields;
        assert.ok(row.includes);
        const include = compile(records.find((r) => r.sys_id === row.includes).fields.script, 'include');
        const imports = { [INCLUDE]: (api, h) => include({ imports: {} }, api, h) };
        compile(row.script, 'handler')({ api: makeApi(), event, helpers, imports });
    };
    const nodes = [];
    const walk = (list) => list.forEach((n) => { nodes.push(n); walk(n.overrides?.composition ?? []); });
    walk(composition);
    const go = (until) => {
        for (;;) {
            jobs.sort((a, b) => a.when - b.when || a.id - b.id);
            if (!jobs.length || jobs[0].when > until) break;
            const job = jobs.shift();
            now = Math.max(now, job.when);
            job.fn();
        }
        now = until;
    };
    return {
        state, seen, props, nodes,
        wait: (ms) => go(now + ms),
        report: (key) => JSON.parse(key ?? state.report ?? state.game.report),
        fire: (elementId, name, payload = {}) => nodes.find((n) => n.elementId === elementId).eventMappings
            .filter((m) => m.sourceEventApiName.endsWith(`#${name}`))
            .forEach((m) => script(m.targets[0].clientScript.sysId, { elementId, name: m.sourceEventApiName, payload, context: {} })),
        pageEvent: (name, payload = {}) => script(internal_event_mappings[name][0].clientScript.sysId, { name: `sn_uxf.${name}`, payload, context: {} }),
        press: (elementId) => nodes.find((n) => n.elementId === elementId).eventMappings
            .forEach((m) => script(m.targets[0].clientScript.sysId, { elementId, name: m.sourceEventApiName, payload: {}, context: {} })),
    };
}

test('every binding on every page finds a value', () => {
    for (const r of records.filter((x) => x.table === 'sys_ux_app_route')) {
        const p = open(r.fields.route_type);
        JSON.stringify(p.nodes, (key, value) => {
            if (value?.type === 'STATE_BINDING') {
                const got = value.binding.address.reduce((o, k) => o?.[k], p.state);
                assert.notEqual(got, undefined, `${r.fields.route_type}: ${value.binding.address}`);
            }
            return value;
        });
    }
});

test('P1 measures ten steps, and cleared timers do not fire', () => {
    const p = open('p1-clock');
    p.press('start'); p.wait(9000);
    const r = p.report();
    assert.equal(r.status, 'done');
    assert.deepEqual(r.stepsPlanReal.map(([plan]) => plan), [600, 1200, 1800, 2400, 3000, 3600, 4200, 4800, 5400, 6000]);
    assert.ok(r.lateMs.max <= 2, JSON.stringify(r.lateMs));
    assert.equal(r.mostRunsForOneCall, 1);
    assert.equal(r.setCalls, r.updateRuns);
    assert.deepEqual(r.clearedTimers, { made: 20, fired: 0, firedBeforeClear: 0, controlFired: 1 });
    assert.deepEqual(r.currentValue, { old: 0, new: 10 });
    assert.deepEqual(r.apiStateInTimer, { old: 10, new: 0 });
    assert.equal(r.oldTimersThatFired, 0);
    p.press('start'); p.wait(2000); p.press('reset'); p.wait(3000);
    assert.deepEqual(p.report(), { probe: 'P1', status: 'reset', clearedARunningTimer: true, oldTimersThatFired: 0 });
});

test('P1 says so when currentValue is old', () => {
    const p = open('p1-clock', { stale: true });
    p.press('start'); p.wait(9000);
    const r = p.report();
    assert.equal(r.status, 'stopped before the end');
    assert.ok(r.currentValue.old > 0, JSON.stringify(r));
});

test('P1 does not blame a clear that came after a late timer', () => {
    const p = open('p1-clock', { slow: () => 0, delay: 150 });
    p.press('start'); p.wait(15000);
    const { clearedTimers } = p.report();
    assert.equal(clearedTimers.fired, 0);
    assert.equal(clearedTimers.firedBeforeClear, 10);
});

for (const route of ['p2-fixed', 'p2-repeater']) {
    test(`P2 ${route}: 600 writes, then 60 lights`, () => {
        const p = open(route);
        const squares = () => (route === 'p2-fixed' ? Array.from({ length: 12 }, (_, i) => p.state.game.view[`s${i}`]) : p.state.game.view.squares);
        p.press('start'); p.wait(550);
        const before = squares();
        p.wait(100);
        assert.equal(squares().filter((s, i) => s !== before[i]).length, 1, 'one square changes');
        p.wait(90000);
        const r = p.report();
        const times = JSON.parse(p.state.times);
        assert.equal(r.status, 'done');
        assert.equal(times.at.length, 720);
        assert.ok(Math.abs(times.at[0] - 100) <= 1, "the time of the setState call");
        assert.equal(r.A.writes, 600);
        assert.equal(r.B.lights, 60);
        assert.equal(r.B.realGapMs.n, 59);
        assert.ok(Math.abs(r.B.realLitMs.min - 280) <= 2 && Math.abs(r.B.realGapMs.max - 120) <= 2, JSON.stringify(r.B));
        assert.ok(Math.abs(r.A.realEveryMs.p95 - 100) <= 2);
        assert.equal(r.oldTimersThatFired, 0);
        assert.equal(r.setCalls, 720);
        const marks = squares().map((s) => s.css.match(/\/\*w(\d+) (\w+)\*\//));
        assert.equal(Math.max(...marks.map((m) => Number(m[1]))), 720);
        assert.ok(marks.every((m) => m[2] === 'idle'));
        p.press('start'); p.wait(3000); p.press('reset'); p.wait(3000);
        assert.equal(p.report().status, 'ready');
        assert.equal(p.state.game.timer, null);
    });
}

test('P2 with late timers moves the clock and shortens no light', () => {
    let i = 0;
    const p = open('p2-fixed', { slow: () => ((i += 1) % 20 ? 3 : 250) });
    p.press('start'); p.wait(120000);
    const r = p.report();
    assert.ok(r.clockMoved > 0);
    assert.ok(r.B.realLitMs.min >= 270, JSON.stringify(r.B));
});

test('P3 counts one event for each press and changes the spoken name', () => {
    const p = open('p3-card');
    p.press('square_0'); p.wait(500); p.press('square_4'); p.wait(40); p.press('square_4'); p.wait(40);
    const r = p.report();
    assert.deepEqual(r.counts, { square_0: 1, square_4: 2 });
    assert.equal(r.clicks, 3);
    assert.equal(r.gapsUnder70, 1);
    assert.equal(p.state.game.view.s4.name, 'Service Desk, 2 presses');
    assert.equal(r.seenLagMs.n, 3);
    assert.deepEqual(r.apiStateAtStart, { old: 0, new: 3 });
    p.press('reset'); p.wait(10);
    assert.equal(p.report().clicks, 0);
    assert.equal(p.report().ownLagMs.n, 1, 'reset clears the lag measures');
    for (let i = 0; i < 350; i += 1) { p.press('square_0'); p.wait(33); }
    assert.equal(p.report().clicks, 350);
});

test('P4 reads new letters, drops a held key, and gives focus back', () => {
    const p = open('p4-keys');
    const type = (text, ms) => { p.fire('key_pad', 'INPUT', { fieldValue: text, data: text.slice(-1) }); p.wait(ms); };
    p.press('start'); p.wait(10);
    type('q', 100); type('qq', 30); type('qqq', 100); type('qqqw', 100); type('qqqw?', 100); type('qq', 100); type('qqasd', 100);
    let r = p.report();
    assert.equal(r.taken, 6); // q, q after 100 ms, w, a, s, d
    assert.equal(r.droppedAsHeld, 1);
    assert.equal(r.ignored, 1);
    assert.equal(r.moreThanOneLetter, 1);
    assert.equal(r.shorter, 1);
    p.press('square_0'); p.wait(10); type('qqasdx', 10);
    p.fire('key_pad', 'VALUE_SET', { value: 'qqasdx' }); p.fire('key_pad', 'INVALID_SET', { value: 'qqasdx' }); p.wait(10);
    r = p.report();
    assert.deepEqual([r.clicks, r.clicksThenTyped, r.valueSet, r.invalidSet], [1, 1, 1, 1]);
    assert.deepEqual(p.seen.focus, ['key_pad', 'key_pad']);
    p.press('reset'); p.wait(10); type('qqasdxz', 10);
    assert.equal(p.report().taken, 1);
});

test('P5 logs leaving and coming back while the timer runs on', () => {
    const p = open('p5-leave');
    p.props.screen = { isActive: true };
    p.pageEvent('MACROPONENT_READY'); p.wait(10);
    assert.equal(p.report().active, true);
    p.press('start'); p.wait(3500);
    p.press('leave'); p.wait(10);
    p.pageEvent('MACROPONENT_PROPERTY_CHANGED', { name: 'screen', value: { isActive: false }, previousValue: { isActive: true } });
    p.pageEvent('MACROPONENT_PROPERTY_CHANGED', { name: 'isComponentInView', value: false, previousValue: true });
    p.wait(5000);
    p.pageEvent('MACROPONENT_PROPERTY_CHANGED', { name: 'screen', value: { isActive: true }, previousValue: { isActive: false } });
    p.wait(2000);
    const r = p.report();
    assert.deepEqual([r.readyEvents, r.heardInactive, r.heardActive, r.active], [1, 1, 1, true]);
    assert.equal(r.ticksWhileInactive, 5);
    assert.equal(r.away.length, 1);
    assert.equal(r.away[0].ticks, 5);
    assert.ok(r.away[0].toMs - r.away[0].fromMs === 5000);
    assert.ok(r.pageCopy);
    assert.equal(p.seen.emit[0][0], 'NAV_ITEM_SELECTED');
    p.press('dirty_helper'); p.press('dirty_event'); p.press('clean'); p.wait(10);
    assert.deepEqual(p.seen.dirty, [{ isDirty: true }, { isDirty: false }]);
    const copy = p.report().pageCopy;
    p.press('reset'); p.wait(5000);
    assert.equal(p.report().ticks, 0);
    assert.equal(p.report().status, 'ready');
    assert.equal(p.report().pageCopy, copy);
});

test('P6 plays 20 changes and four special tones', () => {
    const p = open('p6-sound');
    let last = null;
    p.press('start');
    for (let i = 0; i < 2000; i += 1) {
        p.wait(10);
        const [source] = p.state.game.tone;
        if (last !== null && source !== last && p.state.game.cues.length) {
            p.fire('sound', 'PLAYED'); p.wait(130); p.fire('sound', 'ENDED');
        }
        last = source;
    }
    const r = p.report();
    assert.equal(r.status, 'done');
    assert.equal(r.cuesKindPlayedEnded.length, 25);
    assert.equal(r.changesPlayed, 20);
    assert.deepEqual(r.cuesKindPlayedEnded.filter(([, played]) => played === null).map(([kind]) => kind), ['same address']);
    assert.equal(r.events.PLAYED, 24);
    assert.equal(r.logMsCueEvent.filter((x) => x[2] === 'NO_PLAYED').length, 1);
    p.press('reset'); p.wait(50);
    assert.equal(p.report().status, 'ready');
});

test('the tones are right WAV files', () => {
    const include = records.find((r) => r.table === 'sys_ux_client_script_include').fields.script;
    const tools = new Function(`${include}\nreturn include;`)()({ imports: {} }, null, null);
    for (const extra of [0, 1, 2, 3]) {
        const address = tools.tone(440, 120, extra);
        const bytes = Buffer.from(address.split(',')[1], 'base64');
        assert.equal(bytes.toString('base64'), address.split(',')[1]);
        assert.equal(bytes.toString('latin1', 0, 4), 'RIFF');
        assert.equal(bytes.readUInt32LE(4), bytes.length - 8);
        assert.equal(bytes.readUInt32LE(24), 8000);
        assert.equal(bytes.readUInt32LE(40), 960 + extra);
        assert.ok(Math.max(...bytes.subarray(44, 1004)) > 180);
    }
});
