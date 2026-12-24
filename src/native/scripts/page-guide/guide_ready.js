function handler({ api, event, helpers, imports }) {
    // The page is open. The address may name a tab of the guide.
    const { name } = event.payload || {}; // a changed property comes with its name
    if (name && name !== 'tab') return;
    if (!name) {
        helpers.screen.updateStatus({ title: 'How to play' });
        helpers.timing.setTimeout(() => helpers.screen.updateStatus({ title: 'How to play' }), 100);
    }
    const index = ['runbook', 'live-queue', 'keys', 'pace', 'access', 'true'].indexOf(String(api.context.props.tab || '').replace('_', '-'));
    if (index >= 0) api.setState('tab_index', () => index);
}
