// The source of the include floor_sound: the tones of sound.js as short sound files for the Audio player.
import { isAlarm, tonesFor } from '../../client/game/sound.js';

export { isAlarm };

// The same loudness, rise and fall as in sound.js.
const MASTER = 0.15;
const RISE_MS = 5;
const FALL_MS = 60;
const RATE = 8000; // samples a second, 16 bit, one channel

const WAVES = {
    sine: (turn) => Math.sin(2 * Math.PI * turn),
    square: (turn) => (turn % 1 < 0.5 ? 1 : -1),
    triangle: (turn) => 1 - 4 * Math.abs(((turn + 0.25) % 1) - 0.5),
};

const samples = (ms) => Math.round((RATE * ms) / 1000);

function base64(bytes) {
    const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    let out = '';
    for (let i = 0; i < bytes.length; i += 3) {
        const a = bytes[i];
        const b = bytes[i + 1] || 0;
        const c = bytes[i + 2] || 0;
        out += abc[a >> 2] + abc[((a & 3) << 4) | (b >> 4)]
            + (i + 1 < bytes.length ? abc[((b & 15) << 2) | (c >> 6)] : '=')
            + (i + 2 < bytes.length ? abc[c & 63] : '=');
    }
    return out;
}

/** All tones of one moment in one WAV file. `silence` adds empty samples at the end, which gives another address. */
function address(tones, silence) {
    const length = Math.max(...tones.map(([, ms, , start]) => samples(start) + samples(ms))) + silence;
    const wave = [...Array(length)].map(() => 0);
    for (const [hz, ms, kind, start, level] of tones) {
        const from = samples(start);
        const count = samples(ms);
        const [rise, fall] = [samples(RISE_MS), samples(FALL_MS)];
        const shape = WAVES[kind];
        for (let i = 0; i < count; i += 1) {
            const gain = Math.min(1, i / rise, (count - i) / fall);
            wave[from + i] += MASTER * level * gain * shape((hz * i) / RATE);
        }
    }
    const bytes = [];
    const word = (letters) => { for (let i = 0; i < letters.length; i += 1) bytes.push(letters.charCodeAt(i)); };
    const number = (value, size) => { for (let i = 0; i < size; i += 1) bytes.push((value >> (8 * i)) & 255); };
    word('RIFF'); number(36 + 2 * length, 4); word('WAVEfmt ');
    number(16, 4); number(1, 2); number(1, 2); number(RATE, 4); number(2 * RATE, 4); number(2, 2); number(16, 2);
    word('data'); number(2 * length, 4);
    for (const value of wave) number(Math.round(32767 * Math.max(-1, Math.min(1, value))), 2);
    return `data:audio/wav;base64,${base64(bytes)}`;
}

// The pulse under a tense moment. It lies under the game and never over it: each beat is two soft knocks, at a quarter of the
// loudness of a ticket and below the lowest square (Power, 196 Hz), and most of its time is silent. A higher level has a
// higher tone and a shorter wait. [Hz, ms from one beat to the next]
const PULSES = [[123, 1120], [131, 960], [139, 800], [147, 660]];
const PULSE_LEVEL = 0.25;

/** The `sources` of the pulse of a level from 1 to 4: one beat, which the player repeats. Level 0 is a file with no sound. */
export function pulseOf(level) {
    if (!PULSES[level - 1]) return [address([[100, 100, 'sine', 0, 0]], 0)];
    const [hz, every] = PULSES[level - 1];
    const beat = [[hz, 90, 'triangle', 0, PULSE_LEVEL], [hz, 70, 'triangle', 170, 0.7 * PULSE_LEVEL]];
    return [address(beat, samples(every) - samples(170) - samples(70))];
}

/**
 * The `sources` of the Audio player for a group of events, or null when they make no sound.
 * The player does not play an address that it has just played. So the same tone after `last` gets a second address.
 */
export function sourcesFor(events, last = []) {
    const tones = events.flatMap(tonesFor);
    if (tones.length === 0) return null;
    const first = address(tones, 0);
    return [first === last[0] ? address(tones, 2) : first];
}
