function handler({ api, event, helpers, imports }) {
    // The player has chosen a mode (a card) or a pace. The three best scores and the lines with the own best follow.
    if (event.elementId === 'skip_lesson') {
        // A player who knows the game sees the page of all others until they leave it. The button is gone then, so Play takes the focus.
        api.setState('skips', () => true);
        helpers.timing.setTimeout(() => helpers.focus('play_now'), 100);
        return;
    }
    const { GRADES, gradeOf, num } = imports['x_906694_opsfloor.floor_text']();
    /** "Your best 2,391. Shift lead." for one pace, or what the mode is. */
    const taglineOf = (bests, mode, pace) => {
        const { best } = (bests[mode] || {})[pace] || {};
        return best > 0 ? `Your best ${num(best)}. ${GRADES[gradeOf(mode, pace, best) - 1]}.` : api.state.short_lines[mode];
    };
    const next = { mode: api.state.mode, pace: api.state.pace };
    const value = event.payload && event.payload.value;
    if (event.elementId === 'runbook_card') next.mode = 'runbook';
    else if (event.elementId === 'live_queue_card') next.mode = 'live_queue';
    else if (event.elementId === 'pace_choice' && ['standard', 'relaxed'].includes(value)) next.pace = value;
    if (next.mode === api.state.mode && next.pace === api.state.pace) return;
    api.setState('mode', () => next.mode);
    api.setState('pace', () => next.pace);
    const { bests } = api.state;
    api.setState('taglines', () => ({ runbook: taglineOf(bests, 'runbook', next.pace), live_queue: taglineOf(bests, 'live_queue', next.pace) }));
    api.emit('MACROPONENT_VIEWPORT_LOAD_REQUESTED', { viewportElementId: 'top_area', route: 'top-three', fields: {}, params: next });
}
