function handler({ api, event, helpers, imports }) {
    // Keeps one changed setting on the page, and saves all of them with the user.
    const { value, footerAction, selectedColor } = event.payload || {};
    const next = { ...api.state.settings };
    if (event.elementId === 'sound_toggle') next.muted = !value;
    else if (event.elementId === 'steps_toggle') next.say_steps = Boolean(value);
    else if (event.elementId === 'notice_box') next.skip_notice = value === true;
    else if (event.elementId === 'lit_color') {
        const action = footerAction && (footerAction.actionId || footerAction);
        const lit = selectedColor && selectedColor.id;
        if (action !== 'apply' || !['column', 'plain', 'blue', 'green'].includes(lit)) return;
        next.lit = lit;
        api.setState('lit_now', () => ({ type: 'id', value: lit }));
    }
    api.setState('settings', () => next);
    api.data.save_settings.execute({ name: 'x_906694_opsfloor.settings', value: JSON.stringify(next) });
}
