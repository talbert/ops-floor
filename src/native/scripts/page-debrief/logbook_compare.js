function handler({ api, event }) {
    // The buttons Debrief and Compare of the lists. Both open the Debrief page.
    const ids = String((event.payload || {}).sys_ids || '').split(',').filter((id) => /^[0-9a-f]{32}$/.test(id));
    if (!ids.length) return;
    const params = { sysId: ids[0] };
    if (ids.length > 1) params.other = ids[1];
    api.emit('NAV_ITEM_SELECTED', { route: 'debrief', fields: {}, params });
}
