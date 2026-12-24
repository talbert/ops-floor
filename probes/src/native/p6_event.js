function handler({ api, event, helpers, imports }) {
    // P6. Start plays the list of tones. The same script logs what the player sends back.
    const tools = imports['x_906694_ofprobe.probe_tools'](api, helpers);
    const id = event.elementId;
    const kind = String(event.name).split('#').pop();
    const EVERY = 700;
    const LONG = 120;

    const line = (g, now, ...cells) => g.log.concat([[now - (g.t0 || now), ...cells]]).slice(-80);

    const summary = (g) => {
        const played = g.cues.map((c) => c.playedMs).filter((x) => x !== null);
        const changes = g.cues.filter((c) => c.kind === 'change');
        return {
            probe: 'P6',
            status: g.status,
            t0: g.t0,
            toneMs: LONG,
            planEveryMs: EVERY,
            realEveryMs: tools.stats(g.cues.slice(1).map((c, i) => c.at - g.cues[i].at)),
            changes: changes.length,
            changesPlayed: changes.filter((c) => c.playedMs !== null).length,
            playedAfterMs: tools.stats(played),
            playedOver100: played.filter((x) => x >= 100).length,
            endedAfterPlayedMs: tools.stats(g.cues.map((c) => (c.endedMs === null || c.playedMs === null ? null : c.endedMs - c.playedMs))),
            events: g.counts,
            cuesKindPlayedEnded: g.cues.map((c) => [c.kind, c.playedMs, c.endedMs]),
            logMsCueEvent: g.log,
        };
    };

    // 20 changes, then the same address, the same tone with another address, and one tone with the sound off.
    function list() {
        const hz = [587, 659, 784, 880, 330, 392, 440, 523, 196, 220, 262, 294];
        const cues = [];
        for (let i = 0; i < 20; i += 1) cues.push({ kind: 'change', source: tools.tone(hz[i % 12], LONG, i < 12 ? 0 : 2), muted: false });
        const same = tools.tone(440, LONG, 0);
        cues.push({ kind: 'first of two', source: same, muted: false });
        cues.push({ kind: 'same address', source: same, muted: false });
        cues.push({ kind: 'same tone, new address', source: tools.tone(440, LONG, 2), muted: false });
        cues.push({ kind: 'muted', source: tools.tone(523, LONG, 4), muted: true });
        cues.push({ kind: 'sound on again', source: tools.tone(659, LONG, 4), muted: false });
        return cues;
    }

    function step(round, seq, cues, i) {
        tools.record((g, now) => {
            if (g.round !== round || g.seq !== seq) return g;
            const before = g.cues[g.cues.length - 1];
            const missed = before && before.playedMs === null ? { ...g, log: line(g, now, g.cues.length, 'NO_PLAYED') } : g;
            if (i >= cues.length) return { ...missed, timer: null, status: 'done' };
            const cue = cues[i];
            return next({ ...missed, tone: [cue.source], muted: cue.muted,
                cues: g.cues.concat({ kind: cue.kind, at: now, playedMs: null, endedMs: null }),
                log: line(missed, now, i + 1, 'CHANGE ' + cue.kind) }, cues, i + 1, EVERY);
        }, summary);
    }

    function next(g, cues, i, wait) { // only inside an update function
        helpers.timing.clearTimeout(g.timer);
        const { round } = g;
        const seq = g.seq + 1;
        return { ...g, seq, timer: helpers.timing.setTimeout(() => step(round, seq, cues, i), wait) };
    }

    const clean = (g, now) => ({ ...g, round: g.round + 1, t0: now, cues: [], counts: {}, log: [], m: tools.measures() });

    if (id === 'start') {
        const cues = list(); // made once, before the first tone
        tools.record((g, now) => next({ ...clean(g, now), status: 'running, about 18 s' }, cues, 0, 300), summary);
    } else if (id === 'reset') {
        tools.record((g, now) => {
            helpers.timing.clearTimeout(g.timer);
            return { ...clean(g, now), seq: g.seq + 1, timer: null, muted: false, status: 'ready' };
        }, summary);
    } else {
        // PLAYED, ENDED, PAUSED or anything else that the player sends.
        tools.record((g, now) => {
            const last = g.cues[g.cues.length - 1];
            const field = { PLAYED: 'playedMs', ENDED: 'endedMs' }[kind];
            const cues = last && field && last[field] === null
                ? g.cues.slice(0, -1).concat({ ...last, [field]: now - last.at }) : g.cues;
            return { ...g, cues, counts: { ...g.counts, [kind]: (g.counts[kind] || 0) + 1 },
                log: line(g, now, g.cues.length, kind) };
        }, summary);
    }
}
