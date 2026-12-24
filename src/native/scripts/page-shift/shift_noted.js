function handler({ api, event, helpers, imports }) {
    // The server has answered the note that the board of the ranked try has opened, or that the try has ended.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    shift.noted(event);
}
