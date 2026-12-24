function handler({ api, event, helpers, imports }) {
    // One mode and one span of days for all charts.
    const scores = imports['x_906694_opsfloor.floor_scores'](api, helpers);
    const { value } = event.payload || {};
    const next = { ...api.state.stats };
    if (event.elementId === 'stats_mode') next.mode = (value && value[0]) || 'all';
    else if (String(event.name).endsWith('VALUE_START_SET')) next.from = String(value || '').slice(0, 10);
    else if (String(event.name).endsWith('VALUE_END_SET')) next.to = String(value || '').slice(0, 10);
    const query = scores.statsQuery(next);
    api.setState('stats', () => next);
    api.setState('stats_query', () => query.all);
    api.setState('stats_mine', () => query.mine);
}
