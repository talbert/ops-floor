function handler({ api, event }) {
    // Builds the lines of the comparison: one for each picked fact, the first shift on the left.
    const chosen = event.payload && event.payload.items;
    let facts = api.state.facts;
    if (chosen) {
        const flat = (Array.isArray(chosen) ? chosen : Object.values(chosen)).flat();
        facts = flat.map((one) => (typeof one === 'string' ? one : one.id)).filter(Boolean);
        api.setState('facts', () => facts);
    }
    const { pair, pair_query: query } = api.state;
    const { data } = (api.data.compare_shifts || {}).output || {};
    const { x_906694_opsfloor_score: scores } = (data && data.GlideRecord_Query) || {};
    const found = [...((scores && scores._results) || []), ...((api.data.compare_rows || {}).results || [])];
    const keyOf = (row) => (row.sys_id && row.sys_id.value) || (row._row_data && row._row_data.uniqueValue);
    const [left, right] = pair.map((id) => found.find((row) => keyOf(row) === id));
    if (!left || !right) {
        api.setState('compared', () => []);
        if (pair.length === 2 && api.state.read_again !== query) {
            // Our broker did not give both rows. The stock look-up tries once more.
            api.setState('read_again', () => query);
            api.data.compare_rows.refresh();
        } else if (pair.length === 2) api.setState('compare_note', () => 'One of the two shifts cannot be read. Close the comparison and pick two again.');
        return;
    }
    const names = api.state.fact_names[api.state.fact_table];
    const text = (row, name) => {
        const shown = row[name] && row[name].displayValue;
        return shown === undefined || shown === null || shown === '' ? 'None' : String(shown);
    };
    const line = (name, heading) => ({ name, contentType: 'string', heading, originalContent: text(left, name), changedContent: text(right, name) });
    api.setState('compared', () => [line('number', 'Shift'), line('player', 'Player'), line('plan', 'Shift plan'), ...facts.filter((name) => names[name]).map((name) => line(name, names[name].label))]);
}
