/** The yes to the question. One yes gives one write. A write always names its plans: with no ids there is no write. */
function handler({ api }) {
    const TABLE = 'x_906694_opsfloor_plan';
    const { ask } = api.state;
    const ids = ask.ids.filter((id) => /^[0-9a-f]{32}$/.test(id));
    if (ask.step !== 'asked' || !ids.length) return;
    api.setState('ask', { ...ask, ids, step: 'sent' });
    const these = `sys_idIN${ids.join(',')}`;
    if (ask.kind === 'delete') {
        api.data.delete_plans.execute({ table: TABLE, query: `${these}^state=draft^ownerDYNAMIC90d1921e5f510100a9ad2572f2b477fe` });
    } else {
        api.data.retire_plans.execute({ table: TABLE, query: `${these}^state!=retired`, templateFields: 'state=retired' });
    }
}
