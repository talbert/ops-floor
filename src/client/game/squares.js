// The twelve squares (DESIGN.md section 2) as data.
// `shapes` draw the pictogram on a 32 px grid, 1 px stroke, no fill.

/**
 * @typedef {{ code: string, name: string, key: string, keyLabel: string, tone: number,
 *   shapes: Array<[string, Record<string, string | number>]> }} Square
 */

/** @type {ReadonlyArray<Square>} */
export const SQUARES = [
  {
    code: 'website', name: 'Website', key: 'KeyQ', keyLabel: 'Q', tone: 587.33,
    shapes: [
      ['rect', { x: 3.5, y: 5.5, width: 25, height: 21 }],
      ['path', { d: 'M3.5 11.5H28.5M6 8.5H8M10 8.5H12M8 18.5H24' }],
    ],
  },
  {
    code: 'email', name: 'Email', key: 'KeyW', keyLabel: 'W', tone: 659.25,
    shapes: [
      ['rect', { x: 3.5, y: 7.5, width: 25, height: 17 }],
      ['path', { d: 'M3.5 7.5L16 18.5L28.5 7.5' }],
    ],
  },
  {
    code: 'payroll', name: 'Payroll', key: 'KeyE', keyLabel: 'E', tone: 783.99,
    shapes: [
      ['rect', { x: 6.5, y: 3.5, width: 19, height: 25 }],
      ['path', { d: 'M9 9.5H15M18 9.5H23M9 13.5H15M18 13.5H23M9 17.5H15M18 17.5H23M17 20.5H24M18 24.5H23' }],
    ],
  },
  {
    code: 'service_desk', name: 'Service Desk', key: 'KeyR', keyLabel: 'R', tone: 880,
    shapes: [
      ['path', { d: 'M6.5 17V14A9.5 9.5 0 0 1 25.5 14V17M25.5 23V24.5L22.5 27.5H18' }],
      ['rect', { x: 4.5, y: 16.5, width: 5, height: 7 }],
      ['rect', { x: 22.5, y: 16.5, width: 5, height: 7 }],
      ['rect', { x: 14.5, y: 25.5, width: 4, height: 3 }],
    ],
  },
  {
    code: 'server', name: 'Web Server', key: 'KeyA', keyLabel: 'A', tone: 329.63,
    shapes: [
      ['rect', { x: 3.5, y: 6.5, width: 25, height: 19 }],
      ['path', { d: 'M3.5 16.5H28.5M7 11.5H18M7 21.5H18M23 11.5H25M23 21.5H25' }],
    ],
  },
  {
    code: 'dns', name: 'DNS', key: 'KeyS', keyLabel: 'S', tone: 392,
    shapes: [
      ['path', { d: 'M16.5 3V6M16.5 12V15M16.5 21V29M12 28.5H21' }],
      ['path', { d: 'M8.5 6.5H23.5L27.5 9.5L23.5 12.5H8.5Z' }],
      ['path', { d: 'M23.5 15.5H8.5L4.5 18.5L8.5 21.5H23.5Z' }],
    ],
  },
  {
    code: 'database', name: 'Database', key: 'KeyD', keyLabel: 'D', tone: 440,
    shapes: [
      ['ellipse', { cx: 16, cy: 7.5, rx: 10.5, ry: 4 }],
      ['path', { d: 'M5.5 7.5V24.5A10.5 4 0 0 0 26.5 24.5V7.5' }],
      ['path', { d: 'M5.5 13.5A10.5 4 0 0 0 26.5 13.5M5.5 19A10.5 4 0 0 0 26.5 19' }],
    ],
  },
  {
    code: 'sign_in', name: 'Sign-in', key: 'KeyF', keyLabel: 'F', tone: 523.25,
    shapes: [
      ['circle', { cx: 9.5, cy: 16.5, r: 6 }],
      ['circle', { cx: 8.5, cy: 16.5, r: 1.5 }],
      ['path', { d: 'M15.5 16.5H28.5V21.5M23.5 16.5V20.5' }],
    ],
  },
  {
    code: 'power', name: 'Power', key: 'KeyZ', keyLabel: 'Z', tone: 196,
    shapes: [
      ['path', { d: 'M11.5 4V10.5M20.5 4V10.5' }],
      ['path', { d: 'M7.5 10.5H24.5V15.5L20.5 20.5H11.5L7.5 15.5Z' }],
      ['path', { d: 'M16.5 20.5V28.5' }],
    ],
  },
  {
    code: 'network', name: 'Network', key: 'KeyX', keyLabel: 'X', tone: 220,
    shapes: [
      ['rect', { x: 12.5, y: 4.5, width: 7, height: 7 }],
      ['rect', { x: 3.5, y: 20.5, width: 7, height: 7 }],
      ['rect', { x: 21.5, y: 20.5, width: 7, height: 7 }],
      ['path', { d: 'M13.5 11.5L8.5 20.5M18.5 11.5L23.5 20.5M10.5 24.5H21.5' }],
    ],
  },
  {
    code: 'storage', name: 'Storage', key: 'KeyC', keyLabel: 'C', tone: 261.63,
    shapes: [
      ['rect', { x: 5.5, y: 4.5, width: 21, height: 23 }],
      ['path', { d: 'M5.5 12.5H26.5M5.5 20.5H26.5M13 8.5H19M13 16.5H19M13 24.5H19' }],
    ],
  },
  {
    code: 'directory', name: 'Directory', key: 'KeyV', keyLabel: 'V', tone: 293.66,
    shapes: [
      ['path', { d: 'M16 8.5C12 5.5 7 5.5 3.5 6.5V25.5C7 24.5 12 24.5 16 27.5C20 24.5 25 24.5 28.5 25.5V6.5C25 5.5 20 5.5 16 8.5V27.5' }],
      ['path', { d: 'M21.5 6V14.5L23.5 12.5L25.5 14.5V6' }],
    ],
  },
];

/** `event.code` to square number. */
export const KEY_TO_SQUARE = Object.fromEntries(SQUARES.map((s, i) => [s.key, i]));

export const COLUMNS = 4;
