function handler({ api, event, helpers, imports }) {
    // P7. Sends the same run id twice. The server looks, waits 1.5 seconds and inserts, so both calls find no row.
    const log = imports['x_906694_ofprobe.probe_log'](api, helpers);
    const WAIT = 1500;
    const kind = event.elementId;
    let runId = '';
    while (runId.length < 32) runId += Math.floor(Math.random() * 16).toString(16);

    const broker = (id, wait) => api.data[id].execute({ run_id: runId, wait_ms: wait });
    log.note(event, () => ({ kind, runId, answers: [], rows: null, overlapMs: null, verdict: 'waiting' }));

    if (kind === 'both_doors') {
        broker('p7_save', WAIT);
        // Not in the batch call of the page, so the two calls are two requests.
        helpers.snHttp('/api/x_906694_ofprobe/probe/saves/' + runId, { method: 'POST', batch: false, body: { wait_ms: WAIT } })
            .then(({ response }) => add(response && response.result ? response.result : response))
            .catch((e) => add({ ok: false, code: 'rest error', error: log.short(e, 2) }));
    }
    if (kind === 'same_door') { broker('p7_save', WAIT); broker('p7_save_2', WAIT); }
    if (kind === 'one_by_one') { broker('p7_save', 0); helpers.timing.setTimeout(() => broker('p7_save_2', 0), 2000); }

    function add(answer) {
        const mine = Object.assign({ through: 'rest' }, answer);
        log.facts((g) => (g.facts.runId === runId ? { answers: g.facts.answers.concat([mine]) } : null));
        api.data.p7_count.execute({ run_id: runId });
    }
}
