function handler({ api, event, helpers, imports }) {
    // The true number of scores, for the row of page numbers. The answer may hold it as text.
    const { output } = api.data.score_count;
    const [first] = (output && output.data && output.data.GlideAggregate_Query) || [];
    const total = Number(first && first.count);
    api.setState('total', () => (total > 0 ? total : 0));
}
