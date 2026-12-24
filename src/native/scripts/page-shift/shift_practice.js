function handler({ api, event, helpers, imports }) {
    // start_run has failed, or the player does not want to wait for it. So this run is not saved.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    if (api.state.game.screen === 'starting') shift.practice(api.state.game.round);
}
