// Draws the frame of any moment: await seek(ms). No clock runs here. The css animations of the game are held and set to their time.
const { BEAT, PLAN, segments, scores, floor, words } = window.TAKE;
const $ = (id) => document.getElementById(id);
const beat = (t) => t / BEAT;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, k) => a + (b - a) * k;
const out = (k) => 1 - (1 - clamp(k)) ** 3; // fast, then slow
const inOut = (k) => { const x = clamp(k); return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; };
const COLORS = ['#5eabdf', '#7eb165', '#febe60', '#ac98f6'];
/** Hard copies of the letters behind them, one for each color. No blur. */
const layers = (step, colors = COLORS) => colors.map((c, i) => Array.from({ length: step }, (_, n) => `${i * step + n + 1}px ${i * step + n + 1}px 0 ${c}`).join(', ')).join(', ');

// ---- a text of the game: a paragraph in a shadow root of its own, as the text part of the platform has it ----

class Part {
    constructor(host) {
        this.root = host.attachShadow({ mode: 'open' });
        this.root.innerHTML = '<style>:host { display: block; }</style><style></style><div id="own"><p></p></div>';
        [, this.style] = this.root.querySelectorAll('style');
        this.p = this.root.querySelector('p');
        this.div = this.root.querySelector('div');
        this.css = null;
        this.moves = [];
    }

    /** `since(name)`: the time of the video at which the animation of this name began. */
    show(css, text, t, since, hover = false) {
        if (css !== this.css) {
            this.css = css;
            // The platform puts its own prefix before the first selector only, which makes the first rule the strongest one.
            this.style.textContent = `#own ${css}`.replaceAll('div:hover', 'div.hover').replaceAll('div:active', 'div.active').replace(/ transition: [^;]*;/g, '');
            this.div.style.animation = 'none';
            void this.div.offsetWidth;
            this.div.style.animation = '';
            this.moves = this.root.getAnimations().map((move) => { move.pause(); return move; });
        }
        if (this.p.textContent !== text) this.p.textContent = text;
        this.div.classList.toggle('hover', hover);
        for (const move of this.moves) move.currentTime = Math.max(0, t - since(move.animationName));
    }
}

const make = (parent, className) => parent.appendChild(Object.assign(document.createElement('div'), { className }));
const cards = floor.idle.map(() => make($('grid'), 'card'));
const squares = cards.map((card) => new Part(card));
const over = new Part(make($('grid'), 'over'));
const [time, lives, combo, banner] = ['time', 'lives', 'combo', 'bannerplace'].map((id) => new Part($(id)));
time.show('p { display: none; }', '', 0, () => 0); // before its first use too, or its empty paragraph moves the board
const picks = [...document.querySelectorAll('.pick')].map((card) => new Part(card));

// ---- the camera ----

const GAP = 8;
const BOARD = { width: 1100, height: 3 * 132 + 2 * GAP + 20 + 22 };
const SCALE = 1.6;
const LEFT = (1920 - BOARD.width * SCALE) / 2;
const TOP = 138;
const FOCUS = TOP + (BOARD.height * SCALE) / 2;
/** The middle of a square on the flat board, in px of the picture. */
const middle = (square) => {
    const wide = (1080 - 3 * GAP) / 4;
    return [LEFT + SCALE * (10 + (square % 4) * (wide + GAP) + wide * 0.56), TOP + SCALE * (10 + 22 + Math.floor(square / 4) * 140 + 70)];
};
/** `tilt` 1 is the floor under the title, 0 is the board in front of the player. */
function camera(tilt, { x = 0, y = 0, zoom = 1, turn = 0 } = {}) {
    const middleX = (BOARD.width * SCALE) / 2;
    const middleY = (BOARD.height * SCALE) / 2;
    $('board').style.transform = `translate3d(${LEFT + x}px, ${mix(TOP, 330, tilt) + y}px, ${mix(0, -170, tilt)}px) translate(${middleX}px, ${middleY}px) rotateX(${58 * tilt}deg) rotateZ(${turn}deg)`
        + ` scale(${zoom * mix(1, 1.02, tilt)}) translate(${-middleX}px, ${-middleY}px) scale(${SCALE})`;
}

// ---- the hand: 1 is the line, 2 the paper ----

const HAND = [
    '......11..............', '.....1221.............', '.....1221.............', '.....1221.............', '.....1221.............', '.....1221.............',
    '.....1221111..........', '.....1221221111.......', '.....12212212211......', '.111.122122122121.....', '.1221122122122121.....', '.1222122222222221.....',
    '..122122222222221.....', '..122222222222221.....', '...12222222222221.....', '...12222222222221.....', '....1222222222221.....', '....122222222221......',
    '.....12222222221......', '.....12222222221......', '.....11111111111......', '.....14444444441......', '.....14444444441......', '.....11111111111......'];
$('hand').innerHTML = HAND.flatMap((line, y) => [...line].map((c, x) => (c === '.' ? '' : `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${{ 1: '#0b0b0a', 2: '#f6f4ee', 4: '#5eabdf' }[c]}"/>`))).join('');

const PICK = [[640, 850], [1560, 850]]; // the two cards of the choice
/** Where the hand goes and when: [time, x, y, 'press' or '']. */
const stops = segments.map((part) => part.moves.map((m) => [m.t, ...(m.do === 'press' ? middle(m.value) : PICK[m.value === 'extend' ? 1 : 0])]));
{ // In the later rounds the hand goes on from cut to cut: it comes in during the last step, and it starts from the square before.
    const [watch, four, five] = ['a new step', 'four presses', 'five presses'].map((name) => segments.findIndex((part) => part.name === name));
    const mine = (i) => stops[i].filter(([at]) => at >= segments[i].start);
    stops[four] = mine(four);
    stops[watch] = [[segments[watch].end - 60, ...stops[four][0].slice(1)]];
    stops[four].unshift([segments[four].start - 300, ...stops[four][0].slice(1)]);
    stops[five] = [[segments[five].start - 300, ...stops[four].at(-1).slice(1)], ...mine(five)];
}

function hand(part, t, { zoom = 1, y = 0 }) {
    const own = stops[segments.indexOf(part)];
    const next = own.findIndex(([at]) => at > t);
    const at = next < 0 ? own.at(-1) : own[next];
    if (next === 0 && t < at[0] - 520) return null;
    const before = next === 0 ? [at[0] - 1200, 1500, 1140] : next < 0 ? at : own[next - 1];
    // It waits on the last square, then goes in a short time.
    const travel = Math.min(at[0] - before[0], 420);
    const k = inOut((t - (at[0] - travel)) / Math.max(1, travel - 40));
    // The hand stays on its square when the camera moves. The cards of the choice do not move with the camera.
    const seen = ([, px, py]) => (py === PICK[0][1] || py > 1080 ? [px, py] : [960 + (px - 960) * zoom, FOCUS + (py - FOCUS) * zoom + y]);
    const [from, to] = [seen(before), seen(at)];
    const near = part.name === 'a new step' ? 1 : Math.min(...own.map(([when]) => (t >= when - 50 && t < when + 90 ? Math.abs(t - when) / 90 : 1)));
    return { x: mix(from[0], to[0], k), y: mix(from[1], to[1], k) - 26 * Math.sin(Math.PI * k), press: 1 - near };
}

// ---- the words of the arcade ----

const { runbook: R, live: L, jump: J, scores: S, end: E } = PLAN;
const CAPTIONS = [ // [from, to, words, color, size, top], in beats
    [R + 0.3, R + 5.9, 'WATCH THE STEPS.', 0], [R + 5.9, R + 9.55, 'REPEAT THEM.', 1], [R + 9.6, R + 13.5, 'KEEP THE POINTS, OR ADD A STEP?', 2, 104, 958],
    [R + 13.5, R + 19.4, 'ONE MORE STEP.', 3], [R + 19.45, R + 24, 'AND ONE MORE.', 3],
    [L + 0.9, L + 5.5, 'PRESS IT BEFORE TIME RUNS OUT.', 0, 108, 914], [L + 5.5, L + 11.6, 'NEVER PRESS HOLD.', 2],
    [J + 1.7, J + 5.4, 'IT IS ALWAYS DNS.', 0], [J + 5.4, J + 11, 'KEEP THE STREAK.', 1], [J + 11.1, J + 14.8, 'TOO CLOSE.', 2],
    [S + 4.2, S + 8, 'CAN YOU BEAT THE CPU?', 2, 112, 944],
];

function caption(b) {
    const now = CAPTIONS.find(([from, to]) => b >= from && b < to);
    const box = $('caption');
    box.style.display = now ? '' : 'none';
    if (!now) return;
    const [from, to, text, color, size = 132, top = 902] = now;
    const k = out((b - from) / 0.5);
    const away = inOut((b - to + 0.3) / 0.3);
    box.textContent = text;
    box.style.cssText = `top: ${top}px; font-size: ${size}px; text-shadow: ${layers(size > 100 ? 7 : 5, [COLORS[color]])};`
        + ` transform: translateX(${mix(-220, 0, k)}px) translateY(${200 * away}px); opacity: ${clamp((b - from) / 0.2)};`;
}

// ---- one moment of the game ----


/** The time at which a value of the views last changed, for the jump of the score. */
function changed(views, at, read) {
    let i = at;
    while (i > 0 && read(views[i - 1]) === read(views[at])) i -= 1;
    return i > 0 ? views[i].t : -1e9;
}

function game(part, t, move) {
    const { views } = part;
    let at = 0;
    while (at + 1 < views.length && views[at + 1].t <= t + 0.01) at += 1;
    const view = views[at];
    /** An animation goes on while each view keeps its name. */
    const since = (css) => (name) => {
        let i = at;
        while (i > 0 && css(views[i - 1]).includes(name)) i -= 1;
        return views[i].t;
    };
    const finger = hand(part, t, move);
    const on = finger && squares.findIndex((_, i) => { const [x, y] = middle(i); return Math.abs(finger.x - x) < 215 && Math.abs(finger.y - y) < 106; });
    view.squares.forEach(({ css, text }, i) => squares[i].show(css, text, t, since((v) => v.squares[i].css), on === i));
    over.show(view.frame.css, view.frame.text, t, since((v) => v.frame.css));
    lives.show(view.lives.css, view.lives.text, t, since((v) => v.lives.css));
    banner.show(view.banner.css, view.banner.text, t, since((v) => v.banner.css));
    const runbook = part.mode === 'runbook';
    $('time').style.visibility = runbook ? '' : 'hidden';
    $('combo').style.display = runbook ? 'none' : '';
    $('steps').style.display = runbook ? '' : 'none';
    // A part that goes away loses its held animations, so it starts again when it comes back.
    if (runbook) combo.css = null;
    if (runbook) time.show(view.time, '\u00a0', t, since((v) => v.time));
    else combo.show(view.combo.css, view.combo.text, t, since((v) => v.combo.css));

    const open = view.choice.open && part.name !== 'five presses'; // the panel comes before the cards could be read
    $('choice').style.display = open ? '' : 'none';
    if (!open) picks.forEach((pick) => { pick.css = null; });
    if (open) {
        const kinds = ['keep', 'next'];
        const k = out((t - changed(views, at, (v) => v.choice.open) - 185) / 180); // half a beat later, when the words have left the place
        kinds.forEach((kind, i) => picks[i].show(view.choice[kind].css, view.choice[kind].text, t, () => 0, Boolean(finger) && finger.y > 832 && (finger.x > 960) === (i === 1)));
        $('choice').style.display = k > 0 ? '' : 'none';
        $('choice').style.transform = `translateY(${mix(120, 0, k)}px) scale(1.67)`;
    }

    const read = (v) => v.head.find(({ label }) => label === (runbook ? 'At risk' : 'Score')).value;
    $('mode').textContent = runbook ? 'RUNBOOK' : 'LIVE QUEUE';
    $('mode').style.visibility = $('sub').style.visibility = view.banner.text ? 'hidden' : ''; // the banner of the game stands in their place
    $('mode').style.textShadow = layers(5, [COLORS[runbook ? 3 : 0]]);
    $('sub').textContent = runbook ? words.change : view.hours;
    $('steps').querySelector('.value').textContent = view.head[0].value;
    const [label, value] = $('score').children;
    label.textContent = runbook ? 'POINTS AT RISK' : 'SCORE';
    value.textContent = read(view);
    const jump = clamp(1 - (t - changed(views, at, read)) / 260);
    value.style.transform = `scale(${1 + 0.22 * jump})`;
    value.style.color = jump > 0 ? '#febe60' : '';
    return finger;
}

// ---- the panel between two parts: it comes in from the right, covers the cut, and leaves to the left ----

document.querySelectorAll('#panel i').forEach((stripe, i) => { stripe.style.cssText = `left: ${i * 30}px; background: ${COLORS[i]}`; });
const PANELS = [[L, 0.35, 'LIVE QUEUE', 0], [J, 1.1, 'HOUR 7 OF 8', 2]]; // [the cut, the wait after it, words, color]
function panel(b) {
    const now = PANELS.find(([at, wait]) => b >= at - 0.45 && b < at + wait + 0.5);
    $('panel').style.display = now ? '' : 'none';
    if (!now) return;
    const [at, wait, text, color] = now;
    const x = mix(1920, -120, inOut((b - at + 0.45) / 0.4)) - 2040 * inOut((b - at - wait) / 0.5);
    $('panel').style.transform = `translateX(${x}px)`;
    const words_ = $('panel').querySelector('b');
    words_.textContent = text;
    words_.style.textShadow = layers(8, [COLORS[color]]);
}

// ---- the table ----

const PLACES = ['1ST', '2ND', '3RD', '4TH', '5TH', '6TH', '7TH', '8TH'];
$('table').innerHTML = `<h1 style="text-shadow: ${layers(7, [COLORS[0]])}">BEST SCORES</h1><h2>LIVE QUEUE, STANDARD PACE</h2>${scores.map(({ name, score, grade }, i) => `<div class="row"
    style="top: ${240 + i * 84}px; ${name === 'CPU' ? 'background: #febe60; color: #0b0b0a;' : `color: ${i === 0 ? '#febe60' : '#f6f4ee'};`}"><b style="left: 28px">${PLACES[i]}</b><b style="left: 260px">${name}</b><b
    style="right: 640px">${score.toLocaleString('en-US')}</b><b class="grade" style="left: 920px">${grade}</b></div>`).join('')}`;
const rows = [...document.querySelectorAll('.row')];
const who = (i) => scores[i].name;

function table(b) {
    const k = b - S;
    const show = k >= -0.35 && k < E - S + 0.5;
    $('table').style.display = show ? '' : 'none';
    if (!show) return;
    const away = inOut((b - E + 0.4) / 0.8);
    $('table').style.transform = `translateY(${-1150 * away}px)`;
    const [h1, h2] = $('table').children;
    h1.style.transform = `translateY(${mix(-240, 0, out((k + 0.35) / 0.6))}px)`;
    h2.style.opacity = clamp((k - 0.4) / 0.3);
    rows.forEach((row, i) => {
        // From the last place up, on each half beat, as the drums play it.
        const from = 0.5 + (rows.length - 1 - i) * 0.5;
        row.style.transform = `translateX(${mix(i % 2 ? 1920 : -1920, 0, out((k - from + 0.3) / 0.6))}px)${who(i) === 'CPU' && k > 4.2 ? ` scale(${1 + 0.025 * Math.sin(Math.PI * (k - 4.2)) ** 2})` : ''}`;
    });
}

// ---- the first card and the last one ----

$('title').innerHTML = [...'OPS FLOOR'].map((c) => `<span>${c === ' ' ? '&nbsp;' : c}</span>`).join('');
$('title').style.textShadow = layers(6);
/** The order of the notes: from the lowest square (Power) to the highest one (Service Desk). */
const ORDER = [8, 9, 10, 11, 4, 5, 6, 7, 0, 1, 2, 3];
const WAKE = 0.5; // the first note, in beats
const LAND = 7; // the title

function floorCard(t, b) {
    const first = b < PLAN.runbook;
    ORDER.forEach((square, i) => {
        const from = WAKE + i * 0.5;
        const awake = first ? b >= from : b < E + 1;
        const isLit = first && b >= from && b < from + 1;
        const sweeps = first && b >= LAND && !isLit;
        const { css, text } = (isLit ? floor.lit : sweeps ? floor.wake : floor.idle)[square];
        squares[square].show(css, text, t, () => (sweeps ? LAND : from) * BEAT);
        // Asleep: the same square with little light on it.
        const sleep = 0.1;
        const light = first ? (awake ? 1 : sleep) : mix(1, sleep, clamp((b - E) / 1.2));
        cards[square].style.opacity = light;
    });
    over.show('p { display: none; }', '', t, () => 0);
    $('time').style.visibility = 'hidden';
}

window.seek = (t) => {
    const b = beat(t);
    const part = segments.find((one) => t >= one.start - 0.01 && t < one.end - 0.01);
    const isFloor = b < R || b >= E - 0.4;
    const inGame = Boolean(part);
    let zoom = 1;
    let finger = null;
    $('choice').style.display = 'none';
    $('world').style.display = inGame || isFloor ? '' : 'none';
    $('head').style.display = inGame ? '' : 'none';
    if (inGame) {
        const local = beat(t - part.start);
        const isCut = !['watch and choose', 'hour 2', 'hour 7, DNS'].includes(part.name);
        // Each cut comes with a push of the camera. Then it goes in slowly.
        zoom = 1 + (isCut ? 0.05 * (1 - out(local / 0.8)) : 0) + 0.002 * Math.min(8, local);
    }

    // Between the parts: the board swings up from the floor, and the two games change places like two pages.
    let tilt = 0;
    const move = { zoom };
    if (b < R + 1) tilt = 1 - inOut((b - R + 1.4) / 1.4);
    if (inGame && part.name === 'watch and choose') { // the board makes room for the two cards and their caption
        const room = inOut((b - R - 9.3) / 0.6);
        move.zoom *= mix(1, 0.93, room);
        move.y = -24 * room;
    }
    if (inGame) { // the top line comes and goes with its game
        const come = part.mode === 'runbook' ? out((b - R) / 0.6) : 1;
        const go = inOut((b - S + 0.35) / 0.35);
        $('head').style.transform = `translateY(${-180 * (1 - come + go)}px)`;
    }
    if (inGame && b >= S - 0.35) move.y = 1080 * inOut((b - S + 0.35) / 0.35);
    if (b >= E - 0.4) { tilt = 1; move.y = 760 * (1 - out((b - E) / 1)); }
    if (b >= LAND && b < LAND + 1.2) move.y = 20 * Math.exp(-4 * (b - LAND)) * Math.cos(9 * (b - LAND)); // the title lands
    if (isFloor) floorCard(t, b);
    if (inGame) {
        cards.forEach((card) => { card.style.opacity = ''; });
        finger = game(part, t, move);
    }
    camera(tilt, move);

    $('hand').style.display = finger ? '' : 'none';
    if (finger) $('hand').style.transform = `translate(${finger.x - 22}px, ${finger.y - 4}px) scale(${1 - 0.16 * finger.press})`;

    panel(b);
    caption(b);
    table(b);

    // The title lands once at the start, and stands on the last card.
    const titles = $('title');
    const opening = b >= LAND - 0.3 && b < R;
    const closing = b >= E;
    titles.style.display = opening || closing ? '' : 'none';
    const gone = PLAN.over - 1.1; // the last card goes, and the dark floor stays for the start of the loop
    const letters = [...titles.children];
    if (opening) {
        const k = out((b - LAND + 0.3) / 0.3);
        const up = inOut((b - R + 1.2) / 1);
        titles.style.top = '64px';
        titles.style.transform = `translateY(${-560 * up}px) scale(${mix(1.7, 1, k)})`;
        titles.style.opacity = k;
        letters.forEach((one, i) => { one.style.transform = `translateY(${-26 * Math.max(0, Math.sin(Math.PI * clamp((b - LAND - 0.6 - i * 0.12) / 0.6)))}px)`; });
    }
    const leave = inOut((b - gone) / 0.5);
    if (closing) {
        titles.style.top = '64px';
        titles.style.opacity = 1;
        titles.style.transform = `translateY(${mix(-560, 0, out((b - E) / 0.7)) - 560 * leave}px)`;
        letters.forEach((one) => { one.style.transform = ''; });
    }
    const place = (id, from, top, shown = true) => {
        const el = $(id);
        el.style.display = closing && b >= from && b < gone + 0.5 && shown ? '' : 'none';
        el.style.top = `${top}px`;
        el.style.transform = `translateY(${mix(60, 0, out((b - from) / 0.5)) + 560 * leave}px)`;
        el.style.opacity = clamp((b - from) / 0.3);
    };
    // Slow: on for two and a half beats, off for one.
    place('start', E + 1, 560, (b - E - 1) % 3.5 < 2.5);
    place('where', E + 1.5, 760);
    place('small', E + 2, 1012);
};
document.fonts.ready.then(() => { window.READY = true; });
