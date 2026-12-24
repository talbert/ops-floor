function handler({ api, event, helpers, imports }) {
    // The buttons for the sound and for showing each step, the letter M of the key pad, and a setting that did not reach the server.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    if (String(event.name).endsWith('DATA_OP_FAILED')) {
        shift.settingFailed();
        return;
    }
    const pressed = { sound_button: 'muted', steps_button: 'say_steps' }[event.elementId];
    const { name } = event.payload || {};
    if (!pressed && name !== 'muted') return;
    shift.setting(pressed || name);
    if (pressed) shift.control.refocus(Date.now());
}
