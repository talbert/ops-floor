function handler({ api, event, helpers, imports }) {
    // All that a player does with a plan: write it, save it, mark it ready, delete it. The server sets the owner.
    const TABLE = 'x_906694_opsfloor_plan';
    const { value } = event.payload || {};
    // A ^ would end the value and start another field.
    const clean = (text, most) => String(text || '').replace(/\^/g, ' ').trim().slice(0, most);
    const tell = (content) => api.emit('NOW_UXF_PAGE#ADD_NOTIFICATIONS',
        { items: [{ id: 'plan_notice', status: 'warning', icon: 'circle-info-outline', content, action: { type: 'dismiss' } }] });
    const picked = () => event.context.item.value;
    if (event.elementId === 'plan_name') api.setState('plan_name', () => value || '');
    else if (event.elementId === 'plan_note') api.setState('plan_note', () => value || '');
    else if (event.elementId === 'save_plan') {
        const { mode, pace } = api.state;
        const name = clean(api.state.plan_name, 100);
        const note = clean(api.state.plan_note, 1000);
        if (!name) { tell('Give the plan a name first.'); return; }
        api.data.create_plan.execute({ table: TABLE, useSetDisplayValue: false,
            templateFields: `name=${name}^mode=${mode}^pace=${pace}^state=draft${note ? `^handover=${note}` : ''}` });
    } else if (event.elementId === 'mark_ready') {
        api.data.update_plan.execute({ table: TABLE, recordId: picked().sys_id, templateFields: 'state=ready', useSetDisplayValue: false });
    } else if (event.elementId === 'delete_plan') {
        const { sys_id: id, title } = picked(); // the window asks first
        api.setState('plan_id', () => id);
        api.setState('plan_gone', () => title);
    } else if (event.elementId === 'delete_window' && api.state.plan_id) {
        api.data.remove_plan.execute({ table: TABLE, recordId: api.state.plan_id });
        api.setState('plan_id', () => '');
    }
}
