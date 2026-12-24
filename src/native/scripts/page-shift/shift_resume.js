function handler({ api, event, helpers, imports }) {
    // Resume: 3, 2, 1, and the clock runs again.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    shift.control.resume();
}
