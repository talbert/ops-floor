function handler({ api, event, helpers, imports }) {
    // The saved settings of the player are here. Only values that the game knows are taken over.
    const answer = api.data.preferences.result || {};
    const found = (answer.preferences || []).find((one) => one && one.name === 'x_906694_opsfloor.settings');
    let saved;
    try {
        saved = JSON.parse((found && found.value) || 'null');
    } catch (e) {
        return; // a value that somebody typed by hand
    }
    if (!saved || typeof saved !== 'object') return;
    // An old record says `ink`, also for a player who never chose. It reads as the first look.
    const lit = ['column', 'plain', 'blue', 'green'].includes(saved.lit) ? saved.lit : 'column';
    api.setState('settings', () => ({ muted: saved.muted === true, say_steps: saved.say_steps === true, skip_notice: saved.skip_notice === true, lit,
        knows_runbook: saved.knows_runbook === true, knows_live_queue: saved.knows_live_queue === true }));
    api.setState('lit_now', () => ({ type: 'id', value: lit }));
}
