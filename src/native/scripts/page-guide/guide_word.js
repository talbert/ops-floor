function handler({ api, event, helpers, imports }) {
    // The player has picked a service in the search field, the tree or the map. All three show the same words.
    const { value, item, node } = event.payload || {};
    const word = [item && item.id, node && node.id, value].find((id) => api.state.guide[id]);
    if (!word) return; // a layer of the tree, or an empty field
    const about = api.state.guide[word];
    api.setState('about', () => about);
    api.setState('word', () => word);
    api.setState('has_word', () => true);
}
