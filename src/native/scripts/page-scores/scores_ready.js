function handler({ api, event, helpers, imports }) {
    // The page is open, its address has changed, or the player comes back to it. The address may name a mode, a pace and a tab.
    const scores = imports['x_906694_opsfloor.floor_scores'](api, helpers);
    const { mode, pace, tab, screen } = api.context.props;
    const { name } = event.payload || {}; // a changed property comes with its name
    if (name === 'screen') {
        const active = Boolean(screen && screen.isActive);
        if (active && api.state.was_away) scores.readSoon('daily', ...scores.OWN); // a shift may have been saved meanwhile
        api.setState('was_away', () => !active);
        return;
    }
    if (name && !['mode', 'pace', 'tab'].includes(name)) return;
    if (!name) {
        helpers.screen.updateStatus({ title: 'High scores' });
        helpers.timing.setTimeout(() => helpers.screen.updateStatus({ title: 'High scores' }), 100);
    }
    if (['scores', 'today', 'mine', 'stats'].includes(tab) && name !== 'mode' && name !== 'pace') api.setState('tab', () => tab);
    if (name !== 'tab') scores.show(scores.clean({ ...api.state.filters, ...(mode ? { mode } : {}), ...(pace ? { pace } : {}) }));
}
