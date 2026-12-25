function include({ imports }) {
    // Makes game.view, the one value that the board binds to. Every value in it is ready to show.
    const engine = imports['x_906694_opsfloor.floor_engine']();
    const text = imports['x_906694_opsfloor.floor_text']();
    const tones = imports['x_906694_opsfloor.floor_sound']();

    // ---- colors ----

    // By the names of the platform, so that light, dark and high contrast all work.
    const color = (name, light) => `rgb(var(--now-color_${name}, ${light}))`;
    const PAPER = color('background--primary', '255, 255, 255');
    const INK = color('text--primary', '0, 0, 0');
    const MUTED = color('text--secondary', '44, 50, 63');
    const FAINT = color('alert--low-2', '117, 117, 129');
    const GRAY = color('alert--low-0', '219, 219, 222');
    const GREEN = color('alert--positive-4', '24, 62, 5');
    const PINK = color('alert--critical-1', '238, 116, 130');
    const RED = color('alert--critical-4', '137, 21, 34'); // only for a loss

    // The ground of a lit square, by the setting of the player. `column` has one color for each column of the board.
    const LIT = {
        column: [color('alert--info-1', '94, 171, 223'), color('alert--positive-1', '126, 177, 101'),
            color('alert--high-1', '254, 190, 96'), color('alert--moderate-1', '172, 152, 246')],
        plain: color('text--primary', '0, 0, 0'),
        blue: color('alert--info-4', '0, 63, 106'),
        green: color('alert--positive-4', '24, 62, 5'),
    };
    const [BLUE_1, GREEN_1, ORANGE_1, VIOLET_1] = LIT.column;
    // A color between two others, so that it follows light and dark. A square with no ticket is a tile: a quiet tone and one
    // edge under it, with no line around it. Its drawing has a touch of the color that its column lights up in.
    const mix = (one, percent, other) => `color-mix(in srgb, ${one} ${percent}%, ${other})`;
    const TILE = mix(INK, 6, PAPER);

    // ---- the parts of the css ----

    // The text component puts its prefix only before the first selector. So the first rule is `p { ... }` and holds what
    // matters most. The rules after it stay in the shadow of the component and need no prefix. An animation starts again
    // only when its name changes, so each name holds the id of the ticket or of the moment that it belongs to.

    // The height of the text on a square. The board page takes the height of the hidden board from it.
    const SQUARE_HEIGHT = 'clamp(112px, 15vh, 124px)';
    const NARROW = '@media (max-width: 760px)';
    // A card has 4 px above and below its text and 16 px beside it. The text goes out to 4 px on each side, and a ring in
    // the color of the ground covers those 4 px. So a square is one flat color up to its edge.
    const FILL = 'div { position: relative; margin: 0 -.75rem; }';
    const ground = (paint, ink, width, kind = 'solid', inset = 0) => `background-color: ${paint}; box-shadow: 0 0 0 4px ${paint}; color: ${ink};`
        + ` outline: ${width}px ${kind} ${ink}; outline-offset: ${4 - width - inset}px;`;
    /** The answer to the mouse. An outline that is strong already stays as it is. */
    const hover = (line) => `${line ? `@media (hover: hover) { div:hover p { ${line} } } ` : ''}div:active { translate: 0 1px; }`;

    /** The same look with less motion, for a player who asked for it here or in the system. */
    // The first rule of a css text is the strongest, so a rule here that must win over it needs !important.
    const still = (calm, rules) => (calm ? rules : `@media (prefers-reduced-motion: reduce) { ${rules} }`);

    /** High contrast of the system takes all grounds away. These parts are drawn by their ground, so they keep one. */
    const strong = (parts) => `@media (forced-colors: active) { ${parts} { forced-color-adjust: none; background-color: CanvasText; } }`;

    // 28 by 28 px, cut out of a flat color, so a sign needs no file and follows the theme.
    const SIGNS = {
        incident: 'M14 1L28 26H0Z M12.5 9V18H15.5V9Z M12.5 20.5V23.5H15.5V20.5Z',
        major: 'M14 0L17.8 4.8L23.9 4.1L23.2 10.2L28 14L23.2 17.8L23.9 23.9L17.8 23.2L14 28L10.2 23.2L4.1 23.9L4.8 17.8L0 14L4.8 10.2L4.1 4.1L10.2 4.8Z M12.5 6V16H15.5V6Z M12.5 18.5V21.5H15.5V18.5Z',
        problem: 'M14 0A14 14 0 1 1 13.99 0Z M14 4A10 10 0 1 0 14.01 4Z M14 9A5 5 0 1 1 13.99 9Z',
        hold: 'M4 2H11V26H4Z M17 2H24V26H17Z',
        right: 'M1 15L5 11L11 17L23 4L27 8L11 25Z',
        wrong: 'M4 0L14 10L24 0L28 4L18 14L28 24L24 28L14 18L4 28L0 24L10 14L0 4Z',
        missed: 'M3 1H25V5L16.5 14L25 23V27H3V23L11.5 14L3 5Z',
    };
    const sign = (kind, ink, place) => `content: ''; position: absolute; ${place} width: 28px; height: 28px; background-color: ${ink}; clip-path: path(evenodd, '${SIGNS[kind]}');`;
    const drawing = (picture, ink, size) => `content: ''; position: absolute; right: 8px; bottom: 6px; width: ${size}px; height: ${size}px;`
        + ` background-color: ${ink}; -webkit-mask: ${picture} center / contain no-repeat; mask: ${picture} center / contain no-repeat;`;

    // state: [ground, ink, width of the outline in px, its kind, its place in from the edge]
    // Paper on a dark ground has its line inside, or the line would look like a part of the page.
    const LOOKS = {
        idle: [TILE, INK, 1],
        incident: [BLUE_1, INK, 2],
        major: [ORANGE_1, INK, 5],
        problem: [VIOLET_1, INK, 6, 'double'],
        hold: [GRAY, MUTED, 2, 'dashed'],
        right: [GREEN_1, INK, 5],
        wrong: [RED, PAPER, 2, 'solid', 4],
        missed: [PINK, INK, 5],
    };
    /** Any other name, such as the old `ink`, is `column`. */
    const litLook = (lit, square) => (lit !== 'column' && LIT[lit] ? [LIT[lit], PAPER, 3, 'solid', 4] : [LIT.column[square % 4], INK, 6]);

    // ---- one square ----

    /**
     * `id` names the ticket or the mark. `limitMs` is the time of a ticket, and `from` is how much of it had passed when the
     * bar began. `wake` names the sweep of color over the empty board before a run. `mark` is the answer to the last press on an empty square: { kind: 'good' | 'dud', id, words }.
     */
    function squareCss({ state, square, id, left = 0, total = 0, limitMs = 0, from = 0, hot = false, wake = '', mark = null, lit, calm }) {
        const [paint, ink, width, kind, inset] = state === 'lit' ? litLook(lit, square) : LOOKS[state];
        const idle = state === 'idle';
        const line = hot ? Math.max(3, width) : width;
        const tile = idle && !hot;
        const rules = [];
        const frames = [];
        const moves = []; // of the whole square
        const move = (name, ms, body, wait = 0) => {
            moves.push(`${name} ${ms}ms ease-out ${wait}ms`);
            frames.push(`@keyframes ${name} { ${body} }`);
        };
        // The first line is the name, and it never moves. The second one is the word. The vw is that of the window, and an open side
        // menu can make the board narrow in a wide window. So the largest letters still fit the smallest card, 154 px.
        rules.push(`p { position: relative; box-sizing: border-box; min-height: ${SQUARE_HEIGHT}; margin: 0; padding: 6px 8px; white-space: pre-line;`
            + ` ${ground(paint, ink, line, kind, inset)}${tile ? ` box-shadow: 0 0 0 4px ${paint}, 0 3px 0 4px ${FAINT}; outline-color: transparent;` : ''} border-radius: 0; text-indent: 32px;`
            + ` font-size: clamp(16px, 2.4vw, 26px); font-weight: 700; line-height: 1.2; font-variant-numeric: tabular-nums; }`,
        `div p::first-line { font-size: clamp(14px, 1.3vw, 15px); font-weight: ${tile ? 400 : 700}; line-height: 24px; }`,
        // Under the mouse only a quiet gray line: a dark one looks like a lit square, or like DNS while it pays triple.
        FILL, hover(line < 3 && !inset ? `outline-width: 2px; outline-offset: 2px;${tile ? ` outline-color: ${FAINT};` : ''}` : ''),
        // The key of the square.
        `div::before { content: '${text.LETTERS[square]}'; position: absolute; z-index: 1; left: 8px; top: 6px; box-sizing: border-box; width: 24px; height: 24px;`
            + ` border: 1px solid ${idle ? FAINT : ink}; background-color: ${idle ? PAPER : ink}; color: ${idle ? INK : paint};`
            + ' font-size: 14px; font-weight: 700; line-height: 22px; text-align: center; }');

        // The sign of the kind. A lit square has its drawing, large, so that a player can remember a picture too.
        if (SIGNS[state]) rules.push(`div p::before { ${sign(state, ink, `right: 8px; bottom: ${limitMs || state === 'hold' ? 20 : 8}px;`)} }`);
        else rules.push(`div p::before { ${drawing(text.PICTURES[square], idle ? mix(LIT[lit] && lit !== 'column' ? LIT[lit] : LIT.column[square % 4], 45, INK) : ink, idle ? 44 : 64)} }`);
        if (tile && wake) {
            rules.push(`div p { animation: ${wake} 480ms ease-out ${square * 45}ms; }`);
            const glow = mix(LIT.column[square % 4], 55, PAPER);
            frames.push(`@keyframes ${wake} { 0%, 30% { background-color: ${glow}; box-shadow: 0 0 0 4px ${glow}, 0 3px 0 4px ${FAINT}; } }`);
        }

        // One dot for each press that is left, and a ring for each press that is done.
        if (total > 0) {
            rules.push(`div p::after { content: '${'● '.repeat(left)}${'○ '.repeat(total - left)}'; position: absolute; left: 8px; bottom: 20px;`
                + ' text-indent: 0; white-space: nowrap; font-size: 14px; line-height: 20px; }');
        }
        // The time. One animation from the first moment to the last, so the clock writes nothing for it.
        const strip = 'content: \'\'; position: absolute; z-index: 1; left: 8px; right: 8px; bottom: 6px; height: 8px;';
        if (limitMs > 0) {
            const bar = `bar${id}_${from}`;
            rules.push(`div p { background-image: linear-gradient(${PAPER}, ${PAPER}); background-position: 50% calc(100% - 6px); background-size: calc(100% - 16px) 8px; background-repeat: no-repeat; }`,
                `div::after { ${strip} background-color: ${ink}; transform-origin: 0 50%; animation: ${bar} ${limitMs}ms ${calm ? 'steps(4, end)' : 'linear'} -${from}ms both; }`);
            frames.push(`@keyframes ${bar} { from { transform: scaleX(1); } to { transform: scaleX(0); } }`);
        }
        // HOLD has a barrier in the place of the time, and it stands still.
        if (state === 'hold') rules.push(`div::after { ${strip} background: repeating-linear-gradient(135deg, ${MUTED} 0 8px, ${PAPER} 8px 16px); }`);

        if (state === 'wrong' || state === 'missed') move(`no${id}`, 320, '0%, 100% { translate: 0; } 20%, 60% { translate: -6px; } 40%, 80% { translate: 6px; }');
        else if (limitMs > 0 && left < total) move(`hit${id}x${left}`, 140, '0% { scale: .93; } 100% { scale: 1; }');
        else if (!idle) move(`in${id}`, 160, '0% { scale: .86; } 60% { scale: 1.04; } 100% { scale: 1; }');
        // One pulse when half of the time is over.
        if (limitMs > 0) move(`half${id}_${from}`, 240, '0%, 100% { scale: 1; } 40% { scale: 1.05; }', Math.round(limitMs / 2) - from);

        if (mark) {
            const good = mark.kind === 'good';
            // The words rise from the place of the word, and the ring opens. Both end by themselves.
            rules.push(`div p::after { content: '${mark.words}'; position: absolute; left: 8px; top: 34px; text-indent: 0; white-space: nowrap; line-height: 1.2;`
                + ` color: ${good ? GREEN : MUTED};${good ? '' : ' font-size: 16px;'} opacity: 0; animation: up${mark.id} 600ms ease-out; }`);
            frames.push(`@keyframes up${mark.id} { 0% { opacity: 1; translate: 0 10px; } 25% { translate: 0 0; } 70% { opacity: 1; } 100% { opacity: 0; translate: 0 -12px; } }`);
            if (good) {
                rules.push(`div p { animation: won${mark.id} 420ms ease-out; }`,
                    `div::after { content: ''; position: absolute; inset: -4px; outline: 4px solid ${GREEN}; outline-offset: -4px; pointer-events: none; opacity: 0; animation: ring${mark.id} 420ms ease-out; }`);
                frames.push(`@keyframes won${mark.id} { 0% { background-color: ${GREEN_1}; box-shadow: 0 0 0 4px ${GREEN_1}; } }`,
                    `@keyframes ring${mark.id} { 0% { opacity: 1; scale: .92; } 100% { opacity: 0; scale: 1.06; } }`);
            } else move(`dud${mark.id}`, 200, '0%, 100% { translate: 0; } 30% { translate: -4px; } 70% { translate: 4px; }');
        }
        if (moves.length) rules.push(`div { animation: ${moves.join(', ')}; }`);

        // A narrow screen has no key pad, so no keys, and smaller parts.
        rules.push(`${NARROW} { div p { padding: 4px; text-indent: 0; font-size: clamp(11px, 3.2vw, 24px); } div p::first-line { font-size: clamp(11px, 2vw, 14px); font-weight: 400; line-height: 18px; }`
            + ` div::before { display: none; } div p::before { right: 4px; scale: .7; transform-origin: 100% 100%; } div p::after { left: 4px; font-size: ${mark ? 'clamp(11px, 3.2vw, 24px)' : '10px'}; } }`);
        // Less motion: words and colors come and go, and the bar goes in four steps.
        rules.push(still(calm, `div { animation: none; }${tile && wake ? ' div p { animation: none; }' : ''}${mark ? ' div p, div p::after { animation-timing-function: step-end; translate: none !important; }' : ''}`
            + `${limitMs > 0 ? ' div::after { animation-timing-function: steps(4, end); }' : mark ? ' div::after { animation: none; }' : ''}`));
        // The ring of a good answer must stay empty. The place of the bar goes away, or a white bar would lie on white.
        rules.push(strong(limitMs > 0 ? 'div p::before, div::after' : 'div p::before'));
        if (limitMs > 0) rules.push('@media (forced-colors: active) { div p { background-image: none; } }');
        return [...rules, ...frames].join(' ');
    }

    /** What the board shows on square `i`: a ticket, a mark that takes the whole square, or the answer to the last press. */
    function square(i, model, mark, ticket, seen, g) {
        const quiet = mark && mark.quiet;
        const state = mark && !quiet ? mark.state : model.state;
        // A HOLD can stand on the service that pays more. Nobody should press it, so it does not say that it pays.
        const hot = Boolean(seen.live) && g.screen === 'playing' && seen.live.hotSquare === i && state !== 'hold';
        const runs = ticket && ticket.kind !== 'hold';
        const word = text.STATE_WORD[state];
        const name = hot ? `${text.NAMES[i]} ${text.HOT[seen.live.hotFactor].mark}` : text.NAMES[i];
        return {
            square: i,
            css: squareCss({
                state, square: i, hot, lit: g.lit, calm: g.calm, wake: ['ready', 'counting'].includes(g.screen) ? `wake${g.round}` : '',
                id: ticket ? ticket.id : mark ? mark.until : 0,
                left: model.pressesLeft, total: model.pressesTotal,
                ...(runs && { limitMs: ticket.limitMs, from: shownAfter(g, ticket.closesAt - ticket.limitMs) }),
                mark: quiet ? { kind: mark.kind, words: mark.words, id: mark.until } : null,
            }),
            text: word ? `${name}\n${word}` : name,
            name: `${text.squareLabel(i, state, model.pressesLeft)}${hot ? `, ${text.HOT[seen.live.hotFactor].label}` : ''}`,
        };
    }

    /** How much of a time had passed when the board last came back, or when a late timer moved the clock. */
    const shownAfter = (g, start) => Math.max(0, Math.round(g.shownFrom - start));

    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

    /** Uses the old object when nothing in it changed, so that the page draws only what is new. */
    const keep = (old, next) => (old !== undefined && same(old, next) ? old : next);

    const IDLE = { state: 'idle', pressesLeft: 0, pressesTotal: 0 };

    function squares(g, seen) {
        // The board shows its state only during play, because nobody can study it in a pause. After the end only the last loss stays.
        const playing = g.screen === 'playing';
        const old = g.view.squares || [];
        const next = text.NAMES.map((name, i) => {
            const model = playing ? seen.squares[i] : IDLE;
            // A ticket, or any state of the engine, wins over a mark.
            const mark = model.state === 'idle' && (playing || g.screen === 'over') && g.marks.find((m) => m.square === i && m.until > g.run.t);
            const ticket = playing && g.run.live && g.run.live.tickets.find((one) => one.square === i);
            return keep(old[i], square(i, model, mark || null, ticket || null, seen, g));
        });
        return next.every((item, i) => item === old[i]) ? old : next;
    }

    /**
     * The board of the lesson on How to play: the same squares, with no engine and no clock behind them. `shown` holds the squares
     * that are not empty, by number: { state, left, total, id, mark }. A `mark` is the answer to a good press: { kind, words, id }.
     */
    function lesson(shown, { lit, calm }, old = []) {
        return text.NAMES.map((name, i) => {
            const { state = 'idle', left = 0, total = 0, id = 0, mark = null } = shown[i] || {};
            const word = text.STATE_WORD[state];
            return keep(old[i], { square: i, css: squareCss({ state, square: i, id, left, total, mark, lit, calm }), text: word ? `${name}\n${word}` : name, name: text.squareLabel(i, state, left) });
        });
    }

    // ---- the parts around the squares ----

    const BANNER_MS = 1400;
    const NOTHING = { text: '', css: 'p { display: none; }' };

    /** The board is hidden in a pause, so that nobody can study it. Before the first moment of a run there is nothing to study. */
    const isHidden = (g) => g.screen === 'paused' || g.screen === 'starting' || (g.screen === 'counting' && g.run.t > 0);

    /** The count before a run stands large over the empty board: 3, 2, 1 or "Watch". Each word has a second and moves once. */
    function countOver(g) {
        const name = `count${/^\d$/.test(g.count) ? g.count : 'Word'}`;
        return { text: g.count, css: [`p { position: absolute; inset: 0; margin: 0; display: flex; align-items: center; justify-content: center; pointer-events: none;`
            + ` font-size: 120px; font-weight: 700; line-height: 1; color: ${INK}; text-shadow: 3px 0 ${PAPER}, -3px 0 ${PAPER}, 0 3px ${PAPER}, 0 -3px ${PAPER};`
            + ` animation: ${name} 240ms ease-out; }`,
        `@keyframes ${name} { 0% { scale: 1.5; opacity: 0; } 100% { scale: 1; opacity: 1; } }`,
        `${NARROW} { div p { font-size: 72px; } }`, still(g.calm, 'div p { animation: none !important; }')].join(' ') };
    }

    /** How many losses the run can still take: the error budget of Live Queue, or the changes of Runbook that may still fail. */
    const livesOf = (seen) => (seen.live ? [seen.live.budget, seen.live.maxBudget]
        : [seen.runbook.maxFailed - seen.runbook.failed, seen.runbook.maxFailed]);

    /**
     * The layer over the board: the count, the frame and a small label on its edge. The frame lies in the gap around the
     * squares and the label on the empty edge of two of them, so no ticket is ever covered. The names of the hours and of the
     * grades stand in `banner`, over the changes or the hours. The frame answers them, so that the eye goes there.
     */
    function frame(g, seen) {
        if (g.screen === 'counting' && !isHidden(g)) return countOver(g);
        if (g.screen !== 'playing' && g.screen !== 'over') return NOTHING;
        const { kind, at, wordsAt } = g.frame;
        const [left, max] = livesOf(seen);
        const last = g.screen === 'playing' && left === 1;
        // Runbook has only three lives, so the frame waits there for the last one.
        const low = g.screen === 'playing' && left === 2 && max > 3;
        const ms = kind === 'loss' ? 420 : 700;
        const flash = !last && Boolean(kind) && g.run.t - at < ms;
        const news = !last && !low && !flash && Boolean(newsOf(g));
        if (!last && !low && !flash && !news) return NOTHING;
        const paint = last || low || (flash && kind === 'loss') ? RED : flash || g.frame.rank === 2 ? GREEN : INK;
        const name = flash ? `frame${kind}${at}` : `news${wordsAt}`;
        const rules = [`p { position: absolute; inset: 0; margin: 0; pointer-events: none; }`,
            `div::before { content: ''; position: absolute; inset: 0; outline: 4px ${low ? 'dashed' : 'solid'} ${paint}; outline-offset: 2px; pointer-events: none;`
                + `${last || low ? '' : ' opacity: 0;'}${flash ? ` animation: ${name} ${ms}ms ease-out;` : news ? ` animation: ${name} ${BANNER_MS}ms ease-out;` : ''} }`];
        if (flash) rules.push(`@keyframes ${name} { 0%, 40% { opacity: 1; outline-style: solid;${low ? ` outline-color: ${kind === 'loss' ? RED : GREEN};` : ''} } 100% { opacity: ${low ? 1 : 0}; } }`);
        // Two slow beats, far under three flashes a second.
        if (news) rules.push(`@keyframes ${name} { 0%, 25%, 55%, 80% { opacity: 1; } 40% { opacity: .2; } 100% { opacity: 0; } }`);
        if (last || low) {
            // At the right, because the status line above begins at the left. In Runbook the bar of the time stands close over the
            // board, so the label begins lower.
            rules.push(`div::after { content: '${last ? (seen.live ? 'LAST MARK' : 'LAST CHANCE') : '2 MARKS LEFT'}'; position: absolute; right: 8px; top: ${seen.live ? -13 : -8}px; padding: 0 8px;`
                + ` background-color: ${last ? RED : ORANGE_1}; color: ${last ? PAPER : INK}; outline: 1px solid ${last ? RED : INK};`
                + ` font-size: 12px; font-weight: 700; line-height: ${seen.live ? 18 : 16}px; white-space: nowrap; pointer-events: none; }`);
        }
        rules.push(still(g.calm, 'div::before { animation-timing-function: step-end; }'));
        return { text: '', css: rules.join(' ') };
    }

    /** The news of this moment: the name of an hour or of the last change, a grade, a new best. The streak meter tells its own level. */
    const newsOf = ({ screen, frame: { words, wordsAt, rank }, run }) => (['playing', 'over'].includes(screen) && rank > 1 && run.t - wordsAt < BANNER_MS ? words : '');

    /**
     * The banner: a ribbon over the changes or the hours, which it speaks about. Nothing that a player presses stands there. It
     * comes in from the side, stays, and goes by its own css.
     */
    function banner(g) {
        const words = newsOf(g);
        if (!words) return NOTHING;
        const { wordsAt, rank } = g.frame;
        // The longest names take two lines.
        const size = words.length <= 11 ? 30 : words.length <= 14 ? 24 : 18;
        const name = `banner${wordsAt}`;
        const stripes = `repeating-linear-gradient(135deg, ${INK} 0 6px, transparent 6px 12px)`;
        return { text: words, css: [`p { position: absolute; left: 0; top: 50%; box-sizing: border-box; width: 100%; height: 44px; margin: -22px 0 0; padding: 0 20px; display: flex; align-items: center;`
            + ` justify-content: center; text-align: center; background: ${stripes} 0 0 / 12px 100% no-repeat, ${stripes} 100% 0 / 12px 100% no-repeat, ${rank > 2 ? ORANGE_1 : GREEN_1}; color: ${INK};`
            + ` outline: 3px solid ${INK}; outline-offset: -3px; font-size: ${size}px; font-weight: 700; line-height: 1.1; pointer-events: none; opacity: 0; animation: ${name} ${BANNER_MS}ms ease-out; }`,
        `@keyframes ${name} { 0% { opacity: 1; translate: -32px 0; scale: .8; } 12% { translate: 0 0; scale: 1.12; } 22% { scale: 1; } 85% { opacity: 1; } 100% { opacity: 0; } }`,
        still(g.calm, 'div p { animation-timing-function: step-end !important; translate: none !important; scale: none !important; }')].join(' ') };
    }

    /**
     * The life meter: one tall block for each loss that the run can still take, and a low stub for each one that is used. So it
     * reads by height, by number and by color. A lost block drops out, and the meter shakes. At 2 the ground is orange and the
     * line strong, at 1 the ground is dark red. `was` and `at` are the last change, so the css stays the same until the next one.
     */
    function lives(g, seen) {
        const [left, max] = livesOf(seen);
        const old = g.view.lives;
        const runs = g.screen === 'playing' || g.screen === 'over';
        const { was, at } = !runs || !old ? { was: left, at: 0 } : old.left === left ? old : { was: old.left, at: g.run.t };
        const [paint, ink, width] = left <= 1 ? [RED, PAPER, 3] : left === 2 ? [ORANGE_1, INK, 3] : [TILE, INK, 1];
        const step = Number((136 / max).toFixed(2)); // 132 px inside, and 4 px between two blocks
        const row = (from, blocks, height) => `content: ''; position: absolute; left: ${Number((8 + from * step).toFixed(2))}px; bottom: 6px; width: ${Number(Math.max(0, blocks * step - 4).toFixed(2))}px; height: ${height}px;`
            + ` -webkit-mask: repeating-linear-gradient(90deg, #000 0 ${Number((step - 4).toFixed(2))}px, transparent 0 ${step}px); mask: repeating-linear-gradient(90deg, #000 0 ${Number((step - 4).toFixed(2))}px, transparent 0 ${step}px);`;
        const [lost, won] = [was > left, was < left];
        const css = [`p { position: relative; box-sizing: border-box; width: 148px; height: 44px; margin: 0; padding: 4px 8px 0; background-color: ${paint}; color: ${ink}; outline: ${width}px solid ${left === 2 ? INK : left <= 1 ? RED : FAINT}; outline-offset: ${1 - width}px;`
            + ` font-size: 12px; font-weight: ${left <= 2 ? 700 : 400}; line-height: 14px; white-space: nowrap; font-variant-numeric: tabular-nums;${lost ? ` animation: lost${at} 360ms ease-out;` : won ? ` animation: won${at} 280ms ease-out;` : ''} }`,
        'div { position: relative; }',
        `div p::before { ${row(left, max - left, 4)} background-color: ${ink}; }`,
        `div p::after { ${row(0, left, 18)} background-color: ${ink}; }`];
        const parts = ['div p::before', 'div p::after'];
        if (lost) {
            css.push(`div::after { ${row(left, was - left, 18)} background-color: ${RED}; opacity: 0; pointer-events: none; animation: drop${at} 700ms ease-in; }`,
                `@keyframes lost${at} { 0%, 100% { translate: 0; } 20%, 60% { translate: -6px; } 40%, 80% { translate: 6px; } }`,
                `@keyframes drop${at} { 0%, 30% { opacity: 1; translate: 0 0; } 100% { opacity: 0; translate: 0 26px; } }`);
        }
        if (won) css.push(`@keyframes won${at} { 0% { scale: 1.15; } 100% { scale: 1; } }`);
        css.push(still(g.calm, 'div p, div::after { animation: none !important; }'), strong(parts.join(', ')));
        const label = seen.live ? `Error budget ${left} of ${max}` : `Failed ${max - left} of ${max}`;
        return { text: label, css: css.join(' '), left, was, at };
    }

    /** Live Queue: the multiplier of the next ticket, the streak, and a bar to the next step. */
    function combo(g, seen) {
        if (!seen.live) return NOTHING;
        const { streak, multiplier, step } = seen.live;
        const share = step.next === null ? 1 : (streak - step.from) / (step.next - step.from);
        // The three high steps share a ground. The number tells them apart.
        const paint = { 1: GRAY, 2: ORANGE_1 }[multiplier] || VIOLET_1;
        const { kind, at } = g.meter;
        const name = `${kind}${at}`;
        const body = kind === 'drop' ? '0%, 100% { translate: 0; } 20%, 60% { translate: -5px; } 40%, 80% { translate: 5px; }' : '0% { scale: 1; } 35% { scale: 1.3; } 100% { scale: 1; }';
        const css = [`p { position: relative; box-sizing: border-box; min-width: 132px; height: 44px; margin: 0; padding: 2px 8px 8px; white-space: pre-line; background-color: ${paint}; color: ${INK};`
            + ` outline: 1px solid ${INK}; outline-offset: -1px; font-size: 12px; line-height: 14px; font-variant-numeric: tabular-nums;${kind ? ` animation: ${name} ${kind === 'rise' ? 480 : 280}ms ease-out;` : ''} }`,
        'div p::first-line { font-size: 20px; font-weight: 700; line-height: 20px; }',
        `div p::before { content: ''; position: absolute; left: 1px; right: 1px; bottom: 1px; height: 6px; background-color: ${INK}; transform-origin: 0 50%; transform: scaleX(${Number(share.toFixed(3))}); transition: transform 180ms ease-out; }`,
        still(g.calm, 'div p { animation: none !important; } div p::before { transition: none; }'), strong('div p::before')];
        if (kind) css.push(`@keyframes ${name} { ${body} }`);
        return { text: `x${multiplier}\nStreak ${text.num(streak)}`, css: css.join(' ') };
    }

    /** Runbook: the time for this press. It keeps its place while it is empty. */
    function time(g, seen) {
        if (g.screen !== 'playing' || !seen.runbook || !seen.acceptsPress) return 'p { visibility: hidden; height: 14px; margin: 0; }';
        const from = shownAfter(g, g.turnAt);
        const name = `time${g.turnAt}_${from}`;
        return [`p { position: relative; box-sizing: border-box; height: 14px; margin: 0; background-color: ${PAPER}; outline: 1px solid ${INK}; outline-offset: -1px; font-size: 0; }`,
            `div p::before { content: ''; position: absolute; inset: 3px; background-color: ${INK}; transform-origin: 0 50%; animation: ${name} ${g.run.runbook.dueAt - g.turnAt}ms ${g.calm ? 'steps(4, end)' : 'linear'} -${from}ms both; }`,
            still(g.calm, 'div p::before { animation-timing-function: steps(4, end); }'), strong('div p::before'),
            `@keyframes ${name} { from { transform: scaleX(1); } to { transform: scaleX(0); } }`].join(' ');
    }

    /** One of the two cards of a choice. The first letter of its text is its key. */
    function card(kind, paint) {
        return [`p { position: relative; box-sizing: border-box; min-height: 58px; margin: 0; padding: 6px 8px; white-space: pre-line; ${ground(paint, INK, 2)} border-radius: 0;`
            + ' font-size: 14px; line-height: 20px; font-variant-numeric: tabular-nums; }',
        'div p::first-line { font-size: 18px; font-weight: 700; line-height: 26px; }',
        `div p::first-letter { padding: 0 6px; margin-right: 4px; border: 1px solid ${INK}; background-color: ${INK}; color: ${paint}; font-size: 14px; }`,
        `div p::before { ${sign(kind, INK, 'right: 6px; top: 4px;')} scale: .75; transform-origin: 100% 0; }`,
        FILL, hover(`outline-width: 3px; outline-offset: 1px; outline-color: ${INK};`), strong('div p::before')].join(' ');
    }
    const [KEEP_CARD, NEXT_CARD] = [card('right', GREEN_1), card('major', ORANGE_1)];

    function choice(g, seen) {
        if (g.screen !== 'playing' || seen.phase !== 'choice') {
            const closed = { text: '', css: 'p { margin: 0; }' };
            return { open: false, keep: closed, next: closed, keepName: '', nextName: '' };
        }
        const words = text.choiceText(seen.runbook);
        const lines = ({ title, note }) => `${title}\n${note}`;
        return { open: true, keep: { text: lines(words.keep), css: KEEP_CARD }, next: { text: lines(words.next), css: NEXT_CARD },
            keepName: words.keep.name, nextName: words.next.name };
    }

    /** The next goal, and how much of the way from the last one is done. */
    function chase(g, seen) {
        const at = text.goalAt(g.goals, seen.score);
        const { next, from } = at;
        return { text: text.goalText(at, seen.score), value: next ? seen.score - from : 1, max: next ? next.at - from : 1,
            name: next ? `Points on the way to ${text.goalName(next)}` : 'Top grade' };
    }

    /** Runbook: a new line at each change. In Live Queue nobody has the time to read one. */
    function caller(g, seen) {
        const change = g.run && seen.runbook ? seen.runbook.change : 0;
        return [{ label: change > 0 ? text.CALLERS[(g.run.seed + change) % text.CALLERS.length] : '' }];
    }

    const READY = 'Ready. Press Start the shift.';
    const PRACTICE = `${text.TEXT.practice} Press Start the shift.`; // a plan with a fixed seed
    const QUIET = { type: 'highlighted-value', label: text.TEXT.quiet, color: 'positive', variant: 'secondary', showIcon: false };

    const item = ([label, value]) => ({ label, value });

    /** The numbers in one row. The change, the hour, the losses and the streak have a part of their own: `progress`, `lives` and `combo`. */
    function head(seen) {
        if (seen.runbook) return text.runbookStats(seen.runbook).slice(2).map(item);
        const [, , , , score] = text.liveStats(seen.live, seen.score).map(item);
        return seen.live.quiet ? [score, item(['Queue', QUIET])] : [score];
    }

    /** Runbook: a Stepper with a word under each change. Live Queue: a Progress bar for the hours. */
    function progress(g, seen) {
        if (seen.live) {
            const { hour, hours, special, last } = seen.live;
            const rule = text.SPECIAL[special] || (last && text.LAST.live_queue);
            return { label: `Hour ${hour} of ${hours}${rule ? `: ${rule.title}` : ''}`, value: hour, max: hours };
        }
        const { change, changes } = seen.runbook;
        const steps = Array.from({ length: changes }, (_, i) => {
            const id = String(i + 1);
            const past = g.log.find((entry) => entry.kind === 'change' && entry.number === i + 1);
            if (past) return { id, label: past.good ? 'Kept' : past.points > 0 ? 'Half' : 'Failed', progress: past.good ? 'done' : 'none' };
            const isNow = g.screen !== 'ready' && change === i + 1;
            return { id, label: isNow ? 'Now' : '', progress: isNow ? 'partial' : 'none' };
        });
        const now = steps.find((step) => step.progress === 'partial');
        return { steps, now: now ? now.id : '' };
    }

    /**
     * The pulse under a tense moment, 0 for none, 1 to 4. It rises in the four quarters of the last hour. At the last mark it is
     * there too, and in Runbook while many points are at risk. It changes with a write that comes anyway, so it costs none.
     */
    const AT_RISK = [250, 500, 850, 1200];
    function tension(g, seen) {
        if (g.screen !== 'playing') return 0;
        if (seen.runbook) return AT_RISK.filter((points) => seen.runbook.atRisk >= points).length;
        const { hourEndsAt } = g.run.live;
        const hourMs = hourEndsAt / seen.live.hour;
        const late = seen.live.last ? Math.min(4, 1 + Math.floor((4 * (g.run.t - hourEndsAt + hourMs)) / hourMs)) : 0;
        return Math.max(late, seen.live.budget === 1 ? 2 : 0);
    }
    /** The sources of the player of the pulse. Empty until the first one. Then no pulse is a file with no sound: a new file ends the old one at once. */
    function pulse(g, seen) {
        const old = g.view.pulse || { level: 0, sources: [] };
        const level = tension(g, seen);
        return level === old.level ? old : { level, sources: tones.pulseOf(level) };
    }

    /** The Audio player plays when it gets another list, so the same sound stays the same list. */
    const sound = (old, next) => (old && old[0] === next[0] ? old : next);

    /** The view of the state `g` of the run. A part that did not change is the same object as before. */
    function draw(g) {
        // Before a run the top bar shows the numbers of a run that has not begun.
        const run = g.run || engine.createRun({ mode: g.mode, pace: g.pace, seed: 1 });
        const seen = engine.view(run, run.t);
        const parts = { head: head(seen), progress: progress(g, seen), frame: frame(g, seen), banner: banner(g), lives: lives(g, seen), combo: combo(g, seen),
            choice: choice(g, seen), chase: chase(g, seen), caller: caller(g, seen), pulse: pulse(g, seen) };
        for (const key of Object.keys(parts)) parts[key] = keep(g.view[key], parts[key]);
        return {
            ...parts,
            screen: g.screen,
            hidden: isHidden(g),
            squares: squares(g, seen),
            time: time(g, seen),
            line: g.line,
            total: g.screen === 'over' ? `${text.count(seen.score, 'point')}. ` : '',
            step: g.step,
            count: g.count,
            tone: sound(g.view.tone, g.tone),
            alarm: sound(g.view.alarm, g.alarm),
        };
    }

    return { READY, PRACTICE, BANNER_MS, draw, lesson };
}
