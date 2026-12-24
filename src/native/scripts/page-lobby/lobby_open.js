function handler({ api, event, helpers, imports }) {
    // Opens the score sheet of the pressed row, or the shifts behind the chart of this week.
    const TABLE = 'x_906694_opsfloor_score';
    if (event.elementId === 'week_chart') {
        api.emit('NAV_ITEM_SELECTED', { route: 'simplelist', fields: { table: TABLE }, params: { listTitle: 'Shifts this week', disableInlineEditing: 'true',
            query: 'sys_created_onONThis week@javascript:gs.beginningOfThisWeek()@javascript:gs.endOfThisWeek()^ORDERBYDESCsys_created_on' } });
        return;
    }
    const { sys_id: direct, row } = event.payload || {};
    const sysId = direct || (row && row.sys_id);
    if (sysId) api.emit('NAV_ITEM_SELECTED', { route: 'record', fields: { table: TABLE, sysId }, params: {} });
}
