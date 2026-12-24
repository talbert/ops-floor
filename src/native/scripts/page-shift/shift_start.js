function handler({ api, event, helpers, imports }) {
    // Start, Play again, or the button of a sub-page.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    shift.start();
}
