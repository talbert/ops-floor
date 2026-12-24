function include({ imports }) {
    // Makes game.view, the one value that the board binds to. Every value in it is ready to show.
    const engine = imports['x_906694_opsfloor.floor_engine']();
    const text = imports['x_906694_opsfloor.floor_text']();

    // Colors by the names of the platform, so that light, dark and high contrast all work.
    const color = (name, light) => `rgb(var(--now-color_${name}, ${light}))`;
    const PAPER = color('background--primary', '255, 255, 255');
    const SURFACE = color('background--secondary', '237, 237, 237');
    const INK = color('text--primary', '0, 0, 0');
    const MUTED = color('text--secondary', '92, 92, 92');
    const ACCENT = color('alert--info-3', '29, 68, 184'); // only for the last time block
    const ALARM = color('alert--critical-3', '179, 38, 30'); // only for a miss

    // The ground of a lit square, by the setting of the player. The words on it are always paper.
    const LIT = { ink: INK, blue: color('alert--info-4', '0, 63, 106'), green: color('alert--positive-4', '24, 62, 5') };

    // state: [ground, ink, rule]
    const LOOKS = {
        idle: [PAPER, INK, '1px solid'],
        incident: [PAPER, INK, '2px solid'],
        major: [PAPER, INK, '4px solid'],
        problem: [SURFACE, INK, '4px double'],
        hold: [SURFACE, MUTED, '1px dashed'],
        right: [PAPER, INK, '4px solid'],
        wrong: [PAPER, ALARM, '4px solid'],
        missed: [PAPER, ALARM, '4px solid'],
    };
    const READY = 'Ready. Press Start the shift.';
    const PRACTICE = `${text.TEXT.practice} Press Start the shift.`; // a plan with a fixed seed
    const SHARED_MS = 100; // time blocks go out on this grid, so that several squares share a write

    // One rule, because the text component puts its prefix only before the first selector. The box grows with its
    // words: a text that is taller than its box would take the focus and the press away from the card.
    function css(state, late, lit) {
        let [ground, ink, rule] = LOOKS[state] || [LIT[lit] || INK, PAPER, '1px solid'];
        const line = late ? ACCENT : state === 'lit' ? ground : ink;
        if (late) ink = ACCENT;
        return 'p { box-sizing: border-box; min-height: clamp(96px, 12.5vw, 128px); margin: 0 -1rem; padding: 4px;'
            + ' white-space: pre-line; font-size: clamp(12px, 1.4vw, 14px); line-height: 1.2;'
            + ` font-weight: ${state === 'idle' ? 400 : 700}; font-variant-numeric: tabular-nums; border-radius: 0;`
            + ` background-color: ${ground}; color: ${ink}; border: ${rule} ${line}; }`;
    }

    // Four blocks that go out one by one. The last one comes with the word LATE.
    function blocksText(blocks) {
        if (blocks === null) return '';
        return blocks > 1 ? '■'.repeat(blocks) + '□'.repeat(4 - blocks) : `■ ${text.TEXT.late}`;
    }

    function square(i, state, left, blocks, lit) {
        const word = text.STATE_WORD[state];
        const lines = [
            `${text.LETTERS[i]} ${text.NAMES[i]}`,
            left > 1 || state === 'problem' || state === 'major' ? `${word}, ${left} left` : word,
            blocksText(blocks),
        ];
        return {
            square: i,
            css: css(state, blocks !== null && blocks <= 1, lit),
            text: lines.filter(Boolean).join('\n'),
            name: text.squareLabel(i, state, left),
        };
    }

    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

    /** Uses the old object when nothing in it changed, so that the page draws only what is new. */
    const keep = (old, next) => (old !== undefined && same(old, next) ? old : next);

    function squares(g, seen) {
        // The board shows its state only during play. Nobody can study it in a pause.
        const playing = g.screen === 'playing';
        const old = g.view.squares || [];
        const next = text.NAMES.map((name, i) => {
            const model = playing ? seen.squares[i] : { state: 'idle', pressesLeft: 0, blocks: null };
            const mark = playing && g.marks.find((m) => m.square === i && m.until > g.run.t);
            // A ticket, or any state of the engine, wins over a mark.
            const state = model.state === 'idle' && mark ? mark.state : model.state;
            return keep(old[i], square(i, state, model.pressesLeft, model.blocks, g.lit));
        });
        return next.every((item, i) => item === old[i]) ? old : next;
    }

    function head(seen) {
        if (seen.runbook) return text.runbookStats(seen.runbook).map(([label, value]) => ({ label, value }));
        const [hour, budget, streak, multiplier, score] = text.liveStats(seen.live, seen.score).map(([label, value]) => ({ label, value }));
        const items = [hour, budget, { ...streak, value: `${streak.value}, ${multiplier.value}` }, score];
        return seen.live.quiet ? [...items, { label: 'Queue', value: text.TEXT.quiet }] : items;
    }

    /** The view of the state `g` of the run. A part that did not change is the same object as before. */
    function draw(g) {
        // Before a run the top bar shows the numbers of a run that has not begun.
        const run = g.run || engine.createRun({ mode: g.mode, pace: g.pace, seed: 1 });
        const seen = engine.view(run, run.t);
        const open = g.screen === 'playing' && seen.phase === 'choice';
        const blocks = g.screen === 'playing' && seen.runbook ? seen.runbook.blocks : null;
        return {
            screen: g.screen,
            squares: squares(g, seen),
            head: keep(g.view.head, head(seen)),
            time: blocksText(blocks),
            line: g.line,
            step: g.step,
            choice: keep(g.view.choice, {
                open,
                keep: open ? text.keepNote(seen.runbook.atRisk) : '',
                next: open ? text.nextNote(seen.runbook.nextPoints) : '',
            }),
            count: g.count,
            // The Audio player plays when it gets another list, so the same sound stays the same list.
            tone: g.view.tone && g.view.tone[0] === g.tone[0] ? g.view.tone : g.tone,
        };
    }

    /** The view before the first run. */
    function empty(mode, pace) {
        return draw({ mode, pace, screen: 'ready', run: null, marks: [], line: READY, step: '', count: '', tone: [], lit: 'ink', view: {} });
    }

    /** The play time of the next write in which a time block goes out, or null. */
    function nextBlockAt(g) {
        const { runbook, live, t } = g.run;
        const clocks = []; // [end, whole length]
        if (live) {
            for (const ticket of live.tickets) if (ticket.kind !== 'hold') clocks.push([ticket.closesAt, ticket.limitMs]);
        } else if (runbook.phase === 'input' || runbook.phase === 'backout_input') {
            clocks.push([runbook.dueAt, runbook.dueAt - g.turnAt]);
        }
        let next = null;
        for (const [end, limit] of clocks) {
            for (const left of [3, 2, 1]) {
                const at = end - (limit * left) / 4;
                const write = Math.ceil(at / SHARED_MS) * SHARED_MS;
                if (at > t && (next === null || write < next)) next = write;
            }
        }
        return next;
    }

    return { READY, PRACTICE, draw, empty, nextBlockAt };
}
