function handler({ api, event, helpers, imports }) {
    // The run is paused. The board is hidden now, and the window opens.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    shift.paused();
}
