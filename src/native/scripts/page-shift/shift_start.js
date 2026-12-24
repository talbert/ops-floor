function handler({ api, event, helpers, imports }) {
    // Start, Play again, or the button of a sub-page. Play again needs no count.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    shift.start({ again: event.elementId === 'again_button' || String(event.name).endsWith('PLAY_AGAIN_REQUESTED') });
}
