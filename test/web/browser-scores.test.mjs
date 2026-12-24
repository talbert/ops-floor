import test from 'node:test';
import assert from 'node:assert/strict';
import { ENGINE_VERSION } from '../../src/client/game/engine/config.js';
import { createBrowserFetch } from '../../src/client/public/browser-scores.js';

function open(storage = new Map(), blocked = false) {
  let n = 0;
  const call = createBrowserFetch({
    storage: {
      getItem: (k) => storage.get(k) ?? null,
      setItem: (k, v) => { if (blocked) throw new Error('blocked'); storage.set(k, v); },
    },
    newId: () => `id${storage.size}-${(n += 1)}`,
    newSeed: () => 7,
  });
  const post = async (url, body) => {
    const answer = await call(url, { body: JSON.stringify(body) });
    return { status: answer.status, ...(await answer.json()).result };
  };
  return {
    begin: (mode = 'runbook', pace = 'standard') => post('/api/x/game/runs', { mode, pace }),
    save: (id, score) => post(`/api/x/game/runs/${id}/score`, { score }),
  };
}

test('keeps scores by mode and pace, with best and rank', async () => {
  const s = open();
  const first = await s.begin();
  assert.deepEqual([first.status, first.best, first.seed], [201, null, 7]);
  const a = await s.save(first.run_id, 100);
  assert.deepEqual([a.status, a.best, a.is_best, a.rank], [201, 100, true, 1]);
  const again = await s.save(first.run_id, 999);
  assert.deepEqual([again.status, again.duplicate, again.score], [200, true, 100]);
  const second = await s.begin();
  assert.equal(second.best, 100);
  const b = await s.save(second.run_id, 40);
  assert.deepEqual([b.best, b.is_best, b.rank], [100, false, 2]);
  assert.equal((await s.begin('live_queue')).best, null);
});

test('scores stay after a reload; bad or blocked storage does not stop the game', async () => {
  const storage = new Map();
  const s = open(storage);
  await s.save((await s.begin()).run_id, 70);
  assert.equal((await open(storage).begin()).best, 70);
  assert.equal((await open(new Map([[`opsfloor.scores.${ENGINE_VERSION}`, '{broken']])).begin()).best, null);
  const b = open(new Map(), true);
  assert.equal((await b.save((await b.begin()).run_id, 55)).rank, 1);
  assert.equal((await b.begin()).best, 55);
});

test('an unknown run is refused', async () => {
  assert.equal((await open().save('nope', 5)).status, 404);
});

test('a score of season 1 is no best of season 2, and it stays in the browser', async () => {
  const old = JSON.stringify([{ id: 'old', mode: 'runbook', pace: 'standard', score: 9999 }]);
  const storage = new Map([['opsfloor.scores', old]]);
  const s = open(storage);
  const run = await s.begin();
  assert.equal(run.best, null);
  assert.equal((await s.save(run.run_id, 10)).is_best, true);
  assert.equal(storage.get('opsfloor.scores'), old);
});
