/** Writes the plans of each state, and my own drafts, as cards. It runs when one of the five reads has ended. */
function handler({ api }) {
    const LISTS = { draft: 'draft_plans', ready: 'ready_plans', played: 'played_plans', retired: 'retired_plans', mine: 'my_drafts' };
    const text = (cell) => (cell && (cell.displayValue || cell.value)) || '';
    const board = {};
    for (const [key, name] of Object.entries(LISTS)) {
        const { results } = api.data[name] || {};
        const plans = (Array.isArray(results) ? results : []).filter((row) => row && row._row_data && row._row_data.uniqueValue).map((row) => ({
            id: row._row_data.uniqueValue,
            name: text(row.name) || text(row.number),
            about: [text(row.number), text(row.mode), text(row.pace), text(row.owner)].filter(Boolean).join(', '),
        }));
        board[key] = { plans, count: plans.length };
    }
    api.setState('board', board);
}
