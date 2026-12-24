function handler({ api, event, helpers, imports }) {
    // Close the change, or add a step: from one of the two buttons, or from the page event of Alt+1 and Alt+2.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    const buttons = { close_button: 'close', extend_button: 'extend' };
    const choice = buttons[event.elementId] || (event.payload && event.payload.choice);
    if (choice === 'close' || choice === 'extend') shift.control.choose(choice, Date.now());
}
