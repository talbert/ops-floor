function include({ imports }, api, helpers) {
    // The report of the round 2 pages. Each event becomes one line, and the answers of the data resources are
    // read at the same time. A wanted thing is a count or a fact. State `game`: n, t0, probe, data, wanted, counts, log, facts, report.

    const isObject = (x) => x !== null && typeof x === 'object';

    // A value in short form: at most two levels, 12 keys and 80 letters.
    function short(value, depth) {
        const level = depth === undefined ? 2 : depth;
        if (typeof value === 'string') return value.length > 80 ? value.slice(0, 80) + '...' : value;
        if (typeof value === 'function') return 'function';
        if (value === undefined) return null;
        if (!isObject(value)) return value;
        if (Array.isArray(value)) {
            if (level <= 0) return 'list of ' + value.length;
            return value.slice(0, 3).map((x) => short(x, level - 1)).concat(value.length > 3 ? ['of ' + value.length] : []);
        }
        let keys = [];
        try { keys = Object.keys(value); } catch (e) { return 'object'; }
        if (level <= 0) return 'object of ' + keys.length;
        const out = {};
        keys.slice(0, 12).forEach((key) => {
            try { out[key] = short(value[key], level - 1); } catch (e) { out[key] = 'cannot be read'; }
        });
        if (keys.length > 12) out.moreKeys = keys.length - 12;
        return out;
    }

    // The answers now. A resource with no answer yet is null.
    function answers(ids) {
        const out = {};
        ids.forEach((id) => {
            try { out[id] = api.data && api.data[id] !== undefined ? short(api.data[id], 3) : null; } catch (e) { out[id] = 'cannot be read'; }
        });
        return out;
    }

    function draw(g) {
        return Object.assign({}, g, { report: JSON.stringify({
            probe: g.probe, events: g.n, missing: g.wanted.filter((key) => !g.counts[key] && !g.facts[key]), facts: g.facts, counts: g.counts,
            data: g.answers || {}, logMsEventPayload: g.log,
        }) });
    }

    // `change(g, now)` gives new facts, or null for none.
    function note(event, change) {
        const now = Date.now();
        const id = event.elementId || 'page';
        const name = String(event.name || 'event').split('#').pop().split('.').pop();
        const key = id + ' ' + name;
        const line = short(event.payload);
        const read = answers(api.state.game.data);
        api.setState('game', ({ currentValue: g }) => {
            const t0 = g.t0 || now;
            const more = change ? change(g, now) : null;
            const counts = Object.assign({}, g.counts);
            counts[key] = (counts[key] || 0) + 1;
            return draw(Object.assign({}, g, {
                n: g.n + 1, t0, counts, answers: read,
                facts: more ? Object.assign({}, g.facts, more) : g.facts,
                log: g.log.concat([[now - t0, key, line]]).slice(-25),
            }));
        });
    }

    // New facts with no event.
    function facts(change) {
        const now = Date.now();
        api.setState('game', ({ currentValue: g }) => {
            const more = change(g, now);
            return more ? draw(Object.assign({}, g, { facts: Object.assign({}, g.facts, more) })) : g;
        });
    }

    function reset() {
        api.setState('game', ({ currentValue: g }) => draw(Object.assign({}, g, { n: 0, t0: 0, counts: {}, log: [], facts: {}, answers: {} })));
    }

    return { short, answers, note, facts, reset };
}
