// The include rows, the engine in them, and the tones.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { firstGame, includes } from '../../scripts/build-includes.mjs';
import * as engine from '../../src/client/game/engine/index.js';
import * as text from '../../src/client/game/text.js';
import { SQUARES } from '../../src/client/game/squares.js';
import { MODES, PACES, playMixed, start } from '../engine/helpers.mjs';
import { SCOPE, include, importsFor, rows, strangeNames } from './page.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const ids = JSON.parse(readFileSync(join(root, 'src/native/ids.json'), 'utf8')).records.sys_ux_client_script_include;

test('the five rows hold the code that the sources give now', () => {
    const all = rows().filter((row) => row.name in ids); // the package also has the include of the Shift page
    const made = includes();
    assert.deepEqual(all.map((row) => row.name).sort(), Object.keys(ids).sort());
    for (const row of all) {
        const [code, uses] = made[row.name];
        assert.equal(row.script, code, `${row.name} is out of date: run node scripts/build-includes.mjs`);
        assert.equal(row.sys_id, ids[row.name]);
        assert.equal(row.api_name, `${SCOPE}.${row.name}`);
        assert.equal(row.includes, uses.map((name) => ids[name]).join(','));
        assert.equal(row.access, 'package_private');
        assert.equal(row.script_api_version, '2.0.0');
        assert.equal(row.required_translations, '[]');
        assert.match(row.script, /^function include\(/);
    }
});

test('an include can use only the includes that its row lists', () => {
    const imports = importsFor([ids.floor_view]);
    assert.equal(typeof imports[`${SCOPE}.floor_view`]().draw, 'function');
    assert.throws(() => imports[`${SCOPE}.floor_engine`], /undeclared/);
});

test('the engine in the include passes all engine tests', () => {
    // A copy of the project part in which engine/index.js is the include. The tests themselves are not changed.
    const temp = mkdtempSync(join(tmpdir(), 'opsfloor-engine-'));
    try {
        for (const part of ['src/client/game', 'test/engine']) cpSync(join(root, part), join(temp, part), { recursive: true });
        writeFileSync(join(temp, 'package.json'), '{ "type": "module" }');
        const { script } = rows().find((row) => row.name === 'floor_engine');
        const names = Object.keys(engine);
        writeFileSync(join(temp, 'src/client/game/engine/index.js'), `const made = (${script})();\nexport const { ${names.join(', ')} } = made;\n`);
        const files = ['engine', 'live-queue', 'runbook'].map((name) => join(temp, `test/engine/${name}.test.mjs`));
        const env = { ...process.env };
        delete env.NODE_TEST_CONTEXT; // or the inner runner reports nothing
        const run = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...files], { encoding: 'utf8', env });
        assert.equal(run.status, 0, run.stdout.slice(-3000));
        assert.ok(Number(/^# pass (\d+)/m.exec(run.stdout)[1]) >= 20, 'the tests did run');
    } finally {
        rmSync(temp, { recursive: true });
    }
});

test('the engine in the include gives the same runs, step by step', () => {
    const made = include('floor_engine');
    assert.deepEqual(Object.keys(made).sort(), Object.keys(engine).sort());
    for (const mode of MODES) for (const pace of PACES) for (let seed = 1; seed <= 6; seed += 1) {
        const { actions, state } = playMixed(start(mode, pace, seed), seed);
        let [a, b] = [engine, made].map((e) => e.createRun({ mode, pace, seed }));
        for (const { do: name, value, t } of actions) {
            const [x, y] = [engine[name](a, value, t), made[name](b, value, t)];
            assert.deepEqual(y, x);
            assert.equal(made.nextDueAt(y.state), engine.nextDueAt(x.state));
            [a, b] = [x.state, y.state];
        }
        assert.deepEqual(made.result(made.advance(b, state.t).state), engine.result(state));
    }
});

test('nextDueAt says when the next thing happens by itself', () => {
    for (const mode of MODES) {
        const run = start(mode, 'standard', 5);
        assert.equal(engine.nextDueAt(run.state), 0);
        for (let i = 0; i < 200 && !run.over(); i += 1) {
            const due = engine.nextDueAt(run.state);
            if (due > run.state.t) assert.deepEqual(engine.advance(run.state, due - 1).events, []);
            run.next();
        }
        assert.equal(engine.nextDueAt(run.state), null, 'null after the end');
    }
});

test('floor_text gives the words of the game and the squares in board order', () => {
    const made = include('floor_text');
    assert.deepEqual(made.TEXT, text.TEXT);
    assert.equal(made.PICTURES.length, 12);
    // A drawing goes between quotes in a css text.
    for (const picture of made.PICTURES) assert.match(picture, /^url\("data:image\/svg\+xml,%3Csvg [^"<>#\\]*%3C\/svg%3E"\)$/);
    assert.deepEqual(made.CODES, SQUARES.map((s) => s.code));
    assert.deepEqual(made.LETTERS.join(''), 'QWERASDFZXCV');
    assert.equal(made.NAMES[5], 'DNS');
    for (const name of ['statusFor', 'endFacts', 'lesson', 'apiReason', 'num']) assert.equal(typeof made[name], 'function');
});

/** Reads a WAV address: samples from -1 to 1. */
function wave(address) {
    assert.match(address, /^data:audio\/wav;base64,[A-Za-z0-9+/]+=*$/);
    const file = Buffer.from(address.split(',')[1], 'base64');
    assert.equal(file.toString('latin1', 0, 4) + file.toString('latin1', 8, 16), 'RIFFWAVEfmt ');
    assert.equal(file.readUInt32LE(4), file.length - 8);
    assert.deepEqual([file.readUInt16LE(20), file.readUInt16LE(22), file.readUInt32LE(24), file.readUInt32LE(28), file.readUInt16LE(32), file.readUInt16LE(34)],
        [1, 1, 8000, 16000, 2, 16]);
    assert.equal(file.readUInt32LE(40), file.length - 44);
    return [...Array((file.length - 44) / 2)].map((_, i) => file.readInt16LE(44 + 2 * i) / 32767);
}

test('a tone has the right pitch, length and loudness', () => {
    const { sourcesFor } = include('floor_sound');
    const [address] = sourcesFor([{ type: 'step_lit', square: 5, ms: 600 }]); // DNS, 392 Hz, 250 ms
    const samples = wave(address);
    assert.equal(samples.length, 2000);
    const rises = samples.filter((x, i) => i > 0 && samples[i - 1] < 0 && x >= 0).length;
    assert.ok(Math.abs(rises / 0.25 - 392) < 8, `${rises} waves in 250 ms`);
    const top = Math.max(...samples.map(Math.abs));
    assert.ok(top > 0.13 && top <= 0.151, `top ${top}`);
    assert.ok(Math.abs(samples[0]) < 0.01 && Math.abs(samples.at(-1)) < 0.01, 'no click at the ends');
    // The numbers of the framed game, which sound.js does not export.
    const source = readFileSync(join(root, 'src/client/game/sound.js'), 'utf8');
    assert.match(source, /MASTER = 0\.15;[\s\S]*RISE = 0\.005;[\s\S]*FALL = 0\.06;/);
});

test('every sound of a run is a good file, and never louder than full', () => {
    const { sourcesFor } = include('floor_sound');
    const kinds = new Set();
    for (const mode of MODES) {
        const run = playMixed(start(mode, 'standard', 3), 3);
        const moments = new Map();
        for (const event of run.events) moments.set(event.at, [...(moments.get(event.at) ?? []), event]);
        for (const events of moments.values()) {
            const key = events.map((e) => `${e.type}${e.kind ?? ''}`).join();
            if (kinds.has(key)) continue;
            kinds.add(key);
            const made = sourcesFor(events);
            if (made) assert.ok(wave(made[0]).every((x) => Math.abs(x) < 0.9), key);
        }
    }
    assert.ok(kinds.size > 15);
});

test('the pulse: far under each ticket tone in loudness and in pitch, mostly silent, and faster at each level', () => {
    const { pulseOf, sourcesFor } = include('floor_sound');
    const strength = (samples) => Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length);
    const pitch = (samples) => samples.filter((x, i) => i > 0 && samples[i - 1] < 0 && x >= 0).length / (samples.length / 8000);
    const tones = [...Array(12).keys()].map((square) => wave(sourcesFor([{ type: 'step_lit', square, ms: 600 }])[0]));
    const quietest = Math.min(...tones.map((tone) => Math.max(...tone.map(Math.abs))));
    const lowest = Math.min(...tones.map(pitch));
    let before = null;
    for (const level of [1, 2, 3, 4]) {
        const [address] = pulseOf(level);
        const samples = wave(address);
        const top = Math.max(...samples.map(Math.abs));
        assert.ok(top > 0.02 && 20 * Math.log10(quietest / top) >= 11.9, `level ${level}: ${(20 * Math.log10(quietest / top)).toFixed(1)} dB under a tone`);
        const knock = samples.slice(0, 720); // 90 ms
        assert.ok(pitch(knock) < lowest / 1.25, `level ${level}: ${pitch(knock)} Hz, the lowest square has ${lowest} Hz`);
        assert.ok(strength(knock) < 0.25 * strength(tones[0]) * 1.5);
        const quiet = samples.filter((x) => Math.abs(x) < 0.0005).length / samples.length;
        assert.ok(quiet > 0.66, `level ${level}: ${quiet} of the time is silent`);
        assert.ok(Math.abs(samples[0]) < 0.01 && Math.abs(samples.at(-1)) < 0.001, 'no click where it starts again');
        const every = samples.length / 8;
        assert.ok(every >= 600 && every <= 1200, `${every} ms from beat to beat`);
        if (before) assert.ok(every < before.every && pitch(knock) >= before.pitch);
        before = { every, pitch: pitch(knock) };
        assert.equal(pulseOf(level)[0], address);
    }
    const [silent] = pulseOf(0);
    assert.ok(wave(silent).every((x) => x === 0) && wave(silent).length > 0);
});

test('no sound gives null, and the same tone twice has two addresses', () => {
    const { sourcesFor } = include('floor_sound');
    const hit = [{ type: 'press_ok', square: 1 }];
    assert.equal(sourcesFor([{ type: 'hour_started', hour: 2 }]), null);
    assert.equal(sourcesFor([]), null);
    const first = sourcesFor(hit, []);
    const second = sourcesFor(hit, first);
    const third = sourcesFor(hit, second);
    assert.notEqual(second[0], first[0]);
    assert.notEqual(third[0], second[0]);
    assert.deepEqual(wave(second[0]).slice(0, 2000), wave(first[0]));
});

test('the first value of the page is plain data and has no sound', () => {
    for (const mode of MODES) {
        const game = firstGame(mode, 'relaxed');
        assert.equal(game.view.screen, 'ready');
        assert.equal(game.view.squares.length, 12);
        assert.deepEqual(game.view.squares.map((s) => s.square), [...Array(12).keys()]);
        assert.deepEqual(game.view.tone, []);
        assert.deepEqual(Object.keys(game.view).sort(), ['alarm', 'banner', 'caller', 'chase', 'choice', 'combo', 'count', 'frame',
            'head', 'hidden', 'line', 'lives', 'progress', 'pulse', 'screen', 'squares', 'step', 'time', 'tone', 'total']);
        assert.deepEqual(game.view.pulse, { level: 0, sources: [] });
        JSON.stringify(game, (key, value) => { assert.notEqual(value, undefined, key); return value; });
    }
});

test('the includes ask only for allowed globals', () => {
    for (const name of Object.keys(ids)) include(name, { state: {} }, {});
    assert.deepEqual(strangeNames(), []);
    for (const { name, script } of rows()) {
        const code = script.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        assert.doesNotMatch(code, /\b(window|document|globalThis|fetch|crypto|localStorage|performance|setStates)\b/, name);
        assert.doesNotMatch(code, /(?<!helpers\.timing\.)\b(setTimeout|clearTimeout|setInterval)\b/, name);
    }
});
