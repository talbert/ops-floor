function handler({ api, event, helpers, imports }) {
    // Enter in the search field, or its button: opens the search page of the game. The id is the search view that the shell names too.
    const SEARCH_VIEW = '97a574ea53c0130084acddeeff7b12a6';
    const { fieldValue } = event.payload || {}; // the state comes a moment after the last letter, and Enter does not wait for it
    const word = String(typeof fieldValue === 'string' ? fieldValue : api.state.find_word || '').trim();
    if (!word) {
        helpers.focus('find_field');
        return;
    }
    api.emit('NAV_ITEM_SELECTED', { route: 'search', fields: { globalSearchViewConfigId: SEARCH_VIEW }, params: { searchTerm: word } });
}
