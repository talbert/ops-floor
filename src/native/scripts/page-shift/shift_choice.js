function handler({ api, event, helpers, imports }) {
    // Close the change, or add a step.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    shift.control.choose(event.elementId === 'close_button' ? 'close' : 'extend', Date.now());
}
