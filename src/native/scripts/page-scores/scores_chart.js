function handler({ api, event, helpers, imports }) {
    // A press on a bar, a point or a number shows its shifts in the first tab, best score first.
    const scores = imports['x_906694_opsfloor.floor_scores'](api, helpers);
    scores.show(scores.chartFilters(event.elementId, event.payload, api.state.stats));
    api.setState('tab', () => 'scores');
}
