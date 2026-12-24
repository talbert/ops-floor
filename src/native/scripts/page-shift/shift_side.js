function handler({ api, event, helpers, imports }) {
    // The sub-page beside the board has loaded. Now the tab gets its dot, or loses it.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    if ((event.payload || {}).viewportElementId === 'side') shift.markTab();
}
