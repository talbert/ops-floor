// Plays the two games once and cuts out the parts that the video shows: node takes.mjs OUT.json
// Everything here is play time of the real engine, moved to the time of the video. Nothing is faster or slower than in the game.
import { writeFileSync } from 'node:fs';
import { BEAT, GRADES, HANDS, engine, gradeOf, include, openPage, playLive, shift } from './play.mjs';

const beats = (n) => n * BEAT;
export const PLAN = { intro: 0, runbook: 12, live: 36, jump: 48, scores: 63, end: 71, over: 81 }; // in beats
const RUNBOOK_SEED = 666; // Directory, Website, DNS, Payroll, Web Server, Database: six squares, all four columns
const LIVE_SEED = 364;

const text = include('floor_text');
const segments = [];

/** What the video needs of one value of the page. */
const shown = (view) => ({
    squares: view.squares.map(({ css, text: words, name }) => ({ css, text: words, name })), frame: view.frame, banner: view.banner,
    lives: { css: view.lives.css, text: view.lives.text }, combo: view.combo, time: view.time, choice: view.choice,
    head: view.head.map(({ label, value }) => ({ label, value: typeof value === 'object' ? value.label : value })), hours: view.progress.label ?? '', line: view.line,
});

/** `at` and `for` in beats of the video, `from` in play time. Writes from 4 s before the cut stay, so that an animation that is on goes on. */
function cut(name, page, base, { at, length, from }) {
    const toVideo = (t) => beats(at) + t - from;
    const until = from + beats(length);
    const writes = page.seen.writes.map(({ at: now, next }) => ({ t: now - base, next }));
    const first = Math.max(0, writes.findLastIndex((w) => w.t <= from));
    const chosen = writes.filter((w, i) => (w.t >= from - 4000 || i >= first) && w.t < until);
    const { moves, events } = page.history();
    segments.push({
        name, start: beats(at), end: beats(at + length), mode: page.game.mode,
        views: chosen.map(({ t, next }) => ({ t: toVideo(t), ...shown(next.view) })),
        moves: moves.filter((m) => m.t >= from - 1500 && m.t < until + 500).map((m) => ({ ...m, t: toVideo(m.t) })),
        // Not the last frame: its tone would play over the picture of the next cut.
        events: events.filter((e) => e.at >= from && e.at < until - 34).map((e) => ({ ...e, at: toVideo(e.at) })),
    });
}

// ---- Runbook: three rounds of change 1. Between the cuts the same run goes on. ----
{
    const page = openPage({ mode: 'runbook' });
    page.begin(RUNBOOK_SEED);
    const { base } = page.game;
    const now = () => page.now() - base;
    const until = (t) => page.wait(Math.round(t) - now());
    const run = () => page.game.run.runbook;
    const input = () => { while (run().phase !== 'input') page.wait(1); };
    const repeat = (from, step) => run().steps.slice().forEach((square, i) => { until(from + i * step); page.press(square); });
    const add = (t) => { until(t); page.choose('extend'); };
    const S = PLAN.runbook;

    // Round 1. The first step lights up on beat 0 of this part, 600 ms after the start of the run.
    const one = 600;
    repeat(one + beats(8), BEAT / 2);
    add(one + beats(12.5));
    const two = now() + 600;
    // Round 2: the steps play again, fast, with a new one. Then the presses.
    input();
    const press2 = now() + 200;
    repeat(press2, BEAT / 2);
    add(now() + 700);
    // Round 3: five steps. Only the presses are shown.
    input();
    const press3 = now() + 340;
    repeat(press3, BEAT / 2);
    page.wait(1500);

    cut('watch and choose', page, base, { at: S, length: 13, from: one });
    cut('a new step', page, base, { at: S + 13, length: 4, from: two });
    cut('four presses', page, base, { at: S + 17, length: 2.5, from: press2 - beats(0.5) });
    cut('five presses', page, base, { at: S + 19.5, length: 4.5, from: press3 - beats(1) });
}

// ---- Live Queue: two moments of one whole shift with no miss. ----
const hourSeven = 6 * 15000;
const origin = hourSeven - BEAT;
let final = 0;
// Tickets that wait until so many ms are left. In hour 2 the first two wait, so that their bars can be seen to run down.
const LATE = new Map([[23, 1850], [24, 2100], [126, 110]]);
{
    const { page, base, events } = shift(LIVE_SEED, { origin, react: (t) => (t < 18900 || (t > origin + beats(10) && t < origin + beats(12)) ? 240 : 300), late: LATE });
    final = page.game.result.score;
    if (process.env.SHOW) {
        for (const e of events) if (e.at >= origin && e.at < origin + 5700) console.log(((e.at - origin) / BEAT).toFixed(2), e.type, e.id ?? '', e.square ?? '', e.kind ?? '', e.points ?? '', e.streak ?? '');
    }
    const lost = events.filter((e) => ['ticket_lapsed', 'hold_pressed', 'empty_pressed'].includes(e.type));
    console.log(`Live Queue: ${final} points, ${page.game.result.endReason}, ${lost.length} losses`);
    cut('hour 2', page, base, { at: PLAN.live, length: 12, from: origin - beats(212.5) });
    cut('hour 7, DNS', page, base, { at: PLAN.jump, length: 15, from: origin + beats(2) });
}

// ---- The table: each score is the end of a whole shift that the engine has played. DNS and SLA never miss, like the
// player above, and their shifts are two that end with less. The others are the bots of the game's own tests, which make the mistakes of people. ----
const human = (seed, hand) => engine.result(playLive({ seed, pace: 'standard', hand: HANDS[hand] }).state).score;
const steady = (seed) => shift(seed, { react: 300, plain: true }).page.game.result.score;
const scores = [['DNS', steady(148)], ['SLA', steady(43)], ['CPU', final], ['NOC', human(3, 0)], ['VPN', human(2, 1)], ['CAB', human(6, 1)], ['FAQ', human(7, 2)], ['TBD', human(3, 2)]]
    .map(([name, score]) => ({ name, score, grade: GRADES[gradeOf('live_queue', 'standard', score) - 1] })).sort((x, y) => y.score - x.score);
console.table(scores);

// ---- The floor of the first and the last card: the drawing of the game for its lesson page, with no run behind it. ----
const view = include('floor_view');
const look = { lit: 'column', calm: false };
const idle = view.lesson({}, look).map(({ css, text: words }) => ({ css, text: words }));
// The empty board before a run, with its one sweep of color.
const wake = openPage({ mode: 'runbook' }).view.squares.map(({ css, text: words }) => ({ css, text: words }));
const lit = view.lesson(Object.fromEntries(idle.map((_, i) => [i, { state: 'lit', id: i }])), look).map(({ css, text: words }) => ({ css, text: words }));

writeFileSync(process.argv[2], JSON.stringify({ BEAT, PLAN, segments, scores, floor: { idle, lit, wake }, words: { change: 'Change 1 of 6' }, special: text.SPECIAL.dns }));
