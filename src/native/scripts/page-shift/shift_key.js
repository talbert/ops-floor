function handler({ api, event, helpers, imports }) {
    // A letter in the key pad.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    shift.control.key(event.payload, Date.now());
}
