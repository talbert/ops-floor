function handler({ api, event, helpers }) {
    // Keeps which shift the form shows, which rows have a tick, and which two shifts stand side by side. It hears five things:
    // the page opens, its address changes, a row is pressed, the ticks change, and the buttons Debrief and Compare.
    const SCORE = 'x_906694_opsfloor_score';
    const ID = /^[0-9a-f]{32}$/;
    const said = event.payload || {};
    if (said.name && !['sysId', 'other'].includes(said.name)) return; // a changed property comes with its name
    const show = (id) => api.setState('shown', () => id);
    const pair = (ids) => {
        const two = ids.slice(0, 2);
        show(two[0]);
        api.setState('pair', () => two);
        api.setState('pair_query', () => `sys_idIN${two.join(',')}`);
        api.setState('compare_note', () => 'Reading the two shifts.');
        api.setState('comparing', () => true);
        helpers.timing.setTimeout(() => helpers.focus('compare_close'), 600);
    };

    if (Array.isArray(said.selectedRecords)) {
        api.setState('picked', () => said.selectedRecords.filter((id) => ID.test(id))); // an open comparison stays as it is
        return;
    }
    if (typeof said.sys_ids === 'string') {
        const ids = said.sys_ids.split(',').filter((id) => ID.test(id));
        if (ids.length > 1) pair(ids);
        else if (ids.length) show(ids[0]);
        return;
    }
    const row = said.row || (said.context && said.context.row);
    if (row) {
        const id = row.key || (row.sys_id && row.sys_id.value);
        if (!ID.test(id)) return;
        const list = (api.data.debrief_list_ctrl || {}).table;
        // The menu also has lists of plans. A plan opens on its own page.
        if (list && list !== SCORE) api.emit('NAV_ITEM_SELECTED', { route: 'record', fields: { table: list, sysId: id }, params: {} });
        else show(id);
        return;
    }
    // The page opens, or the open page gets a new address. It can name one shift, or two.
    const { sysId, other } = api.context.props;
    if (ID.test(sysId) && ID.test(other)) {
        pair([sysId, other]);
        return;
    }
    if (said.name) api.setState('comparing', () => false);
    if (ID.test(sysId)) show(sysId);
}
