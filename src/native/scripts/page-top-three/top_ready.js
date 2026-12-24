function handler({ api, event, helpers, imports }) {
    // The page that shows this part has given a mode and a pace. Without them: Runbook, standard.
    // A new `seen` says that a shift may have been saved, so the same list is read again.
    const { mode, pace } = api.context.props;
    if ((event.payload || {}).name === 'seen') {
        api.data.high_scores.refresh();
        return;
    }
    const isQueue = mode === 'live_queue';
    const isRelaxed = pace === 'relaxed';
    api.setState('is_queue', () => isQueue);
    api.setState('is_relaxed', () => isRelaxed);
    api.setState('list_query', () => `mode=${isQueue ? 'live_queue' : 'runbook'}^pace=${isRelaxed ? 'relaxed' : 'standard'}${api.state.season}`);
}
