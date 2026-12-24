function handler({ api, event, helpers, imports }) {
    // Opens the floor with the choice of the player, or with a saved plan.
    const plan = event.elementId === 'play_plan' ? event.context.item.value : null;
    const { mode, pace } = plan || api.state;
    api.emit('NAV_ITEM_SELECTED', { route: 'shift', fields: { mode }, params: plan ? { pace, plan: plan.sys_id } : { pace } });
}
