// Draws the screens. It changes the page only where the model changed.
import { SQUARES } from './squares.js';
import {
  END_HEADING, RANK, STATE_WORD, TEXT, choiceText, endFacts, lesson, liveStats, num,
  runbookStats, runLabel, squareLabel,
} from './text.js';

const SVG = 'http://www.w3.org/2000/svg';
const MAX_DOTS = 5;
const MESSAGE_GAP_MS = 1000;

/**
 * Lets at most one message through per second. The most important waiting message wins, then the newest.
 * @param {(text: string) => void} say
 */
export function createStatusLine(say) {
  let last = -Infinity;
  /** @type {{ text: string, rank: number } | null} */
  let waiting = null;
  let rank = RANK.quip; // of the text on the page
  return {
    /** How important the text on the page is, and for how long it is there. @param {number} now */
    line: (now) => ({ rank, forMs: now - last }),
    /**
     * The text after a pause. In Runbook, what waited before the pause is out of date. In Live Queue, news below a rule still comes.
     * @param {string} text @param {number} now @param {boolean} [isLive]
     */
    restart(text, now, isLive = false) {
      say(text);
      if (!text) return;
      if (!isLive || (waiting && waiting.rank >= RANK.rule)) waiting = null;
      [rank, last] = [RANK.rule, now];
    },
    /** @param {{ text: string, rank: number } | null} message @param {number} now */
    offer(message, now) {
      if (message && (!waiting || message.rank >= waiting.rank)) waiting = message;
      this.tick(now);
    },
    /** @param {number} now */
    tick(now) {
      // Nothing has to wait for a joke.
      if (!waiting || (rank !== RANK.quip && now - last < MESSAGE_GAP_MS)) return;
      say(waiting.text);
      rank = waiting.rank;
      waiting = null;
      last = now;
    },
  };
}

/**
 * @param {HTMLElement} root
 * @param {Record<string, (...args: any[]) => void>} on
 */
export function createView(root, on) {
  const doc = root.ownerDocument;

  /** @param {string} tag @param {string} [cls] @param {string} [text] @returns {any} */
  function el(tag, cls, text) {
    const node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }

  /** @param {any} node @param {string} text */
  function setText(node, text) {
    if (node.textContent !== text) node.textContent = text;
  }

  /** @param {string} label @param {(event: any) => void} act @param {string} [cls] */
  function button(label, act, cls = 'of-button') {
    const node = el('button', cls, label);
    node.type = 'button';
    node.addEventListener('click', act);
    return node;
  }

  /** @param {string} tag @param {Record<string, string | number>} attributes */
  function svg(tag, attributes) {
    const node = doc.createElementNS(SVG, tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
    return node;
  }

  function pictogram(shapes) {
    const node = svg('svg', { class: 'of-picture', viewBox: '0 0 32 32', 'aria-hidden': 'true', focusable: 'false' });
    for (const [tag, attributes] of shapes) node.append(svg(tag, attributes));
    return node;
  }

  /** Four blocks that go out one by one. The last one comes with the word LATE. */
  function timeBar() {
    const node = el('span', 'of-time');
    const blocks = [1, 2, 3, 4].map(() => el('i', 'of-block'));
    node.append(...blocks, el('b', 'of-late', TEXT.late));
    let shown;
    return {
      node,
      /** @param {number | null} left */
      set(left) {
        if (left === shown) return;
        shown = left;
        node.setAttribute('data-left', left == null ? 'none' : String(left));
        blocks.forEach((block, i) => block.setAttribute('data-on', String(left != null && i < left)));
      },
    };
  }

  /** A group of boxed choices, made of real radio buttons. */
  function choiceGroup(name, legend, options, pick) {
    const node = el('fieldset', 'of-options');
    node.append(el('legend', 'of-legend', legend));
    const inputs = new Map();
    for (const [value, option] of Object.entries(options)) {
      const label = el('label', 'of-option');
      const input = el('input', 'of-radio');
      input.type = 'radio';
      input.name = name;
      input.value = value;
      input.addEventListener('change', () => pick(value));
      const face = el('span', 'of-face');
      face.append(el('b', '', option.name));
      if (option.note) face.append(el('span', '', option.note));
      label.append(input, face);
      node.append(label);
      inputs.set(value, input);
    }
    return { node, set: (/** @type {string} */ value) => { inputs.get(value).checked = true; } };
  }

  // The frame around every screen.
  const frame = el('main', 'of-window');
  const titleBar = el('header', 'of-title');
  const runName = el('span', 'of-run-name');
  titleBar.append(el('h1', 'of-name-plate', TEXT.title), runName);
  const stats = el('div', 'of-stats');
  const statusRow = el('div', 'of-status-row');
  const status = el('p', 'of-status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const steps = el('p', 'of-spoken');
  steps.setAttribute('aria-live', 'assertive');
  const clockLabel = el('span', 'of-clock');
  const clockBar = timeBar();
  clockLabel.append(el('span', 'of-clock-name', TEXT.time), clockBar.node);
  const saveAgain = button(TEXT.saveAgain, () => on.onSaveAgain());
  statusRow.append(status, clockLabel, saveAgain);

  // Start.
  const start = el('section', 'of-start');
  const modes = choiceGroup('of-mode', TEXT.modeLegend, TEXT.modes, (v) => on.onMode(v));
  const paces = choiceGroup('of-pace', TEXT.paceLegend, TEXT.paces, (v) => on.onPace(v));
  const rules = el('p', 'of-text');
  const startButton = button(TEXT.start, () => on.onStart(), 'of-button of-primary');
  start.append(modes.node, paces.node, rules, startButton);

  // Play.
  const play = el('section', 'of-play');
  const board = el('div', 'of-board');
  board.setAttribute('data-board', '');
  board.setAttribute('role', 'group');
  board.setAttribute('aria-label', TEXT.board);
  const squares = SQUARES.map((square, i) => {
    const node = el('button', 'of-square');
    node.type = 'button';
    node.setAttribute('data-square', String(i));
    node.setAttribute('tabindex', i === 0 ? '0' : '-1');
    node.setAttribute('aria-keyshortcuts', square.keyLabel);
    const head = el('span', 'of-head');
    const word = el('b', 'of-word');
    head.append(el('span', 'of-key', square.keyLabel), word);
    const dots = el('span', 'of-dots');
    const dotList = [...Array(MAX_DOTS)].map(() => {
      const dot = svg('svg', { class: 'of-dot', viewBox: '0 0 8 8', 'aria-hidden': 'true' });
      dot.append(svg('circle', { cx: 4, cy: 4, r: 3.5 }));
      return dot;
    });
    dots.append(...dotList);
    const bar = timeBar();
    node.append(head, pictogram(square.shapes), el('span', 'of-label', square.name), dots, bar.node);
    board.append(node);
    return { node, word, dotList, bar, shown: '' };
  });
  const pausePanel = el('div', 'of-paused');
  const pauseTitle = el('h2', 'of-heading', TEXT.paused);
  const countdown = el('p', 'of-heading');
  const pauseButtons = el('div', 'of-buttons');
  const resume = button(TEXT.resume, () => on.onResume(), 'of-button of-primary');
  const leaveNote = el('p', 'of-note', TEXT.leaveNote);
  leaveNote.id = 'of-leave-note';
  const leave = button(TEXT.leave, () => on.onLeave());
  leave.setAttribute('aria-describedby', leaveNote.id);
  pauseButtons.append(resume, leave, leaveNote);
  pausePanel.append(pauseTitle, countdown, pauseButtons);
  const bottom = el('div', 'of-bottom');
  const choice = el('div', 'of-choice');
  const choiceButton = (which) => {
    const node = button('', (event) => on.onChoice(which, event.timeStamp), 'of-button of-two-lines');
    const title = el('b');
    const note = el('span');
    node.append(title, note);
    choice.append(node);
    return { node, title, note };
  };
  const close = choiceButton('close');
  const extend = choiceButton('extend');
  const pause = button(TEXT.pause, () => on.onPause());
  const mute = button(TEXT.soundOn, () => on.onMute());
  const tools = el('div', 'of-tools');
  tools.append(pause, mute);
  bottom.append(choice, tools);
  play.append(board, pausePanel, bottom);

  // End.
  const end = el('section', 'of-end');
  const endHeading = el('h2', 'of-heading');
  endHeading.setAttribute('tabindex', '-1');
  const facts = el('dl', 'of-facts');
  const lessonLine = el('p', 'of-text');
  const endButtons = el('div', 'of-buttons');
  const again = button(TEXT.playAgain, () => on.onPlayAgain(), 'of-button of-primary');
  endButtons.append(again, button(TEXT.changeMode, () => on.onChangeMode()));
  end.append(endHeading, facts, lessonLine, endButtons);

  frame.append(titleBar, stats, statusRow, steps, start, play, end);
  root.replaceChildren(frame);

  let screen = '';
  /** @param {'start' | 'play' | 'paused' | 'end'} next @returns {boolean} true when the screen changed */
  function go(next) {
    if (screen === next) return false;
    screen = next;
    frame.setAttribute('data-screen', next);
    start.hidden = next !== 'start';
    play.hidden = next !== 'play' && next !== 'paused';
    end.hidden = next !== 'end';
    board.hidden = next !== 'play';
    pausePanel.hidden = next !== 'paused';
    stats.hidden = play.hidden;
    clockLabel.hidden = next !== 'play';
    choice.hidden = next !== 'play';
    pause.hidden = next !== 'play';
    saveAgain.hidden = true;
    return true;
  }

  /** @type {Map<string, any>} */
  let statNodes = new Map();
  let statsMode = '';

  /** @param {any} view */
  function drawStats(view) {
    const items = view.live ? liveStats(view.live, view.score) : runbookStats(view.runbook);
    if (statsMode !== view.mode) {
      statsMode = view.mode;
      statNodes = new Map();
      stats.replaceChildren(...items.map(([label], i) => {
        const node = el('span', 'of-stat');
        const value = el('b');
        if (label) node.append(el('span', 'of-stat-name', label));
        const marks = [];
        if (view.live && i === 1) {
          const row = el('span', 'of-marks');
          for (let m = 0; m < view.live.maxBudget; m += 1) marks.push(el('i', 'of-mark'));
          row.append(...marks);
          node.append(row);
        }
        node.append(value);
        statNodes.set(String(i), { value, marks });
        return node;
      }));
      if (view.live) {
        const quiet = el('b', 'of-quiet', TEXT.quiet);
        stats.append(quiet);
        statNodes.set('quiet', quiet);
      }
    }
    items.forEach(([, value], i) => {
      const node = statNodes.get(String(i));
      setText(node.value, value);
      node.marks.forEach((/** @type {any} */ mark, /** @type {number} */ m) => {
        const have = String(m < view.live.budget);
        if (mark.getAttribute('data-have') !== have) mark.setAttribute('data-have', have);
      });
    });
    if (view.live) {
      const on = String(view.live.quiet);
      const quiet = statNodes.get('quiet');
      if (quiet.getAttribute('data-on') !== on) quiet.setAttribute('data-on', on);
    }
  }

  /** @param {number} i @param {any} model @param {string | null} mark */
  function drawSquare(i, model, mark) {
    const square = squares[i];
    // A ticket, or any state of the engine, wins over a mark of the view.
    const state = model.state === 'idle' && mark ? mark : model.state;
    const key = `${state}|${model.pressesLeft}|${model.blocks}`;
    if (key === square.shown) return;
    square.shown = key;
    square.node.setAttribute('data-state', state);
    square.node.setAttribute('aria-label', squareLabel(i, state, model.pressesLeft));
    setText(square.word, STATE_WORD[state]);
    square.dotList.forEach((dot, d) => dot.setAttribute('data-on', String(d < model.pressesLeft)));
    square.bar.set(model.blocks);
  }

  function focusBoard() {
    board.querySelector('[data-square][tabindex="0"]').focus();
  }

  return {
    /** @param {{ mode: string, pace: string, busy: boolean }} m */
    showStart(m) {
      const first = screen === '';
      const changed = go('start');
      modes.set(m.mode);
      paces.set(m.pace);
      setText(rules, TEXT.rules[m.mode]);
      setText(runName, '');
      startButton.setAttribute('aria-disabled', String(m.busy));
      if (changed && !first) startButton.focus();
    },

    /** @param {any} view @param {Array<string | null>} [marks] 'wrong' | 'missed' | 'flash' by square */
    showPlay(view, marks = []) {
      go('play');
      drawStats(view);
      view.squares.forEach((/** @type {any} */ model, /** @type {number} */ i) => drawSquare(i, model, marks[i] || null));
      const r = view.runbook;
      clockLabel.hidden = !r;
      clockBar.set(r ? r.blocks : null);
      const open = view.phase === 'choice';
      // The choice buttons turn off now, so the focus must not stay on one.
      if (!open && choice.contains(doc.activeElement)) focusBoard();
      choice.hidden = !r;
      if (choice.getAttribute('data-open') !== String(open)) choice.setAttribute('data-open', String(open));
      close.node.disabled = !open;
      extend.node.disabled = !open;
      if (open) {
        const words = choiceText(r);
        for (const [part, { title, note, name }] of [[close, words.keep], [extend, words.next]]) {
          setText(part.title, title);
          setText(part.note, note);
          part.node.setAttribute('aria-label', name);
        }
      }
    },

    /** @param {{ countdown: number | null }} m */
    showPaused(m) {
      const changed = go('paused');
      const counting = m.countdown != null;
      pauseTitle.hidden = counting;
      pauseButtons.hidden = counting;
      countdown.hidden = !counting;
      setText(countdown, counting ? String(m.countdown) : '');
      // Do not take the focus back when the player went to another window.
      if ((changed || !counting) && doc.hasFocus()) resume.focus();
    },

    /**
     * @param {{ result: any, practice: boolean, best: number | null, rank: number | null, failed: boolean }} m
     */
    showEnd(m) {
      const changed = go('end');
      setText(endHeading, END_HEADING[m.result.endReason]);
      const rows = [[TEXT.score, num(m.result.score)]];
      if (!m.practice) {
        rows.push([TEXT.best, m.best == null ? TEXT.noBest : num(m.best)]);
        rows.push([TEXT.rank, m.rank == null ? TEXT.rankLater : num(m.rank)]);
      }
      rows.push(...endFacts(m.result));
      facts.replaceChildren(...rows.map(([label, value]) => {
        const row = el('div', 'of-fact');
        row.append(el('dt', '', label), el('dd', '', value));
        return row;
      }));
      setText(lessonLine, lesson(m.result));
      // Move the focus before the button it may be on goes away.
      if (changed || (!m.failed && doc.activeElement === saveAgain)) endHeading.focus();
      saveAgain.hidden = !m.failed;
    },

    /** @param {string} text */
    say(text) {
      setText(status, text);
    },
    /** @param {string} text */
    sayStep(text) {
      steps.textContent = text;
    },
    /** @param {string} mode @param {string} pace @param {boolean} practice */
    setRun(mode, pace, practice) {
      setText(runName, runLabel(mode, pace) + (practice ? `, ${TEXT.practiceMark}` : ''));
    },
    /** @param {boolean} muted */
    setMuted(muted) {
      setText(mute, muted ? TEXT.soundOff : TEXT.soundOn);
    },
    focusBoard,
  };
}
