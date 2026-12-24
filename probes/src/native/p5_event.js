function handler({ api, event, helpers, imports }) {
    // P5. Logs each page event, runs a timer of one second, and has the buttons for leaving the page.
    const tools = imports['x_906694_ofprobe.probe_tools'](api, helpers);
    const id = event.elementId;
    const name = String(event.name).split('.').pop();
    const EVERY = 1000;
    const buttons = ['start', 'reset', 'leave', 'dirty_helper', 'dirty_event', 'clean'];

    const activeOf = (value) => (value && typeof value === 'object' && typeof value.isActive === 'boolean' ? value.isActive : null);
    // A page event can carry a value that JSON cannot write. That must not lose the event.
    const short = (value) => {
        try { return String(JSON.stringify(value)).slice(0, 160); } catch (e) { return 'no JSON: ' + typeof value; }
    };
    const trace = (words) => console.info('[ofprobe p5] ' + Date.now() + ' ' + words);

    const summary = (g) => ({
        probe: 'P5',
        status: g.timer === null ? 'ready' : 'running',
        pageCopy: g.copy,
        t0: g.t0,
        readyEvents: g.ready,
        active: g.active,
        heardInactive: g.heardOff,
        heardActive: g.heardOn,
        ticks: g.ticks,
        planEveryMs: EVERY,
        realEveryMs: tools.stats(g.gaps),
        ticksWhileInactive: g.ticksAway,
        away: g.away,
        logMsEvent: g.log,
    });

    const line = (g, now, ...cells) => g.log.concat([[now - (g.t0 || now), ...cells]]).slice(-60);

    function tick(round, seq) {
        tools.record((g, now) => {
            if (g.round !== round || g.seq !== seq) return g;
            const gap = now - g.lastTick;
            const isAway = g.active === false;
            const away = isAway && g.away.length
                ? g.away.slice(0, -1).concat({ ...g.away[g.away.length - 1],
                    ticks: g.away[g.away.length - 1].ticks + 1, longestMs: Math.max(g.away[g.away.length - 1].longestMs, gap) })
                : g.away;
            return schedule({ ...g, away, ticks: g.ticks + 1, lastTick: now, gaps: g.gaps.concat(gap).slice(-300),
                ticksAway: g.ticksAway + (isAway ? 1 : 0) });
        }, summary);
        trace('tick ' + seq);
    }

    function schedule(g) { // only inside an update function
        helpers.timing.clearTimeout(g.timer);
        const { round } = g;
        const seq = g.seq + 1;
        return { ...g, seq, timer: helpers.timing.setTimeout(() => tick(round, seq), EVERY) };
    }

    tools.record((g, now) => {
        const t0 = g.t0 || now;
        const base = { ...g, t0, copy: g.copy || Math.random().toString(36).slice(2, 8) };

        if (id === 'reset') {
            helpers.timing.clearTimeout(g.timer);
            return { ...base, t0: now, round: g.round + 1, seq: g.seq + 1, timer: null, ticks: 0, ticksAway: 0, gaps: [], away: [],
                heardOff: 0, heardOn: 0, log: [[0, 'RESET']], m: tools.measures() };
        }
        if (id === 'start') return schedule({ ...base, round: g.round + 1, lastTick: now, log: line(base, now, 'START') });
        if (buttons.indexOf(id) >= 0) return { ...base, log: line(base, now, 'BUTTON ' + id) };

        // A page event.
        const payload = event.payload || {};
        if (payload.name !== 'screen') {
            const props = (api.context && api.context.props) || {};
            const isReady = name === 'MACROPONENT_READY';
            return { ...base, ready: g.ready + (isReady ? 1 : 0), active: isReady && g.active === null ? activeOf(props.screen) : g.active,
                log: line(base, now, name, isReady ? short(props.screen) : short(payload)) };
        }
        const active = activeOf(payload.value);
        const turnedOff = active === false && g.active !== false;
        const turnedOn = active === true && g.active === false;
        let { away } = g;
        if (turnedOff) away = away.concat({ fromMs: now - t0, toMs: null, ticks: 0, longestMs: 0 }).slice(-10);
        if (turnedOn && away.length) away = away.slice(0, -1).concat({ ...away[away.length - 1], toMs: now - t0 });
        return { ...base, active: active === null ? g.active : active, away,
            heardOff: g.heardOff + (turnedOff ? 1 : 0), heardOn: g.heardOn + (turnedOn ? 1 : 0),
            log: line(base, now, name, 'screen', 'isActive ' + activeOf(payload.previousValue) + ' to ' + active) };
    }, summary);

    trace(buttons.indexOf(id) >= 0 ? 'button ' + id : name + ' ' + short(event.payload));

    if (id === 'leave') api.emit('NAV_ITEM_SELECTED', { route: 'p1-clock', fields: {}, params: {} });
    if (id === 'dirty_helper') helpers.screen.updateStatus({ isDirty: true });
    if (id === 'dirty_event') api.emit('SCREEN_STATUS_CHANGED', { isDirty: true });
    if (id === 'clean') {
        helpers.screen.updateStatus({ isDirty: false });
        api.emit('SCREEN_STATUS_CHANGED', { isDirty: false });
    }
}
