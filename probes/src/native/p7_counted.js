function handler({ api, event, helpers, imports }) {
    // P7. The number of rows is here. When both answers are in too, this is the verdict.
    const log = imports['x_906694_ofprobe.probe_log'](api, helpers);
    const output = ((event.payload || {}).data || {}).output || {};
    const count = output.rows !== undefined ? output : output.result || {};
    log.note(event, (g) => {
        const answers = g.facts.answers || [];
        if (count.run_id !== g.facts.runId) return null;
        if (answers.length < 2) return { rows: count.rows };
        const [a, b] = answers;
        const overlap = Math.min(a.to, b.to) - Math.max(a.from, b.from);
        const results = answers.map((x) => x.result || x.code).sort().join();
        const right = count.rows === 1 && results === 'duplicate,saved';
        let verdict = right ? 'pass' : 'FAULT';
        if (right && g.facts.kind !== 'one_by_one' && !(overlap > 0)) verdict = 'one row, but the server ran the calls one after the other';
        return { rows: count.rows, overlapMs: overlap, verdict };
    });
}
