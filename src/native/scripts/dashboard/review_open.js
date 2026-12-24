/** Opens the shifts behind a mark, a number or a row of the dashboard. Only the tables of the game open. */
function handler({ api, event }) {
    const OURS = /^x_906694_opsfloor_(score|plan)$/;
    const said = event.payload || {};
    const open = (route, fields, params, title) => api.emit('NAV_ITEM_SELECTED', { route, fields, params, title });
    const record = (table, sysId) => {
        if (OURS.test(table) && sysId) open('record', { table, sysId }, {}, 'Score');
    };
    const list = (table, query, title) => {
        if (OURS.test(table)) open('simplelist', { table }, { query: query || '', listTitle: title || 'Shifts', disableInlineEditing: 'true' }, title || 'Shifts');
    };

    switch (said.eventOrigin) {
        case 'NOW_VIS_WRAPPER#CLICKED': {
            const { table, query, dataSourceType } = said.params || {};
            if (!dataSourceType || dataSourceType === 'table') list(table, query, said.title);
            break;
        }
        case 'NOW_RECORD_LIST_CONNECTED#ROW_CLICKED':
            record(said.table, said.row && said.row.sys_id && said.row.sys_id.value);
            break;
        case 'SN_PAR_CALENDAR_CONNECTED#EVENT_CLICKED':
            record((said.event || {}).table, (said.event || {}).sysId);
            break;
        case 'NOW_RECORD_LIST_CONNECTED#VIEW_ALL_CLICKED': {
            // The list does not know the filter of the dashboard, so its query is added here.
            const filters = ((said.currentTabParFilters || {}).encodedQueries || {})[said.table];
            const fixed = (said.componentProps || {}).fixedQuery;
            list(said.table, [filters, said.query, fixed].filter(Boolean).join('^'), said.listTitle);
            break;
        }
        default:
    }
}
