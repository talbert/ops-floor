function handler({ api, event, helpers, imports }) {
    // The saved settings of the player are here: the sound, the steps in words, the practice notice and the look of a lit square.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    shift.loaded();
}
