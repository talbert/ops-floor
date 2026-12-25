// Makes the sound: node sound.mjs WORK. Reads WORK/take.json and writes WORK/sound.wav, 48 kHz stereo, exactly one loop long.
// Two layers. The tones of the game: tonesFor() of src/client/game/sound.js for each event of the take, with the wave shapes and the rise and
// fall of the game. Under them a bass, drums and a small lead, all made here from pulse waves and noise. No recording of anything.
// What rings on after the end goes back to the start, so that the loop has no seam.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tonesFor } from './play.mjs';

const work = process.argv[2];
const { BEAT, PLAN, segments } = JSON.parse(readFileSync(join(work, 'take.json'), 'utf8'));
const RATE = 48000;
const N = Math.round((PLAN.over * BEAT * RATE) / 1000);
const at = (beat) => Math.round((beat * BEAT * RATE) / 1000);
const track = () => [new Float64Array(N), new Float64Array(N)];
const add = ([l, r], i, value, pan = 0) => { const n = ((i % N) + N) % N; l[n] += value * Math.min(1, 1 - pan); r[n] += value * Math.min(1, 1 + pan); };

// ---- the tones of the game ----

const WAVES = { sine: (turn) => Math.sin(2 * Math.PI * turn), square: (turn) => (turn % 1 < 0.5 ? 1 : -1), triangle: (turn) => 1 - 4 * Math.abs(((turn + 0.25) % 1) - 0.5) };
const game = track();
function play(event, ms, loud = 1) {
    const pan = event.square == null ? 0 : ((event.square % 4) - 1.5) * 0.16;
    for (const [hz, length, wave, start, level] of tonesFor(event)) {
        const from = Math.round(((ms + start) * RATE) / 1000);
        const count = Math.round((length * RATE) / 1000);
        for (let i = 0; i < count; i += 1) {
            const gain = Math.min(1, i / (0.005 * RATE), (count - i) / (0.06 * RATE)); // the rise and the fall of the game
            add(game, from + i, 0.3 * loud * level * gain * WAVES[wave]((hz * i) / RATE), pan);
        }
    }
}
for (const part of segments) for (const event of part.events) play(event, event.at, part.mode === 'live_queue' ? 1.5 : 0.9); // in Live Queue all of the band plays
// The first card: one note for each square, from the lowest to the highest.
[8, 9, 10, 11, 4, 5, 6, 7, 0, 1, 2, 3].forEach((square, i) => play({ type: 'step_lit', square, ms: 250 }, (0.5 + i * 0.5) * BEAT, 0.65 + 0.02 * i));

// ---- the band ----

const music = track();
const drums = track();
const hz = (note) => 440 * 2 ** ((note - 69) / 12);
/** Takes the corner off a pulse wave, so that high notes do not whistle. */
const corner = (turn, step) => { if (turn < step) { const x = turn / step; return x + x - x * x - 1; } if (turn > 1 - step) { const x = (turn - 1) / step; return x * x + x + x + 1; } return 0; };

function pulse(beat, beats, note, level, { duty = 0.5, pan = 0, fall = 0, slide = 0 } = {}) {
    const from = at(beat);
    const count = at(beats);
    let turn = 0;
    for (let i = 0; i < count; i += 1) {
        const step = hz(note + slide * Math.exp(-i / (0.02 * RATE))) / RATE;
        turn = (turn + step) % 1;
        const value = (turn < duty ? 1 : -1) + corner(turn, step) - corner((turn + 1 - duty) % 1, step) - (2 * duty - 1);
        const gain = Math.min(1, i / (0.002 * RATE), (count - i) / (0.012 * RATE)) * (fall ? Math.exp(-i / (fall * RATE)) : 1);
        add(music, from + i, level * gain * value, pan);
    }
}

let dice = 0x4a31;
const bit = () => { dice = (dice >>> 1) ^ (dice & 1 ? 0xb400 : 0); return dice & 1 ? 1 : -1; }; // the noise of an old sound chip
function noise(beat, seconds, level, every, pan = 0, rise = false) {
    const from = at(beat);
    const count = Math.round(seconds * RATE);
    let value = 0;
    for (let i = 0; i < count; i += 1) {
        if (i % every === 0) value = bit();
        const gain = rise ? (i / count) ** 2 * Math.min(1, (count - i) / 200) : Math.exp((-5 * i) / count) * Math.min(1, i / 40);
        add(drums, from + i, level * gain * value, pan);
    }
}
function kick(beat, level = 0.62) {
    const count = Math.round(0.16 * RATE);
    let turn = 0;
    for (let i = 0; i < count; i += 1) {
        turn += (46 + 150 * Math.exp(-i / (0.016 * RATE))) / RATE;
        add(drums, at(beat) + i, level * Math.exp(-i / (0.055 * RATE)) * Math.min(1, (count - i) / 300) * WAVES.triangle(turn % 1));
    }
}
const snare = (beat, level = 0.2) => { noise(beat, 0.15, level, 3); pulse(beat, 0.18, 50, level * 0.5, { fall: 0.03, slide: 12 }); };
const hat = (beat, level = 0.055) => noise(beat, 0.035, level, 1, 0.25);
const crash = (beat, level = 0.16) => { noise(beat, 1.1, level, 2, -0.15); kick(beat, 0.7); };

const { runbook: R, live: L, jump: J, scores: S, end: E, over } = PLAN;
// [from, root of the bass, third in half steps]
const CHORDS = [[0, 45, 3], [8, 41, 4], [10, 43, 4], [12, 45, 3], [16, 41, 4], [20, 48, 4], [24, 43, 4], [28, 45, 3], [32, 41, 4], [34, 43, 4],
    [L, 45, 3], [L + 4, 41, 4], [L + 8, 48, 4], [J, 45, 3], [J + 4, 41, 4], [J + 8, 48, 4], [J + 12, 43, 4], [S, 48, 4], [S + 3, 41, 4], [S + 5.5, 43, 4],
    [E, 45, 3], [E + 4, 41, 4], [E + 6, 43, 4], [E + 8, 45, 3]];
const chord = (beat) => CHORDS.findLast(([from]) => beat >= from);
const each = (from, to, step, work_) => { for (let b = from, i = 0; b < to - 1e-6; b += step, i += 1) work_(b, i); };
/** Eighth notes: the root, and its octave on every second one. */
const bass = (from, to, level = 0.13) => each(from, to, 0.5, (b, i) => pulse(b, 0.42, chord(b)[1] - 12 + (i % 2 ? 12 : 0), level, { duty: 0.25, fall: 0.35 }));
/** The chord as fast single notes, as the old chips had to play it. */
const run = (from, to, level = 0.035) => each(from, to, 0.25, (b, i) => { const [, root, third] = chord(b); pulse(b, 0.22, root + 24 + [0, third, 7, 12, 7, third][i % 6], level, { duty: 0.125, fall: 0.12, pan: i % 2 ? 0.35 : -0.35 }); });
const beatOf = (from, to, { low = 0.62, back = 0.2, tick = 0.055 } = {}) => {
    each(from, to, 1, (b, i) => (i % 2 ? snare(b, back) : kick(b, low)));
    each(from + 0.5, to, 1, (b) => hat(b, tick));
};

// The dark floor wakes up: only a low note and a clock.
each(0, 6, 2, (b) => pulse(b, 0.9, 33, 0.09, { duty: 0.25, fall: 0.3 }));
each(2, 6, 1, (b) => hat(b, 0.04));
each(5, 7, 0.25, (b, i) => noise(b, 0.05, 0.03 + 0.014 * i, 3));
// The title lands.
crash(7, 0.2); pulse(7, 1, 33, 0.2, { duty: 0.25, fall: 0.5 });
bass(8, 12); beatOf(8, 11); each(11, 12, 0.25, (b, i) => snare(b, 0.1 + 0.03 * i));
// Watch and repeat: little under the notes of the squares.
crash(R, 0.12); each(R, R + 9, 1, (b) => pulse(b, 0.7, chord(b)[1] - 12, 0.13, { duty: 0.25, fall: 0.3 }));
each(R, R + 9, 2, (b) => kick(b, 0.5)); each(R + 0.5, R + 9, 1, (b) => hat(b, 0.045));
// The choice: the band holds its breath.
each(R + 9.5, R + 12.5, 0.5, (b, i) => pulse(b, 0.3, 31 + (i % 2) * 12, 0.07 + 0.008 * i, { duty: 0.125, fall: 0.15 }));
each(R + 10, R + 12.5, 0.5, (b, i) => noise(b, 0.04, 0.03 + 0.01 * i, 3));
// One more step, and one more.
crash(R + 13, 0.12); bass(R + 13, L - 1); beatOf(R + 13, R + 20); beatOf(R + 20, L - 1, { back: 0.23 }); run(R + 19.5, L);
each(L - 1, L, 0.25, (b, i) => snare(b, 0.1 + 0.04 * i));
// Live Queue: all of the band.
crash(L, 0.18); bass(L, S - 1, 0.155); beatOf(L, S - 1); run(L, S - 0.5, 0.05);
crash(J, 0.16); // the hour of DNS
each(J + 2, S - 1, 2, (b) => kick(b + 0.5, 0.4));
each(J + 8, S - 1, 0.5, (b) => hat(b + 0.25, 0.04));
each(S - 1, S, 0.25, (b, i) => snare(b, 0.12 + 0.04 * i));
// The table: one step up for each row, then a small tune.
crash(S, 0.2); bass(S, E - 1); beatOf(S, E - 1);
[60, 62, 64, 67, 69, 72, 74, 76].forEach((note, i) => { pulse(S + 0.5 + i * 0.5, 0.4, note + 12, 0.085, { duty: 0.5, fall: 0.2, pan: i % 2 ? 0.25 : -0.25 }); });
[[4.5, 0.5, 79], [5, 0.75, 76], [5.75, 0.75, 77], [6.5, 0.5, 74], [7, 1, 79]].forEach(([b, length, note]) => pulse(S + b, length, note, 0.075, { duty: 0.25, fall: 0.35 }));
each(E - 1, E, 0.25, (b, i) => snare(b, 0.1 + 0.035 * i));
// The last card: slower, and then the clock of the dark floor.
crash(E, 0.2); bass(E, E + 8, 0.12);
each(E, E + 8, 2, (b, i) => (i % 2 ? snare(b, 0.18) : kick(b)));
[[0, 1.5, 76], [1.5, 1.5, 72], [3, 1, 69], [4, 1.5, 72], [5.5, 0.5, 74], [6, 1.5, 71], [8, 1.4, 69]].forEach(([b, length, note]) => { pulse(E + b, length, note, 0.07, { duty: 0.25, fall: 0.5 }); pulse(E + b + 0.75, length, note, 0.022, { duty: 0.25, fall: 0.5, pan: 0.5 }); });
kick(E + 8, 0.6); pulse(E + 8, 1.6, 33, 0.16, { duty: 0.25, fall: 0.4 });
each(E + 9, over, 1, (b) => hat(b, 0.03));

// ---- the mix: the band goes back a little while a tone of the game sounds ----

const mix = track();
let near = 0;
for (let pass = 0; pass < 2; pass += 1) { // twice, so that the start knows the end
    for (let i = 0; i < N; i += 1) {
        const loud = Math.min(1, (Math.abs(game[0][i]) + Math.abs(game[1][i])) * 2.2);
        near = Math.max(loud, near * (1 - 1 / (0.07 * RATE)));
        for (const side of [0, 1]) mix[side][i] = 0.85 * game[side][i] + (1 - 0.4 * near) * 1.35 * music[side][i] + (1 - 0.15 * near) * 1.0 * drums[side][i];
    }
}

function wav(name, gain) {
    const ceiling = 0.66; // -3.6 dB, because the sound file of the video can go a little over
    // The loudest moment of the next and the last 3 ms sets the gain, so nothing is cut flat.
    const need = new Float64Array(N).fill(1);
    for (let i = 0; i < N; i += 1) need[i] = Math.min(1, ceiling / (gain * Math.max(Math.abs(mix[0][i]), Math.abs(mix[1][i])) + 1e-9));
    const ahead = 144;
    let hold = 1;
    const soft = new Float64Array(N);
    for (let i = -ahead * 40; i < N; i += 1) {
        const next = need[(i + ahead + N) % N];
        let low = next;
        if (next < hold) for (let j = 0; j < ahead; j += 8) low = Math.min(low, need[(i + j + N) % N]);
        hold = low < hold ? hold + (low - hold) * 0.06 : hold + (1 - hold) * 0.0004;
        if (i >= 0) soft[i] = Math.min(hold, need[i]);
    }
    const data = Buffer.alloc(44 + N * 4);
    data.write('RIFF', 0); data.writeUInt32LE(36 + N * 4, 4); data.write('WAVEfmt ', 8); data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(2, 22);
    data.writeUInt32LE(RATE, 24); data.writeUInt32LE(RATE * 4, 28); data.writeUInt16LE(4, 32); data.writeUInt16LE(16, 34); data.write('data', 36); data.writeUInt32LE(N * 4, 40);
    for (let i = 0; i < N; i += 1) for (const side of [0, 1]) data.writeInt16LE(Math.round(32767 * Math.max(-1, Math.min(1, mix[side][i] * gain * soft[i]))), 44 + i * 4 + side * 2);
    writeFileSync(join(work, name), data);
}
/** Loudness in LUFS, over three turns of the loop. */
const loudness = (name) => {
    const log = execFileSync('sh', ['-c', `ffmpeg -hide_banner -nostats -stream_loop 2 -i "$1" -af ebur128=peak=true -f null - 2>&1`, 'sh', join(work, name)], { encoding: 'utf8' });
    return { lufs: Number(/I:\s+(-?[\d.]+) LUFS\s+Threshold/.exec(log.slice(log.lastIndexOf('Summary')))[1]), peak: Number(/Peak:\s+(-?[\d.]+)/.exec(log.slice(log.lastIndexOf('Summary')))[1]) };
};
let gain = 1;
let now;
for (let i = 0; i < 4; i += 1) { wav('sound.wav', gain); now = loudness('sound.wav'); if (Math.abs(now.lufs + 16) < 0.1) break; gain *= 10 ** ((-16 - now.lufs) / 20); }
console.log(`sound.wav: ${(N / RATE).toFixed(3)} s, ${now.lufs} LUFS, true peak ${now.peak} dBFS, gain ${gain.toFixed(2)}`);
