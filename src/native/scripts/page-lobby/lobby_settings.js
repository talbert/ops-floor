function handler({ api, event, helpers, imports }) {
    // Keeps one changed setting on the page, and saves all of them with the user. Before the saved ones are here, a save would
    // lose them. Then the change waits in `settings_early`, and lobby_loaded saves it together with them.
    const { value, footerAction, selectedColor } = event.payload || {};
    const change = {};
    if (event.elementId === 'sound_toggle') change.muted = !value;
    else if (event.elementId === 'steps_toggle') change.say_steps = Boolean(value);
    else if (event.elementId === 'notice_box') change.skip_notice = value === true;
    else if (event.elementId === 'lit_color') {
        const action = footerAction && (footerAction.actionId || footerAction);
        const lit = selectedColor && selectedColor.id;
        if (action !== 'apply' || !['column', 'plain', 'blue', 'green'].includes(lit)) return;
        change.lit = lit;
        api.setState('lit_now', () => ({ type: 'id', value: lit }));
    }
    const next = { ...api.state.settings, ...change };
    api.setState('settings', () => next);
    api.setState('settings_early', ({ currentValue: early }) => ({ ...early, ...change }));
    const { settings_read: read } = api.state;
    if (read === 'here') {
        api.data.save_settings.execute({ name: 'x_906694_opsfloor.settings', value: JSON.stringify(next) });
    } else if (read === 'failed') {
        api.setState('settings_read', () => 'waiting');
        api.data.preferences.refresh();
    }
}
