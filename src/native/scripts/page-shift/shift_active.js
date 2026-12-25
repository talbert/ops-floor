function handler({ api, event, helpers, imports }) {
    // The player went to another page, so the run is paused. Back on this page, the window of the pause opens. The shell sends
    // `screen` for each press of the player too, with the same `isActive`. So only a change of it counts, or each press on a
    // paused page would open one more window, and Leave run closes only one.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    const { name, value } = event.payload || {};
    if (name !== 'screen' || !value) return;
    if (value.isActive === false) {
        api.setState('was_here', () => false);
        shift.control.pause();
    } else if (value.isActive === true) {
        api.setState('was_here', ({ currentValue: before }) => {
            if (before === false) helpers.timing.setTimeout(() => shift.back(), 0);
            return true;
        });
    }
}
