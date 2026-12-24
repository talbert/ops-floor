/**
 * mulberry32 as a pure step: the state goes in and the next state comes out.
 * @param {number} state unsigned 32-bit integer; a run starts with its seed
 * @returns {{ value: number, state: number }} value is from 0 up to, not including, 1
 */
export function nextRandom(state) {
  const next = (state + 0x6d2b79f5) >>> 0;
  let x = next;
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return { value: ((x ^ (x >>> 14)) >>> 0) / 4294967296, state: next };
}

/** Draws a whole number from 0 to length - 1 and moves `s.rng` on. `s` is the engine's own copy. */
export function drawIndex(s, length) {
  const { value, state } = nextRandom(s.rng);
  s.rng = state;
  return Math.floor(value * length);
}
