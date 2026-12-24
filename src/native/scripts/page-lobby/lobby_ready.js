function handler({ api, event, helpers, imports }) {
    // The page opens: it names the tab and loads the three best scores. The player comes back to an open page: everything that
    // a shift can change is read again.
    const { mode, pace } = api.state;
    const load = (params) => api.emit('MACROPONENT_VIEWPORT_LOAD_REQUESTED', { viewportElementId: 'top_area', route: 'top-three', fields: {}, params });
    const { name } = event.payload || {}; // a changed property comes with its name
    if (name) {
        const { screen } = api.context.props;
        if (name !== 'screen') return;
        const active = Boolean(screen && screen.isActive);
        api.setState('was_away', () => !active);
        if (!active || !api.state.was_away) return;
        const seen = api.state.seen + 1;
        api.setState('seen', () => seen);
        // The changes until now are saved, and the board can have made newer ones. Before the first read they are not saved yet.
        if (api.state.settings_read === 'here') api.setState('settings_early', () => ({}));
        ['daily', 'my_numbers', 'plan_cards', 'preferences', 'today_count', 'ready_count'].forEach((key) => { if (api.data[key]) api.data[key].refresh(); });
        load({ mode, pace, seen: String(seen) }); // the same address would not read again
        return;
    }
    helpers.screen.updateStatus({ title: 'Play' });
    helpers.timing.setTimeout(() => helpers.screen.updateStatus({ title: 'Play' }), 100);
    load({ mode, pace });
    // The shift of the day waits for the number of shifts, but not for ever.
    helpers.timing.setTimeout(() => api.setState('numbers', ({ currentValue: old }) => (old.is_settled ? old : { ...old, is_settled: true })), 3000);
}
