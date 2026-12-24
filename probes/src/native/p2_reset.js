function handler({ api, event, helpers, imports }) {
    // P2. Stops the run and draws the empty board.
    const tools = imports['x_906694_ofprobe.probe_tools'](api, helpers);
    api.setState('game', ({ currentValue: g }) => {
        helpers.timing.clearTimeout(g.timer);
        return { ...g, round: g.round + 1, seq: g.seq + 1, timer: null, wrote: 0, view: tools.board(g.kind) };
    });
    api.setState('times', '');
    api.setState('report', tools.text({ probe: 'P2', status: 'ready' }));
}
