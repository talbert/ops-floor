/** The newest plans and shifts in one list. The resource gives each row as a list of fields, so this makes one line of it. */
function handler({ api }) {
    const query = ((api.data.feed.output || {}).data || {}).GlideMultiDatasource_Query || {};
    const { items } = query.getMultiDatasourceData || {};
    const rows = (Array.isArray(items) ? items : []).map(({ table, sys_id: id, fields }) => {
        const cell = Object.fromEntries((fields || []).map((field) => [field.name, field.displayValue || field.value || '']));
        const isPlan = /_plan$/.test(table);
        const about = isPlan ? ['Plan', cell.name, cell.state] : ['Shift', cell.mode, cell.pace, cell.score && `${cell.score} points`];
        return { id, table, number: cell.number || 'Open', text: about.filter(Boolean).join(', '), when: cell.sys_created_on || '' };
    });
    api.setState('feed', { rows, count: rows.length });
}
