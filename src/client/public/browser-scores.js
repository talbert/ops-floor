// The score service of the public pages. Nothing leaves the browser.
// It answers the two calls of the score API from localStorage.
import { ENGINE_VERSION } from '../game/engine/config.js';

const KEY = `opsfloor.scores.${ENGINE_VERSION}`; // each season has its own list, because the rules give other points
const KEEP = 50; // scores for each list

function load(storage) {
  try {
    const rows = JSON.parse(storage.getItem(KEY) || '[]');
    return Array.isArray(rows) ? rows.filter((r) => r && Number.isSafeInteger(r.score)) : [];
  } catch {
    return [];
  }
}

/** @param {{ storage: any, newId: () => string, newSeed: () => number }} tools */
export function createBrowserFetch({ storage, newId, newSeed }) {
  /** @type {{ id: string, mode: string, pace: string } | null} */
  let open = null;
  /** Used when storage is blocked. @type {any[] | null} */
  let memory = null;

  const rows = () => memory || load(storage);
  const same = (/** @type {any} */ a, /** @type {any} */ b) => a.mode === b.mode && a.pace === b.pace;
  const listOf = (/** @type {any} */ run) => rows().filter((r) => same(r, run)).sort((a, b) => b.score - a.score);
  const reply = (/** @type {number} */ status, /** @type {any} */ result) => ({
    ok: status < 300, status, json: async () => ({ result }),
  });

  return async function browserFetch(/** @type {string} */ url, /** @type {any} */ options) {
    const body = JSON.parse(options.body);
    if (url.endsWith('/runs')) {
      open = { id: newId(), mode: body.mode, pace: body.pace };
      const list = listOf(open);
      return reply(201, {
        run_id: open.id, mode: open.mode, pace: open.pace, seed: newSeed(), best: list.length ? list[0].score : null,
      });
    }
    const id = url.split('/').at(-2);
    let row = rows().find((r) => r.id === id);
    const duplicate = Boolean(row);
    if (!row) {
      if (!open || open.id !== id) {
        return reply(404, { error: { code: 'run_not_found', message: 'This run was not found.' } });
      }
      row = { ...open, score: body.score };
      const others = rows().filter((r) => !same(r, row));
      const next = [...others, ...[...listOf(row), row].sort((a, b) => b.score - a.score).slice(0, KEEP)];
      try {
        storage.setItem(KEY, JSON.stringify(next));
        memory = null;
      } catch {
        memory = next;
      }
    }
    const list = listOf(row);
    const best = list.length ? Math.max(list[0].score, row.score) : row.score;
    return reply(duplicate ? 200 : 201, {
      duplicate,
      number: '',
      score: row.score,
      best,
      is_best: row.score === best,
      rank: 1 + list.filter((r) => r.score > row.score).length,
    });
  };
}
