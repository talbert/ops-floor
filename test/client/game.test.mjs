// Plays whole runs: the real engine, view, input and API code on a small page model.
import test from 'node:test';
import assert from 'node:assert/strict';
import { KEYS, open, toEnd, watch } from './harness/open-game.mjs';

test('Runbook: watch, repeat, close, fail and save', async () => {
  const game = open();
  assert.equal(game.screen(), 'start');
  await game.click('Start');
  assert.equal(game.screen(), 'play');
  assert.equal(game.document.activeElement, game.square(0));

  const steps = watch(game);
  assert.equal(steps.length, 3);
  for (const s of steps) { game.run(100); game.key(KEYS[s]); }
  game.run(1100);
  assert.equal(game.status(), 'Clean run. Keep 30, or try for 110.');
  assert.match(game.button('1  KEEP 30').textContent, /The points are yours\.$/);
  assert.match(game.button('2  TRY FOR 110').textContent, /If you fail, you can save 15\.$/);
  game.key('Digit1');
  game.run(50);
  assert.match(game.stats(), /Kept30/);

  // Three changes with no press: each one times out.
  await toEnd(game);
  assert.equal(game.status(), 'Score saved. Your best so far.');
  assert.equal(game.server.scores.length, 1);
  assert.equal(game.server.scores[0].score, 30);
  assert.match(game.one('.of-end').textContent, /Three failed changes/);
  assert.equal(game.document.activeElement.textContent, 'Three failed changes. The change board wants a word.');
  assert.deepEqual(game.errors, []);
});

test('Runbook: a wrong press after an added step opens the back out', async () => {
  const game = open();
  await game.click('Start');
  for (const s of watch(game)) { game.run(100); game.key(KEYS[s]); }
  game.run(1100);
  await game.click('2  TRY FOR');
  game.run(16);
  assert.equal(game.document.activeElement, game.square(0), 'the focus leaves the choice button');
  const steps = watch(game);
  assert.equal(steps.length, 4);
  const wrong = (steps[0] + 1) % 12;
  game.key(KEYS[wrong]);
  game.run(16);
  assert.match(game.square(wrong).textContent, /WRONG/);
  assert.match(game.square(steps[0]).textContent, /THIS ONE/);
  game.run(3000);
  const how = /Leave out the newest step\. Press the other 3, last one first\./;
  assert.match(game.status(), how);
  game.key('Escape');
  assert.equal(game.status(), 'Paused.');
  await game.click('Resume');
  game.run(3100);
  assert.equal(game.screen(), 'play');
  assert.match(game.status(), how, 'the instruction comes back after a pause');
  for (const s of steps.slice(0, 3).reverse()) { game.key(KEYS[s]); game.run(50); }
  game.run(1000);
  assert.match(game.stats(), /Kept15/);
  assert.match(game.stats(), /Failed1 of 3/);
});

test('Live Queue: a player who works the board completes the shift', async () => {
  const game = open();
  game.store.clear();
  game.root.querySelectorAll('.of-radio').find((r) => r.value === 'live_queue').fire('change');
  assert.equal(JSON.parse(game.store.get('opsfloor.settings')).mode, 'live_queue');
  await game.click('Start');
  const words = new Set();
  let next = 0;
  await toEnd(game, () => {
    if (game.screen() !== 'play') return;
    const squares = game.root.querySelectorAll('[data-square]');
    squares.forEach((s) => words.add(s.getAttribute('data-state')));
    if (game.now < next) return;
    const open = squares.findIndex((s) => ['incident', 'major', 'problem'].includes(s.getAttribute('data-state')));
    if (open === -1) return;
    const target = game.square(open);
    target.fire('pointerdown', { timeStamp: game.now });
    target.fire('pointerup', { timeStamp: game.now });
    target.fire('click', { timeStamp: game.now });
    next = game.now + 130;
  });
  assert.match(game.one('.of-end').textContent, /Shift complete/);
  assert.equal(game.server.scores.length, 1);
  for (const word of ['idle', 'incident', 'major', 'hold', 'problem', 'flash']) assert.ok(words.has(word), word);
  assert.deepEqual(game.errors, []);
});

test('Live Queue with nobody there: MISSED shows and the budget ends the shift', async () => {
  const game = open({ reduced: true });
  game.root.querySelectorAll('.of-radio').find((r) => r.value === 'live_queue').fire('change');
  await game.click('Start');
  let missed = false;
  game.run(60000, () => { missed ||= game.root.querySelectorAll('[data-state="missed"]').length > 0; });
  assert.ok(missed);
  assert.match(game.one('.of-end').textContent, /Error budget spent/);
});

test('pause hides the board and stops the clock; resume counts down', async () => {
  const game = open();
  await game.click('Start');
  game.run(900);
  const stats = game.stats();
  game.key('Escape');
  assert.equal(game.screen(), 'paused');
  assert.ok(game.one('[data-board]').hidden);
  game.run(60000);
  assert.equal(game.stats(), stats);
  await game.click('Resume');
  assert.equal(game.one('.of-paused').querySelectorAll('.of-heading')[1].textContent, '3');
  game.run(2900);
  assert.equal(game.screen(), 'paused');
  game.run(200);
  assert.equal(game.screen(), 'play');
  game.blur();
  assert.equal(game.screen(), 'paused');
  await game.click('Leave run');
  assert.equal(game.screen(), 'start');
  assert.equal(game.server.calls.length, 1, 'nothing is saved');
});

test('a failed save says so, and Save again sends the same request', async () => {
  const game = open({ answer: 'save_fails_once' });
  await game.click('Start');
  await toEnd(game);
  assert.equal(game.status(), 'The score was not saved. The score could not be saved.');
  await game.click('Save again');
  assert.match(game.status(), /^Score saved\./);
  const [first, second] = game.server.calls.slice(1);
  assert.equal(first.url, second.url);
  assert.deepEqual(first.body, second.body);
  assert.ok(game.root.querySelectorAll('.of-button').find((b) => b.textContent === 'Save again').hidden);
});

test('no run id: a practice run that sends nothing', async () => {
  const game = open({ answer: 'start_fails' });
  await game.click('Start');
  assert.equal(game.status(), 'Practice run. The score will not be saved.');
  await toEnd(game);
  assert.equal(game.status(), 'Practice run. The score will not be saved.');
  assert.equal(game.server.calls.length, 1);
});

test('blocked storage does not stop the game', async () => {
  const blocked = () => { throw new Error('blocked'); };
  const game = open({ storage: { getItem: blocked, setItem: blocked } });
  game.key('KeyM');
  await game.click('Start');
  assert.equal(game.screen(), 'play');
});
