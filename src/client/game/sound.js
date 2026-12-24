// Web Audio only. Sound is never the only sign of anything.
import { SQUARES } from './squares.js';

const MASTER = 0.15;
const RISE = 0.005;
const FALL = 0.06;

// Half steps of a cheerful scale. The tone of a closed ticket climbs one place for each 5 tickets of the streak.
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const higher = (/** @type {number} */ halfSteps) => 2 ** (halfSteps / 12);
/** @param {number} streak @returns {Array<[number, number, OscillatorType, number, number]>} */
const streakTone = (streak) => (streak > 0
  ? [[440 * higher(SCALE[Math.min(SCALE.length - 1, Math.floor(streak / 5))]), 70, 'sine', 0, 0.5]]
  : []);
/** A longer clean run sounds higher: two half steps for each step above 3, at most 8 times. @param {number} length */
const longer = (length) => 2 * Math.min(8, length - 3);

/** A loss, and the end of the run. Their tones get a player of their own. @param {any} event */
export const isAlarm = (event) => ['press_wrong', 'hold_pressed', 'ticket_lapsed', 'run_ended'].includes(event.type);

/**
 * The tones for an engine event: [Hz, ms, wave, start in ms, gain].
 * @param {any} event
 * @returns {Array<[number, number, OscillatorType, number, number]>}
 */
export function tonesFor(event) {
  const own = event.square == null ? 0 : SQUARES[event.square].tone;
  switch (event.type) {
    case 'step_lit':
      return [[own, Math.min(250, event.ms), 'triangle', 0, 1]];
    case 'press_ok':
      return [[own, 250, 'triangle', 0, 1]];
    case 'ticket_hit':
      return [[own, 80, 'triangle', 0, 1]];
    case 'run_clean':
      return [[440, 90, 'sine', 0, 1], [660, 90, 'sine', 90, 1]].map(([hz, ...rest]) => [hz * higher(longer(event.length)), ...rest]);
    case 'change_closed':
      // An automatic close comes together with run_clean, which already sounds.
      return event.auto ? [] : [[440, 90, 'sine', 0, 1], [660, 90, 'sine', 90, 1]];
    case 'press_wrong':
    case 'hold_pressed':
      return [[110, 220, 'square', 0, 0.5]];
    case 'ticket_lapsed':
      return event.cost > 0 ? [[110, 220, 'square', 0, 0.5]] : [];
    case 'ticket_closed':
      if (event.kind === 'problem') {
        return [[523, 120, 'sine', 0, 1], [392, 120, 'sine', 120, 1], [262, 120, 'sine', 240, 1]];
      }
      return [
        ...(event.kind === 'major' ? [[own, 70, 'triangle', 0, 1], [own, 70, 'triangle', 130, 1]] : [[own, 80, 'triangle', 0, 1]]),
        ...streakTone(event.streak),
      ];
    case 'ticket_opened':
      return event.kind === 'problem'
        ? [[262, 100, 'triangle', 0, 1], [262, 100, 'triangle', 160, 1]]
        : [];
    case 'run_ended':
      return [[392, 200, 'sine', 0, 1], [262, 200, 'sine', 200, 1]];
    default:
      return [];
  }
}

export function createSound() {
  /** @type {AudioContext | null} */
  let context = null;
  /** @type {GainNode | null} */
  let master = null;
  let muted = false;

  /** @param {number} hz @param {number} ms @param {OscillatorType} wave @param {number} delay @param {number} level */
  function tone(hz, ms, wave, delay, level) {
    if (!context || !master) return;
    const start = context.currentTime + delay / 1000;
    const end = start + ms / 1000;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = wave;
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + RISE);
    gain.gain.setValueAtTime(level, Math.max(start + RISE, end - FALL));
    gain.gain.linearRampToValueAtTime(0, end);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(end);
  }

  return {
    /** Call this inside a click. The game goes on without sound if it fails. */
    unlock() {
      try {
        if (!context) {
          const Context = globalThis.AudioContext || /** @type {any} */ (globalThis).webkitAudioContext;
          if (!Context) return;
          context = new Context();
          master = context.createGain();
          master.gain.value = muted ? 0 : MASTER;
          master.connect(context.destination);
        }
        if (context.state !== 'running') Promise.resolve(context.resume()).catch(() => {});
      } catch {
        context = null;
        master = null;
      }
    },
    /** @param {any} event */
    handle(event) {
      if (!context || muted) return;
      try {
        for (const [hz, ms, wave, delay, level] of tonesFor(event)) tone(hz, ms, wave, delay, level);
      } catch {
        // No sound for this event. Play goes on.
      }
    },
    /** @param {boolean} value */
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : MASTER;
    },
    muted() {
      return muted;
    },
  };
}
