function handler({ api, event, helpers, imports }) {
    // The run is over: saves the score and loads Handover beside the board.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    if (event.payload.round === api.state.game.round) shift.over();
}
