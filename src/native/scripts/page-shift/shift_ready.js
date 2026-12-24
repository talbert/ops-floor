function handler({ api, event, helpers, imports }) {
    // The page is open, or its address has changed.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    const { name } = event.payload || {}; // a changed property comes with its name
    if (!name) shift.open();
    else if (['go', 'pace', 'plan'].includes(name)) shift.moved(name);
}
