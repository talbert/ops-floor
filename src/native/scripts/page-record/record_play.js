function handler({ api, event }) {
    // Opens the Shift page for this record. The button sends the pace. An empty pace is the pace of the record.
    const { table, sysId } = api.context.props;
    const record = api.data.record || {};
    const fields = (record.form && record.form.fields) || {};
    const value = (name) => (fields[name] ? fields[name].value : '');
    const mode = value('mode');
    if (mode !== 'runbook' && mode !== 'live_queue') return;
    const asked = (event.payload || {}).pace || value('pace');
    const params = { pace: asked === 'relaxed' ? 'relaxed' : 'standard' };
    if (table === 'x_906694_opsfloor_plan') params.plan = sysId;
    api.emit('NAV_ITEM_SELECTED', { route: 'shift', fields: { mode }, params });
}
