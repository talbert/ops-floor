function handler({ api, event, helpers, imports }) {
    // The settings of the player are here: the sound, the steps in words, the notices, the look of a lit square, and less motion.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    shift.loaded();
}
