function handler({ api, event, helpers, imports }) {
    // The player went to another page, so the run is paused. Back on this page, the window of the pause opens.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    const { name, value } = event.payload || {};
    if (name !== 'screen' || !value) return;
    if (value.isActive === false) shift.control.pause();
    else if (value.isActive === true) {
        api.data.preferences.refresh(); // the Lobby can have changed them
        shift.paused();
    }
}
