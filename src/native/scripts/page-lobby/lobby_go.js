function handler({ api, event, helpers, imports }) {
    // One press on Play opens the floor and starts the run: `go` is the moment of this press, and the floor uses it once.
    // A saved plan opens without a start, because its notice about practice has a button of its own.
    if (event.elementId === 'go_on_daily') {
        // The board of the try waits, paused. With no `go` nothing starts anew. After a reload the board is empty, and Start gives the try again.
        const { mode, plan, open_pace: pace } = api.state.daily;
        api.emit('NAV_ITEM_SELECTED', { route: 'shift', fields: { mode }, params: { pace, plan } });
        return;
    }
    if (event.elementId === 'play_daily') {
        const { mode, plan } = api.state.daily;
        api.emit('NAV_ITEM_SELECTED', { route: 'shift', fields: { mode }, params: { pace: api.state.pace, plan, go: String(Date.now()) } });
        return;
    }
    const mode = event.elementId === 'play_now' ? api.state.mode : '';
    const plan = mode ? null : event.context.item.value;
    api.emit('NAV_ITEM_SELECTED', plan
        ? { route: 'shift', fields: { mode: plan.mode }, params: { pace: plan.pace, plan: plan.sys_id } }
        : { route: 'shift', fields: { mode }, params: { pace: api.state.pace, go: String(Date.now()) } });
}
