// The only file that uses the network.
import { apiReason } from './text.js';

const BASE = '/api/x_906694_opsfloor/game/runs';
const TIMEOUT_MS = 10000;

/**
 * @typedef {{ ok: true, data: any } | { ok: false, code: string, message: string }} Answer
 */

/** @param {any} result The Result of the engine. */
export function toScoreBody(result) {
  return {
    score: result.score,
    duration_ms: result.durationMs,
    end_reason: result.endReason,
    best_length: result.bestLength,
    hours_finished: result.hoursFinished,
    budget_left: result.budgetLeft,
    engine_version: result.engineVersion,
  };
}

/** @param {string} code @param {string} [message] @returns {Answer} */
function failure(code, message) {
  return { ok: false, code, message: message || apiReason(code) };
}

/**
 * @param {{ fetch: typeof fetch, token: () => string | undefined }} parts
 */
export function createApi({ fetch, token }) {
  /** @param {string} url @param {object} body @returns {Promise<Answer>} */
  async function post(url, body) {
    const abort = new AbortController();
    /** @type {any} */
    let timer;
    const late = new Promise((resolve) => {
      timer = setTimeout(() => {
        resolve(failure('network'));
        abort.abort();
      }, TIMEOUT_MS);
    });
    try {
      return await Promise.race([send(url, body, abort.signal), late]);
    } catch {
      return failure('network');
    } finally {
      clearTimeout(timer);
    }
  }

  /** @param {string} url @param {object} body @param {AbortSignal} signal */
  async function send(url, body, signal) {
    const response = await fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'X-UserToken': token() || '',
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
      signal,
    });
    let json = null;
    try {
      json = await response.json();
    } catch {
      // Not JSON, for example a sign-in page. Handled below.
    }
    const result = json && json.result;
    if (response.ok && result && !result.error) return { ok: true, data: result };
    const error = result && result.error;
    if (error && typeof error.code === 'string') return failure(error.code, String(error.message || ''));
    return failure(`http_${response.status}`);
  }

  return {
    /** @param {{ mode: string, pace: string }} choice @returns {Promise<Answer>} */
    async startRun({ mode, pace }) {
      const answer = await post(BASE, { mode, pace });
      if (!answer.ok) return answer;
      const { run_id: runId, seed } = answer.data;
      const usable = typeof runId === 'string' && runId !== ''
        && Number.isInteger(seed) && seed >= 1 && seed <= 2147483646;
      return usable ? answer : failure('bad_answer');
    },
    /** @param {string} runId @param {any} result @returns {Promise<Answer>} */
    saveScore(runId, result) {
      return post(`${BASE}/${encodeURIComponent(runId)}/score`, toScoreBody(result));
    },
  };
}
