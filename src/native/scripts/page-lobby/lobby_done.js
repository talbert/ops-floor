function handler({ api, event, helpers, imports }) {
    // The server has answered about a plan. It can refuse with an answer that still counts as a success.
    const WORDS = { insert: 'The plan is saved as a draft. Mark it ready to share it.', update: 'The plan is ready. Everybody can play it.',
        delete: 'The draft is deleted.' };
    const output = (event.payload && event.payload.data && event.payload.data.output) || {};
    const done = Object.keys((output.data && output.data.GlideRecord_Mutation) || {}).join(' ');
    const kind = Object.keys(WORDS).find((word) => done.includes(`${word}_x_906694_opsfloor_plan`));
    const refused = Boolean(output.errors && output.errors.length);
    api.emit('NOW_UXF_PAGE#ADD_NOTIFICATIONS', { items: [{ id: 'plan_notice', status: refused ? 'critical' : 'positive',
        icon: refused ? 'circle-exclamation-outline' : 'circle-check-outline', action: { type: 'dismiss' },
        content: refused ? 'The server refused this. Nothing has changed.' : WORDS[kind] || 'Done.' }] });
    if (!refused && kind === 'insert') {
        api.setState('plan_name', () => '');
        api.setState('plan_note', () => '');
    }
    api.data.plan_cards.refresh();
    // The pressed button is gone now. The focus goes to one that stays.
    if (!refused && (kind === 'update' || kind === 'delete')) helpers.timing.setTimeout(() => helpers.focus('plans_again'), 100);
}
