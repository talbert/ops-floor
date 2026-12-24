// A stand-in for the score API of DESIGN.md section 15. It keeps scores in memory only.

export const ANSWERS = {
  normal: 'Saves the score',
  save_fails_once: 'Save fails once, then works',
  save_fails: 'Save always fails',
  implausible: 'Score is refused',
  expired: 'Run is too old',
  signed_out: 'Signed out (401, not JSON)',
  start_fails: 'No run id: practice run',
  silent: 'No answer (10 second limit)',
};

/** @param {() => string} answer Gives the present key of ANSWERS. */
export function createMockFetch(answer) {
  const runs = new Map();
  /** @type {any[]} */
  const scores = [];
  let failedOnce = false;
  /** Every request, for tests. @type {any[]} */
  const calls = [];

  const reply = (status, result) => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => ({ result }),
  });
  const refuse = (status, code, message) => reply(status, { error: { code, message } });
  const same = (a, b) => a.mode === b.mode && a.pace === b.pace;
  const bestOf = (run) => {
    const list = scores.filter((s) => same(s, run)).map((s) => s.score);
    return list.length ? Math.max(...list) : null;
  };

  /** @param {string} url @param {any} options */
  async function mockFetch(url, options) {
    const body = JSON.parse(options.body);
    calls.push({ url, body, headers: options.headers });
    const kind = answer();
    if (kind === 'silent') {
      return new Promise((_, reject) => {
        options.signal.addEventListener('abort', () => reject(new Error('aborted')));
      });
    }
    if (kind === 'signed_out') {
      return { ok: false, status: 401, json: async () => { throw new SyntaxError('not JSON'); } };
    }

    if (url.endsWith('/runs')) {
      if (kind === 'start_fails') return refuse(500, 'save_failed', 'The score could not be saved.');
      const id = String(runs.size + 1).padStart(32, '0');
      const run = { mode: body.mode, pace: body.pace };
      runs.set(id, run);
      const seed = 1 + Math.floor(Math.random() * 2147483645);
      return reply(201, { run_id: id, ...run, seed, best: bestOf(run) });
    }

    const id = url.split('/').at(-2);
    const run = runs.get(id);
    if (!run) return refuse(404, 'run_not_found', 'This run was not found.');
    if (kind === 'expired') return refuse(409, 'run_expired', 'This run is too old to save.');
    if (kind === 'implausible') return refuse(422, 'implausible', 'This score does not fit the rules.');
    if (kind === 'save_fails' || (kind === 'save_fails_once' && !failedOnce)) {
      failedOnce = true;
      return refuse(500, 'save_failed', 'The score could not be saved.');
    }
    let row = scores.find((s) => s.id === id);
    const duplicate = Boolean(row);
    if (!row) {
      row = { id, ...run, score: body.score, number: `OFS${String(1001 + scores.length).padStart(7, '0')}` };
      scores.push(row);
    }
    const best = bestOf(run);
    return reply(duplicate ? 200 : 201, {
      duplicate,
      number: row.number,
      score: row.score,
      best,
      is_best: row.score === best,
      rank: 1 + scores.filter((s) => same(s, run) && s.score > row.score).length,
    });
  }

  return { fetch: mockFetch, calls, scores };
}
