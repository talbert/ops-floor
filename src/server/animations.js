// The four celebration pictures, as Lottie JSON (the shape of bodymovin 5.5). Pure: no page, no clock, no chance.
// The part "Animation" of the platform plays them once. Only shape layers: no pictures, fonts, expressions or other files.
// A file may be read on a light and on a dark page, so each main form has a bright ground and a dark outline.

const SIDE = 200; // the drawing is a square. All lengths below count in this square
const RATE = 60; // frames in a second

/** The four grounds of the board columns, and dark lines of the same families. */
const BLUE = '#5EABDF';
const GREEN = '#7EB165';
const GOLD = '#FEBE60';
const VIOLET = '#AC98F6';
const NAVY = '#003F6A';
const BROWN = '#844F00';
const PLUM = '#40307D';
const AMBER = '#F29A1F';
const WHITE = '#FFFFFF';
const CREAM = '#FFE5BF';
const COLUMNS = [BLUE, GREEN, GOLD, VIOLET];

// ---- values ----

const round = (n) => Math.round(n * 100) / 100 + 0; // + 0 turns -0 into 0
const tidy = (value) => (Array.isArray(value) ? value.map(tidy) : typeof value === 'number' ? round(value) : value);

/** From one key frame to the next: [x1, y1, x2, y2], as in cubic-bezier() of css. */
const EASE = {
    line: [0.33, 0.33, 0.67, 0.67],
    out: [0.16, 0.8, 0.4, 1], // quick, then slow
    in: [0.55, 0, 0.9, 0.5], // slow, then quick
    both: [0.45, 0, 0.55, 1],
    back: [0.34, 1.56, 0.64, 1], // goes a little too far and comes back
    up: [0.33, 0.67, 0.67, 1], // a thing that flies up ...
    down: [0.33, 0, 0.67, 0.33], // ... and falls
};

const still = (value) => ({ a: 0, k: tidy(value) });
/**
 * A value that moves: [frame, value, ease to the next one], ... An ease is one name, or one name for each axis.
 * Never split a position into x and y inside a group: the player stops there, and says nothing.
 */
function moves(...frames) {
    return {
        a: 1,
        k: frames.map(([t, given, ease = 'both'], i) => {
            const s = tidy([given].flat());
            if (i === frames.length - 1) return { t, s };
            const curves = [ease].flat().map((name) => EASE[name]);
            const pick = (at) => curves.map((curve) => curve[at]);
            return { t, s, o: { x: pick(0), y: pick(1) }, i: { x: pick(2), y: pick(3) } };
        }),
    };
}
/** A plain value stands still. A value from moves() stays as it is. */
const value = (given, first) => (given === undefined ? still(first) : given !== null && given.k !== undefined ? given : still(given));

const colorOf = (hex) => [1, 3, 5].map((at) => Math.round((parseInt(hex.slice(at, at + 2), 16) / 255) * 1000) / 1000).concat(1);

// ---- shapes ----

const fill = (hex, o) => ({ ty: 'fl', c: { a: 0, k: colorOf(hex) }, o: value(o, 100), r: 1 });
const stroke = (hex, width, o) => ({ ty: 'st', c: { a: 0, k: colorOf(hex) }, o: value(o, 100), w: value(width, 1), lc: 2, lj: 2 });
const rect = (x, y, w, h, r = 0) => ({ ty: 'rc', d: 1, p: still([x + w / 2, y + h / 2]), s: still([w, h]), r: still(r) });
const circle = (x, y, r) => ({ ty: 'el', d: 1, p: still([x, y]), s: still([2 * r, 2 * r]) });
const star = (x, y, points, outer, inner, soft = 0) => ({ ty: 'sr', sy: 1, d: 1, pt: still(points), p: still([x, y]), r: still(0),
    or: still(outer), os: still(soft), ir: still(inner), is: still(soft) });
/** Points as [x, y], or [x, y, in x, in y, out x, out y] with the handles counted from the point. */
const outline = (points, closed = true) => ({
    c: closed,
    v: points.map((p) => tidy([p[0], p[1]])),
    i: points.map((p) => tidy([p[2] || 0, p[3] || 0])),
    o: points.map((p) => tidy([p[4] || 0, p[5] || 0])),
});
const path = (points, closed) => ({ ty: 'sh', ks: { a: 0, k: outline(points, closed) } });
const trim = (from, to) => ({ ty: 'tm', s: value(from, 0), e: value(to, 100), o: still(0), m: 1 });

/** Where a layer or a group stands: at, about (its own turning point), size in percent, turn in degrees, seen in percent. */
const place = ({ at, about, size, turn, seen } = {}) => ({ o: value(seen, 100), r: value(turn, 0),
    p: value(at, [0, 0]), a: value(about, [0, 0]), s: value(size, [100, 100]) });
/** Shapes that share a paint. What stands first lies on top. */
const group = (shapes, where) => ({ ty: 'gr', it: [...shapes, { ty: 'tr', ...place(where) }] });
const layer = (nm, shapes, where) => ({ nm, shapes, ks: place(where) });

/** The first layer lies on top. */
function movie(nm, frames, layers) {
    return {
        v: '5.5.7', fr: RATE, ip: 0, op: frames, w: SIDE, h: SIDE, nm, ddd: 0, assets: [],
        layers: layers.map((one, i) => ({ ddd: 0, ind: i + 1, ty: 4, nm: one.nm, sr: 1, ks: one.ks, ao: 0, shapes: one.shapes, ip: 0, op: frames, st: 0, bm: 0 })),
        markers: [],
    };
}

// ---- things that more than one picture uses ----

const polar = (angle, r) => [Math.cos((angle * Math.PI) / 180) * r, Math.sin((angle * Math.PI) / 180) * r];

/**
 * Paper bits, small copies of the board squares. They fly out of one point, turn, fall and go.
 * The sizes, speeds and turns come from the place in the list, so each run looks the same.
 */
function paper({ from: [x, y], start, end, count, first, spread, reach, fall, drift = 0.35 }) {
    return layer('paper', Array.from({ length: count }, (_, i) => {
        const angle = first + (spread * i) / (count - 1) + (i % 3) * 5 - 5;
        const [dx, dy] = polar(angle, reach * [1, 0.72, 0.9, 0.6][i % 4]);
        const go = start + (i % 3);
        const top = go + 20 + (i % 4) * 2;
        const long = i % 2 === 0;
        return group([rect(long ? -5 : -4, long ? -3 : -4, long ? 10 : 8, long ? 6 : 8), fill(COLUMNS[(i + Math.floor(i / 4)) % 4])], {
            // Sideways at one speed, up and down as a thing that is thrown.
            at: moves([go, [x, y], ['line', 'up']], [top, [x + dx, y + dy], ['line', 'down']], [end, [x + dx * (1 + drift), y + dy + fall]]),
            turn: moves([go, i * 40, 'line'], [end, i * 40 + (i % 2 ? -260 : 300)]),
            seen: moves([go, 0, 'line'], [go + 1, 100, 'line'], [end - 14, 100, 'line'], [end, 0]),
        });
    }));
}

/** Lines that shoot away from a point and end. */
function rays({ at, start, count, from, to, colors, width = 5 }) {
    return layer('rays', Array.from({ length: count }, (_, i) => {
        const angle = (360 * i) / count - 90;
        const far = i % 2 ? to - 8 : to;
        return group([path([polar(angle, from), polar(angle, far)], false),
            trim(moves([start + 6, 0, 'out'], [start + 24, 100]), moves([start, 0, 'out'], [start + 16, 100])),
            stroke(colors[i % colors.length], width)]);
    }), { at, seen: moves([start - 1, 0, 'line'], [start, 100, 'line'], [start + 22, 100, 'line'], [start + 25, 0]) });
}

/** A small star with four points that opens and stays. */
const spark = (x, y, r, start, color) => group([star(0, 0, 4, r, r * 0.36), fill(color)],
    { at: [x, y], size: moves([start, [0, 0], 'back'], [start + 14, [100, 100]]), turn: moves([start, -45, 'out'], [start + 18, 0]) });

// ---- the pictures ----

/** A new grade: a seal comes down like a stamp, and three stripes of rank climb on it. */
function grade() {
    const hit = 11;
    const at = [100, 92];
    const stamped = moves([0, [165, 165], 'in'], [hit, [90, 90], 'out'], [hit + 7, [107, 107], 'both'], [hit + 14, [100, 100]]);
    const seen = moves([0, 0, 'line'], [5, 100]);
    const stripe = (i) => {
        const go = hit + 10 + i * 7;
        const y = 21 - i * 17;
        return group([path([[-23, y], [0, y - 15], [23, y], [23, y + 10], [0, y - 5], [-23, y + 10]]), fill([GOLD, GOLD, WHITE][i])],
            { at: moves([go, [0, 16], 'back'], [go + 13, [0, 0]]), seen: moves([go, 0, 'line'], [go + 4, 100]) });
    };
    const tail = (side) => group([path([[side * 6, 30], [side * 34, 22], [side * 46, 82], [side * 30, 76], [side * 20, 90]]),
        stroke(PLUM, 4), fill(VIOLET)], { turn: moves([hit + 2, side * -26, 'back'], [hit + 20, 0]) });
    return movie('grade', 108, [
        layer('sparks', [spark(149, 47, 12, 48, GOLD), spark(48, 122, 8, 56, GOLD)]),
        layer('stripes', [2, 1, 0].map(stripe), { at }),
        layer('seal', [
            group([circle(0, 0, 41), stroke(WHITE, 3), fill(NAVY)]),
            group([star(0, 0, 16, 59, 52, 30), stroke(NAVY, 4), fill(BLUE)]),
        ], { at, size: stamped, turn: moves([0, -16, 'in'], [hit, 0]), seen }),
        layer('ribbon', [tail(-1), tail(1)], { at, size: stamped, seen: moves([hit - 1, 0, 'line'], [hit + 1, 100]) }),
        paper({ from: at, start: hit, end: 102, count: 18, first: -200, spread: 220, reach: 84, fall: 92, drift: 0.15 }),
        rays({ at, start: hit, count: 16, from: 60, to: 88, colors: [AMBER, BLUE] }),
    ]);
}

/** A new best score: a cup jumps up, gets a star, and throws paper out of its bowl. */
function best() {
    const pop = 24;
    const cup = {
        at: moves([0, [100, 344], 'out'], [13, [100, 154], 'both'], [20, [100, 168], 'both'], [26, [100, 165]]),
        size: moves([0, [80, 124], 'both'], [13, [94, 108], 'both'], [20, [110, 88], 'both'], [28, [97, 104], 'both'], [35, [100, 100]]),
        turn: moves([pop + 4, 0, 'both'], [pop + 11, -5, 'both'], [pop + 19, 4, 'both'], [pop + 27, 0]),
    };
    const handle = (side) => path([[side * 34, -92, 0, 0, side * 30, -4], [side * 26, -50, side * 34, -4]], false);
    const beam = (i) => {
        const angle = i * 30 - 90;
        const go = pop + (i % 3) * 2;
        return group([path([polar(angle, 20), polar(angle - 6, 94), polar(angle + 6, 94)]), fill(GOLD, i % 2 ? 40 : 70)],
            { size: moves([go, [0, 0], 'back'], [go + 20, i % 2 ? [84, 84] : [98, 98]]) });
    };
    return movie('best', 120, [
        layer('sparks', [spark(34, 46, 13, 46, AMBER), spark(168, 38, 10, 54, VIOLET), spark(170, 118, 8, 62, BLUE)]),
        layer('star', [group([star(0, 0, 5, 19, 8.5), stroke(BROWN, 3), fill(WHITE)])], { at: [100, 94],
            size: moves([pop - 2, [0, 0], 'back'], [pop + 14, [100, 100]]), turn: moves([pop - 2, -144, 'out'], [pop + 16, 0]) }),
        layer('cup', [
            // a light stripe on the left of the bowl
            group([path([[-26, -96], [-24, -70, 0, 0, 2, 12], [-15, -51]], false), stroke(CREAM, 5)]),
            group([rect(-40, -112, 80, 11), stroke(BROWN, 4), fill(GOLD)]),
            group([path([[-35, -101], [35, -101], [33, -70, 0, 0, -2, 26], [7, -34], [7, -20], [-7, -20], [-7, -34], [-33, -70, 2, 26]]), stroke(BROWN, 4), fill(GOLD)]),
            group([rect(-20, -22, 40, 9), stroke(BROWN, 4), fill(GOLD)]),
            group([rect(-31, -13, 62, 15), stroke(NAVY, 4), fill(BLUE)]),
            group([handle(-1), handle(1), stroke(GOLD, 6)]),
            group([handle(-1), handle(1), stroke(BROWN, 14)]),
        ], cup),
        paper({ from: [100, 62], start: pop - 2, end: 112, count: 18, first: -168, spread: 156, reach: 58, fall: 122, drift: 0.75 }),
        layer('beams', Array.from({ length: 12 }, (_, i) => beam(i)), { at: [100, 96], turn: moves([pop, -14, 'out'], [118, 0]) }),
    ]);
}

/** The night shift is over: the sun comes up behind the racks, and their lights go green one after the other. */
function shiftDone() {
    const FRAMES = 130;
    const rack = (i) => {
        const x = 25 + i * 38;
        const nod = 58 + i * 6;
        const rows = [124, 139, 154, 169];
        const lamp = (y, row) => {
            const go = 30 + i * 9 + row * 4;
            return group([circle(x + 27, y, 3.6), fill('#7BE04A')], { seen: moves([go, 0, 'line'], [go + 3, 100]) });
        };
        return group([
            ...rows.map(lamp),
            group([...rows.map((y) => circle(x + 27, y, 3.6)), fill(AMBER)]),
            group([...rows.map((y) => rect(x + 6, y - 2, 13, 4)), fill(BLUE)]),
            group([...rows.map((y) => rect(x + 3, y - 5.5, 30, 11)), fill('#12283C')]),
            group([rect(x, 114, 36, 62), stroke('#0A1826', 3), fill('#38526B')]),
        ], { at: moves([nod, [0, 0], 'out'], [nod + 7, [0, -7], 'in'], [nod + 14, [0, 0]]) });
    };
    const rise = moves([12, [100, 150], 'out'], [66, [100, 73], 'both'], [80, [100, 76]]);
    const smile = 70;
    const cloud = (x, y, start, side) => group([circle(-13, 0, 8), circle(0, -5, 11), circle(14, 0, 8), rect(-14, -1, 29, 9, 4), fill(WHITE)],
        { at: moves([start, [x + side * 10, y], 'out'], [FRAMES - 4, [x, y]]), seen: moves([start, 0, 'line'], [start + 20, 100]) });
    const dots = [[38, 44], [66, 30], [92, 52], [124, 34], [158, 56], [150, 28], [48, 80]];
    return movie('shift_done', FRAMES, [
        layer('frame', [group([rect(12, 12, 176, 176), stroke(NAVY, 5)])]),
        layer('floor', [group([rect(14, 176, 172, 10), fill('#0A1826')])]),
        layer('racks', [0, 1, 2, 3].map(rack)),
        layer('clouds', [cloud(46, 90, 62, -1), cloud(152, 66, 68, 1)]),
        layer('sun', [
            group([path([[-9, 5, 0, 0, 3, 8], [9, 5, -3, 8]], false), trim(0, moves([smile, 0, 'out'], [smile + 14, 100])), stroke(BROWN, 3.5)],
                { seen: moves([smile - 1, 0, 'line'], [smile, 100]) }),
            group([circle(-10, -4, 3), circle(10, -4, 3), fill(BROWN)]),
            group([circle(0, 0, 27), stroke(AMBER, 4), fill('#FFD257')]),
            ...Array.from({ length: 12 }, (_, i) => group([path([polar(i * 30, 35), polar(i * 30, i % 2 ? 43 : 49)], false),
                trim(0, moves([50 + i, 0, 'out'], [64 + i, 100])), stroke('#FFD257', 5)], { seen: moves([49 + i, 0, 'line'], [50 + i, 100]) })),
        ], { at: rise, turn: moves([50, -30, 'out'], [FRAMES - 4, 0]) }),
        layer('night', [
            ...dots.map(([x, y], i) => group([star(0, 0, 4, 5, 1.8), fill(CREAM)], { at: [x, y], seen: moves([14 + i * 3, 100, 'line'], [30 + i * 3, 0]) })),
            group([rect(14, 14, 172, 164), fill('#16264A')], { seen: moves([14, 100, 'both'], [62, 0]) }),
        ]),
        layer('dawn', [group([rect(14, 14, 172, 164), fill('#FBB9A6')], { seen: moves([44, 100, 'both'], [92, 0]) })]),
        layer('day', [group([rect(14, 14, 172, 164), fill('#A9D8F2')])]),
    ]);
}

/** The shift of the day is done: the old leaf of the calendar turns over the top, and the new one gets a tick. */
function daily() {
    const turn = 12;
    const over = 34; // the old leaf stands on its edge
    const tick = 44;
    /** The board in small: four columns of three squares. */
    const squares = () => [0, 1, 2, 3].map((column) => [0, 1, 2].map((row) => rect(49 + column * 27, 86 + row * 27, 21, 21)));
    const leaf = (bottom, bow, wide) => outline([[36, 70], [164, 70], [164 + wide, bottom, 0, 0, -40, bow], [36 - wide, bottom, 40, bow]]);
    const bend = (...frames) => ({ ty: 'sh', ks: moves(...frames) });
    const small = 88;
    const sized = (...frames) => moves(...frames.map(([t, [w, h], ease]) => [t, [(w * small) / 100, (h * small) / 100], ease]));
    const base = [100, 180];
    const where = { at: base, about: base,
        size: sized([0, [70, 70], 'back'], [turn, [100, 100], 'line'], [tick + 8, [100, 100], 'out'], [tick + 14, [107, 94], 'both'], [tick + 24, [100, 100]]) };
    const check = () => path([[66, 118], [92, 144], [146, 86]], false);
    const drawn = () => trim(0, moves([tick, 0, 'both'], [tick + 16, 100]));
    return movie('daily', 102, [
        layer('tick', [group([check(), drawn(), stroke('#3E8E1B', 14)]), group([check(), drawn(), stroke(WHITE, 26)])],
            { at: base, about: base, seen: moves([tick - 1, 0, 'line'], [tick, 100]),
                size: sized([tick + 12, [100, 100], 'out'], [tick + 18, [108, 108], 'both'], [tick + 28, [100, 100]]) }),
        layer('rings', [66, 134].map((x) => group([rect(x - 5, 28, 10, 26, 5), stroke(PLUM, 4), fill(WHITE)])), where),
        layer('bar', [group([rect(32, 40, 136, 32), stroke(PLUM, 5), fill(VIOLET)])], where),
        layer('old leaf', [
            // The board of yesterday, gray, gets flat together with its leaf.
            group([...squares().flat(), fill('#C6C3D1')], { at: [100, 70], about: [100, 70],
                size: moves([turn, [100, 100], 'in'], [turn + 12, [106, 60], 'line'], [over, [112, 2]]) }),
            group([bend([turn, leaf(172, 0, 0), 'in'], [turn + 12, leaf(130, 14, 9), 'line'], [over, leaf(71, 4, 14)]), stroke(PLUM, 4), fill(WHITE)]),
        ], { ...where, seen: moves([over - 1, 100, 'line'], [over, 0]) }),
        layer('new leaf', [...squares().map((column, i) => group([...column, fill(COLUMNS[i])])),
            group([rect(36, 70, 128, 102), stroke(PLUM, 5), fill(WHITE)])], where),
        layer('back of the leaf', [group([bend([over, leaf(69, 0, 14), 'out'], [over + 9, leaf(10, -12, 8), 'in'], [over + 20, leaf(72, 0, 0)]),
            stroke(PLUM, 4), fill('#D9D2F4')])], { ...where, seen: moves([over - 1, 0, 'line'], [over, 100, 'line'], [over + 19, 100, 'line'], [over + 20, 0]) }),
        paper({ from: [100, 110], start: tick + 12, end: 99, count: 16, first: -190, spread: 200, reach: 92, fall: 66, drift: 0.12 }),
        rays({ at: [100, 112], start: tick + 12, count: 16, from: 74, to: 96, colors: [GREEN, AMBER] }),
    ]);
}

const PICTURES = { grade, best, shift_done: shiftDone, daily };

/** The names that the route answers to. */
export const ANIMATION_NAMES = Object.keys(PICTURES);
/** Stands in the address of a file. Raise it when a drawing changes, or a browser shows the old one for a day. */
export const ANIMATION_VERSION = 1;

/** The Lottie JSON of one picture, or null for a name that is not in the list. */
export function animationOf(name) {
    return ANIMATION_NAMES.includes(name) ? PICTURES[name]() : null;
}

/**
 * What the route sends. The part "Animation" takes { animation, theme }: `theme` holds css rules for the drawing.
 * A page script cannot see the browser setting for less motion, and the part would play at half speed. So the file hides itself.
 */
export function animationFile(name) {
    const animation = animationOf(name);
    return animation && { animation, theme: [{ selector: '@media (prefers-reduced-motion: reduce)', rules: ['svg { display: none }'] }] };
}
