function handler({ api, event, helpers, imports }) {
    // Leave run asks first. Stay goes back to the pause. The second Leave run drops the run.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    if (event.elementId === 'leave_button') shift.leave();
    else shift.ask(event.elementId === 'ask_leave_button');
}
