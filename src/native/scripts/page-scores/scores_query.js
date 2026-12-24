function handler({ api, event, helpers, imports }) {
    // Another page of the list, or everything again with the newest scores.
    const scores = imports['x_906694_opsfloor.floor_scores'](api, helpers);
    if (event.elementId === 'score_pages') {
        const page = Number(event.payload && event.payload.value);
        if (page >= 0 && page !== api.state.page_number) scores.turnTo(page);
        return;
    }
    api.setState('news', () => false);
    api.setState('status', () => 'loading');
    scores.readSoon('high_scores', 'score_count', ...scores.OWN);
}
