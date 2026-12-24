function handler({ api, event, helpers, imports }) {
    // P3. Logs each click of a square, or starts again.
    const tools = imports['x_906694_ofprobe.probe_tools'](api, helpers);
    const id = event.elementId;
    const names = { square_0: 5, square_1: 0, square_2: 1, square_3: 2, square_4: 3 };

    tools.record((g, now) => {
        if (id === 'reset') {
            const view = {};
            Object.keys(names).forEach((key) => { view[key.replace('square_', 's')] = tools.square(names[key], 'idle', 0); });
            return { ...g, t0: 0, last: 0, log: [], counts: {}, other: 0, gaps: [], m: tools.measures(), view };
        }
        const t0 = g.t0 || now;
        const gap = g.last ? now - g.last : null;
        const known = names[id] !== undefined;
        const count = (g.counts[id] || 0) + 1;
        const log = g.log.concat([[now - t0, id, gap, Object.keys(event.payload || {}).join(' ')]]).slice(-40);
        const next = { ...g, t0, last: now, log, counts: { ...g.counts, [id]: count },
            gaps: gap === null ? g.gaps : g.gaps.concat(gap).slice(-300), other: g.other + (known ? 0 : 1) };
        if (!known) return next;
        const square = tools.square(names[id], count % 2 ? 'lit' : 'idle', count);
        return { ...next, view: { ...g.view, [id.replace('square_', 's')]: {
            ...square, name: tools.NAMES[names[id]] + ', ' + count + (count === 1 ? ' press' : ' presses') } } };
    }, (g) => ({
        probe: 'P3',
        status: 'ready',
        t0: g.t0,
        clicks: Object.keys(g.counts).reduce((sum, key) => sum + g.counts[key], 0),
        counts: g.counts,
        unknownElement: g.other,
        gapMs: tools.stats(g.gaps),
        gapsUnder70: g.gaps.filter((x) => x < 70).length,
        logMsElementGapPayload: g.log,
    }));
}
