function handler({ api, event, helpers, imports }) {
    // P7. An answer of the broker. Then the page asks for the number of rows.
    const log = imports['x_906694_ofprobe.probe_log'](api, helpers);
    const data = (event.payload && event.payload.data) || {};
    const answer = data.output && data.output.ok !== undefined ? data.output : (data.output || {}).result || { ok: false, code: 'broker error' };
    const mine = Object.assign({ through: 'broker' }, answer);
    log.note(event, (g) => (!mine.run_id || g.facts.runId === mine.run_id ? { answers: (g.facts.answers || []).concat([mine]) } : null));
    if (mine.run_id) api.data.p7_count.execute({ run_id: mine.run_id });
}
