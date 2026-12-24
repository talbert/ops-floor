function handler({ api, helpers }) {
    // The help shows the rules of the mode of this shift. It runs when the mode is known, and when a tab opens. The
    // load waits a moment, because the part of a new tab is not on the page at once.
    const fields = ((api.data.record || {}).form || {}).fields || {};
    const mode = fields.mode && fields.mode.value;
    if (mode !== 'runbook' && mode !== 'live_queue') return;
    helpers.timing.setTimeout(() => api.emit('MACROPONENT_VIEWPORT_LOAD_REQUESTED',
        { viewportElementId: 'help_area', route: 'help-rules', fields: {}, params: { mode } }), 200);
}
