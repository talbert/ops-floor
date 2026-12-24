// Keyboard, pointer and screen reader input. DESIGN.md section 7.
import { COLUMNS, KEY_TO_SQUARE, SQUARES } from './squares.js';

/** A click this long after a release can still belong to that press. */
const CLICK_AFTER_RELEASE_MS = 500;

const ARROWS = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** The next square for an arrow key. It stops at the edge. @param {number} from @param {string} code */
export function moveFocus(from, code) {
  const [dx, dy] = ARROWS[code];
  const x = (from % COLUMNS) + dx;
  const y = Math.floor(from / COLUMNS) + dy;
  if (x < 0 || x >= COLUMNS || y < 0 || y * COLUMNS >= SQUARES.length) return from;
  return y * COLUMNS + x;
}

/** What a key does, or null. @param {string} code */
export function keyAction(code) {
  if (code in KEY_TO_SQUARE) return { type: 'square', square: KEY_TO_SQUARE[code] };
  if (code in ARROWS) return { type: 'move' };
  if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter') return { type: 'focused' };
  if (code === 'Digit1' || code === 'Numpad1') return { type: 'choice', choice: 'close' };
  if (code === 'Digit2' || code === 'Numpad2') return { type: 'choice', choice: 'extend' };
  if (code === 'Escape' || code === 'KeyP') return { type: 'pause' };
  if (code === 'KeyM') return { type: 'mute' };
  return null;
}

/**
 * @param {HTMLElement} root
 * @param {{ onPress: (square: number, timeStamp: number) => void,
 *   onChoice: (choice: 'close' | 'extend', timeStamp: number) => void,
 *   onPause: () => void, onMute: () => void }} handlers
 * @returns {() => void} detach
 */
export function attachInput(root, { onPress, onChoice, onPause, onMute }) {
  const doc = root.ownerDocument;
  /** Presses whose click may still come, by square. `released` is null while held. */
  const handled = new Map();

  /** @param {any} target @returns {any} */
  const squareOf = (target) => (target && target.closest ? target.closest('[data-square]') : null);
  /** @param {any} el */
  const numberOf = (el) => Number(el.getAttribute('data-square'));

  /** The board, or null when it is not on the screen. */
  function board() {
    const el = root.querySelector('[data-board]');
    return el && !el.closest('[hidden]') ? el : null;
  }

  /** @param {any} area @param {number} square */
  function setTabStop(area, square) {
    for (const el of area.querySelectorAll('[data-square]')) {
      el.setAttribute('tabindex', numberOf(el) === square ? '0' : '-1');
    }
  }

  /** @param {any} area */
  function tabStop(area) {
    const el = area.querySelector('[data-square][tabindex="0"]');
    return el ? numberOf(el) : 0;
  }

  /** @param {KeyboardEvent} event */
  function keydown(event) {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const action = keyAction(event.code);
    if (!action) return;

    if (action.type === 'pause' || action.type === 'mute') {
      event.preventDefault();
      if (event.repeat) return;
      if (action.type === 'pause') onPause();
      else onMute();
      return;
    }

    const area = board();
    if (!area) return;
    const focused = squareOf(event.target);

    if (action.type === 'focused') {
      // Space and Enter belong to other buttons when one of those has the focus.
      if (!focused && event.target !== doc.body && event.target !== doc.documentElement) return;
      event.preventDefault(); // also for a repeat, or the browser sends a click for it
      if (event.repeat) return;
      const square = focused ? numberOf(focused) : tabStop(area);
      handled.set(square, { released: null, key: event.code });
      onPress(square, event.timeStamp);
      return;
    }

    event.preventDefault();
    if (action.type === 'move') {
      const next = moveFocus(focused ? numberOf(focused) : tabStop(area), event.code);
      setTabStop(area, next);
      area.querySelector(`[data-square="${next}"]`).focus();
      return;
    }
    if (event.repeat) return;
    if (action.type === 'square') onPress(action.square, event.timeStamp);
    else if (action.type === 'choice') onChoice(action.choice, event.timeStamp);
  }

  /** @param {KeyboardEvent} event */
  function keyup(event) {
    for (const entry of handled.values()) {
      if (entry.key === event.code && entry.released === null) entry.released = event.timeStamp;
    }
  }

  /** @param {PointerEvent} event */
  function pointerdown(event) {
    if (event.button !== 0) return;
    const el = squareOf(event.target);
    if (!el || !board()) return;
    const square = numberOf(el);
    handled.set(square, { released: null, pointer: event.pointerId });
    onPress(square, event.timeStamp);
  }

  /** @param {PointerEvent} event */
  function pointerend(event) {
    for (const entry of handled.values()) {
      if (entry.pointer === event.pointerId && entry.released === null) entry.released = event.timeStamp;
    }
  }

  /** @param {MouseEvent} event */
  function click(event) {
    const el = squareOf(event.target);
    if (!el || !board()) return;
    const square = numberOf(el);
    const entry = handled.get(square);
    handled.delete(square);
    const belongs = entry
      && (entry.released === null || event.timeStamp - entry.released <= CLICK_AFTER_RELEASE_MS);
    if (!belongs) onPress(square, event.timeStamp); // a screen reader sends only a click
  }

  /** @param {FocusEvent} event */
  function focusin(event) {
    const el = squareOf(event.target);
    const area = board();
    if (el && area) setTabStop(area, numberOf(el));
  }

  /** A long touch must not open a menu over the board. @param {Event} event */
  function contextmenu(event) {
    if (squareOf(event.target)) event.preventDefault();
  }

  /** @type {Array<[any, string, any]>} */
  const listeners = [
    [doc, 'keydown', keydown],
    [doc, 'keyup', keyup],
    [root, 'pointerdown', pointerdown],
    [doc, 'pointerup', pointerend],
    [doc, 'pointercancel', pointerend],
    [root, 'click', click],
    [root, 'focusin', focusin],
    [root, 'contextmenu', contextmenu],
  ];
  for (const [target, type, fn] of listeners) target.addEventListener(type, fn);
  return () => {
    for (const [target, type, fn] of listeners) target.removeEventListener(type, fn);
  };
}
