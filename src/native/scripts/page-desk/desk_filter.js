/** The filter of the condition builder becomes the filter of the list. */
function handler({ api, event }) {
    const query = event.payload && event.payload.value;
    if (typeof query === 'string' && query !== api.state.desk_query) api.setState('desk_query', query);
}
