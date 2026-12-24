// The game on the Shift page: the clock, presses, keys, choices, pause, leaving and the end of a run.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as engine from '../../src/client/game/engine/index.js';
import { TEXT } from '../../src/client/game/text.js';
import { MODES, PACES, dice, factor } from '../engine/helpers.mjs';
import { openPage } from './page.mjs';

const SEEDS = Number(process.env.OPSFLOOR_SEEDS ?? 10); // the five ways of a page, twice
const LETTERS = 'qwerasdfzxcv';
/** The big word and the lines of a ticket, without the letter and the name. */
const words = (page, square) => { const [word, , ...rest] = page.view.squares[square].text.split('\n'); return [word.trim(), ...rest].filter(Boolean).join(' '); };
const NAME_LINE = /^[QWERASDFZXCV] [A-Z]/;

/** The same moves, given straight to the engine. */
function straight({ mode, pace, seed }, moves) {
    let state = engine.createRun({ mode, pace, seed });
    const events = [];
    const take = (out) => { state = out.state; events.push(...out.events); };
    for (const { do: name, value, t } of moves) take(engine[name](state, value, t));
    take(engine.advance(state, 1e9));
    return { result: engine.result(state), events };
}

/**
 * A player who knows only what the page shows and says. Plays until the run is over.
 * `after(page)` runs after each step, to check rules that must always hold.
 */
function play(page, { luck, after = () => {} }) {
    const steps = [];
    let heard = 0;
    for (let turn = 0; page.view.screen !== 'over'; turn += 1) {
        assert.ok(turn < 20000, 'the clock stopped');
        page.wait(60 + luck(300));
        for (const { payload } of page.events('SAY').slice(heard)) {
            const step = /^(\d+), (.+)$/.exec(payload.text);
            if (!step) continue;
            if (step[1] === '1') steps.length = 0;
            steps.push(page.view.squares.findIndex((s) => s.name.startsWith(step[2])));
        }
        heard = page.events('SAY').length;
        after(page);
        const { screen, choice, time, line, squares } = page.view;
        if (screen === 'paused') {
            page.wait(luck(5000));
            page.call('resume');
        } else if (screen === 'playing' && luck(60) === 0) {
            page.call('pause');
        } else if (screen === 'playing') {
            let square = luck(12);
            if (page.game.mode === 'live_queue') {
                const open = squares.filter((s) => /INCIDENT|MAJOR|PROBLEM/.test(s.text));
                if (open.length === 0 && luck(10)) continue;
                if (open.length && luck(12)) square = open[luck(open.length)].square;
            } else if (choice.open) {
                const pick = luck(3) ? 'extend' : 'close';
                if (luck(2)) page.choose(pick); else page.type(pick === 'close' ? '1' : '2');
                page.settle();
                continue;
            } else {
                if (!time && luck(10)) continue;
                const { done } = page.game.run.runbook;
                const target = /ack out/.test(line) || page.game.run.runbook.backout ? steps.slice(0, -1).reverse() : steps;
                if (luck(25)) square = target[done] ?? square;
            }
            if (luck(2)) page.press(square); else page.type(LETTERS[square]);
        }
        page.settle();
        after(page);
    }
}

/** What must hold after every step. */
function rules(page) {
    assert.deepEqual(page.seen.errors, []);
    const { game, view } = page;
    if (!page.twice) {
        assert.ok(page.clocks() <= 1);
        const waits = page.clocks() + page.jobs.filter((job) => job.kind === 'update').length;
        if (view.screen === 'playing' && !view.choice.open) assert.ok(waits > 0, 'the clock never stops while something can happen');
        if (view.screen === 'paused' || view.screen === 'over') assert.equal(page.clocks(), 0);
    }
    if (view.screen !== 'playing') {
        assert.ok(view.squares.every((s) => s.name.endsWith('idle')), 'the board is empty outside play');
        return;
    }
    const seen = engine.view(game.run, game.run.t);
    seen.squares.forEach((square, i) => {
        const { name, text, css } = view.squares[i];
        if (square.state !== 'idle') assert.ok(name.includes(square.state === 'hold' ? 'hold' : square.state === 'right' ? 'this one' : square.state), name);
        if (square.pressesLeft > 0) assert.match(name, new RegExp(`, ${square.pressesLeft} press(es)? left$`));
        assert.equal(/LATE/.test(text), square.blocks !== null && square.blocks <= 1);
        assert.match(css, /^p \{[^{}]*\} p::first-line \{[^{}]*\}$/, 'the box, and the big first line');
        const lines = text.split('\n');
        assert.match(lines[1], NAME_LINE, 'the letter and the name keep their line');
        if (/incident|major|problem|hold/.test(square.state)) assert.equal(lines[0], square.state.toUpperCase());
        assert.equal(/●+ \d+ left$/.test(text), square.pressesLeft > 0);
        // The rule takes its width from the padding, so no letter moves.
        const [padding, border] = ['padding', 'border'].map((key) => Number(new RegExp(` ${key}: (\\d+)px`).exec(css)[1]));
        assert.equal(padding + border, 8);
    });
    if (seen.live) {
        assert.equal(view.head[0].value, `${seen.live.budget} of 5`);
        assert.deepEqual(view.progress, { label: `Hour ${seen.live.hour} of 8`, value: seen.live.hour, max: 8 });
        assert.equal(view.head.some((entry) => entry.value.label === 'QUIET'), seen.live.quiet);
    } else {
        assert.equal(view.head[3].value, seen.runbook.kept.toLocaleString('en-US'));
        const { steps, now } = view.progress;
        assert.equal(steps.length, 6);
        assert.equal(steps.filter((step) => step.label === 'Half' || step.label === 'Failed').length, seen.runbook.failed);
        if (now) assert.equal(now, String(seen.runbook.change));
    }
}

for (const mode of MODES) for (const pace of PACES) {
    test(`whole runs give the result of the engine: ${mode}, ${pace}`, () => {
        const ways = [{}, { delay: 1 }, { twice: true }, { delay: 3, late: true }, { late: true }];
        let moves = 0;
        let pauses = 0;
        const ends = {};
        for (let seed = 1; seed <= SEEDS; seed += 1) {
            const luck = dice(seed * 7919 + 3);
            const { late, ...way } = ways[seed % ways.length];
            const page = openPage({ mode, pace, ...way, slow: late ? () => (luck(33) === 0 ? 100 + luck(300) : luck(12)) : undefined });
            const from = page.now();
            const { round, taken } = page.begin(seed);
            assert.equal(taken, true);
            play(page, { luck, after: rules });
            const { result, log } = page.game;
            const past = page.history();
            const plain = straight({ mode, pace, seed }, past.moves);
            assert.deepEqual(result, plain.result);
            assert.deepEqual(past.events, plain.events, 'the same events at the same play times');
            assert.ok(result.durationMs <= page.now() - from, 'play time is never longer than real time');
            assert.equal(log.reduce((sum, line) => sum + line.points, 0), result.score, 'the log adds up to the score');
            page.wait(5000);
            assert.deepEqual(page.events('RUN_OVER').map((e) => e.payload), [{ round }], 'the end is told once');
            assert.deepEqual(page.jobs, [], 'nothing runs after the end');
            if (!way.twice) assert.ok(page.seen.mostTimers <= 1);
            moves += past.moves.length;
            pauses += page.events('PAUSED').length;
            ends[result.endReason] = (ends[result.endReason] ?? 0) + 1;
            if (process.env.OPSFLOOR_SEEDS) console.log(seed, JSON.stringify(result));
        }
        assert.ok(moves > 200 && pauses > 10, `${moves} moves, ${pauses} pauses`);
        if (process.env.OPSFLOOR_SEEDS) console.log(mode, pace, moves, 'moves', pauses, 'pauses', ends);
    });
}

test('each event shows on time: a light is as long as the rules say', () => {
    for (const pace of PACES) {
        const page = openPage({ mode: 'runbook', pace });
        page.begin(7);
        page.wait(9000 * factor(pace));
        const lit = page.seen.writes.filter(({ old, next }) => old.view.squares !== next.view.squares)
            .map(({ at, next }) => [at, next.view.squares.findIndex((s) => s.name.endsWith('lit'))]);
        const on = lit.findIndex(([, square]) => square >= 0);
        assert.equal(lit[on + 1][0] - lit[on][0], 600 * factor(pace));
        assert.equal(lit[on + 2][0] - lit[on + 1][0], 200 * factor(pace));
    }
});

test('time blocks go out at most 100 ms late, and LATE comes with the last', () => {
    const page = openPage({ mode: 'live_queue' });
    page.begin(11);
    let late = 0;
    for (let i = 0; i < 700 && page.view.screen === 'playing'; i += 1) {
        page.wait(7);
        const t = page.now() - page.game.base;
        const then = engine.view(page.game.run, page.game.run.t);
        for (const ticket of page.game.run.live.tickets) {
            if (ticket.kind === 'hold') continue;
            const shown = then.squares[ticket.square].blocks;
            const blocks = (at) => Math.ceil((4 * (ticket.closesAt - at)) / ticket.limitMs);
            assert.ok(shown === blocks(t) || shown === blocks(t - 100), `${shown} at ${t}`);
            if (shown === 1) { late += 1; assert.match(words(page, ticket.square), /■ LATE ● /); }
        }
    }
    assert.ok(late > 0);
});

test('a late timer moves the clock and skips nothing', () => {
    let slow = 0;
    const page = openPage({ mode: 'live_queue', slow: () => slow });
    page.begin(3);
    slow = 350;
    page.wait(1);
    const { base } = page.game;
    page.wait(3000);
    assert.ok(page.game.base > base);
    slow = 0;
    page.wait(120000);
    assert.deepEqual(page.history().events, straight({ mode: 'live_queue', pace: 'standard', seed: 3 }, []).events);
});

test('a press that comes before a late timer does not lose the ticket', () => {
    let slow = 0;
    const page = openPage({ mode: 'live_queue', slow: () => slow });
    page.begin(3);
    while (page.game.run.live.tickets.length === 0) page.wait(10);
    const [ticket] = page.game.run.live.tickets;
    // The page is stuck: the next timer comes 5 s late, and the press comes first.
    slow = 5000;
    page.wait(page.game.base + page.game.run.t + 1 - page.now());
    page.press(ticket.square === 0 ? 1 : 0); // sets the timer again, now late
    page.wait(4000);
    assert.equal(page.game.run.live.tickets[0].id, ticket.id, 'the ticket still stands on the screen');
    page.press(ticket.square);
    assert.equal(page.game.run.live.closed, 1);
});

test('a timer of an old round and a timer that was replaced do nothing', () => {
    const page = openPage({ mode: 'runbook' });
    page.begin(1);
    const [old] = page.jobs.filter((job) => job.kind === 'clock');
    page.call('leave');
    page.settle();
    const { game } = page;
    old.fn();
    assert.equal(page.game, game);
    page.begin(1);
    const again = page.game;
    old.fn();
    assert.equal(page.game, again);
    page.wait(800); // a timer that ran is replaced by the next one
    const [first] = page.jobs.filter((job) => job.kind === 'clock');
    page.wait(700);
    const later = page.game;
    first.fn();
    assert.equal(page.game, later);
});

test('pause stops the clock, hides the board, and resume counts 3, 2, 1', () => {
    for (const mode of MODES) for (const pace of PACES) {
        const page = openPage({ mode, pace });
        const { round } = page.begin(4);
        page.wait(1950 * factor(pace));
        const before = page.game;
        const played = page.now() - before.base;
        page.call('pause');
        assert.equal(page.view.screen, 'paused');
        assert.equal(page.view.line, TEXT.paused);
        assert.equal(page.view.time, '');
        assert.ok(page.view.squares.every((s) => s.name.endsWith('idle')));
        page.settle();
        assert.deepEqual(page.events('PAUSED').map((e) => e.payload), [{ round }]);
        page.wait(60000);
        assert.equal(page.game.run, before.run, 'nothing happens in a pause');
        page.press(3); page.type('q'); page.choose('close'); page.call('pause');
        assert.equal(page.game.run, before.run);
        assert.equal(page.events('PAUSED').length, 1);

        page.seen.focus.length = 0;
        page.call('resume');
        const from = page.now();
        const counts = [];
        while (page.view.screen === 'counting') { counts.push(page.view.count); page.wait(1000); }
        assert.deepEqual(counts, ['3', '2', '1']);
        assert.equal(page.view.count, '');
        assert.equal(page.view.screen, 'playing');
        assert.equal(from + 3000 - page.game.base, played, 'no play time is lost or won');
        page.settle();
        assert.deepEqual(page.seen.focus, ['key_pad']);
        assert.deepEqual(page.view.squares, before.view.squares, 'the same board comes back');
        assert.deepEqual(page.game.log.map((line) => line.kind), ['pause']);
    }
});

test('a pause in the countdown stops the countdown', () => {
    const page = openPage({ mode: 'live_queue' });
    page.begin(4);
    page.wait(1500);
    const { base } = page.game;
    page.call('pause');
    const from = page.now();
    page.wait(100);
    page.call('resume');
    page.wait(1500);
    page.type('p');
    assert.equal(page.view.screen, 'paused');
    page.wait(9000);
    assert.equal(page.view.screen, 'paused');
    assert.equal(page.events('PAUSED').length, 2, 'the window opens again');
    assert.equal(page.game.log.length, 1);
    page.call('resume');
    page.wait(3000);
    assert.equal(page.game.base, base + page.now() - from);
});

test('leaving the page while a run starts: the run begins in a pause', () => {
    const page = openPage({ mode: 'runbook' });
    const round = page.call('start');
    page.call('pause');
    assert.equal(page.view.screen, 'starting');
    page.wait(400);
    assert.equal(page.call('issued', round, { seed: 5 }), true);
    page.settle();
    assert.equal(page.view.screen, 'paused');
    assert.equal(page.clocks(), 0);
    assert.deepEqual(page.events('PAUSED').map((e) => e.payload), [{ round }]);
    page.call('resume');
    page.wait(3001);
    assert.equal(page.view.screen, 'playing');
    page.call('pause'); // it left the page only once
    page.call('leave');
    page.begin(5);
    assert.equal(page.view.screen, 'playing');
});

test('Leave run drops the run, and an answer or a save of the old round finds nothing', () => {
    for (const delay of [0, 2]) {
        const page = openPage({ mode: 'live_queue', delay });
        const { round } = page.begin(9);
        page.wait(5000);
        page.call('leave');
        page.settle();
        assert.equal(page.game.round, round + 1);
        assert.equal(page.view.screen, 'ready');
        assert.equal(page.game.run, null);
        assert.equal(page.clocks(), 0);
        page.wait(200000);
        assert.equal(page.events('RUN_OVER').length, 0);

        const next = page.call('start');
        page.settle();
        assert.equal(next, round + 2);
        assert.equal(page.view.screen, 'starting');
        assert.equal(page.call('start'), null, 'a second press on Start does nothing');
        assert.equal(page.call('issued', round, { seed: 1 }), false);
        assert.equal(page.call('practice', round), false);
        page.settle();
        assert.equal(page.view.screen, 'starting');
        assert.equal(page.call('issued', next, { seed: 1 }), true);
        page.settle();
        assert.equal(page.call('practice', next), false, 'the time limit comes after the answer');
        page.settle();
        assert.equal(page.view.screen, 'playing');
        assert.equal(page.game.run.seed, 1);
    }
});

test('a practice run says so, takes the seed of a plan, and draws one when there is none', () => {
    const plan = openPage({ mode: 'runbook', seed: 77 });
    plan.begin();
    assert.equal(plan.game.run.seed, 77);
    assert.equal(plan.view.line, TEXT.practice);
    plan.settle();
    assert.equal(plan.events('SAY')[0].payload.text, TEXT.practice);
    plan.wait(1000);
    assert.equal(plan.view.line, 'Watch. 3 steps.');
    const free = openPage({ mode: 'runbook' });
    free.begin();
    assert.ok(Number.isInteger(free.game.run.seed) && free.game.run.seed >= 1 && free.game.run.seed <= 2147483646);
});

test('ready: a run stays when the page says it twice, and a new mode clears it', () => {
    const page = openPage({ mode: 'runbook' });
    page.begin(3);
    page.wait(100);
    const { game } = page;
    page.call('ready', { mode: 'runbook', pace: 'standard', seed: null });
    assert.equal(page.game, game);
    page.call('ready', { mode: 'live_queue', pace: 'relaxed', lit: 'blue' });
    assert.equal(page.view.screen, 'ready');
    assert.equal(page.clocks(), 0);
    assert.deepEqual(page.view.head.map((item) => item.label), ['Error budget', 'Streak', 'Score']);
    assert.equal(page.game.lit, 'blue');
});

// ---- presses, keys and choices ----

/** A page at the first press of the first change. */
function atInput(options) {
    const page = openPage({ mode: 'runbook', ...options });
    page.begin(21);
    while (!page.view.time) page.wait(10);
    return page;
}
const target = (page) => { const { target: list, done } = page.game.run.runbook; return list[done]; };

test('a press the engine does not take writes nothing', () => {
    const page = openPage({ mode: 'runbook' });
    page.begin(21);
    page.wait(100);
    const { game } = page;
    const writes = page.seen.writes.length;
    page.press(4);
    page.choose('close');
    assert.equal(page.game, game);
    assert.equal(page.seen.writes.length, writes);
    page.wait(1000);
    assert.notEqual(page.game, game, 'the timer that ran before the press goes on');
});

test('a square that did not change is the same object as before', () => {
    const page = openPage({ mode: 'live_queue' });
    page.begin(5);
    let changed = 0;
    let writes = 0;
    play(page, { luck: dice(5) });
    for (const { old, next } of page.seen.writes) {
        if (old.view.screen !== next.view.screen) continue; // the board opens or closes
        writes += 1;
        next.view.squares.forEach((square, i) => {
            if (square === old.view.squares[i]) return;
            assert.notDeepEqual(square, old.view.squares[i]);
            changed += 1;
        });
        for (const key of ['head', 'progress']) if (JSON.stringify(next.view[key]) === JSON.stringify(old.view[key])) assert.equal(next.view[key], old.view[key]);
    }
    assert.ok(changed / writes < 1.5, `${changed} squares in ${writes} writes`);
});

for (const beat of [33, 90, 100]) test(`a held key and a held Enter count once, with a repeat each ${beat} ms`, () => {
    const page = openPage({ mode: 'live_queue' });
    page.begin(1);
    const hit = (kind) => page.history().events.filter((e) => e.type === kind).length;
    while (!page.game.run.live.tickets.some((t) => t.kind === 'major')) {
        for (const t of page.game.run.live.tickets) if (t.kind === 'incident') page.press(t.square);
        page.wait(90);
        assert.notEqual(page.view.screen, 'over');
    }
    const { square } = page.game.run.live.tickets.find((t) => t.kind === 'major');
    page.type(LETTERS[square]);
    assert.equal(hit('ticket_hit'), 1);
    for (let i = 0; i < 6; i += 1) { page.wait(beat); page.type(LETTERS[square]); }
    assert.equal(hit('ticket_hit'), 1, 'repeats of a held key are dropped');
    page.wait(120);
    page.press(square);
    assert.equal(hit('ticket_hit'), 2);
    for (let i = 0; i < 6; i += 1) { page.wait(beat); page.press(square); }
    assert.equal(hit('ticket_hit'), 2, 'repeats of a held Enter are dropped');
    page.wait(100);
    page.type(LETTERS[square].toUpperCase());
    assert.equal(page.game.run.live.tickets.some((t) => t.square === square && t.kind === 'major'), false);
});

test('the key pad event: data as a text, as null, and missing', () => {
    const page = atInput();
    const letter = () => LETTERS[target(page)];
    const done = () => page.game.run.runbook.done;
    page.field = 'xx';
    page.type(letter());
    assert.equal(done(), 1);
    assert.equal(page.game.typed, 3);
    page.wait(100);
    page.type(letter(), { data: undefined });
    assert.equal(done(), 2);
    page.wait(100);
    const before = page.game.run;
    page.type(letter(), { data: null }); // a paste
    assert.equal(page.game.run, before);
    assert.equal(page.game.typed, page.field.length);
    page.field = page.field.slice(0, 1); // a deletion
    page.call('key', { data: null, fieldValue: page.field }, page.now());
    assert.equal(page.game.typed, 1);
    page.call('key', { data: null, fieldValue: undefined }, page.now());
    assert.equal(page.game.typed, 0);
    page.type('9'); page.type(' '); page.type('ß');
    assert.equal(page.game.run, before, 'other letters do nothing');
    page.type(letter(), { data: undefined });
    assert.equal(page.view.choice.open, true, 'the third step was right');
});

test('two letters in one event both count, in order', () => {
    const page = atInput();
    const [a, b] = page.game.run.runbook.target;
    page.call('key', { data: LETTERS[a] + LETTERS[b], fieldValue: 'zz' }, page.now());
    assert.equal(page.game.run.runbook.done, 2);
    page.settle();
    assert.deepEqual(page.seen.errors, []);
});

test('the count of used letters starts again with each run, because the page empties the field', () => {
    const page = openPage({ mode: 'runbook' });
    page.type('q'); page.type('w');
    assert.equal(page.game.typed, 2);
    page.begin(3);
    assert.equal(page.game.typed, 0);
    page.field = '';
    page.type('p', { data: undefined });
    assert.equal(page.view.screen, 'paused', 'the first letter of the new field counts');
    page.call('leave');
    assert.equal(page.game.typed, 0);
});

test('the choice: 1 and 2, the buttons, the first 400 ms, and the clock waits', () => {
    for (const way of ['key', 'button']) {
        const page = atInput();
        const clean = () => {
            const { length } = page.game.run.runbook.target;
            for (let i = 0; i < length; i += 1) { page.press(target(page)); page.wait(100); }
        };
        const pick = (which) => (way === 'key' ? page.type(which === 'close' ? '1' : '2') : page.choose(which));
        clean();
        assert.deepEqual(page.view.choice, { open: true, keep: 'Keep 30.', next: 'Next clean run: 80.' });
        assert.equal(page.view.time, '');
        const { phase } = page.game.run.runbook;
        pick('extend');
        assert.equal(page.game.run.runbook.phase, phase, 'a press that slips over does not choose');
        page.wait(1500);
        assert.match(page.view.line, /^Clean run/);
        assert.equal(page.clocks(), 0, 'nothing is due, so nothing is written');
        const { game } = page;
        page.wait(100000);
        assert.equal(page.game, game);
        pick('extend');
        assert.equal(page.view.choice.open, false);
        assert.equal(page.game.run.runbook.steps.length, 4);
        assert.equal(page.clocks(), 1);
        while (!page.view.time) page.wait(10);
        clean();
        page.wait(400);
        pick('close');
        assert.equal(page.game.run.runbook.kept, 110);
        assert.deepEqual(page.game.log, [{ kind: 'change', number: 1, title: 'Change 1', at: page.game.run.t, points: 110, good: true, text: 'Change closed. 110 points kept.' }]);
    }
});

test('M turns the sound setting over, once for each press', () => {
    for (const twice of [false, true]) {
        const page = openPage({ mode: 'runbook', twice });
        const { muted } = page.state.settings;
        page.type('m');
        page.settle();
        assert.equal(page.state.settings.muted, !muted);
        page.wait(33);
        page.type('m'); // held
        page.settle();
        assert.equal(page.state.settings.muted, !muted);
        page.wait(120);
        page.type('M');
        page.settle();
        assert.equal(page.state.settings.muted, muted);
    }
});

test('focus: after a mouse click it goes back to the key pad, after Enter it stays', () => {
    const page = atInput();
    page.settle();
    assert.deepEqual(page.seen.focus, ['key_pad'], 'Start puts it there');
    page.wait(300);
    page.press(target(page)); // Enter on a square
    page.settle();
    assert.equal(page.seen.focus.length, 1);
    page.call('padLeft', page.now()); // the button of the mouse goes down
    page.wait(120);
    page.press(target(page));
    page.settle();
    assert.equal(page.seen.focus.length, 2);
    page.wait(1000);
    page.press((target(page) + 1) % 12); // a wrong press by Enter
    page.settle();
    assert.equal(page.seen.focus.length, 2);
    page.call('padLeft', page.now());
    page.press(0); // the engine does not take it, and the focus still comes back
    page.settle();
    assert.equal(page.seen.focus.length, 3);
});

test('quick clicks of a mouse on one square all count', () => {
    const page = openPage({ mode: 'live_queue' });
    page.begin(1);
    while (!page.game.run.live.tickets.some((t) => t.kind === 'major')) {
        for (const t of page.game.run.live.tickets) if (t.kind === 'incident') page.press(t.square);
        page.wait(90);
    }
    const { square } = page.game.run.live.tickets.find((t) => t.kind === 'major');
    for (let i = 0; i < 3; i += 1) { page.call('padLeft', page.now()); page.press(square); page.wait(60); }
    assert.equal(page.game.run.live.tickets.some((t) => t.square === square && t.kind === 'major'), false);
});

test('focus: after a choice by button, and after a click on a button beside the game', () => {
    for (const mouse of [true, false]) for (const choice of ['close', 'extend']) {
        const page = atInput();
        for (let i = 0; i < 3; i += 1) { page.press(target(page)); page.wait(120); }
        assert.equal(page.view.choice.open, true);
        const count = () => page.seen.focus.length;
        let before = count();
        if (mouse) page.call('padLeft', page.now());
        page.choose(choice); // too early: the button stays, so only the mouse needs the focus back
        page.settle();
        assert.equal(count() - before, mouse ? 1 : 0);
        page.wait(1000);
        before = count();
        page.choose(choice);
        page.settle();
        assert.equal(page.view.choice.open, false);
        assert.equal(count() - before, 1, 'the button is gone');

        page.wait(1000);
        const { game } = page;
        page.call('refocus', page.now());
        page.settle();
        assert.equal(count() - before, 1, 'Enter on Sound keeps the focus there');
        page.call('padLeft', page.now());
        page.call('refocus', page.now());
        assert.equal(page.game.run, game.run);
        page.settle();
        assert.equal(count() - before, 2);
        page.call('pause');
        page.settle();
        page.call('refocus', page.now());
        page.settle();
        assert.equal(count() - before, 2, 'not in a pause');
    }
});

test('start and leave take the pace and the plan of the address, and a seed stays with its plan', () => {
    const page = openPage({ mode: 'runbook' });
    page.call('planned', 'a', 77); // the plan of another address
    assert.equal(page.game.seed, null);
    page.call('leave', { pace: 'relaxed', plan: 'a' });
    page.call('planned', 'a', 77);
    page.settle();
    assert.equal(page.view.line, 'Practice run. The score will not be saved. Press Start the shift.');
    assert.equal(page.events('SAY').at(-1).payload.text, page.view.line);
    page.call('leave');
    assert.deepEqual([page.game.pace, page.game.plan, page.game.seed], ['relaxed', 'a', 77]);
    assert.match(page.view.line, /^Practice run/);
    page.call('start', { pace: 'standard', plan: 'a' });
    assert.deepEqual([page.game.pace, page.game.seed], ['standard', 77]);
    page.call('planned', 'a', 78); // a run that is on stays as it is
    assert.equal(page.game.seed, 77);
    page.call('leave', { plan: 'b' });
    assert.deepEqual([page.game.pace, page.game.plan, page.game.seed], ['standard', 'b', null]);
    assert.equal(page.view.line, 'Ready. Press Start the shift.');
});

// ---- what the player sees and hears ----

test('marks: MISSED for 400 ms, and a wrong step in Runbook', () => {
    const page = openPage({ mode: 'live_queue' });
    page.begin(2);
    while (!page.history().events.some((e) => e.type === 'ticket_lapsed')) page.wait(5);
    const lapsed = page.history().events.find((e) => e.type === 'ticket_lapsed');
    assert.equal(words(page, lapsed.square), 'MISSED');
    assert.match(page.view.squares[lapsed.square].css, /critical/);
    page.wait(page.game.base + lapsed.at + 399 - page.now());
    assert.equal(words(page, lapsed.square), 'MISSED');
    page.wait(1);
    assert.doesNotMatch(words(page, lapsed.square), /MISSED/);

    const book = atInput();
    const right = target(book);
    book.press((right + 1) % 12);
    assert.equal(words(book, right), 'THIS ONE');
    assert.equal(words(book, (right + 1) % 12), 'WRONG');
    assert.equal(book.view.time, '');
});

test('the status line changes at most once a second, losses are urgent, and no message waits for ever', () => {
    const page = atInput();
    for (let i = 0; i < 3; i += 1) { page.press(target(page)); page.wait(80); }
    page.wait(1000);
    assert.match(page.view.line, /^Clean run/, 'it comes although nothing else happens');
    const queue = openPage({ mode: 'live_queue' });
    queue.begin(8);
    queue.wait(60000);
    const said = queue.events('SAY');
    const lines = said.slice(0, -1);
    for (let i = 1; i < lines.length; i += 1) assert.ok(lines[i].at - lines[i - 1].at >= 999, JSON.stringify(lines[i]));
    assert.ok(said.some((e) => e.payload.urgent && /^Missed/.test(e.payload.text)));
    assert.ok(said.every((e) => e.payload.urgent === /^Missed/.test(e.payload.text)));
});

test('each lit step is spoken and shown, and the step goes away at the turn of the player', () => {
    const page = atInput();
    const steps = page.events('SAY').filter((e) => /^\d, /.test(e.payload.text));
    assert.deepEqual(steps.map((e) => e.payload.text.split(',')[0]), ['1', '2', '3']);
    assert.ok(steps.every((e) => e.payload.urgent));
    assert.equal(page.view.step, '');
});

test('the tone starts empty, never goes back to empty, and the same tone has a new address', () => {
    const page = openPage({ mode: 'live_queue' });
    assert.deepEqual(page.view.tone, []);
    page.begin(1);
    page.wait(100);
    assert.deepEqual(page.view.tone, [], 'the start of an hour makes no sound');
    page.wait(90000);
    const tones = page.seen.writes.filter(({ old, next }) => old.view.tone !== next.view.tone).map(({ next }) => next.view.tone);
    assert.ok(tones.length > 3);
    tones.forEach((tone, i) => {
        assert.equal(tone.length, 1);
        if (i) assert.notEqual(tone[0], tones[i - 1][0]);
    });
    const last = page.view.tone;
    page.call('leave');
    assert.equal(page.view.tone, last, 'or the player would hear the old tone or an error');
    page.begin(2);
    assert.equal(page.view.tone, last);
});

test('the end of a run: the words, the log and nothing after it', () => {
    const page = openPage({ mode: 'live_queue' });
    page.begin(3);
    page.wait(200000);
    const { result, log } = page.game;
    assert.equal(result.endReason, 'budget_spent');
    assert.equal(page.view.line, 'Error budget spent. The next team takes over.');
    assert.ok(log.every((line) => line.kind === 'hour'));
    assert.equal(log.length, result.hoursFinished + 1);
    assert.deepEqual(log.map((line) => line.number), log.map((_, i) => i + 1));
    const { game } = page;
    page.press(1); page.choose('close'); page.call('pause'); page.call('resume');
    assert.equal(page.game, game);
    // Play again
    const { round, taken } = page.begin(4);
    assert.equal(taken, true);
    assert.equal(round, game.round + 1);
    assert.equal(page.game.result, null);
    assert.deepEqual(page.game.log, []);
});

test('a fault stops the clock, tells the page once, and Start works again', () => {
    const page = openPage({ mode: 'runbook' });
    const round = page.call('start');
    page.call('issued', round, { seed: 'not a number' });
    page.wait(5000);
    assert.equal(page.seen.errors.length, 1);
    assert.equal(page.view.screen, 'fault');
    assert.equal(page.view.line, TEXT.engineFault);
    assert.deepEqual(page.events('FAULT').map((e) => e.payload), [{ round }]);
    assert.equal(page.clocks(), 0);
    page.begin(3);
    page.wait(1000);
    page.state.game = { ...page.game, run: { ...page.game.run, runbook: { ...page.game.run.runbook, phase: 'broken' } } };
    page.wait(5000);
    assert.equal(page.view.screen, 'fault', 'also in the middle of a run');
    assert.ok(page.view.squares.every((s) => s.name.endsWith('idle')));
    page.begin(3);
    assert.equal(page.view.screen, 'playing');
});

test('few writes: under 5 a second in Live Queue, and a write is quick', () => {
    let writes = 0;
    let ms = 0;
    const from = performance.now();
    for (let seed = 1; seed <= 10; seed += 1) {
        const page = openPage({ mode: 'live_queue' });
        page.begin(seed);
        play(page, { luck: dice(seed) });
        writes += page.seen.writes.length;
        ms += page.game.result.durationMs;
    }
    const each = (performance.now() - from) / writes;
    assert.ok(writes / (ms / 1000) < 5, `${(writes / (ms / 1000)).toFixed(1)} writes a second`);
    assert.ok(each < 10, `${each.toFixed(2)} ms for each write`);
});
