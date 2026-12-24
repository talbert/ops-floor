import test from 'node:test';
import assert from 'node:assert/strict';
import { createApi } from '../../src/client/game/api.js';

const RESULT = {
  engineVersion: 2, mode: 'runbook', pace: 'standard', seed: 7, score: 850, endReason: 'three_failed',
  durationMs: 94000, bestLength: 7, hoursFinished: 0, budgetLeft: 0, runbook: {}, live: null,
};
const answer = (status, body) => ({ ok: status < 300, status, json: async () => body });

function api(reply) {
  const calls = [];
  const fetch = async (url, options) => {
    calls.push({ url, options });
    return reply(calls.length, options);
  };
  return { calls, api: createApi({ fetch, token: () => 'test-token' }) };
}

test('startRun sends the choice and the token', async () => {
  const data = { run_id: 'ab', mode: 'runbook', pace: 'relaxed', seed: 5, best: null };
  const x = api(() => answer(201, { result: data }));
  assert.deepEqual(await x.api.startRun({ mode: 'runbook', pace: 'relaxed' }), { ok: true, data });
  const { url, options } = x.calls[0];
  assert.equal(url, '/api/x_906694_opsfloor/game/runs');
  assert.equal(options.method, 'POST');
  assert.equal(options.credentials, 'same-origin');
  assert.deepEqual(options.headers, {
    'X-UserToken': 'test-token', 'Content-Type': 'application/json', Accept: 'application/json',
  });
  assert.deepEqual(JSON.parse(options.body), { mode: 'runbook', pace: 'relaxed' });
});

test('startRun refuses an answer without a usable id and seed', async () => {
  for (const data of [{ seed: 5 }, { run_id: 'ab' }, { run_id: 'ab', seed: 0 }, { run_id: 'ab', seed: '5' }]) {
    const got = await api(() => answer(201, { result: data })).api.startRun({ mode: 'runbook', pace: 'standard' });
    assert.equal(got.ok, false);
    assert.equal(got.code, 'bad_answer');
  }
});

test('saveScore sends exactly the seven fields of the contract', async () => {
  const x = api(() => answer(201, { result: { duplicate: false } }));
  assert.equal((await x.api.saveScore('abc', RESULT)).ok, true);
  assert.equal(x.calls[0].url, '/api/x_906694_opsfloor/game/runs/abc/score');
  assert.deepEqual(JSON.parse(x.calls[0].options.body), {
    score: 850, duration_ms: 94000, end_reason: 'three_failed', best_length: 7,
    hours_finished: 0, budget_left: 0, engine_version: 2,
  });
});

test('each server error keeps its code and message', async () => {
  for (const [status, code] of [[400, 'invalid_body'], [404, 'run_not_found'], [409, 'run_expired'],
    [422, 'implausible'], [500, 'save_failed']]) {
    const x = api(() => answer(status, { result: { error: { code, message: 'Why.' } } }));
    assert.deepEqual(await x.api.saveScore('a', RESULT), { ok: false, code, message: 'Why.' });
  }
});

test('other failures get a code and a reason', async () => {
  const page = { ok: false, status: 401, json: async () => { throw new SyntaxError('html'); } };
  assert.equal((await api(() => page).api.saveScore('a', RESULT)).code, 'http_401');
  // The usual platform error body has no result.
  const denied = await api(() => answer(403, { error: { message: 'x' }, status: 'failure' })).api.saveScore('a', RESULT);
  assert.equal(denied.code, 'http_403');
  assert.match(denied.message, /player role/);
  // A sign-in page can come back with status 200.
  assert.equal((await api(() => ({ ...page, ok: true, status: 200 })).api.saveScore('a', RESULT)).ok, false);
  const down = await api(() => { throw new TypeError('down'); }).api.saveScore('a', RESULT);
  assert.equal(down.code, 'network');
  assert.ok(down.message);
});

test('it gives up after 10 seconds, also when fetch ignores the abort', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let signal;
  const x = api((_, options) => { signal = options.signal; return new Promise(() => {}); });
  let got = null;
  const wait = x.api.saveScore('a', RESULT).then((r) => { got = r; });
  t.mock.timers.tick(9999);
  await new Promise(setImmediate);
  assert.equal(got, null);
  t.mock.timers.tick(1);
  await wait;
  assert.equal(got.code, 'network');
  assert.equal(signal.aborted, true);
});

test('a second try sends the same address and body', async () => {
  const x = api((n) => (n === 1
    ? answer(500, { result: { error: { code: 'save_failed', message: 'No.' } } })
    : answer(200, { result: { duplicate: true } })));
  assert.equal((await x.api.saveScore('a', RESULT)).ok, false);
  assert.equal((await x.api.saveScore('a', RESULT)).ok, true);
  assert.equal(x.calls[0].url, x.calls[1].url);
  assert.equal(x.calls[0].options.body, x.calls[1].options.body);
});
