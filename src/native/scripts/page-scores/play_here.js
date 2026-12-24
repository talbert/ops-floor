function evaluateEvent({ api, event }) {
    // Where Play leads from the list: the board of its filters, and one press starts the run as in the Lobby. With both modes
    // in the list there is no one board, so the Lobby opens. With both paces the run has the standard one.
    const { mode, pace } = api.state.filters;
    const to = { external: null, multiInstField: null, navigationOptions: null, passiveNavigation: null, redirect: null, targetRoute: null, title: null };
    if (mode === 'all') return { ...to, route: 'floor', fields: {}, params: {} };
    return { ...to, route: 'shift', fields: { mode }, params: { pace: pace === 'relaxed' ? 'relaxed' : 'standard', go: String(Date.now()) } };
}
