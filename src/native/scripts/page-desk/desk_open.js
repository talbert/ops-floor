/** Opens the record of a plan or of a shift, from a list, from the feed or from a card. */
function handler({ api, event }) {
    const picked = event.context && event.context.item && event.context.item.value;
    const said = event.payload || {};
    const table = (picked && picked.table) || said.table;
    const sysId = (picked && picked.id) || said.sys_id;
    if (!/^x_906694_opsfloor_(score|plan)$/.test(table) || !/^[0-9a-f]{32}$/.test(sysId)) return;
    api.emit('NAV_ITEM_SELECTED', { route: 'record', fields: { table, sysId }, params: {} });
}
