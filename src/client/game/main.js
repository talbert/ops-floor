import "./game.css";
import { advance, choose, createRun, press, result, view as viewOf } from './engine/index.js';
import { createApi } from './api.js';
import { createClock } from './clock.js';
import { attachInput } from './input.js';
import { createSound } from './sound.js';
import { RANK, TEXT, nowStatus, quipFor, statusFor, stepText } from './text.js';
import { createStatusLine, createView } from './view.js';

const SETTINGS_KEY = 'opsfloor.settings';
const MARK_MS = 400;
const FLASH_MS = 120;
const now = () => performance.now();

function loadSettings() {
  const settings = { muted: false, mode: 'runbook', pace: 'standard' };
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    if (saved.muted === true) settings.muted = true;
    if (Object.hasOwn(TEXT.modes, saved.mode)) settings.mode = saved.mode;
    if (Object.hasOwn(TEXT.paces, saved.pace)) settings.pace = saved.pace;
  } catch {
    // Storage is blocked or holds something else. Use the defaults.
  }
  return settings;
}

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage is blocked. The settings last until the page closes.
  }
}

function localSeed() {
  return 1 + (crypto.getRandomValues(new Uint32Array(1))[0] % 2147483646);
}

const settings = loadSettings();
const root = /** @type {HTMLElement} */ (document.getElementById('opsfloor'));
const sound = createSound();
const api = createApi({
  // The public pages have no server. They set a stand-in that keeps scores in this browser.
  fetch: (url, options) => (/** @type {any} */ (window).opsFloorFetch || window.fetch)(url, options),
  token: () => /** @type {any} */ (window).g_ck,
});
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/** @type {'start' | 'starting' | 'playing' | 'paused' | 'end'} */
let screen = 'start';
/** The run on the screen, or null on the Start screen. @type {any} */
let run = null;
/** @type {any} */
let countdownTimer = null;

const view = createView(root, {
  onMode(mode) {
    if (screen !== 'start') return drawStart();
    settings.mode = mode;
    saveSettings();
    drawStart();
  },
  onPace(pace) {
    if (screen !== 'start') return drawStart();
    settings.pace = pace;
    saveSettings();
    drawStart();
  },
  onStart: () => begin(),
  onPlayAgain: () => begin(),
  onChoice,
  onPause,
  onMute,
  onResume: resume,
  onLeave: toStart,
  onChangeMode() {
    if (screen === 'end') toStart();
  },
  onSaveAgain: save,
});

function drawStart() {
  view.showStart({ mode: settings.mode, pace: settings.pace, busy: screen === 'starting' });
}

function toStart() {
  run = null;
  screen = 'start';
  view.sayStep('');
  view.say(TEXT.choose);
  drawStart();
}

/** Called inside the click on Start or Play again, so that sound may begin. */
async function begin() {
  if (screen !== 'start' && screen !== 'end') return;
  sound.unlock();
  const again = screen === 'end';
  screen = 'starting';
  run = null;
  view.say(TEXT.starting);
  if (!again) drawStart();

  const { mode, pace } = settings;
  const answer = await api.startRun({ mode, pace });
  guard(() => play(answer, mode, pace));
}

/** @param {any} answer @param {string} mode @param {string} pace */
function play(answer, mode, pace) {
  const seed = answer.ok ? answer.data.seed : localSeed();
  run = {
    id: answer.ok ? answer.data.run_id : null,
    best: answer.ok && Number.isInteger(answer.data.best) ? answer.data.best : null,
    rank: null,
    state: createRun({ mode, pace, seed }),
    clock: createClock(now),
    status: createStatusLine(view.say),
    marks: Array(12).fill(null),
    result: null,
    saving: false,
  };
  screen = 'playing';
  view.say('');
  view.sayStep('');
  view.setRun(mode, pace, run.id === null);
  if (run.id === null) run.status.offer({ text: TEXT.practice, rank: RANK.notice }, now());
  run.clock.start();
  view.showPlay(viewOf(run.state, 0));
  if (document.hidden || !document.hasFocus()) {
    onPause();
  } else {
    view.focusBoard();
    requestAnimationFrame(frame);
  }
}

/** One loop per run part: it stops when the run is paused or over. */
function frame() {
  if (screen !== 'playing') return;
  guard(() => {
    const t = run.clock.time();
    apply(advance(run.state, t));
    if (screen !== 'playing') return;
    run.status.tick(now());
    view.showPlay(viewOf(run.state, t), run.marks.map((/** @type {any} */ m) => (m && t < m.until ? m.state : null)));
  });
  requestAnimationFrame(frame);
}

/** A fault in the engine or view must not leave a frozen board. @param {() => void} work */
function guard(work) {
  try {
    work();
  } catch (error) {
    console.error(error);
    toStart();
    view.say(TEXT.engineFault);
  }
}

/** The multiplier of the next ticket. @param {any} state */
const levelOf = (state) => (state.live ? viewOf(state, state.t).live.multiplier : 1);

/** Takes the new state and shows its events. @param {{ state: any, events: any[] }} step */
function apply({ state, events }) {
  const before = levelOf(run.state);
  run.state = state;
  if (events.length === 0) return;
  for (const event of events) {
    sound.handle(event);
    if (event.type === 'step_lit') view.sayStep(stepText(event));
    mark(event);
  }
  const level = levelOf(state);
  const quip = state.live && quipFor(events, state.live.tickets, run.status.line(now()));
  run.status.offer(statusFor(events, level < before ? level : null) || quip, now());
  run.result = result(state);
  if (run.result) finish();
}

/** Short signs on a square that the engine does not hold. @param {any} event */
function mark(event) {
  const set = (/** @type {string} */ state, /** @type {number} */ ms) => {
    run.marks[event.square] = { state, until: event.at + ms };
  };
  if (event.type === 'hold_pressed') set('wrong', MARK_MS);
  else if (event.type === 'ticket_lapsed' && event.cost > 0) set('missed', MARK_MS);
  else if ((event.type === 'ticket_closed' || event.type === 'press_ok') && !reducedMotion.matches) {
    set('flash', FLASH_MS);
  } else if (event.type === 'ticket_opened') run.marks[event.square] = null;
}

/** @param {number} square @param {number} timeStamp */
function onPress(square, timeStamp) {
  if (screen !== 'playing') return;
  guard(() => apply(press(run.state, square, run.clock.toPlayTime(timeStamp))));
}

/** @param {'close' | 'extend'} choice @param {number} timeStamp */
function onChoice(choice, timeStamp) {
  if (screen !== 'playing') return;
  guard(() => apply(choose(run.state, choice, run.clock.toPlayTime(timeStamp))));
}

function onMute() {
  sound.setMuted(!sound.muted());
  settings.muted = sound.muted();
  saveSettings();
  view.setMuted(settings.muted);
}

/** Esc and P: pause, or go on. */
function onPause() {
  if (screen === 'playing') stopClock();
  else if (screen === 'paused' && countdownTimer === null) resume();
  else if (screen === 'paused') stopClock();
}

function stopClock() {
  clearTimeout(countdownTimer);
  countdownTimer = null;
  run.clock.pause();
  screen = 'paused';
  view.say(TEXT.paused);
  view.showPaused({ countdown: null });
}

function resume() {
  if (screen !== 'paused' || countdownTimer !== null) return;
  view.say(TEXT.resuming);
  /** @param {number} left */
  const tick = (left) => {
    if (left > 0) {
      view.showPaused({ countdown: left });
      countdownTimer = setTimeout(() => tick(left - 1), 1000);
      return;
    }
    countdownTimer = null;
    screen = 'playing';
    run.clock.resume();
    run.status.restart(nowStatus(viewOf(run.state, run.clock.time())), now(), Boolean(run.state.live));
    view.showPlay(viewOf(run.state, run.clock.time()));
    view.focusBoard();
    requestAnimationFrame(frame);
  };
  tick(3);
}

function loseFocus() {
  if (screen === 'playing' || (screen === 'paused' && countdownTimer !== null)) stopClock();
}

function finish() {
  run.clock.pause();
  screen = 'end';
  view.sayStep('');
  if (run.id === null) {
    view.say(TEXT.practice);
    drawEnd(false);
  } else {
    save();
  }
}

/** @param {boolean} failed */
function drawEnd(failed) {
  view.showEnd({ result: run.result, practice: run.id === null, best: run.best, rank: run.rank, failed });
}

/** Save again sends the same run id and body. The server keeps one row for each run. */
async function save() {
  const mine = run;
  if (!mine || !mine.result || mine.saving) return;
  mine.saving = true;
  view.say(TEXT.saving);
  drawEnd(false);
  const answer = await api.saveScore(mine.id, mine.result);
  mine.saving = false;
  if (run !== mine) return; // the player went on
  if (answer.ok) {
    mine.best = answer.data.best;
    mine.rank = answer.data.rank;
    view.say(answer.data.is_best ? TEXT.savedBest : TEXT.saved);
  } else {
    view.say(`${TEXT.notSaved} ${answer.message}`);
  }
  drawEnd(!answer.ok);
}

attachInput(root, { onPress, onChoice, onPause, onMute });
window.addEventListener('blur', loseFocus);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) loseFocus();
});
sound.setMuted(settings.muted);
view.setMuted(settings.muted);
toStart();
