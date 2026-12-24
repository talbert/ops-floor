function handler({ api, event, helpers, imports }) {
    // P8. Calls the brokers. The round is the time of the call, so an old answer cannot pass for a new one.
    const log = imports['x_906694_ofprobe.probe_log'](api, helpers);
    const LIMIT = 10000;
    const now = Date.now();

    function ask(door, ms, round) {
        log.facts(() => ({ ['round ' + door]: round, ['result ' + door]: 'waiting' }));
        api.data[door].execute({ round, ms });
        helpers.timing.setTimeout(() => {
            log.facts((g) => (g.facts['round ' + door] === round && g.facts['result ' + door] === 'waiting'
                ? { ['round ' + door]: 0, ['result ' + door]: 'no answer in 10 seconds' } : null));
        }, LIMIT);
    }

    log.note(event);
    if (event.elementId === 'ask_all') ['p8_require', 'p8_plain', 'p8_module'].forEach((door) => ask(door, 0, now));
    if (event.elementId === 'ask_slow') ask('p8_slow', 12000, now);
    // Two rounds through one door. The answer of the first round must be dropped.
    if (event.elementId === 'ask_twice') { ask('p8_module', 2000, now); ask('p8_module', 0, now + 1); }
}
