function handler({ api, event }) {
    // Opens the shift of the row that was pressed.
    const { row } = event.payload || {};
    const sysId = row && ((row.sys_id && row.sys_id.value) || row.key);
    if (sysId && sysId !== api.context.props.sysId) {
        api.emit('NAV_ITEM_SELECTED', { route: 'record', fields: { table: 'x_906694_opsfloor_score', sysId }, params: {} });
    }
}
