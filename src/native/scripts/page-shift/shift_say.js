function handler({ api, event, helpers, imports }) {
    // Sends a message to the screen reader. A loss is urgent.
    const { text, urgent } = event.payload;
    if (text) api.emit('SEISMIC_ARIA_LIVE_REGION_UPDATE_REQUESTED', { message: text, type: urgent ? 'assertive' : 'polite', replaceContent: false, triggers: '' });
}
