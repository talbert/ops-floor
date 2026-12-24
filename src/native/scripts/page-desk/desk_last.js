/** The last ten shifts of all players, one line for each. */
function handler({ api }) {
    const TABLE = 'x_906694_opsfloor_score';
    const { GlideRecord_Query: query } = (api.data.last_shifts.output || {}).data || {};
    const { _results: results } = (query || {})[TABLE] || {};
    const text = (cell) => (cell && (cell.displayValue || cell.value)) || '';
    const rows = (Array.isArray(results) ? results : []).filter((row) => row && row._row_data).map((row) => ({
        id: row._row_data.uniqueValue, table: TABLE, number: text(row.number) || 'Open', when: text(row.sys_created_on),
        text: [text(row.player), text(row.mode), text(row.pace), `${text(row.score) || 0} points`].filter(Boolean).join(', '),
    }));
    api.setState('last', { rows, count: rows.length });
}
