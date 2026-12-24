function handler({ api, event, helpers, imports }) {
    // The scores of this page of the list are here.
    const scores = imports['x_906694_opsfloor.floor_scores'](api, helpers);
    const cards = scores.cards(api.data.high_scores.results, Number(api.state.offset));
    api.setState('rows', () => cards);
    api.setState('status', () => (cards.length ? 'ready' : 'empty'));
}
