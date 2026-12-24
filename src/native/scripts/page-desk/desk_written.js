/** The write has ended, well or not. The answer of the platform does not say which plans it left alone, so the page counts them. */
function handler({ api }) {
    const { ask } = api.state;
    if (ask.step !== 'sent') return;
    api.setState('ask', { ...ask, step: 'counting' });
    const query = `sys_idIN${ask.ids.join(',')}${ask.kind === 'delete' ? '' : '^state!=retired'}`;
    // The read runs when its filter changes. For the same plans as before, it must be told.
    if (api.state.left_query === query) api.data.plans_left.refresh();
    else api.setState('left_query', query);
}
