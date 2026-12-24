function handler({ api, event, helpers, imports }) {
    // Enter in the search field, or its button: opens the search page of the game. The id is the search view that the shell names too.
    const SEARCH_VIEW = '97a574ea53c0130084acddeeff7b12a6';
    const find = (text) => {
        const word = String(text || '').trim();
        if (word) api.emit('NAV_ITEM_SELECTED', { route: 'search', fields: { globalSearchViewConfigId: SEARCH_VIEW }, params: { searchTerm: word } });
        return Boolean(word);
    };
    const { fieldValue } = event.payload || {};
    if (typeof fieldValue === 'string') { // Enter brings the word itself
        if (!find(fieldValue)) helpers.focus('find_field');
        return;
    }
    // The field tells its word a moment after the last letter. A quick press on the button comes before that, and the page may still
    // hold the word of an earlier search. So the button always waits for the newest word.
    helpers.timing.setTimeout(() => {
        api.setState('find_word', ({ currentValue: word }) => {
            if (!find(word)) helpers.focus('find_field');
            return word;
        });
    }, 600);
}
