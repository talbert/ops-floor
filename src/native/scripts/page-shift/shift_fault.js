function handler({ api, event, helpers, imports }) {
    // The game has stopped because of a fault. The board shows Start again.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    shift.showBriefing(false);
    shift.setDirty(false);
    shift.say(api.state.game.line, true);
    shift.focusSoon('start_button');
}
