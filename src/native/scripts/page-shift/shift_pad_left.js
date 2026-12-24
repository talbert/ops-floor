function handler({ api, event, helpers, imports }) {
    // The key pad has lost the focus.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    shift.control.padLeft(Date.now());
}
