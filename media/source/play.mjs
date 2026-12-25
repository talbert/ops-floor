// Plays the real game on a virtual clock and keeps what its Shift page would show.
// openPage() is the test page of the game: it runs the built client scripts (engine, text, view, control) as the platform does.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

export const REPO = process.env.OPSFLOOR_REPO ?? resolve(import.meta.dirname, '../..');
const from = (path) => import(pathToFileURL(resolve(REPO, path)).href);
export const { openPage, include } = await from('test/native/page.mjs');
export const { tonesFor } = await from('src/client/game/sound.js');
export const { SQUARES } = await from('src/client/game/squares.js');
export const { gradeOf, GRADES } = await from('src/client/game/goals.js');
export const { HANDS, playLive } = await from('test/engine/bots.mjs');
export const engine = await from('src/client/game/engine/index.js');

export const BEAT = 1000 / 3; // 180 beats a minute: one step of the first runbook (660 ms) is two beats

/**
 * One whole shift of Live Queue by a careful player with one hand, who never misses. The presses lie on the grid of
 * eighth notes, counted from the play time `origin`. `react` is the time from a ticket to its first press, a
 * number or a function of the play time. `late` holds tickets that wait: id to the time that may be left.
 */
export function shift(seed, { react = 300, step = BEAT / 2, origin = 0, late = new Map(), until = Infinity, plain = false } = {}) {
    const page = openPage({ mode: 'live_queue', plain });
    page.begin(seed);
    const base = page.game.base;
    const opened = new Map();
    const presses = [];
    let free = 0;
    const now = () => page.now() - base;
    const live = () => page.game.run.live;
    const start = page.now() - base;
    for (let n = Math.ceil((start - origin) / step); page.view.screen === 'playing'; n += 1) {
        const t = Math.round(origin + n * step);
        if (t > until) break;
        if (t < now()) continue;
        page.wait(t - now());
        if (page.view.screen !== 'playing') break;
        for (const one of live().tickets) if (!opened.has(one.id)) opened.set(one.id, one.closesAt - one.limitMs);
        const left = (one) => one.closesAt - t;
        // The ticket in hand first, then the one that ends first.
        const open = live().tickets.filter((one) => one.kind !== 'hold' && t - opened.get(one.id) >= (typeof react === 'function' ? react(t) : react))
            .filter((one) => !late.has(one.id) || left(one) <= late.get(one.id));
        if (!open.length || t < free) continue;
        const last = presses.at(-1);
        const need = (one) => (last && last.square === one.square && one.left < { major: 3, problem: 5 }[one.kind] ? -1e6 : 0) + left(one);
        const next = open.sort((a, b) => need(a) - need(b))[0];
        page.press(next.square);
        presses.push({ t, square: next.square, id: next.id, kind: next.kind, left: next.left, leftMs: left(next) });
        // Another square takes the hand longer than the same one.
        free = t + (next.left > 1 ? step : 2 * step) - 1;
    }
    return { page, base, presses, events: page.history().events };
}
