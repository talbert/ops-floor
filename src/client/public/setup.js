// Runs before the game and gives it the browser score service.
import { createBrowserFetch } from './browser-scores.js';

const random = () => crypto.getRandomValues(new Uint32Array(4));

/** localStorage throws in some private windows. */
function storage() {
  try {
    return window.localStorage;
  } catch {
    return { getItem: () => null, setItem: () => { throw new Error('No storage'); } };
  }
}

/** @type {any} */ (window).opsFloorFetch = createBrowserFetch({
  storage: storage(),
  newId: () => Array.from(random(), (n) => n.toString(16).padStart(8, '0')).join(''),
  newSeed: () => 1 + (random()[0] % 2147483646),
});
