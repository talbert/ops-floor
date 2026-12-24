function handler({ api, event, helpers, imports }) {
    // My shifts: the mode, the three tiles and the calendar all lead to one query.
    const scores = imports['x_906694_opsfloor.floor_scores'](api, helpers);
    const { value, item } = event.payload || {};
    const next = { mode: api.state.mine_mode, tile: api.state.tile, day: api.state.mine_day };
    const tile = { tile_count: 'count', tile_best: 'best', tile_average: 'average', player_card: item && item.id }[event.elementId];
    if (tile) next.tile = tile;
    else if (event.elementId === 'mine_mode' && scores.MODES[value && value[0]]) [next.mode] = value;
    else if (event.elementId === 'mine_calendar') next.day = String(value || '').slice(0, 10);
    else if (event.elementId === 'all_days') next.day = '';
    const answer = api.data.my_numbers.output || {};
    const mine = scores.mine(answer.result || answer, api.data.my_shifts.results, next.mode);
    api.setState('mine', () => mine);
    api.setState('mine_mode', () => next.mode);
    api.setState('tile', () => next.tile);
    api.setState('mine_day', () => next.day);
    api.setState('mine_query', () => scores.mineQuery({ ...next, least: mine.least }));
}
