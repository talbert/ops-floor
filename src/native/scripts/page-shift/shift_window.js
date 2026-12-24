function handler({ api, event, helpers, imports }) {
    // The window of the pause has opened or closed.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    shift.windowMoved(event.name.endsWith('#OPENED'));
}
