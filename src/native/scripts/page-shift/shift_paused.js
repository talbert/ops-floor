function handler({ api, event, helpers, imports }) {
    // The run is paused. The board is hidden now, so the focus goes to Resume.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    shift.say('Paused.');
    shift.focusSoon('resume_button');
}
