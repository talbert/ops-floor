// Opens the whole game on the small page model, with fake time. For tests.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { bundle } from './bundle.mjs';
import { createPage } from './fake-dom.mjs';
import { createMockFetch } from './mock-api.mjs';

// The source files, or the built page script when check-build.mjs names one.
const CODE = process.env.OPSFLOOR_BUILT_SCRIPT
  ? readFileSync(process.env.OPSFLOOR_BUILT_SCRIPT, 'utf8')
  : bundle(fileURLToPath(new URL('../../../src/client/game/main.js', import.meta.url)));
const settle = async () => { for (let i = 0; i < 5; i += 1) await new Promise(setImmediate); };

/** `fetch` replaces the stand-in server. */
export function open({ answer = 'normal', storage, reduced = false, fetch } = {}) {
  const { document, root } = createPage();
  const game = { now: 5000, answer, store: new Map(), errors: [] };
  let timers = [];
  let frames = [];
  let timerId = 0;
  const server = createMockFetch(() => game.answer);
  const listeners = new Map();
  const window = {
    fetch: fetch || server.fetch,
    g_ck: 'test-token',
    matchMedia: () => ({ matches: reduced }),
    addEventListener: (type, fn) => listeners.set(type, fn),
  };
  const localStorage = storage || {
    getItem: (key) => (game.store.has(key) ? game.store.get(key) : null),
    setItem: (key, value) => game.store.set(key, value),
  };
  // ServiceNow loads Prototype on UI Pages. Its Array.from ignores the second argument.
  vm.runInNewContext(`Array.from = (list) => {
    const out = [];
    for (let i = 0; i < list.length; i += 1) out[i] = list[i];
    return out;
  };
${CODE}`, {
    document, window, localStorage, crypto, AbortController,
    console: { error: (e) => game.errors.push(e) },
    performance: { now: () => game.now },
    requestAnimationFrame: (fn) => frames.push(fn),
    setTimeout: (fn, ms) => { timers.push({ id: timerId += 1, fn, at: game.now + ms }); return timerId; },
    clearTimeout: (id) => { timers = timers.filter((t) => t.id !== id); },
  });
  const one = (selector) => root.querySelector(selector);
  const button = (label) => {
    const found = [...root.querySelectorAll('.of-button')]
      .find((b) => b.textContent.startsWith(label) && !b.closest('[hidden]'));
    assert.ok(found, `button "${label}" is on the screen`);
    return found;
  };
  return Object.assign(game, {
    root, document, server, one, button,
    status: () => one('.of-status').textContent,
    stats: () => one('.of-stats').textContent,
    square: (i) => one(`[data-square="${i}"]`),
    lit: () => root.querySelectorAll('[data-square]').findIndex((s) => s.getAttribute('data-state') === 'lit'),
    screen: () => one('[data-screen]').getAttribute('data-screen'),
    blur: () => listeners.get('blur')(),
    click: async (label) => { button(label).fire('click', { timeStamp: game.now }); await settle(); },
    key: (code) => document.activeElement.fire('keydown', { code, timeStamp: game.now }),
    /** Lets time pass in frames of 16 ms. */
    run(ms, each = () => {}) {
      for (const stop = game.now + ms; game.now < stop;) {
        game.now += 16;
        for (const t of timers.filter((x) => x.at <= game.now)) {
          timers = timers.filter((x) => x !== t);
          t.fn();
        }
        const ready = frames;
        frames = [];
        ready.forEach((fn) => fn(game.now));
        each();
      }
    },
  });
}

/** Runs to the End screen, and no further: fake time would also use up the 10 seconds of the save. */
export async function toEnd(game, each) {
  for (let i = 0; i < 20000 && game.screen() !== 'end'; i += 1) game.run(16, each);
  assert.equal(game.screen(), 'end');
  await settle();
}

/** Watches one playback and returns its squares. */
export function watch(game) {
  const steps = [];
  let before = -1;
  for (let i = 0; i < 4000 && !/^Your turn/.test(game.status()); i += 1) {
    game.run(16);
    const now = game.lit();
    if (now !== -1 && now !== before) steps.push(now);
    before = now;
  }
  assert.match(game.status(), /^Your turn/);
  return steps;
}

export const KEYS = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyZ', 'KeyX', 'KeyC', 'KeyV'];
