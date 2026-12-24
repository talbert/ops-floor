function handler({ api, event, helpers, imports }) {
    // save_score has answered. The answer can be a refusal.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    shift.saved(event);
}
