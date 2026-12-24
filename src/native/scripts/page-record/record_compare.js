function handler({ api }) {
    // Opens Debrief with this shift and the best other shift of the player, in the same mode and pace.
    const found = (api.data.my_best && api.data.my_best.results) || [];
    if (!found.length) return;
    api.emit('NAV_ITEM_SELECTED', { route: 'debrief', fields: {}, params: { sysId: api.context.props.sysId, other: found[0]._row_data.uniqueValue } });
}
