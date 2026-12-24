function handler({ api, event, helpers, imports }) {
    // Round 2. Writes one line in the report for each event. The page does the rest with its own handlers.
    const log = imports['x_906694_ofprobe.probe_log'](api, helpers);
    if (event.elementId === 'reset') log.reset();
    else log.note(event);
}
