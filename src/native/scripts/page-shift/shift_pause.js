function handler({ api, event, helpers, imports }) {
    // The Pause button.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    shift.control.pause();
}
