function handler({ api, event, helpers, imports }) {
    // The player has chosen a mode (a card or a radio button) or a pace. The three best scores follow.
    const next = { mode: api.state.mode, pace: api.state.pace };
    const value = event.payload && event.payload.value;
    if (event.elementId === 'runbook_card') next.mode = 'runbook';
    else if (event.elementId === 'live_queue_card') next.mode = 'live_queue';
    else if (event.elementId === 'mode_choice' && ['runbook', 'live_queue'].includes(value)) next.mode = value;
    else if (event.elementId === 'pace_choice' && ['standard', 'relaxed'].includes(value)) next.pace = value;
    if (next.mode === api.state.mode && next.pace === api.state.pace) return;
    api.setState('mode', () => next.mode);
    api.setState('pace', () => next.pace);
    api.emit('MACROPONENT_VIEWPORT_LOAD_REQUESTED', { viewportElementId: 'top_area', route: 'top-three', fields: {}, params: next });
}
