// A stand-in for the Shift page, with a virtual clock. It runs the client script includes as the page runtime does: strict
// code, only the allowed globals, and only the includes that a row lists. It proves our code, not the platform.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SCOPE = 'x_906694_opsfloor';
const ALLOWED = ['Array', 'Boolean', 'Date', 'Error', 'Infinity', 'JSON', 'Map', 'Math', 'Number', 'Object', 'Promise', 'Proxy', 'RegExp',
    'Set', 'String', 'TypeError', 'WeakMap', 'console', 'isFinite', 'isNaN', 'parseFloat', 'parseInt', 'undefined'];

/** The rows of the includes: from the built package when OPSFLOOR_PACKAGE names it, else from the Fluent file. */
export function rows() {
    const folder = process.env.OPSFLOOR_PACKAGE;
    if (!folder) {
        const file = fileURLToPath(new URL('../../src/fluent/native/includes.now.ts', import.meta.url));
        const found = [];
        const code = readFileSync(file, 'utf8').replace(/^import .*$/gm, '');
        new Function('Record', 'Now', code)((row) => found.push({ sys_id: row.$id, ...row.data }),
            { ID: new Proxy({}, { get: (_, id) => id }) });
        return found;
    }
    return readdirSync(folder).map((f) => /^sys_ux_client_script_include_([0-9a-f]{32})\.xml$/.exec(f)).filter(Boolean).map(([f, sys_id]) => {
        const xml = readFileSync(join(folder, f), 'utf8');
        const field = (name) => {
            const raw = new RegExp(`<${name}>([\\s\\S]*?)</${name}>\\s*<`).exec(xml)?.[1] ?? '';
            if (raw.startsWith('<![CDATA[')) return raw.slice(9, -3).replaceAll(']]]]><![CDATA[>', ']]>');
            return raw.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&apos;', "'").replaceAll('&amp;', '&');
        };
        return { sys_id, ...Object.fromEntries(['access', 'api_name', 'includes', 'name', 'required_translations', 'script', 'script_api_version']
            .map((name) => [name, field(name)])) };
    });
}

const strange = new Set(); // names outside ALLOWED that the code asked for

function compile(code, globals) {
    const names = Object.keys(globals);
    const proxy = new Proxy({}, { has: (_, name) => {
        if (ALLOWED.includes(name)) return false;
        if (typeof name === 'string') strange.add(name);
        return true;
    } });
    return new Function('proxy', ...names, `with(proxy){ return (function(){"use strict";\nreturn (${code});})() }`)(
        proxy, ...names.map((name) => globals[name]));
}

/** `imports` for a script that lists these include ids. `wrap(name, made)` may change what an include gives. */
export function importsFor(ids, globals = { Date, console }, wrap = (name, made) => made, all = rows(), made = new Map()) {
    const known = new Map(all.map((row) => [row.api_name, row]));
    return new Proxy({}, { get(_, name) {
        const row = known.get(name);
        if (!row || !ids.includes(row.sys_id)) throw new Error(`Attempted to import undeclared client script include: ${name}`);
        if (!made.has(name)) made.set(name, compile(row.script, globals));
        const inner = importsFor(row.includes ? row.includes.split(',') : [], globals, wrap, all, made);
        return (...more) => wrap(row.name, made.get(name)({ imports: inner }, ...more));
    } });
}
const ALL_ROWS = rows();
const ALL_IDS = ALL_ROWS.map((row) => row.sys_id);
export const include = (name, ...more) => importsFor(ALL_IDS)[`${SCOPE}.${name}`](...more);
export const strangeNames = () => [...strange];

/**
 * A page with the states `game` and `settings`.
 * - delay: ms from setState to its update. 0 runs the update at once.
 * - twice: runs each update two times with the same value, and takes the second answer.
 * - slow: () => ms that a timer is late.
 * - plain: with no sound, no list of writes, and no check that an update leaves the old value alone. For many whole runs.
 */
export function openPage({ mode = 'runbook', pace = 'standard', seed = null, delay = 0, twice = false, slow = () => 0, plain = false } = {}) {
    let now = 1_766_000_000_000;
    let order = 0;
    const jobs = [];
    const at = (ms, fn, kind) => { const id = (order += 1); jobs.push({ id, when: now + Math.max(0, ms), fn, kind }); return id; };
    const seen = { emit: [], focus: [], errors: [], writes: [], updates: 0, mostTimers: 0 };

    // The moves and the events that led to an engine state, by the state itself.
    const history = new WeakMap();
    const past = (run) => history.get(run) ?? { moves: [], events: [] };
    const wrap = (name, made) => {
        if (plain && name === 'floor_sound') return { ...made, sourcesFor: () => null };
        if (name !== 'floor_engine') return made;
        const step = (move, before, out) => {
            const old = past(before);
            if (out.state !== before) history.set(out.state, { moves: move ? [...old.moves, move] : old.moves, events: [...old.events, ...out.events] });
            return out;
        };
        return { ...made,
            advance: (run, t) => step(null, run, made.advance(run, t)),
            press: (run, value, t) => { const out = made.press(run, value, t); return step({ do: 'press', value, t: out.state.t }, run, out); },
            choose: (run, value, t) => { const out = made.choose(run, value, t); return step({ do: 'choose', value, t: out.state.t }, run, out); } };
    };

    const helpers = {
        timing: {
            setTimeout: (fn, ms) => {
                assert.equal(typeof fn, 'function');
                // An effect of 0 ms does not name the clock. The one timer of the clock does.
                const kind = /\btick\(|\bcounted\(/.test(String(fn)) ? 'clock' : 'effect';
                return at(ms + (kind === 'clock' ? slow() : 0), fn, kind);
            },
            clearTimeout: (id) => { const i = jobs.findIndex((job) => job.id === id); if (i >= 0) jobs.splice(i, 1); },
        },
        focus: (id) => seen.focus.push(id),
    };
    const globals = { Date: { now: () => now }, console: { error: (e) => seen.errors.push(e) } };
    const state = { settings: { muted: false } };
    const imports = importsFor(ALL_IDS, globals, wrap, ALL_ROWS);
    const makeApi = () => {
        const api = { state: Object.freeze({ ...state }), emit: (name, payload) => {
            seen.emit.push({ name, payload, at: now });
            if (name === 'OPSFLOOR_SHIFT#SETTING') state.settings = { ...state.settings, [payload.name]: !state.settings[payload.name] };
        } };
        api.setState = (name, value) => {
            assert.ok(name in state, `the page has no state ${name}`);
            assert.equal(typeof value, 'function', 'always the function form');
            const update = () => {
                const old = state[name];
                const frozen = plain || JSON.stringify(old);
                seen.updates += 1;
                if (twice) value({ currentValue: old });
                const next = value({ currentValue: old });
                assert.equal(plain || JSON.stringify(old), frozen, 'an update must not change the old value');
                state[name] = next;
                if (name === 'game' && next !== old && !plain) seen.writes.push({ at: now, old, next });
                if (!twice) seen.mostTimers = Math.max(seen.mostTimers, jobs.filter((job) => job.kind === 'clock').length);
            };
            if (delay) at(delay, update, 'update'); else update();
        };
        return api;
    };
    /** What a client script of the page does: get the include, call one function. */
    const call = (name, ...args) => imports[`${SCOPE}.floor_control`](makeApi(), helpers)[name](...args);
    state.game = JSON.parse(JSON.stringify(call('blank', mode, pace)));

    const page = {
        state, seen, call, jobs, twice,
        get game() { return state.game; },
        get view() { return state.game.view; },
        now: () => now,
        history: () => past(state.game.run),
        clocks: () => jobs.filter((job) => job.kind === 'clock').length,
        next: () => (jobs.length ? Math.min(...jobs.map((job) => job.when)) : Infinity),
        /** Runs all that is due in the next `ms`. */
        wait(ms) {
            const until = now + ms;
            for (;;) {
                let job = null;
                for (const other of jobs) if (other.when <= until && (!job || other.when < job.when || (other.when === job.when && other.id < job.id))) job = other;
                if (!job) break;
                jobs.splice(jobs.indexOf(job), 1);
                now = Math.max(now, job.when);
                job.fn();
            }
            now = until;
        },
        settle: () => page.wait(delay + 1),
        events: (name) => seen.emit.filter((e) => e.name === `OPSFLOOR_SHIFT#${name}`),
        press: (square) => call('press', square, now),
        choose: (choice) => call('choose', choice, now),
        /** Types a letter in the key pad, as the field reports it. */
        type(letter, more = {}) {
            page.field += letter;
            call('key', { name: 'key_pad', data: letter, fieldValue: page.field, ...more }, now);
        },
        field: '',
        /** Start, the answer of the server, and the count. `again` is Play again: no count. `count: false` stops before the count. */
        begin(runSeed, { again = false, best = null, count = true } = {}) {
            const round = call('start', { again });
            page.settle();
            const taken = runSeed === undefined ? call('practice', round) : call('issued', round, { run_id: 'a', seed: runSeed, best });
            page.settle();
            while (count && state.game.screen === 'counting') page.wait(1);
            return { round, taken };
        },
    };
    call('ready', { mode, pace, seed });
    page.settle();
    return page;
}
