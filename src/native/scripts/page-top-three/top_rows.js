function handler({ api, event, helpers, imports }) {
    // The scores are here, best first. The same player can stand here more than once.
    const field = (row, name) => row[name] || {};
    const rows = (api.data.high_scores.results || []).map((row, i) => ({
        place: `${i + 1}.`, player: field(row, 'player').displayValue || 'A player', score: Number(field(row, 'score').value || 0).toLocaleString('en-US'),
    }));
    api.setState('rows', () => rows);
    api.setState('is_empty', () => rows.length === 0);
}
