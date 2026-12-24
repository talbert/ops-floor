function handler({ api, event, helpers, imports }) {
    // Somebody has saved a shift. The page says so. It never changes the list of everybody by itself.
    const scores = imports['x_906694_opsfloor.floor_scores'](api, helpers);
    const { operation, data } = event.payload || {};
    const done = operation || (data && data.operation) || 'insert';
    if (done !== 'insert') return;
    api.setState('news', () => true);
    scores.readSoon(...scores.OWN); // the shift can be one of my own
}
