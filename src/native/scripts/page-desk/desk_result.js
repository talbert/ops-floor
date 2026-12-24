/** Says how many plans were changed, and reads the board again. */
function handler({ api, event, helpers }) {
    const work = async () => {
        const { ask, picked } = api.state;
        if (ask.step !== 'counting') return;
        api.setState('ask', { ...ask, step: 'none', ids: [] });
        const { results } = api.data.plans_left;
        const isRead = !/FAILED$/.test(event.name || event.type || '') && Array.isArray(results);
        const left = isRead ? results.length : ask.ids.length;
        const done = ask.ids.length - left;
        const say = (words, ...values) => helpers.translate(words, ...values);
        const isDelete = ask.kind === 'delete';
        let content;
        if (!isRead) content = await say('The page could not check the result. Look at the board.');
        else if (left) content = await say(isDelete ? 'Deleted: {0}. Not deleted: {1}.' : 'Retired: {0}. Not retired: {1}.', String(done), String(left));
        else content = await say(isDelete ? 'Deleted: {0}.' : 'Retired: {0}.', String(done));
        api.emit('NOW_UXF_PAGE#ADD_NOTIFICATIONS', { items: [{ id: 'desk_result', status: left ? 'critical' : 'positive',
            icon: left ? 'circle-exclamation-outline' : 'circle-check-outline', content, action: { type: 'dismiss' } }] });
        if (isDelete && ask.ids.includes(picked.id)) api.setState('picked', { id: null, name: '' });
        for (const name of ['draft_plans', 'ready_plans', 'played_plans', 'retired_plans', 'my_drafts']) api.data[name].refresh();
    };
    return work();
}
