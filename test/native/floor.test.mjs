// The game on the Shift page: the clock, presses, keys, choices, pause, leaving and the end of a run.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as engine from '../../src/client/game/engine/index.js';
import { CALLERS, QUIPS, RANK, SPECIAL, TEXT } from '../../src/client/game/text.js';
import { GRADE_AT, goalsOf } from '../../src/client/game/goals.js';
import { MODES, PACES, dice, factor } from '../engine/helpers.mjs';
import { include, openPage } from './page.mjs';

const SEEDS = Number(process.env.OPSFLOOR_SEEDS ?? 10); // the five ways of a page, twice
const LETTERS = 'qwerasdfzxcv';
/** The big word under the name of a square. */
const words = (page, square) => page.view.squares[square].text.split('\n')[1] ?? '';
/** The name and the numbers of the time bar in a css text: { name, limit, from }, or null. */
const barOf = (css) => { const m = /animation: ((?:bar|time)\w+) (\d+)ms (?:linear|steps\(4, end\)) -(\d+)ms both/.exec(css); return m && { name: m[1], limit: Number(m[2]), from: Number(m[3]) }; };
const hasTime = (page) => barOf(page.view.time) !== null;
/** Each css text of a view, with its name. */
const cssOf = (view) => [...view.squares.map((s) => [s.name, s.css]), ['time', view.time], ['frame', view.frame.css], ['combo', view.combo.css], ['banner', view.banner.css], ['lives', view.lives.css],
    ['keep', view.choice.keep.css], ['next', view.choice.next.css]];
/** A css text that the part can read: it starts with a rule for p, its braces are closed, and it holds nothing that is missing. */
function goodCss([name, css]) {
    assert.match(css, /^p \{ [^{}]*\}/, name);
    let depth = 0;
    for (const letter of css) { if (letter === '{') depth += 1; if (letter === '}') depth -= 1; assert.ok(depth >= 0, name); }
    assert.equal(depth, 0, name);
    assert.doesNotMatch(css, /cqw|container-type|undefined|NaN|null|\[object/, name);
}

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
                if (!barOf(time) && luck(10)) continue;
                const { done } = page.game.run.runbook;
                const { backout, special } = page.game.run.runbook;
                const target = /ack out/.test(line) || backout ? steps.slice(0, -1).reverse() : special === 'rollback' ? [...steps].reverse() : steps;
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
        const kept = view.squares.filter((s) => !s.name.endsWith('idle'));
        assert.ok(kept.length === 0 || (view.screen === 'over' && game.result.endReason === 'budget_spent'), 'the board is empty outside play');
        return;
    }
    const seen = engine.view(game.run, game.run.t);
    cssOf(view).forEach(goodCss);
    seen.squares.forEach((square, i) => {
        const { name, text, css } = view.squares[i];
        const word = { hold: 'hold', right: 'this one' }[square.state] ?? square.state;
        if (square.state !== 'idle') assert.ok(name.includes(word), name);
        if (square.pressesLeft > 0) assert.match(name, new RegExp(`, ${square.pressesLeft} press(es)? left`));
        assert.match(css, /^p \{[^{}]* min-height: clamp\(112px, 15vh, 124px\);[^{}]*\}/, 'shift-page.js reads the height from the first rule');
        const [first, second] = text.split('\n');
        assert.ok(name.startsWith(first.replace(/ x[23]$/, '')), 'the name keeps its line');
        if (/incident|major|problem|hold/.test(square.state)) assert.equal(second, square.state.toUpperCase());
        const pays = seen.live?.hotSquare === i && square.state !== 'hold' ? seen.live.hotFactor : 1;
        assert.equal(/ x\d$/.exec(first)?.[0] ?? ' x1', ` x${pays}`);
        assert.equal(/, pays (double|triple)$/.exec(name)?.[1], { 2: 'double', 3: 'triple' }[pays]);
        // One dot for each press that is left. The bar ends with the ticket.
        assert.equal((css.match(/●/g) ?? []).length, square.pressesLeft);
        const ticket = seen.live && game.run.live.tickets.find((one) => one.square === i && one.kind !== 'hold');
        assert.equal(barOf(css) !== null, Boolean(ticket));
        if (ticket) assert.equal(barOf(css).limit, ticket.limitMs);
    });
    if (seen.live) {
        assert.deepEqual([view.lives.text, view.lives.left], [`Error budget ${seen.live.budget} of 5`, seen.live.budget]);
        const title = seen.live.special ? `: ${SPECIAL[seen.live.special].title}` : seen.live.last ? ': Double points' : '';
        assert.deepEqual(view.progress, { label: `Hour ${seen.live.hour} of 8${title}`, value: seen.live.hour, max: 8 });
        assert.equal(view.combo.text, `x${seen.live.multiplier}\nStreak ${seen.live.streak}`);
        assert.deepEqual(['LAST MARK', '2 MARKS LEFT'].map((label) => view.frame.css.includes(label)), [seen.live.budget === 1, seen.live.budget === 2]);
        assert.equal(view.head.some((entry) => entry.value.label === 'QUIET'), seen.live.quiet);
    } else {
        assert.equal(view.lives.text, `Failed ${seen.runbook.failed} of 3`);
        assert.equal(/LAST CHANCE/.test(view.frame.css), seen.runbook.failed === 2);
        assert.equal(view.head[2].value, seen.runbook.kept.toLocaleString('en-US'));
        const { steps, now } = view.progress;
        assert.equal(steps.length, 6);
        assert.equal(barOf(view.time) !== null, seen.acceptsPress);
        if (barOf(view.time)) assert.equal(barOf(view.time).limit, game.run.runbook.dueAt - game.turnAt);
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
            page.wait(10000); // with `twice`, a timer that the page has replaced can still be on its way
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
        assert.equal(lit[on + 1][0] - lit[on][0], 500 * factor(pace));
        assert.equal(lit[on + 2][0] - lit[on + 1][0], 160 * factor(pace));
    }
});

test('the time bar on the screen ends with its ticket, also with late timers, hits and pauses', () => {
    for (const mode of MODES) for (let seed = 1; seed <= 6; seed += 1) {
        const luck = dice(seed * 31);
        const page = openPage({ mode, slow: () => (luck(30) === 0 ? 100 + luck(300) : 0) });
        page.begin(seed);
        const on = new Map(); // by the name of the animation: when the browser started it
        let from = page.seen.writes.length;
        let bars = 0;
        play(page, { luck, after: () => {
            for (const { at, next } of page.seen.writes.slice(from)) {
                if (next.view.screen !== 'playing') { on.clear(); continue; } // the board is away, and so are its animations
                const shown = [];
                if (next.run.live) for (const t of next.run.live.tickets) if (t.kind !== 'hold') shown.push([next.view.squares[t.square].css, t.closesAt]);
                if (barOf(next.view.time)) shown.push([next.view.time, next.run.runbook.dueAt]);
                const names = shown.map(([css, end]) => {
                    const { name, limit, from: used } = barOf(css);
                    if (!on.has(name)) { on.set(name, at); bars += 1; }
                    // A timer that is less than 100 ms late does not move the clock, so that much can be missing.
                    const gap = on.get(name) + limit - used - (next.base + end);
                    assert.ok(gap >= -1 && gap <= 100, `${name} ends at another time than its ticket`);
                    return name;
                });
                for (const name of on.keys()) if (!names.includes(name)) on.delete(name);
            }
            from = page.seen.writes.length;
        } });
        assert.ok(bars > 3);
    }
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
    page.wait(400); // so that the press on an empty square stops the input only until the next ticket
    // The page is stuck: the next timer comes 5 s late, and the press comes first.
    slow = 5000;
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
        assert.equal(hasTime(page), false);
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
        while (page.view.screen === 'counting') {
            counts.push(page.view.count);
            assert.equal(page.view.hidden, true, 'nobody can study the tickets while the count runs after a pause');
            assert.equal(page.view.frame.text, '');
            page.wait(1000);
        }
        assert.deepEqual(counts, ['3', '2', '1']);
        assert.equal(page.view.count, '');
        assert.equal(page.view.screen, 'playing');
        assert.equal(from + 3000 - page.game.base, played, 'no play time is lost or won');
        page.settle();
        assert.deepEqual(page.seen.focus, ['key_pad']);
        assert.deepEqual(page.view.squares.map((s) => s.text), before.view.squares.map((s) => s.text), 'the same board comes back');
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
    assert.equal(page.game.run.runbook.change, 1);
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
        assert.equal(page.view.screen, 'counting');
        assert.equal(page.game.run.seed, 1);
    }
});

test('a practice run says so, takes the seed of a plan, and draws one when there is none', () => {
    const plan = openPage({ mode: 'runbook', seed: 77 });
    plan.begin(undefined, { count: false });
    assert.equal(plan.game.run.seed, 77);
    assert.equal(plan.view.line, TEXT.practice, 'in the place of the first rule');
    assert.deepEqual(plan.events('SAY').map((e) => e.payload.text), [TEXT.practice]);
    assert.equal(plan.game.best, null);
    plan.wait(2100);
    assert.equal(plan.view.line, 'Watch. 3 steps.');
    const again = openPage({ mode: 'live_queue', seed: 77 });
    again.begin(undefined, { again: true });
    assert.equal(again.view.screen, 'playing');
    assert.equal(again.view.line, TEXT.practice, 'also with no count');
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
    assert.deepEqual(page.view.head.map((item) => item.label), ['Score']);
    assert.equal(page.game.lit, 'blue');
});

// ---- presses, keys and choices ----

/** A page at the first press of the first change. */
function atInput(options) {
    const page = openPage({ mode: 'runbook', ...options });
    page.begin(21);
    while (!hasTime(page)) page.wait(10);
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
        for (const key of ['head', 'progress', 'frame', 'banner', 'lives', 'combo', 'pulse', 'choice', 'chase', 'caller', 'tone', 'alarm']) if (JSON.stringify(next.view[key]) === JSON.stringify(old.view[key])) assert.equal(next.view[key], old.view[key]);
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
        const { open, keep, next, keepName, nextName } = page.view.choice;
        assert.deepEqual([open, keep.text, next.text], [true, '1  KEEP 30\nClose. The points are yours.', '2  TRY FOR 110\nIf you fail, you can save 15.']);
        assert.equal(keepName, 'Close the change and keep 30 points. Key 1.');
        assert.equal(nextName, 'Add a step and try for 110 points. If you fail, you can still save 15, and the game tells you how. Key 2.');
        assert.equal(hasTime(page), false);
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
        while (!hasTime(page)) page.wait(10);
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
    assert.match(page.view.squares[lapsed.square].css, /^p \{[^}]*background-color: rgb\(var\(--now-color_alert--critical-1/);
    page.wait(page.game.base + lapsed.at + 399 - page.now());
    assert.equal(words(page, lapsed.square), 'MISSED');
    page.wait(1);
    assert.doesNotMatch(words(page, lapsed.square), /MISSED/);

    const book = atInput();
    const right = target(book);
    book.press((right + 1) % 12);
    assert.equal(words(book, right), 'THIS ONE');
    assert.equal(words(book, (right + 1) % 12), 'WRONG');
    assert.equal(hasTime(book), false);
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
    assert.ok(said.every((e) => e.payload.urgent === /^Missed/.test(e.payload.text)), JSON.stringify(said));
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
    play(page, { luck: dice(4) });
    for (const key of ['tone', 'alarm']) {
        const tones = page.seen.writes.filter(({ old, next }) => old.view[key] !== next.view[key]).map(({ next }) => next.view[key]);
        assert.ok(tones.length > 1, `${tones.length} times ${key}`);
        tones.forEach((tone, i) => {
            assert.equal(tone.length, 1);
            if (i) assert.notEqual(tone[0], tones[i - 1][0]);
        });
    }
    const last = page.view.tone;
    const { alarm } = page.view;
    assert.equal(alarm.length, 1);
    page.call('leave');
    assert.equal(page.view.tone, last, 'or the player would hear the old tone or an error');
    page.begin(2);
    assert.equal(page.view.tone, last);
    assert.equal(page.view.alarm, alarm);
});

test('the end of a run: the words, the log and nothing after it', () => {
    const page = openPage({ mode: 'live_queue' });
    page.begin(3);
    page.wait(200000);
    const { result, log } = page.game;
    assert.equal(result.endReason, 'budget_spent');
    assert.match(page.view.line, /^[A-Z][A-Za-z -]+ ran out\. That was your last mark\.$/);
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

// ---- the start, the last square, and the parts around the board ----

test('the count: 3 seconds in Live Queue, one second in Runbook, none for Play again', () => {
    for (const [mode, counts, line] of [['live_queue', ['3', '2', '1'], 'Press each ticket. Never press HOLD.'], ['runbook', ['Watch'], 'Watch the squares, then repeat them.']]) {
        const page = openPage({ mode });
        const { round } = page.begin(6, { count: false });
        const from = page.now();
        const seen = [];
        while (page.view.screen === 'counting') {
            seen.push(page.view.count);
            assert.equal(page.view.line, line);
            assert.equal(page.view.hidden, false, 'the empty board stands behind the first count');
            assert.equal(page.view.frame.text, page.view.count);
            assert.ok(page.view.squares.every((s) => s.name.endsWith('idle')));
            assert.equal(page.game.run.t, 0);
            page.wait(page.next() - page.now());
        }
        assert.deepEqual(seen, counts);
        assert.deepEqual(page.events('SAY').filter((e) => e.payload.text === line).length, 1, 'spoken once');
        assert.ok(Math.abs(page.now() - from - 1000 * counts.length) <= 1);
        page.settle();
        assert.deepEqual(page.seen.focus, ['key_pad']);
        assert.ok(page.now() - page.game.base <= 2, 'the count costs no play time');
        assert.equal(page.history().events[0].type, mode === 'runbook' ? 'change_started' : 'hour_started');
        play(page, { luck: dice(6) });
        assert.deepEqual(page.game.result, straight({ mode, pace: 'standard', seed: 6 }, page.history().moves).result);
        page.begin(7, { again: true, count: false });
        assert.equal(page.view.screen, 'playing');
        assert.equal(page.game.round, round + 1);
        page.call('leave');
        page.begin(8, { count: false });
        assert.equal(page.view.screen, 'counting', 'after a leave there is a count again');
    }
});

test('a pause in the first count: the count starts again, and the run is whole', () => {
    for (const mode of MODES) {
        const page = openPage({ mode });
        page.begin(6, { count: false });
        page.wait(400);
        page.call('pause');
        assert.equal(page.view.screen, 'paused');
        page.settle();
        assert.equal(page.events('PAUSED').length, 1);
        page.wait(30000);
        assert.equal(page.game.run.t, 0);
        page.call('resume');
        assert.equal(page.view.count, '3');
        assert.equal(page.view.line, TEXT.resuming);
        page.wait(3001);
        assert.equal(page.view.screen, 'playing');
        assert.equal(page.now() - page.game.base, 1);
        assert.deepEqual(page.game.log, [], 'no play time was stopped, so the log says nothing');
    }
});

test('the square that took the last mark stays, the line names it, and the next round starts clean', () => {
    const page = openPage({ mode: 'live_queue' });
    page.begin(3);
    page.wait(200000);
    const lost = page.view.squares.filter((s) => /, missed$/.test(s.name));
    assert.equal(lost.length, 1);
    assert.equal(page.view.line, `${lost[0].text.split('\n')[0]} ran out. That was your last mark.`);
    page.begin(4, { again: true });
    assert.ok(page.view.squares.every((s) => s.name.endsWith('idle')));

    // The same with HOLD.
    const hold = openPage({ mode: 'live_queue' });
    const holds = () => hold.game.run.live.tickets.filter((t) => t.kind === 'hold');
    hold.begin(3);
    for (let i = 0; hold.view.screen === 'playing' && i < 9000; i += 1) {
        const { live } = hold.game.run;
        const next = live.tickets.find((t) => t.kind !== 'hold');
        if (next) hold.press(next.square); else if (holds().length) hold.press(holds()[0].square);
        hold.wait(120);
    }
    assert.match(hold.view.line, /was on HOLD\. That was your last mark\.$/);
    assert.equal(hold.view.squares.filter((s) => /, wrong$/.test(s.name)).length, 1);
});

/** The first ticket that a player who needs 200 ms to see it can press now. */
function seenTicket(page) {
    const t = page.now() - page.game.base;
    return page.game.run.live.tickets.find((ticket) => ticket.kind !== 'hold' && t - (ticket.closesAt - ticket.limitMs) >= 200);
}

/** Plays Live Queue as a quick player. */
function shift(page, { wait = 250, after = () => {}, until = () => false }) {
    while (page.view.screen === 'playing' && !until()) {
        const next = seenTicket(page);
        if (next) page.press(next.square);
        page.wait(wait);
        after();
    }
}

test('two losses in 300 ms give one red flash, and the last mark gives a steady frame', () => {
    const page = openPage({ mode: 'live_queue' });
    page.begin(12);
    page.wait(120000);
    const { events } = page.history();
    const losses = events.filter((e) => e.type === 'ticket_lapsed').map((e) => e.at);
    const flashes = [...new Set(page.seen.writes.map(({ next }) => (next.frame.kind === 'loss' ? next.frame.at : null)).filter((at) => at !== null))];
    flashes.forEach((at, i) => assert.ok(i === 0 || at - flashes[i - 1] >= 400));
    assert.ok(losses.every((at) => flashes.some((flash) => at >= flash && at - flash < 400)));

    // Two losses at nearly the same time, on purpose.
    const { game } = openPage({ mode: 'live_queue' });
    const twice = openPage({ mode: 'live_queue' });
    twice.begin(1);
    twice.wait(1000);
    const live = { ...twice.game.run.live, hour: 3, tickets: [0, 1].map((square) => ({ id: 90 + square, square, kind: 'incident', left: 1, limitMs: 2000, closesAt: 1100 + 300 * square, escalated: false, pays: 0 })) };
    twice.state.game = { ...twice.game, run: { ...twice.game.run, live } };
    twice.press(5); // sets the timer again
    twice.wait(600);
    assert.equal(twice.game.run.live.lapsed, 2);
    assert.equal(twice.game.lossAt, 1100);
    assert.equal(twice.game.frame.at, 1100);
    assert.equal(game.lossAt, -400);
    assert.match(twice.view.frame.css, /outline: 4px solid rgb\(var\(--now-color_alert--critical-4/);

    const marked = page.seen.writes.map(({ next }) => next).filter((g) => g.screen === 'playing' && g.run.live.budget === 1);
    assert.ok(marked.length > 0);
    for (const g of marked) assert.match(g.view.frame.css, /LAST MARK/);
    for (const g of marked) assert.doesNotMatch(g.view.frame.css, /animation: frame/, 'it does not move');
});

test('banners: the name of an hour stands over the hours and never over the board, a level never replaces it, and the words are the words of the design', () => {
    const banners = new Set();
    for (let seed = 1; seed <= 16; seed += 1) {
        const page = openPage({ mode: 'live_queue' });
        page.begin(seed, { best: 8000 });
        shift(page, { wait: 120 });
        let last = null;
        for (const { next } of page.seen.writes) {
            const { frame, run } = next;
            if (!run) continue;
            if (last && frame.wordsAt !== last.wordsAt) {
                assert.ok(frame.rank >= last.rank || frame.wordsAt - last.wordsAt >= 1400 || last.rank === 1, `${frame.words} came over ${last.words}`);
            }
            if (frame.words) { last = frame; banners.add(frame.words); }
            if (next.screen === 'playing') {
                assert.equal(next.view.banner.text, frame.rank > 1 && run.t - frame.wordsAt < 1400 ? frame.words : '', 'the streak meter shows a level by itself');
                assert.equal(next.view.frame.text, '', 'no word stands over a ticket');
            }
        }
    }
    for (const words of ['MAIL STORM', 'PAYDAY', 'PASSWORD DAY', 'IT IS DNS', 'PATCH NIGHT', 'MONDAY 9:00', 'VIP VISIT', 'LAST HOUR x2', 'ANALYST', 'SHIFT LEAD', 'NEW BEST', 'x2', 'x5']) assert.ok(banners.has(words), words);
});

test('a new grade and a new best: the status line says so, and practice has no best', () => {
    const page = openPage({ mode: 'live_queue' });
    page.begin(2, { best: 5000 });
    assert.equal(page.game.best, 5000);
    assert.deepEqual(page.game.goals, goalsOf('live_queue', 'standard', 5000));
    assert.equal(page.view.chase.text, '3,000 to Analyst');
    const lines = new Set();
    shift(page, { after: () => {
        lines.add(page.view.line);
        const { text, value, max, name } = page.view.chase;
        assert.ok(value >= 0 && value <= max && max >= 1 && name);
        const score = page.game.run.live.score;
        const next = page.game.goals.find((goal) => goal.at > score);
        assert.equal(text, next ? `${(next.at - score).toLocaleString('en-US')} to ${next.kind === 'best' ? 'a new best' : next.name}` : 'Top grade reached');
    } });
    for (const line of ['Promoted: Analyst.', 'New best.']) assert.ok(lines.has(line), line);
    assert.ok([...lines].some((line) => Object.values(SPECIAL).some((one) => one.text === line)));
    page.begin();
    assert.equal(page.game.best, null);
    assert.equal(page.game.goals.length, GRADE_AT.live_queue.standard.length);
});

test('a miss names the new level only when the level fell, and the meter shakes at every loss', () => {
    const page = openPage({ mode: 'live_queue' });
    page.begin(5);
    shift(page, { wait: 120, until: () => page.game.run.live.streak >= 30 });
    assert.equal(page.view.combo.text.split('\n')[0], 'x3');
    page.wait(5000);
    const lines = page.events('SAY').map((e) => e.payload.text).filter((line) => /^Missed/.test(line));
    assert.match(lines[0], /^Missed [A-Z]+ on .+\. Error budget: \d of 5\. Down to x2\.$/);
    assert.match(page.view.combo.css, /animation: drop\d+ /);
    const low = openPage({ mode: 'live_queue' });
    low.begin(5);
    low.wait(4500);
    assert.match(low.events('SAY').find((e) => /^Missed/.test(e.payload.text)).payload.text, /of 5\.$/);
    assert.match(low.view.combo.css, /animation: drop\d+ /, 'also at x1');
});

test('callers: one line for each change, none in Live Queue', () => {
    const page = openPage({ mode: 'runbook' });
    assert.deepEqual(page.view.caller, [{ label: '' }]);
    page.begin(21);
    const heard = [];
    while (page.view.screen === 'playing') {
        const [{ label }] = page.view.caller;
        assert.equal(label, CALLERS[(21 + page.game.run.runbook.change) % 16]);
        if (heard.at(-1) !== label) heard.push(label);
        page.wait(200);
    }
    assert.equal(heard.length, 3, 'three changes with no press');
    const queue = openPage({ mode: 'live_queue' });
    queue.begin(1);
    assert.deepEqual(queue.view.caller, [{ label: '' }]);
});

/** Plays Runbook without a miss, and adds a step when `more()` says so. `after` runs at each look. */
function book(page, { more = () => false, after = () => {} } = {}) {
    while (page.view.screen === 'playing') {
        after();
        if (page.view.choice.open) page.choose(more() ? 'extend' : 'close');
        else if (hasTime(page)) page.press(target(page));
        page.wait(hasTime(page) ? 120 : 200);
    }
}

test('a special change: its banner at once, then its rule, and a reminder when the steps play', () => {
    const names = ['rollback', 'copy_paste', 'undocumented', 'emergency'];
    const met = new Set();
    for (let seed = 1; seed <= 12; seed += 1) {
        const page = openPage({ mode: 'runbook' });
        page.begin(seed);
        const { specials } = page.game.run.runbook;
        book(page);
        const played = page.seen.writes.map(({ next }) => next).filter((g) => g.run && g.screen === 'playing');
        for (const [change, special] of Object.entries(specials)) {
            assert.ok(names.includes(special));
            met.add(special);
            const mine = played.filter((g) => g.run.runbook.change === Number(change) && g.run.runbook.special);
            assert.equal(mine[0].view.banner.text, SPECIAL[special].banner);
            const start = page.history().events.find((e) => e.type === 'change_started' && e.change === Number(change)).at;
            // The last message has its second first. Then the rule has at least one, and the words at the playback say it again.
            const at = mine.findIndex((g) => g.view.line === SPECIAL[special].text);
            assert.ok(mine[at].run.t - start <= 1000 + 60, `after ${mine[at].run.t - start} ms`);
            const next = mine.slice(at).find((g) => g.view.line !== SPECIAL[special].text);
            assert.ok(next.run.t - mine[at].run.t >= 1000);
            assert.match(next.view.line, /^Watch/);
            // The player hears the rule again at the moment that matters.
            if (special === 'rollback') assert.ok(mine.some((g) => /^Your turn\. Press \d steps in reverse/.test(g.view.line)));
        }
        const banners = played.filter((g, i) => g.view.banner.text && g.frame.wordsAt !== played[i - 1]?.frame.wordsAt).map((g) => g.view.banner.text);
        for (const special of Object.values(specials)) assert.equal(banners.filter((words) => words === SPECIAL[special].banner).length, 1, 'once, and not at each playback');
        assert.deepEqual(page.seen.errors, []);
    }
    assert.equal(met.size, names.length);
});

test('an emergency change: the card and the page promise no back out', () => {
    for (let seed = 1; seed <= 12; seed += 1) {
        const page = openPage({ mode: 'runbook' });
        page.begin(seed);
        book(page, { after: () => {
            if (!page.view.choice.open) return;
            const { special } = page.game.run.runbook;
            assert.equal(/you can save/.test(page.view.choice.next.text), special !== 'emergency');
            assert.equal(/lose it all/.test(page.view.choice.next.text), special === 'emergency');
        } });
    }
});

test('jokes in Live Queue: now and then, never over a rule or a big ticket, never read out, and nothing waits for one', () => {
    const jokes = new Set(QUIPS.flat());
    let shown = 0;
    for (let seed = 1; seed <= 20; seed += 1) {
        const page = openPage({ mode: 'live_queue', pace: PACES[seed % 2] });
        page.begin(seed);
        shift(page, {});
        const seen = page.seen.writes.map(({ next }) => next).filter((g) => g.run && g.screen === 'playing');
        seen.forEach((g, i) => {
            const before = seen[i - 1];
            if (!before || g.line === before.line) return;
            if (jokes.has(g.line)) {
                shown += 1;
                assert.notEqual(before.rank, RANK.rule, `${g.line} came over ${before.line}`);
                assert.ok(g.run.t - before.saidAt >= 5000);
                assert.ok(!g.run.live.tickets.some((one) => one.kind === 'major' || one.kind === 'problem'));
                assert.equal(g.waiting, null);
            } else if (jokes.has(before.line)) assert.equal(g.saidAt, g.run.t, 'the next message comes at once');
        });
        for (const { payload } of page.events('SAY')) assert.ok(!jokes.has(payload.text), payload.text);
    }
    assert.ok(shown >= 20 && shown <= 160, `${shown} jokes in 20 shifts`);
});

test('after a pause the rule of the hour is there again', () => {
    const page = openPage({ mode: 'live_queue' });
    page.begin(3);
    shift(page, { wait: 120, until: () => page.game.run.live.hour === 4 && page.game.run.live.special !== null });
    page.call('pause');
    page.call('resume');
    page.wait(3000);
    assert.equal(page.view.screen, 'playing');
    assert.equal(page.view.line, SPECIAL[page.game.run.live.special].text);
});

/** Plays to the start of this hour. */
const toHour = (page, hour) => shift(page, { wait: 120, until: () => page.game.run.live.hour === hour });
/** The first seed whose specials fit. */
const seedWith = (mode, fits) => { for (let seed = 1; ; seed += 1) if (fits((({ runbook, live }) => runbook ?? live)(engine.createRun({ mode, pace: 'standard', seed })).specials)) return seed; };

test('after a pause the line says all the rules of the hour again: the new kind of ticket too, with a busy service and without one', () => {
    const NEW = { 2: 'New: HOLD is planned maintenance. Do not press.', 3: 'New: a MAJOR needs 3 presses.', 5: 'New: fix a PROBLEM to quiet the queue.' };
    for (const [hour, busy] of [[2, false], [2, true], [3, false], [3, true], [5, false]]) for (const wait of [0, 500, 1100]) {
        const page = openPage({ mode: 'live_queue' });
        page.begin(seedWith('live_queue', (specials) => Boolean(specials[hour]) === busy));
        toHour(page, hour);
        const rules = busy ? `${NEW[hour]} ${SPECIAL[page.game.run.live.special].text}` : NEW[hour];
        page.wait(wait);
        page.call('pause');
        page.call('resume');
        page.wait(3000);
        assert.equal(page.view.screen, 'playing');
        assert.equal(page.view.line, rules, `hour ${hour}, pause after ${wait} ms`);
        assert.equal(page.game.rank, RANK.rule, 'no joke may cover it');
        assert.equal(page.events('SAY').at(-1).payload.text, rules);
    }
});

test('a rule that still waits for its turn is not lost in a pause', () => {
    let waited = 0;
    for (let seed = 1; seed <= 40 && waited < 3; seed += 1) {
        const page = openPage({ mode: 'live_queue' });
        page.begin(seed);
        // An empty press just before hour 3 takes the line, so the rule has to wait.
        shift(page, { wait: 120, until: () => page.game.run.t > 29300 });
        const { live } = page.game.run;
        page.press([...Array(12).keys()].find((i) => live.leftAt[i] === null && !live.tickets.some((one) => one.square === i)) ?? 0);
        while (page.view.screen === 'playing' && page.game.run.live.hour < 3) page.wait(5);
        if (page.view.screen !== 'playing' || page.game.waiting?.rank !== RANK.rule) continue;
        waited += 1;
        const { text: rules } = page.game.waiting;
        assert.match(rules, /^New: a MAJOR needs 3 presses\./);
        page.wait(300);
        page.call('pause');
        page.call('resume');
        page.wait(3000);
        assert.equal(page.view.line, rules, `seed ${seed}`);
    }
    assert.equal(waited, 3);
});

test('a HOLD that stands there when patch night begins pays what the line promises', () => {
    let paid = 0;
    for (let seed = 1; seed <= 60 && paid < 3; seed += 1) {
        const page = openPage({ mode: 'live_queue', plain: true });
        page.begin(seed);
        const [hour] = Object.entries(page.game.run.live.specials).find(([, name]) => name === 'patch_night') ?? [];
        if (!hour) continue;
        toHour(page, Number(hour));
        const hold = page.view.screen === 'playing' && page.game.run.live.tickets.find((one) => one.kind === 'hold');
        if (!hold) continue;
        // A new grade of the same moment has its second first.
        assert.ok([page.view.line, page.game.waiting?.text].includes(SPECIAL.patch_night.text), page.view.line);
        while (page.game.run.live.tickets.some((one) => one.id === hold.id)) page.wait(5);
        const { points } = page.history().events.find((e) => e.type === 'hold_cleared' && e.id === hold.id);
        assert.equal(points, 100 * Number(/^x(\d)/.exec(page.view.combo.text)[1]));
        assert.match(page.view.squares[hold.square].css, new RegExp(`content: '\\+${points}'`));
        paid += 1;
    }
    assert.equal(paid, 3);
});

test('the number Next in the bar and the card of the choice agree, in every special change and in the last change', () => {
    const met = new Set();
    for (const special of ['rollback', 'copy_paste', 'undocumented', 'emergency']) {
        const page = openPage({ mode: 'runbook', plain: true });
        page.begin(seedWith('runbook', (specials) => specials[2] === special));
        while (page.view.screen === 'playing') {
            const { phase, change, steps, atRisk, special: now } = page.game.run.runbook;
            if (phase === 'input') { page.press(target(page)); page.wait(100); } else if (!page.view.choice.open) page.wait(20);
            else {
                const next = page.view.head.find((item) => item.label === 'Next').value;
                const more = Number(/TRY FOR ([\d,]+)/.exec(page.view.choice.next.text)[1].replaceAll(',', '')) - atRisk;
                assert.equal(next, `x${more / (10 * (steps.length + 1))}`, `${now}, change ${change}, ${steps.length + 1} steps`);
                met.add(`${change === 6 ? 'last' : now} ${steps.length + 1} ${next}`);
                page.wait(410);
                page.choose(steps.length < 8 ? 'extend' : 'close');
            }
        }
    }
    for (const seen of ['null 5 x3', 'emergency 5 x6', 'emergency 7 x10', 'copy_paste 5 x1.5', 'copy_paste 7 x2.5', 'rollback 5 x3', 'undocumented 5 x3', 'last 6 x8']) assert.ok(met.has(seen), seen);
});

test('what rises from a square: the points, the step, or why nothing happened', () => {
    const rises = (page, square) => /p::after \{ content: '([^']*)'; position: absolute; left: 8px; top/.exec(page.view.squares[square].css)?.[1];
    const page = openPage({ mode: 'live_queue' });
    page.begin(9);
    while (!page.game.run.live.tickets.length) page.wait(10);
    const [{ square }] = page.game.run.live.tickets;
    page.press((square + 1) % 12);
    assert.equal(rises(page, (square + 1) % 12), 'No ticket');
    page.wait(400);
    page.press(square);
    assert.equal(rises(page, square), `+${page.game.run.live.score}`);
    assert.equal(page.clocks(), 1);
    const answer = page.view.squares[square];
    page.wait(300);
    assert.equal(page.view.squares[square], answer, 'the css ends it, no write');
    const book = atInput();
    const right = target(book);
    book.press(right);
    assert.equal(rises(book, right), '1 of 3');
});

test('the look of a lit square: four colors for four columns, and any old name reads as column', () => {
    const { draw } = include('floor_view');
    const { blank } = include('floor_control', { state: {} }, {});
    const grounds = (lit) => [...Array(8).keys()].map((square) => {
        const g = { ...blank('runbook', 'standard'), screen: 'playing', lit };
        const run = engine.createRun({ mode: 'runbook', pace: 'standard', seed: 1 });
        const state = engine.advance(run, 700).state;
        state.runbook.steps[0] = square;
        return /background-color: ([^;]*);/.exec(draw({ ...g, run: state }).squares[square].css)[1];
    });
    const columns = grounds('column');
    assert.equal(new Set(columns).size, 4);
    assert.deepEqual(columns.slice(0, 4), columns.slice(4));
    assert.deepEqual(grounds('ink'), columns);
    for (const lit of ['plain', 'blue', 'green']) assert.equal(new Set(grounds(lit)).size, 1, lit);
});

test('DNS pays triple: its outline is at least 3 px, empty or with a ticket to press on it', () => {
    const page = openPage({ mode: 'live_queue' });
    page.begin(5);
    const { game } = page;
    const drawnWith = (tickets) => {
        page.state.game = { ...game, run: { ...game.run, live: { ...game.run.live, special: 'dns', tickets } } };
        page.call('look', page.game.lit === 'blue' ? 'green' : 'blue');
        return page.view.squares.map((s) => Number(/ outline: (\d+)px/.exec(s.css)[1]));
    };
    const ticket = (id, square, kind) => ({ id, square, kind, left: 1, limitMs: 2800, closesAt: 2800, escalated: false, pays: 0 });
    assert.deepEqual(drawnWith([]).slice(4, 7), [1, 3, 1]);
    assert.deepEqual(drawnWith([ticket(1, 4, 'incident'), ticket(2, 5, 'incident')]).slice(4, 7), [2, 3, 1]);
    assert.equal(drawnWith([ticket(1, 5, 'major')])[5], 5);
});

test('a HOLD on the service that pays more does not say that it pays, and the mark comes back when it leaves', () => {
    const page = openPage({ mode: 'live_queue' });
    page.begin(5);
    const { game } = page;
    const on = (special, square, kind) => {
        const tickets = kind ? [{ id: 1, square, kind, left: kind === 'hold' ? 0 : 1, limitMs: 1800, closesAt: 1800, escalated: false, pays: 0 }] : [];
        page.state.game = { ...game, run: { ...game.run, live: { ...game.run.live, special, tickets } } };
        page.call('look', page.game.lit === 'blue' ? 'green' : 'blue');
        return page.view.squares[square];
    };
    for (const [special, square, name, mark, label] of [['dns', 5, 'DNS', 'x3', 'pays triple'], ['mail_storm', 1, 'Email', 'x2', 'pays double'],
        ['payday', 2, 'Payroll', 'x2', 'pays double'], ['reset_day', 7, 'Sign-in', 'x2', 'pays double']]) {
        const hold = on(special, square, 'hold');
        assert.deepEqual([hold.text, hold.name], [`${name}\nHOLD`, `${name}, hold, do not press`]);
        assert.equal(hold.css, on(null, square, 'hold').css, 'it looks like any other HOLD');
        assert.deepEqual([on(special, square, 'incident').text, on(special, square, 'incident').name], [`${name} ${mark}\nINCIDENT`, `${name}, incident, 1 press left, ${label}`]);
        assert.deepEqual([on(special, square, null).text, on(special, square, null).name], [`${name} ${mark}`, `${name}, idle, ${label}`]);
    }
});

test('high contrast: signs and bars keep a ground, and the ring of a good answer stays empty', () => {
    const forced = (css) => css.split('@media (forced-colors: active) ').slice(1).join(' ');
    const page = openPage({ mode: 'live_queue' });
    page.begin(5);
    while (!page.game.run.live.tickets.length) page.wait(100);
    const [{ square }] = page.game.run.live.tickets;
    const open = forced(page.view.squares[square].css);
    assert.match(open, /div::after \{ forced-color-adjust: none; background-color: CanvasText;/);
    assert.match(open, /div p \{ background-image: none; \}/, 'no white bar on a white ground');
    assert.match(forced(page.view.combo.css), /div p::before \{ forced-color-adjust/);
    page.press(square);
    assert.match(page.view.squares[square].css, /@keyframes ring/);
    assert.doesNotMatch(forced(page.view.squares[square].css), /div::after/);
    const book = atInput();
    assert.match(forced(book.view.time), /div p::before \{ forced-color-adjust/);
    for (let i = 0; i < 3; i += 1) { book.press(target(book)); book.wait(120); }
    assert.match(forced(book.view.choice.keep.css), /div p::before \{ forced-color-adjust/);
});

test('less motion: a run goes on, and nothing moves but the bar in four steps', () => {
    const page = openPage({ mode: 'live_queue' });
    page.begin(5);
    page.wait(2000);
    const { run } = page.game;
    page.call('calmed', true);
    assert.equal(page.game.run, run);
    const square = page.view.squares.find((s) => barOf(s.css));
    assert.match(square.css, /steps\(4, end\)/);
    assert.match(square.css, / div \{ animation: none; \}/);
    assert.doesNotMatch(square.css, /prefers-reduced-motion/);
    for (const part of ['combo', 'lives']) assert.match(page.view[part].css, /animation: none !important/, 'the first rule of a css text is the strongest');
    page.call('leave');
    assert.equal(page.game.calm, true);
    const { game } = page;
    page.call('calmed', true);
    assert.equal(page.game, game);
    // Without the switch, the setting of the system does the same.
    page.call('calmed', false);
    page.begin(5);
    page.wait(2000);
    for (const [name, css] of cssOf(page.view)) if (/animation: (?!none)/.test(css.replace(/@media[^{]*\{.*?\} \}/g, ''))) assert.match(css, /@media \(prefers-reduced-motion: reduce\)/, name);
    // No loop in either look.
    assert.ok(page.seen.writes.every(({ next }) => cssOf(next.view).every(([, css]) => !css.includes('infinite'))));
});

test('the log adds up to the score in 300 whole runs, with patch nights and Mondays', () => {
    const special = {};
    let paid = 0;
    let runs = 0;
    for (const mode of MODES) for (let seed = 1; seed <= 150; seed += 1) {
        const luck = dice(seed * 101);
        const page = openPage({ mode, pace: PACES[seed % 2], plain: true });
        page.begin(seed);
        while (page.view.screen === 'playing') {
            const { live, runbook } = page.game.run;
            if (live) {
                const next = seenTicket(page);
                if (next && luck(20)) page.press(next.square);
                else if (!luck(80)) page.press(luck(12));
            } else if (page.view.choice.open) page.choose(luck(3) ? 'extend' : 'close');
            else if (runbook.phase === 'input' || runbook.phase === 'backout_input') page.press(luck(25) ? target(page) : luck(12));
            page.wait(live ? 200 : 420);
        }
        const { log, result } = page.game;
        assert.equal(log.reduce((sum, line) => sum + line.points, 0), result.score, `${mode}, seed ${seed}`);
        runs += 1;
        for (const event of page.history().events) {
            if (event.special) special[event.special] = (special[event.special] ?? 0) + 1;
            if (event.type === 'hold_cleared' && event.points > 0) paid += 1;
        }
        assert.deepEqual(page.seen.errors, []);
    }
    assert.equal(runs, 300);
    for (const name of Object.keys(SPECIAL)) assert.ok(special[name] > 10, `${special[name]} times ${name}`);
    assert.ok(paid > 50, `${paid} HOLD squares paid`);
});

/** The width of a text in Arial Bold, in px. Arial is the last choice of the theme and wider than its first ones. */
const WIDE = '.278.333.474.556.556.889.722.238.333.333.389.584.278.333.278.278.556.556.556.556.556.556.556.556.556.556.333.333.584.584.584.611.975.722.722.722.722.667.611.778.722.278.556.722.611.833.722.778.667.778.722.667.611.722.667.944.667.667.611.333.278.333.584.556.333.556.611.556.611.556.333.611.611.278.278.556.278.889.611.611.611.611.389.556.333.611.556.778.556.556.500'
    .split('.').slice(1).map((n) => Number(n) / 1000);
const wide = (words, px) => px * [...words].reduce((sum, letter) => sum + (WIDE[letter.charCodeAt(0) - 32] ?? 0.604), 0);

test('nothing is cut: every word fits its square on a page of 980 px and of 390 px', () => {
    const { NAMES, STATE_WORD } = include('floor_text');
    const page = openPage({ mode: 'live_queue' });
    const [{ css }] = page.view.squares;
    /** clamp(a px, b vw, c px) of the first font size in `part` */
    const size = (part, vw) => { const [, a, b, c] = /font-size: clamp\((\d+)px, ([\d.]+)vw, (\d+)px\)/.exec(part).map(Number); return Math.min(c, Math.max(a, (b * vw) / 100)); };
    const [desk, phone] = css.split('@media (max-width: 760px)');
    const nameRule = (part) => part.slice(part.indexOf('p::first-line'));
    const texts = [...Object.values(STATE_WORD), '+17,500', 'No ticket', '16 of 16'];
    // The third one is a wide window with an open side menu. [page, card, padding of the text on both sides with the 4 px of the ring, room for the key, css]
    for (const [vw, card, padding, key, part] of [[980, 154, 24, 32, desk], [1400, 205, 24, 32, desk], [1900, 154, 24, 32, desk], [456, 100, 16, 0, phone], [390, 83.5, 16, 0, phone]]) {
        const room = card - padding;
        for (const word of texts) assert.ok(wide(word, size(part, vw)) <= room, `${word} at ${vw} px`);
        // The regular letters of the phone are at least 4 percent narrower than the bold ones.
        for (const name of [...NAMES, 'DNS x3', 'Email x2', 'Payroll x2', 'Sign-in x2']) assert.ok(wide(name, size(nameRule(part), vw)) * (key ? 1 : 0.96) <= room - key, `${name} at ${vw} px`);
        // Five dots of a PROBLEM and its sign stand in one row.
        assert.ok(wide('● ● ● ● ●', key ? 14 : 10) + 28 * (key ? 1 : 0.7) <= room, `dots at ${vw} px`);
    }
    // The cards of a choice: 213 px inside at 980 px, and 8 px more that the ring gives back.
    const book = atInput();
    for (let i = 0; i < 3; i += 1) { book.press(target(book)); book.wait(120); }
    const { game } = book;
    book.state.game = { ...game, run: { ...game.run, runbook: { ...game.run.runbook, atRisk: 13880 } } };
    book.call('look', 'plain');
    for (const { text: card } of [book.view.choice.keep, book.view.choice.next]) {
        const [title, note] = card.split('\n');
        assert.ok(wide(title.replace(/^\d +/, ''), 18) + 28 + 21 <= 221, title);
        assert.ok(wide(note, 14) <= 221, note);
    }
});

test('the banner fits its ribbon over the hours, the text of the life meter fits too, and neither moves with less motion', () => {
    const { draw } = include('floor_view');
    const page = openPage({ mode: 'live_queue' });
    page.begin(5);
    const { game } = page;
    const run = { ...game.run, t: 1000 };
    for (const words of [...Object.values(SPECIAL).map((one) => one.title.toUpperCase()), 'LAST CHANGE x2', 'ANALYST', 'SENIOR ANALYST', 'SHIFT LEAD', 'MAJOR INCIDENT MANAGER', 'NEW BEST']) {
        const { banner } = draw({ ...game, run, frame: { ...game.frame, words, wordsAt: 900, rank: 2 } });
        assert.equal(banner.text, words);
        goodCss(['banner', banner.css]);
        const size = Number(/font-size: (\d+)px/.exec(banner.css)[1]);
        // The ribbon is 280 px or wider, with 20 px on each side. Words that are wider take two lines of its 44 px.
        assert.ok(wide(words, size) <= 240 || (words.length > 14 && 2 * 1.1 * size <= 44), `${words}: ${wide(words, size)} px`);
        assert.match(banner.css, /pointer-events: none/);
        assert.match(banner.css, /animation-timing-function: step-end !important; translate: none !important; scale: none !important;/);
    }
    for (const label of ['Error budget 5 of 5', 'Failed 3 of 3']) assert.ok(wide(label, 12) <= 132, label);
});

test('the life meter: tall blocks that are left, low ones that are gone, a drop for a loss, and a stronger look at 2 and at 1', () => {
    const page = openPage({ mode: 'live_queue' });
    page.begin(5);
    const budget = (left, t) => {
        page.state.game = { ...page.game, run: { ...page.game.run, t, live: { ...page.game.run.live, budget: left } } };
        page.call('look', page.game.lit === 'blue' ? 'green' : 'blue');
        return page.view.lives;
    };
    const part = (css, name) => { const [, width, height] = new RegExp(`div p::${name} \\{[^}]*? width: ([\\d.]+)px; height: (\\d+)px`).exec(css).map(Number); return { width, height }; };
    const look = ({ css }) => /background-color: ([^;]*);.*? outline: (\d+)px/.exec(css).slice(1);
    const full = page.view.lives;
    assert.deepEqual([part(full.css, 'after').width > 120, part(full.css, 'before').width], [true, 0]);
    assert.doesNotMatch(full.css, /@keyframes/);
    const four = budget(4, 10);
    assert.match(four.css, /animation: lost\d+ .*@keyframes drop\d+/s);
    assert.ok(part(four.css, 'after').height >= 4 * part(four.css, 'before').height, 'the form tells it, not only the color');
    assert.ok(part(four.css, 'before').width > 0);
    const back = budget(5, 20);
    assert.match(back.css, /animation: won20 /);
    assert.doesNotMatch(back.css, /lost|drop/, 'a mark that comes back is no loss');
    const [three, two, one] = [budget(3, 30), budget(2, 40), budget(1, 50)];
    assert.equal(budget(1, 60), one, 'it draws once for each change');
    assert.equal(new Set([three, two, one].map((l) => look(l)[0])).size, 3);
    assert.deepEqual([three, two, one].map((l) => Number(look(l)[1])), [1, 3, 3]);
    assert.deepEqual([full, four, three, two, one].map((l) => l.text), [5, 4, 3, 2, 1].map((n) => `Error budget ${n} of 5`));
    for (const l of [full, four, back, two, one]) {
        goodCss(['lives', l.css]);
        assert.match(l.css, /@media \(forced-colors: active\) \{ div p::before, div p::after \{ forced-color-adjust: none; background-color: CanvasText;/);
    }
    page.call('calmed', true);
    assert.match(page.view.lives.css, / div p, div::after \{ animation: none !important; \}/);

    const book = openPage({ mode: 'runbook' });
    book.begin(5);
    while (book.view.screen === 'playing' && book.game.run.runbook.failed < 2) book.wait(100);
    assert.equal(book.view.lives.text, 'Failed 2 of 3');
    assert.match(book.view.frame.css, /LAST CHANCE/);
    assert.deepEqual([...book.view.head.map((item) => item.label)], ['Steps', 'At risk', 'Kept', 'Next']);
});

test('the pulse: four levels in the last hour, two at the last mark, by points in Runbook, and silence at a pause and at the end', () => {
    const page = openPage({ mode: 'live_queue' });
    page.begin(5);
    page.wait(200);
    assert.deepEqual(page.view.pulse, { level: 0, sources: [] }, 'empty until the first one, or the player shows an error');
    const at = (t, more) => {
        const { game } = page;
        page.state.game = { ...game, run: { ...game.run, t, live: { ...game.run.live, ...more } } };
        page.call('look', game.lit === 'blue' ? 'green' : 'blue');
        return page.view.pulse;
    };
    const hour8 = { hour: 8, hourEndsAt: 120000, budget: 4, tickets: [], nextTicketAt: 1e9 };
    assert.equal(at(104000, { ...hour8, hour: 7, hourEndsAt: 105000 }).level, 0);
    assert.deepEqual([105100, 109000, 113000, 117000, 119900].map((t) => at(t, hour8).level), [1, 2, 3, 4, 4]);
    assert.equal(at(119950, hour8), page.view.pulse, 'the same level is the same object, so the sound goes on');
    assert.equal(at(50000, { ...hour8, hour: 4, hourEndsAt: 60000, budget: 1 }).level, 2);
    assert.equal(at(50100, { hour: 4, budget: 2 }).level, 0);
    const silent = page.view.pulse.sources;
    assert.equal(silent.length, 1, 'never empty again: a file with no sound ends the old one');
    at(50200, { budget: 1 });
    page.call('pause');
    assert.deepEqual([page.view.pulse.level, page.view.pulse.sources], [0, silent]);

    const book = atInput();
    const risk = (atRisk) => {
        book.state.game = { ...book.game, run: { ...book.game.run, runbook: { ...book.game.run.runbook, atRisk } } };
        book.call('look', book.game.lit === 'blue' ? 'green' : 'blue');
        return book.view.pulse.level;
    };
    assert.deepEqual([110, 260, 500, 850, 1700].map(risk), [0, 1, 2, 3, 4]);

    // Whole runs: never outside play, and no write more than before.
    let heard = 0;
    for (const mode of MODES) for (let seed = 1; seed <= 4; seed += 1) {
        const run = openPage({ mode });
        run.begin(seed);
        play(run, { luck: dice(seed) });
        for (const { old, next } of run.seen.writes) {
            if (next.view.screen !== 'playing') assert.equal(next.view.pulse.level, 0, next.view.screen);
            if (next.view.pulse !== old.view.pulse) { heard += 1; assert.notEqual(next.view.pulse.level, old.view.pulse.level); }
        }
        run.call('leave');
        assert.equal(run.view.pulse.level, 0);
    }
    assert.ok(heard > 4, `${heard} changes`);
});

/** The contrast of two colors by the rule of WCAG. */
const light = (rgb) => rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test('the empty board: tiles with a tone and one strong edge, a calm sweep before a run, and nothing that moves in a run', () => {
    const page = openPage({ mode: 'runbook' });
    const idle = page.view.squares[5].css;
    goodCss(['idle', idle]);
    assert.match(idle, /outline-color: transparent;/, 'no line around it, and high contrast still draws one');
    const [, edge] = /0 3px 0 4px (rgb\(var\([^)]*\)\))/.exec(idle);
    const numbers = (color) => color.match(/, ?(\d+), ?(\d+), ?(\d+)\)/).slice(1).map(Number);
    const [paper, ink] = [[255, 255, 255], [0, 0, 0]];
    assert.match(idle, /background-color: color-mix\(in srgb, .* 6%, /);
    const mix = (a, b) => a.map((v, i) => 0.06 * v + 0.94 * b[i]);
    // The light colors of the css, and the dark ones as the dark theme of the test instance gives them.
    assert.ok(contrast(numbers(edge), mix(ink, paper)) >= 3, `${contrast(numbers(edge), mix(ink, paper))} light`);
    assert.ok(contrast(numbers(edge), paper) >= 3);
    assert.match(edge, /--now-color_alert--low-2,/);
    assert.ok(contrast([133, 127, 113], mix([233, 232, 229], [31, 31, 29])) >= 3, 'dark');
    assert.match(idle, /div p \{ animation: wake\d+ 480ms/);
    assert.match(idle, /prefers-reduced-motion: reduce\)[^@]*div p \{ animation: none; \}/);
    page.call('calmed', true);
    assert.match(page.view.squares[5].css, / div p \{ animation: none; \}/);
    page.call('calmed', false);
    page.begin(5);
    assert.ok(page.view.squares.filter((s) => s.name.endsWith('idle')).every((s) => !/wake/.test(s.css)));
    const queue = openPage({ mode: 'live_queue' });
    queue.begin(5);
    queue.wait(3000);
    const lit = queue.view.squares.find((s) => barOf(s.css));
    assert.doesNotMatch(lit.css, /outline-color: transparent/);
});

test('news that waits in Live Queue comes after a pause, a second after the rule of the hour', () => {
    let kept = 0;
    for (let seed = 1; seed <= 40; seed += 1) {
        const page = openPage({ mode: 'live_queue' });
        page.begin(seed);
        const waits = () => page.game.waiting && page.game.waiting.rank < RANK.rule && page.game.run.t - page.game.saidAt < 900 && [2, 3, 5].includes(page.game.run.live.hour);
        shift(page, { wait: 60, until: waits });
        if (page.view.screen !== 'playing' || !waits()) continue;
        const { text: news, rank } = page.game.waiting;
        page.call('pause');
        page.call('resume');
        for (let i = 0; i < 60 && page.view.screen !== 'playing'; i += 1) page.wait(100);
        assert.match(page.view.line, /\.$/);
        assert.equal(page.game.waiting?.text, news, 'it waits behind the rule');
        page.wait(1100);
        // Only something as important or more can take its place.
        assert.ok(page.view.line === news || page.game.rank >= rank, page.view.line);
        kept += 1;
    }
    assert.ok(kept >= 5, `${kept} seeds`);
});
