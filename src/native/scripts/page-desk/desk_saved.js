/** The form has ended a save. After a good one the board reads again, so a new name shows there too. */
function handler({ api, event, helpers }) {
    const work = async () => {
        if (!event.payload || event.payload.status !== 'success') return; // the form shows why, with its own message
        const content = await helpers.translate('The plan is saved.');
        api.emit('NOW_UXF_PAGE#ADD_NOTIFICATIONS', { items: [{ id: 'desk_saved', status: 'positive', icon: 'circle-check-outline', content,
            action: { type: 'dismiss' } }] });
        for (const name of ['draft_plans', 'ready_plans', 'played_plans', 'retired_plans', 'my_drafts']) api.data[name].refresh();
    };
    return work();
}
