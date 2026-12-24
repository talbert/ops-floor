function handler({ api, event, helpers, imports }) {
    // The buttons for the sound and for showing each step.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    const name = event.elementId === 'sound_button' ? 'muted' : 'say_steps';
    api.setState('settings', ({ currentValue }) => ({ ...currentValue, [name]: !currentValue[name] }));
    shift.control.refocus(Date.now());
}
