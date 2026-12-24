function handler({ api, event, helpers, imports }) {
    // The plan of the address is here. A fixed seed makes each run of this board the same, and a practice run.
    const shift = imports['x_906694_opsfloor.floor_shift'](api, helpers);
    const [plan] = api.data.plan_row.results || []; // the event of a read carries no data
    const seed = Number(plan && plan.seed && plan.seed.value);
    if (seed >= 1) shift.control.planned(api.context.props.plan, seed);
}
