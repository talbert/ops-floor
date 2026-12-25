function handler({ api, event, helpers, imports }) {
    // The saved settings of the player are here. Only values that the game knows are taken over. What the player changed while
    // they were on their way wins, and is saved together with them. It stays in `settings_early` until the player comes back to
    // the Lobby, because a second answer can hold values from before that save.
    const NAME = 'x_906694_opsfloor.settings';
    const { settings: old, settings_early: early, settings_read: before } = api.state;
    const isChanged = Object.keys(early).length > 0;
    const { preferences: rows } = api.data.preferences.result || {};
    if (String(event.name).endsWith('FAILED') || !Array.isArray(rows)) {
        // A save now would lose the old settings. So the change waits on the page, and the next one asks for them again.
        if (before === 'here') return;
        api.setState('settings_read', () => 'failed');
        if (isChanged) api.emit('NOW_UXF_PAGE#ADD_NOTIFICATIONS', { items: [{ id: 'settings_notice', status: 'warning', icon: 'circle-info-outline',
            content: 'Your setting is not saved yet, because your saved settings did not load. Change a setting to try again.', action: { type: 'dismiss' } }] });
        return;
    }
    const found = rows.find((one) => one && one.name === NAME);
    let saved = null;
    try {
        saved = JSON.parse((found && found.value) || 'null');
    } catch (e) {
        // a value that somebody typed by hand
    }
    // An old record says `ink`, also for a player who never chose. It reads as the first look.
    const base = !saved || typeof saved !== 'object' ? old : { muted: saved.muted === true, say_steps: saved.say_steps === true, skip_notice: saved.skip_notice === true,
        lit: ['column', 'plain', 'blue', 'green'].includes(saved.lit) ? saved.lit : 'column',
        knows_runbook: saved.knows_runbook === true, knows_live_queue: saved.knows_live_queue === true };
    const next = { ...base, ...early };
    api.setState('settings', () => next);
    api.setState('lit_now', () => ({ type: 'id', value: next.lit }));
    api.setState('settings_read', () => 'here');
    // The end of the first game of a mode sets its mark, also when the score was not saved.
    api.setState('played', () => (next.knows_runbook || next.knows_live_queue ? 'yes' : 'no'));
    if (Object.keys(early).some((name) => base === old || early[name] !== base[name])) api.data.save_settings.execute({ name: NAME, value: JSON.stringify(next) });
}
