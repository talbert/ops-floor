function handler({ api, event, helpers, imports }) {
    // save_score gave no answer.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    shift.saveFailed();
}
