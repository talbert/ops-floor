function handler({ api, event, helpers, imports }) {
    // P1. Clears the timer that another script made, by the id in the state. Then it waits and counts
    // timers that fired although they were cleared.
    const tools = imports['x_906694_ofprobe.probe_tools'](api, helpers);
    api.setState('game', ({ currentValue: g }) => {
        helpers.timing.clearTimeout(g.timer);
        g.spare.forEach((id) => helpers.timing.clearTimeout(id));
        const hadTimer = g.timer !== null;
        const round = g.round + 1;
        helpers.timing.setTimeout(() => check(round, hadTimer), 1500);
        return { ...g, round, seq: g.seq + 1, timer: null, step: 0, ghosts: 0, spare: [],
            view: { s0: tools.square(5, 'idle', 0) } };
    });
    api.setState('report', tools.text({ probe: 'P1', status: 'reset, wait 1.5 s' }));

    function check(round, hadTimer) {
        api.setState('game', ({ currentValue: g }) => {
            if (g.round === round) {
                helpers.timing.setTimeout(() => api.setState('report', tools.text({
                    probe: 'P1', status: 'reset', clearedARunningTimer: hadTimer, oldTimersThatFired: g.ghosts,
                })), 0);
            }
            return g;
        });
    }
}
