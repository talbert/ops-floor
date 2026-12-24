function handler({ api, event }) {
    // P17. The script of our own controller: the first score, and the operation NEXT.
    const step = Number((event.payload || {}).step) || 0;
    if (!step) {
        const start = Number(api.context.props.start);
        if (start) api.setState('points', () => start);
        return;
    }
    const points = api.state.points + step;
    api.setState('points', () => points);
    api.emit('PROBE_CTRL#CHANGED', { points });
}
