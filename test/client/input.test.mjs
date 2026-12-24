import test from 'node:test';
import assert from 'node:assert/strict';
import { attachInput, keyAction, moveFocus } from '../../src/client/game/input.js';
import { createPage } from './harness/fake-dom.mjs';

function setUp() {
  const { document, root } = createPage();
  const board = document.createElement('div');
  board.setAttribute('data-board', '');
  const squares = Array.from({ length: 12 }, (_, i) => {
    const el = document.createElement('button');
    el.setAttribute('data-square', i);
    el.setAttribute('tabindex', i === 0 ? 0 : -1);
    board.append(el);
    return el;
  });
  const other = document.createElement('button');
  root.append(board, other);
  const log = [];
  const detach = attachInput(root, {
    onPress: (square) => log.push(square),
    onChoice: (choice) => log.push(choice),
    onPause: () => log.push('pause'),
    onMute: () => log.push('mute'),
  });
  return { document, board, squares, other, log, detach };
}

test('key map by position', () => {
  const codes = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyZ', 'KeyX', 'KeyC', 'KeyV'];
  codes.forEach((code, square) => assert.deepEqual(keyAction(code), { type: 'square', square }));
  for (const code of ['Digit1', 'Numpad1']) assert.equal(keyAction(code).choice, 'close');
  for (const code of ['Digit2', 'Numpad2']) assert.equal(keyAction(code).choice, 'extend');
  assert.equal(keyAction('KeyG'), null);
  assert.equal(keyAction('Tab'), null);
});

test('arrows stop at the edge', () => {
  assert.equal(moveFocus(0, 'ArrowLeft'), 0);
  assert.equal(moveFocus(3, 'ArrowRight'), 3);
  assert.equal(moveFocus(3, 'ArrowDown'), 7);
  assert.equal(moveFocus(11, 'ArrowDown'), 11);
  assert.equal(moveFocus(4, 'ArrowUp'), 0);
});

test('keys: repeat, modifiers and unused keys do nothing', () => {
  const { squares, log } = setUp();
  assert.equal(squares[0].fire('keydown', { code: 'KeyS' }).defaultPrevented, true);
  squares[0].fire('keydown', { code: 'KeyS', repeat: true });
  assert.equal(squares[0].fire('keydown', { code: 'KeyS', metaKey: true }).defaultPrevented, false);
  squares[0].fire('keydown', { code: 'KeyS', ctrlKey: true });
  assert.equal(squares[0].fire('keydown', { code: 'Tab' }).defaultPrevented, false);
  squares[0].fire('keydown', { code: 'Digit2' });
  squares[0].fire('keydown', { code: 'KeyP' });
  squares[0].fire('keydown', { code: 'KeyM' });
  assert.deepEqual(log, [5, 'extend', 'pause', 'mute']);
});

test('arrows move the one tab stop, Space presses it', () => {
  const { document, squares, log } = setUp();
  document.body.fire('keydown', { code: 'ArrowRight' });
  assert.equal(document.activeElement, squares[1]);
  squares[1].fire('keydown', { code: 'ArrowDown' });
  assert.equal(document.activeElement, squares[5]);
  assert.deepEqual(squares.filter((s) => s.getAttribute('tabindex') === '0'), [squares[5]]);
  squares[5].fire('keydown', { code: 'Space' });
  assert.deepEqual(log, [5]);
});

test('no double press from a key and its click', () => {
  const { squares, log } = setUp();
  squares[2].fire('keydown', { code: 'Space', timeStamp: 10 });
  squares[2].fire('keyup', { code: 'Space', timeStamp: 60 });
  squares[2].fire('click', { timeStamp: 60 });
  assert.deepEqual(log, [2]);
  // A held Enter: the repeat is stopped, or the browser would click.
  squares[2].fire('keydown', { code: 'Enter', timeStamp: 900 });
  assert.equal(squares[2].fire('keydown', { code: 'Enter', timeStamp: 950, repeat: true }).defaultPrevented, true);
  assert.deepEqual(log, [2, 2]);
});

test('no double press from a pointer and its click, also with two fingers', () => {
  const { squares, log } = setUp();
  squares[3].fire('pointerdown', { pointerId: 1, timeStamp: 0 });
  squares[7].fire('pointerdown', { pointerId: 2, timeStamp: 5 });
  squares[3].fire('pointerup', { pointerId: 1, timeStamp: 80 });
  squares[3].fire('click', { timeStamp: 81 });
  squares[7].fire('pointerup', { pointerId: 2, timeStamp: 90 });
  assert.deepEqual(log, [3, 7]);
  squares[3].fire('pointerdown', { button: 2, timeStamp: 100 });
  assert.deepEqual(log, [3, 7], 'the second mouse button does not press');
});

test('a click alone presses once, also after an old press', () => {
  const { squares, log } = setUp();
  squares[4].fire('click', { timeStamp: 10 });
  squares[4].fire('pointerdown', { timeStamp: 100 });
  squares[4].fire('pointerup', { timeStamp: 150 }); // the finger left the square: no click
  squares[4].fire('click', { timeStamp: 2000 });
  assert.deepEqual(log, [4, 4, 4]);
});

test('with the board hidden only pause and sound work', () => {
  const { board, squares, log, detach } = setUp();
  board.hidden = true;
  assert.equal(squares[0].fire('keydown', { code: 'KeyQ' }).defaultPrevented, false);
  squares[0].fire('pointerdown');
  squares[0].fire('click');
  squares[0].fire('keydown', { code: 'Escape' });
  assert.deepEqual(log, ['pause']);
  detach();
  squares[0].fire('keydown', { code: 'Escape' });
  assert.deepEqual(log, ['pause']);
});

test('Space on another button is left to the browser', () => {
  const { other, log } = setUp();
  assert.equal(other.fire('keydown', { code: 'Space' }).defaultPrevented, false);
  assert.deepEqual(log, []);
});
