function evaluateProperty({ api, helpers }) {
    // How far the player is from the first place of this list. The list and the own numbers come at two moments, and this text
    // is right after each of them. It only reads.
    const { mode, pace } = api.state.filters;
    const { results } = api.data.high_scores;
    const first = Number(results && results[0] && results[0].score && results[0].score.value) || 0;
    const answer = api.data.my_numbers.output || {};
    const { modes } = answer.result || answer;
    const best = Number(modes && modes[mode] && modes[mode][pace] && modes[mode][pace].best) || 0;
    const points = (value) => value.toLocaleString('en-US');
    // The own numbers can be late, or not come at all. Then nobody knows if there is an own score.
    if (!modes) return helpers.translateSync('First place has {0} points.', points(first));
    if (!best) return helpers.translateSync('First place has {0} points. You have no score here yet.', points(first));
    if (best >= first) return helpers.translateSync('First place is yours, with {0} points.', points(best));
    return helpers.translateSync('First place has {0} points. Your best is {1}. {2} to go.', points(first), points(best), points(first - best));
}
