function handler({ api, event, helpers, imports }) {
    // A filter has changed, or a pill took one away. All controls write the one state `filters`.
    const scores = imports['x_906694_opsfloor.floor_scores'](api, helpers);
    const old = api.state.filters;
    const next = scores.changed(old, event.elementId, event.payload);
    // The quick filter also speaks when the page itself sets it. Then nothing is new.
    if (JSON.stringify(next) !== JSON.stringify(old)) scores.show(next);
}
