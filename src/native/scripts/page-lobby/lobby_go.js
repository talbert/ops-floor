function handler({ api, event, helpers, imports }) {
    // One press on Play opens the floor and starts the run: `go` is the moment of this press, and the floor uses it once.
    // A saved plan opens without a start, because its notice about practice has a button of its own.
    if (['play_daily', 'play_daily_quiet'].includes(event.elementId)) {
        const { mode, plan } = api.state.daily;
        api.emit('NAV_ITEM_SELECTED', { route: 'shift', fields: { mode }, params: { pace: api.state.pace, plan, go: String(Date.now()) } });
        return;
    }
    const mode = { play_first: 'runbook', play_runbook: 'runbook', play_live_queue: 'live_queue' }[event.elementId];
    const plan = mode ? null : event.context.item.value;
    api.emit('NAV_ITEM_SELECTED', plan
        ? { route: 'shift', fields: { mode: plan.mode }, params: { pace: plan.pace, plan: plan.sys_id } }
        : { route: 'shift', fields: { mode }, params: { pace: api.state.pace, go: String(Date.now()) } });
}
