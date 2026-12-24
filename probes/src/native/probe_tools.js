function include({ imports }, api, helpers) {
    // Shared by all probe pages: numbers, looks of a square, short tones, and the double write that measures itself.

    const PAPER = 'rgb(var(--now-color_background--primary, 255, 255, 255))';
    const SURFACE = 'rgb(var(--now-color_background--secondary, 240, 240, 240))';
    const INK = 'rgb(var(--now-color_text--primary, 0, 0, 0))';
    const MUTED = 'rgb(var(--now-color_text--secondary, 90, 90, 90))';
    const ACCENT = 'rgb(0, 76, 153)';
    const ALARM = 'rgb(176, 0, 32)';

    const NAMES = ['Website', 'Email', 'Payroll', 'Service Desk', 'Web Server', 'DNS', 'Database', 'Sign-in',
        'Power', 'Network', 'Storage', 'Directory'];
    const LETTERS = ['Q', 'W', 'E', 'R', 'A', 'S', 'D', 'F', 'Z', 'X', 'C', 'V'];

    // state name: [ground, ink, rule, word]
    const LOOKS = {
        idle: [PAPER, INK, '1px solid ' + INK, ''],
        lit: [INK, PAPER, '1px solid ' + INK, ''],
        incident: [PAPER, INK, '2px solid ' + INK, 'INCIDENT'],
        major: [PAPER, INK, '4px solid ' + INK, 'MAJOR, 2 left'],
        problem: [SURFACE, INK, '4px double ' + INK, 'PROBLEM, 4 left'],
        hold: [SURFACE, MUTED, '1px dashed ' + MUTED, 'HOLD'],
        late: [PAPER, ACCENT, '4px solid ' + ACCENT, 'LATE'],
        wrong: [PAPER, ALARM, '4px solid ' + ALARM, 'WRONG'],
    };

    // The css comment at the end carries the number of the write, for an outside observer.
    function look(state, mark, height) {
        const [ground, ink, rule] = LOOKS[state];
        return 'p { box-sizing: border-box; height: ' + (height || 112) + 'px; margin: 0 -1rem; padding: 6px;'
            + ' overflow: hidden; white-space: pre-line; font-size: 14px; line-height: 1.25; border-radius: 0;'
            + ' background-color: ' + ground + '; color: ' + ink + '; border: ' + rule + '; /*w' + (mark || 0)
            + ' ' + state + '*/ }';
    }

    // One square as the board binds it: css, text and spoken name.
    function square(i, state, mark, height) {
        const word = LOOKS[state][3];
        return {
            css: look(state, mark, height),
            text: LETTERS[i] + ' ' + NAMES[i] + (word ? '\n' + word : ''),
            name: NAMES[i] + (state === 'idle' ? '' : ', ' + (word || state)),
        };
    }

    // An empty board view with the keys of the real board.
    function board(kind) {
        const view = {
            screen: 'ready',
            head: [{ label: 'Change', value: '1' }, { label: 'Failed', value: '0' }, { label: 'Steps', value: '1' },
                { label: 'At risk', value: '0' }, { label: 'Kept', value: '0' }, { label: 'Next', value: '0' }],
            time: 'Time: 4',
            line: 'Ready',
            step: '',
            choice: { open: false, keep: '', next: '' },
            count: '',
            tone: [tone(0, 40, 0)],
        };
        const squares = NAMES.map((name, i) => square(i, 'idle', 0));
        if (kind === 'repeater') view.squares = squares;
        else squares.forEach((s, i) => { view['s' + i] = s; });
        return view;
    }

    // Count, least, 95th percentile (nearest rank) and most, in whole ms.
    function stats(list) {
        const a = list.filter((x) => typeof x === 'number').sort((x, y) => x - y);
        if (!a.length) return { n: 0 };
        return { n: a.length, min: a[0], p95: a[Math.ceil(a.length * 0.95) - 1], max: a[a.length - 1] };
    }

    function text(value) {
        return JSON.stringify(value);
    }

    // A short tone as a data address: WAV, one channel, 8 bit, 8000 samples a second. `extra` adds silent
    // samples at the end, so the same tone gets another address. 0 Hz is silence.
    function tone(hz, ms, extra) {
        const rate = 8000;
        const count = Math.round(rate * ms / 1000);
        const size = count + (extra || 0);
        const bytes = [];
        const word = (s) => { for (let i = 0; i < s.length; i += 1) bytes.push(s.charCodeAt(i)); };
        const num = (n, width) => { for (let i = 0; i < width; i += 1) bytes.push(Math.floor(n / Math.pow(256, i)) % 256); };
        word('RIFF'); num(36 + size + (size % 2), 4); word('WAVEfmt ');
        num(16, 4); num(1, 2); num(1, 2); num(rate, 4); num(rate, 4); num(1, 2); num(8, 2);
        word('data'); num(size, 4);
        const rise = rate * 0.005;
        const fall = rate * 0.06;
        for (let i = 0; i < size; i += 1) {
            const gain = Math.max(0, Math.min(1, i / rise, (count - i) / fall));
            bytes.push(128 + Math.round(60 * gain * Math.sin(2 * Math.PI * hz * i / rate)));
        }
        if (size % 2) bytes.push(0);
        return 'data:audio/wav;base64,' + base64(bytes);
    }

    function base64(bytes) {
        const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
        let out = '';
        for (let i = 0; i < bytes.length; i += 3) {
            const n = bytes[i] * 65536 + (bytes[i + 1] || 0) * 256 + (bytes[i + 2] || 0);
            out += abc[Math.floor(n / 262144)] + abc[Math.floor(n / 4096) % 64]
                + (i + 1 < bytes.length ? abc[Math.floor(n / 64) % 64] : '=')
                + (i + 2 < bytes.length ? abc[n % 64] : '=');
        }
        return out;
    }

    // Empty measures for `record`.
    function measures() {
        return { own: [], seen: [], atStart: { old: 0, new: 0 }, afterWrite: { old: 0, new: 0 } };
    }

    // For the pages that write only on events (P3 to P6). Two writes: the first makes the change, the second is
    // the next write that sees it. `change(g, now)` returns g itself when nothing changes. `summary(g)` gives
    // the part of the report that belongs to the page.
    function record(change, summary) {
        const now = Date.now();
        const before = api.state.game.n;
        let mine = null;
        const add = (list, x) => list.concat(x).slice(-300);
        const count = (c, isOld) => (isOld ? { old: c.old + 1, new: c.new } : { old: c.old, new: c.new + 1 });
        const draw = (g) => ({
            ...g,
            report: text({
                ...summary(g),
                writes: g.n,
                ownLagMs: stats(g.m.own),
                seenLagMs: stats(g.m.seen),
                apiStateAtStart: g.m.atStart,
                apiStateAfterWrite: g.m.afterWrite,
            }),
        });
        api.setState('game', ({ currentValue: g }) => {
            const next = change(g, now);
            if (next === g) return g;
            mine = g.n + 1;
            // From `next`, so that a reset of the measures holds.
            const m = { ...next.m, own: add(next.m.own, Date.now() - now), atStart: count(next.m.atStart, before < g.n) };
            return draw({ ...next, n: mine, m });
        });
        api.setState('game', ({ currentValue: g }) => {
            if (mine === null || g.n < mine) return g;
            const m = { ...g.m, seen: add(g.m.seen, Date.now() - now),
                afterWrite: count(g.m.afterWrite, api.state.game.n < g.n) };
            return draw({ ...g, m });
        });
    }

    return { NAMES, LETTERS, look, square, board, stats, text, tone, measures, record };
}
