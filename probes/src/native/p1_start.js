function handler({ api, event, helpers, imports }) {
    // P1. Ten steps of 600 ms with the one timer of the design, then twenty timers that are cleared.
    const tools = imports['x_906694_ofprobe.probe_tools'](api, helpers);
    const STEPS = 10;
    const STEP = 600;
    const CLEARED = 20;

    // Measures stay here during the run, so that they add no writes.
    const runs = []; // for each setState call: how often its update function ran
    const own = [];
    const seen = [];
    const steps = [];
    const current = { old: 0, new: 0 };
    const outerApi = { old: 0, new: 0 };
    const innerApi = { old: 0, new: 0 };
    const cleared = {}; // by timer id: this timer was cleared
    let clearedFired = 0;
    let firedBeforeClear = 0; // late page: the timer was due before the clear, so it proves nothing
    let controlFired = 0;
    let last = 0; // seq of the newest write of this script
    let done = false;

    function write(change) {
        const at = Date.now();
        const id = runs.push(0) - 1;
        api.setState('game', ({ currentValue, api: inner }) => {
            runs[id] += 1;
            own.push(Date.now() - at);
            const next = change(currentValue, inner);
            last = next.seq;
            return next;
        });
        // The next write that sees it. It returns the same value.
        api.setState('game', ({ currentValue }) => {
            if (currentValue.seq >= last) seen.push(Date.now() - at);
            return currentValue;
        });
    }

    const note = (c, isOld) => { c[isOld ? 'old' : 'new'] += 1; };

    function schedule(g, due, then) { // only inside an update function
        helpers.timing.clearTimeout(g.timer);
        const { round } = g;
        const seq = g.seq + 1;
        const timer = due === null ? null
            : helpers.timing.setTimeout(() => then(round, seq), Math.max(0, g.base + due - Date.now()));
        return { ...g, seq, timer };
    }

    function tick(round, seq) {
        const real = Date.now();
        const outer = api.state.game.seq; // read in the timer, before the write
        write((g, inner) => {
            // Before the guard: an old value fails the guard, and would never be counted after it.
            if (g.round <= round) note(current, g.seq < last);
            if (g.round !== round || g.seq !== seq) return { ...g, ghosts: g.ghosts + 1 };
            const step = g.step + 1;
            note(outerApi, outer < g.seq);
            note(innerApi, inner.state.game.seq < g.seq);
            steps.push([step * STEP, real - g.base]);
            const next = { ...g, step, view: { s0: tools.square(5, step % 2 ? 'lit' : 'idle', step) } };
            return step < STEPS ? schedule(next, (step + 1) * STEP, tick) : clearTest(next);
        });
    }

    // Half of the timers are cleared at once, half later with the ids that were kept in the state.
    function clearTest(g) {
        const spare = [];
        for (let i = 0; i < CLEARED; i += 1) {
            const id = helpers.timing.setTimeout(() => {
                if (cleared[id]) clearedFired += 1;
                else firedBeforeClear += 1;
            }, 100);
            if (i % 2) clear(id);
            else spare.push(id);
        }
        helpers.timing.setTimeout(() => { controlFired += 1; }, 100);
        const kept = { ...g, spare };
        return schedule(kept, STEPS * STEP + 20, clearSpare);
    }

    function clear(id) {
        helpers.timing.clearTimeout(id);
        cleared[id] = true;
    }

    function clearSpare(round, seq) {
        write((g) => {
            if (g.round !== round || g.seq !== seq) return { ...g, ghosts: g.ghosts + 1 };
            g.spare.forEach(clear);
            return schedule({ ...g, spare: [] }, STEPS * STEP + 600, finish);
        });
    }

    function finish(round, seq) {
        write((g) => {
            if (g.round !== round || g.seq !== seq) return { ...g, ghosts: g.ghosts + 1 };
            helpers.timing.setTimeout(() => show(g, 'done'), 0);
            return { ...g, seq: g.seq + 1, timer: null };
        });
    }

    // When the clock stopped on the way, the report must say so and not stay at 'running'.
    function watch() {
        api.setState('game', ({ currentValue: g }) => {
            if (!done && g.round <= mine) helpers.timing.setTimeout(() => show(g, 'stopped before the end'), 0);
            return g;
        });
    }

    function show(g, status) {
        done = status === 'done';
        api.setState('report', tools.text({
            probe: 'P1',
            status,
            round: mine,
            stepsPlanReal: steps,
            lateMs: tools.stats(steps.map(([plan, real]) => real - plan)),
            setCalls: runs.length,
            updateRuns: runs.reduce((a, b) => a + b, 0),
            mostRunsForOneCall: Math.max(...runs),
            ownLagMs: tools.stats(own),
            seenLagMs: tools.stats(seen),
            currentValue: current,
            apiStateInTimer: outerApi,
            apiStateInUpdate: innerApi,
            clearedTimers: { made: CLEARED, fired: clearedFired, firedBeforeClear, controlFired },
            oldTimersThatFired: g.ghosts,
            timerIdType: typeof g.timer,
        }));
    }

    api.setState('report', tools.text({ probe: 'P1', status: 'running' }));
    let mine = 0; // the round of this run
    write((g) => {
        mine = g.round + 1;
        return schedule({
            ...g, round: mine, base: Date.now(), step: 0, ghosts: 0, spare: [],
            view: { s0: tools.square(5, 'idle', 0) },
        }, STEP, tick);
    });
    helpers.timing.setTimeout(watch, 7800);
}
