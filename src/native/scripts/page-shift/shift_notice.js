function handler({ api, event, helpers, imports }) {
    // A press in a message at the top: Save again, the link to the saved score, or no practice notice any more.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    shift.noticePressed(event.payload || {});
}
