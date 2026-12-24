function handler({ api, event, helpers, imports }) {
    // P4. One script for the key pad, the square and the buttons.
    const tools = imports['x_906694_ofprobe.probe_tools'](api, helpers);
    const id = event.elementId;
    const kind = String(event.name).split('#').pop();
    const payload = event.payload || {};
    const KEYS = 'qwerasdfzxcv12pm';

    // The whole text of the field.
    const field = String(payload.fieldValue !== undefined ? payload.fieldValue : (payload.value || ''));

    tools.record((g, now) => {
        const t0 = g.t0 || now;
        const line = (...cells) => g.log.concat([[now - t0, ...cells]]).slice(-60);

        if (id === 'reset') {
            // The text stays in the field, so the count of used letters is its length.
            return { ...g, t0: 0, last: null, typed: g.length, log: [], times: [], inputs: 0, taken: 0, dropped: 0, ignored: 0,
                pastes: 0, shorter: 0, blurs: 0, invalid: 0, waiting: false, afterClick: 0, clicks: 0,
                m: tools.measures(), square: tools.square(5, 'idle', 0) };
        }
        if (id === 'start') return { ...g, t0, log: line('START') };
        if (id === 'error_line') return { ...g, t0, quiet: !g.quiet, log: line('ERROR LINE ' + (g.quiet ? 'ON' : 'OFF')) };
        if (id === 'square_0') {
            return { ...g, t0, clicks: g.clicks + 1, waiting: true, log: line('CLICK'),
                square: tools.square(5, g.clicks % 2 ? 'idle' : 'lit', g.clicks + 1) };
        }
        if (kind !== 'INPUT') {
            return { ...g, t0, blurs: g.blurs + (kind === 'VALUE_SET' ? 1 : 0), invalid: g.invalid + (kind === 'INVALID_SET' ? 1 : 0),
                log: line(kind, field.length) };
        }

        if (field.length < g.typed) {
            return { ...g, t0, inputs: g.inputs + 1, typed: field.length, length: field.length, shorter: g.shorter + 1, log: line('SHORTER', field.length) };
        }
        const letters = field.slice(g.typed).toLowerCase();
        let { last, taken, dropped, ignored } = g;
        letters.split('').forEach((letter) => {
            if (KEYS.indexOf(letter) < 0) { ignored += 1; return; }
            // A held key: the same letter less than 70 ms after the last one. Its time counts as the last one.
            if (last && last.key === letter && now - last.at < 70) dropped += 1;
            else taken += 1;
            last = { key: letter, at: now };
        });
        return { ...g, t0, typed: field.length, length: field.length, last, taken, dropped, ignored,
            pastes: g.pastes + (letters.length > 1 ? 1 : 0),
            inputs: g.inputs + 1,
            times: g.times.concat(now).slice(-300),
            afterClick: g.afterClick + (g.waiting ? 1 : 0), waiting: false,
            log: line('INPUT', letters, field.length) };
    }, (g) => ({
        probe: 'P4',
        status: 'ready',
        t0: g.t0,
        inputs: g.inputs,
        taken: g.taken,
        droppedAsHeld: g.dropped,
        ignored: g.ignored,
        moreThanOneLetter: g.pastes,
        shorter: g.shorter,
        gapMs: tools.stats(g.times.slice(1).map((x, i) => x - g.times[i])),
        valueSet: g.blurs,
        invalidSet: g.invalid,
        errorLineOff: g.quiet,
        clicks: g.clicks,
        clicksThenTyped: g.afterClick,
        logMsKind: g.log,
    }));

    if (id === 'start' || id === 'square_0') helpers.focus('key_pad');
}
