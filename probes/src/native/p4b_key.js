function handler({ api, event, helpers, imports }) {
    // P4 again. Three key pads with different settings, and the squares in a Repeater.
    const log = imports['x_906694_ofprobe.probe_log'](api, helpers);
    const id = event.elementId;
    const kind = String(event.name).split('#').pop();
    const payload = event.payload || {};
    const KEYS = 'qwerasdfzxcv12pm';
    const empty = { inputs: 0, taken: 0, letters: '', held: 0, ignored: 0, pastes: 0, removed: 0, noData: 0, blurs: 0, invalidSets: 0, field: '', last: null, leftAt: 0 };

    if (id === 'reset') { log.reset(); return; }
    if (id.indexOf('focus_') === 0) {
        log.note(event);
        helpers.focus('pad_' + id.slice(6));
        return;
    }

    if (id.indexOf('pad_') !== 0) {
        // A square. All twelve have the same element id, so the number comes from the item of the Repeater.
        const context = (event.context && event.context.item) || {};
        const item = context.value || {};
        const now = Date.now();
        const left = (api.state.game.facts.pad_a || empty).leftAt;
        const back = left > 0 && now - left < 500;
        log.note(event, (g) => {
            const seen = g.facts.squares || { clicks: 0, numbers: [], noNumber: 0, focusBack: 0 };
            return { squares: { clicks: seen.clicks + 1, numbers: seen.numbers.concat([item.square]).slice(-12),
                noNumber: seen.noNumber + (typeof item.square === 'number' ? 0 : 1), focusBack: seen.focusBack + (back ? 1 : 0), itemKeys: Object.keys(item) } };
        });
        if (back) helpers.focus('pad_a');
        return;
    }

    log.note(event, (g, now) => {
        const pad = Object.assign({}, empty, g.facts[id]);
        const field = String(payload.fieldValue !== undefined ? payload.fieldValue : payload.value || '');
        if (kind === 'INVALID_SET') pad.invalidSets += 1;
        if (kind === 'VALUE_SET') pad.blurs += 1;
        if (kind !== 'INPUT') return { [id]: Object.assign(pad, { leftAt: now }) };

        pad.inputs += 1;
        let typed = payload.data;
        if (typed === undefined) {
            // An older form of the event has no `data`: take what is new at the end of the field.
            pad.noData += 1;
            typed = field.length > pad.field.length ? field.slice(pad.field.length) : null;
        }
        if (typed === null) {
            // No letter was typed: a paste makes the field longer, a deletion makes it shorter.
            if (field.length > pad.field.length) pad.pastes += 1;
            else pad.removed += 1;
        } else {
            String(typed).toLowerCase().split('').forEach((letter) => {
                if (KEYS.indexOf(letter) < 0) { pad.ignored += 1; return; }
                if (pad.last && pad.last[0] === letter && now - pad.last[1] < 70) pad.held += 1;
                else { pad.taken += 1; pad.letters = (pad.letters + letter).slice(-40); }
                pad.last = [letter, now];
            });
        }
        pad.field = field.slice(-60);
        return { [id]: pad };
    });
}
