function handler({ api, event, helpers, imports }) {
    // How many shifts this player has saved, and the best score of each mode. A player with none sees the welcome.
    const { GRADES, gradeOf, num } = imports['x_906694_opsfloor.floor_text']();
    /** "Your best 2,391. Shift lead." for one pace, or what the mode is. */
    const taglineOf = (bests, mode, pace) => {
        const { best } = (bests[mode] || {})[pace] || {};
        return best > 0 ? `Your best ${num(best)}. ${GRADES[gradeOf(mode, pace, best) - 1]}.` : api.state.short_lines[mode];
    };
    // With no answer the page still goes on: it shows the shift of the day as for a known player.
    api.setState('numbers', ({ currentValue: old }) => (old.is_settled ? old : { ...old, is_settled: true }));
    if (String(event.name).endsWith('FAILED')) return;
    const answer = api.data.my_numbers.output || api.data.my_numbers;
    const numbers = (answer && answer.result) || answer || {};
    const shifts = Number(numbers.shifts);
    if (numbers.shifts === undefined || numbers.shifts === null || !(shifts >= 0)) return;
    api.setState('numbers', () => ({ is_known: true, is_settled: true, is_new: shifts === 0, shifts }));
    const bests = numbers.modes || {};
    const { pace } = api.state;
    api.setState('bests', () => bests);
    api.setState('taglines', () => ({ runbook: taglineOf(bests, 'runbook', pace), live_queue: taglineOf(bests, 'live_queue', pace) }));
}
