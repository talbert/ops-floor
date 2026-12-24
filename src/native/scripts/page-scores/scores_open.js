function handler({ api, event, helpers, imports }) {
    // Opens the score sheet of a card or of a row.
    const { sys_id: direct, row } = event.payload || {};
    const card = ['score_card', 'days_open'].includes(event.elementId) && event.context && event.context.item && event.context.item.value;
    const sysId = card ? card.sys_id : direct || (row && row.sys_id);
    if (sysId) api.emit('NAV_ITEM_SELECTED', { route: 'record', fields: { table: 'x_906694_opsfloor_score', sysId }, params: {} });
}
