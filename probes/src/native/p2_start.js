function handler({ api, event, helpers, imports }) {
    // P2. Part A: 600 writes, one each 100 ms. Part B: 60 lights of 280 ms with 120 ms gaps.
    // The state names the kind of board: twelve fixed squares or a Repeater.
    const tools = imports['x_906694_ofprobe.probe_tools'](api, helpers);
    const WRITES = 600;
    const EVERY = 100;
    const LIGHTS = 60;
    const LIT = 280;
    const GAP = 120;
    const ALL = WRITES + 2 * LIGHTS;
    const B_START = WRITES * EVERY + 1000;
    const STATES = ['lit', 'incident', 'major', 'problem', 'hold', 'late', 'wrong', 'idle'];

    // Measures stay here during the run, so that they add no writes.
    const at = []; // when setState was called, ms from t0; write number n is at[n - 1]. The time to the screen counts from here.
    const ran = []; // when its update function ran
    const late = [];
    const own = [];
    const seen = [];
    const runs = [];
    const apiState = { old: 0, new: 0 };
    let shifts = 0;
    let ghosts = 0;
    let t0 = 0;

    const kindOf = (g) => g.kind;

    // Planned play time of write number n.
    function due(n) {
        if (n <= WRITES) return n * EVERY;
        const k = n - WRITES - 1;
        return B_START + Math.floor(k / 2) * (LIT + GAP) + (k % 2 ? LIT : 0);
    }

    function schedule(g) { // only inside an update function
        helpers.timing.clearTimeout(g.timer);
        const { round } = g;
        const seq = g.seq + 1;
        const timer = g.wrote >= ALL ? null
            : helpers.timing.setTimeout(() => tick(round, seq), Math.max(0, g.base + due(g.wrote + 1) - Date.now()));
        return { ...g, seq, timer };
    }

    function tick(round, seq) {
        const now = Date.now();
        const outer = api.state.game.seq;
        const id = runs.push(0) - 1;
        let mine = 0;
        api.setState('game', ({ currentValue: g }) => {
            runs[id] += 1;
            if (g.round !== round || g.seq !== seq) { ghosts += 1; return g; }
            const n = g.wrote + 1;
            const lag = now - (g.base + due(n));
            const base = lag > 100 ? g.base + lag : g.base;
            if (lag > 100) shifts += 1;
            apiState[outer < g.seq ? 'old' : 'new'] += 1;
            late.push(lag);
            at.push(now - t0);
            ran.push(Date.now() - t0);
            own.push(Date.now() - now);
            const next = schedule({ ...g, base, wrote: n, view: draw(g.view, kindOf(g), n) });
            mine = next.seq;
            if (n === ALL) helpers.timing.setTimeout(() => show(next), 300);
            return next;
        });
        // One in ten writes gets a second write that looks for it. It returns the same value.
        if (id % 10 === 0) {
            api.setState('game', ({ currentValue: g }) => {
                if (mine && g.seq >= mine) seen.push(Date.now() - now);
                return g;
            });
        }
    }

    // A new view. A square that does not change keeps its old object.
    function draw(view, kind, n) {
        const change = {};
        if (n <= WRITES) {
            change[(n - 1) % 12] = STATES[Math.floor((n - 1) / 12) % STATES.length];
        } else {
            const k = n - WRITES - 1;
            if (k === 0) for (let i = 0; i < 12; i += 1) change[i] = 'idle';
            change[(Math.floor(k / 2) * 5) % 12] = k % 2 ? 'idle' : 'lit';
        }
        const next = { ...view, screen: 'playing' };
        if (kind === 'repeater') next.squares = view.squares.slice();
        Object.keys(change).forEach((i) => {
            const square = tools.square(Number(i), change[i], n);
            if (kind === 'repeater') next.squares[i] = square;
            else next['s' + i] = square;
        });
        if (n % 10 === 0) {
            const tens = n / 10;
            next.head = view.head.map((item, i) => (i === tens % 6 ? { label: item.label, value: String(tens) } : item));
            next.line = 'Write ' + n;
            next.time = 'Time: ' + (4 - tens % 4);
            next.step = tens + ', ' + tools.NAMES[tens % 12];
        }
        return next;
    }

    function show(g) {
        const a = ran.slice(0, WRITES);
        const b = ran.slice(WRITES);
        const gaps = (list, from) => list.slice(1).map((x, i) => x - list[i]).filter((x, i) => from === null || i % 2 === from);
        const lit = gaps(b, 0);
        api.setState('times', tools.text({ t0, at }));
        api.setState('report', tools.text({
            probe: 'P2',
            board: kindOf(g),
            status: 'done',
            t0,
            A: { writes: a.length, planEveryMs: EVERY, realEveryMs: tools.stats(gaps(a, null)),
                lateMs: tools.stats(late.slice(0, WRITES)), realLengthMs: a[a.length - 1] - a[0] },
            B: { lights: lit.length, planLitMs: LIT, realLitMs: tools.stats(lit), litUnder200: lit.filter((x) => x < 200).length,
                planGapMs: GAP, realGapMs: tools.stats(gaps(b, 1)), lateMs: tools.stats(late.slice(WRITES)) },
            clockMoved: shifts,
            setCalls: runs.length,
            mostRunsForOneCall: Math.max(...runs),
            ownLagMs: tools.stats(own),
            seenLagMs: tools.stats(seen),
            apiStateInTimer: apiState,
            oldTimersThatFired: ghosts,
        }));
    }

    api.setState('times', '');
    api.setState('report', tools.text({ probe: 'P2', status: 'running, about 86 s' }));
    api.setState('game', ({ currentValue: g }) => {
        t0 = Date.now();
        return schedule({ ...g, round: g.round + 1, base: t0, wrote: 0, view: tools.board(kindOf(g)) });
    });
}
