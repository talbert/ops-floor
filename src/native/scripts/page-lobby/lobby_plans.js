function handler({ api, event, helpers, imports }) {
    // Makes the cards of the shift plans. The query gives ready plans of everybody, and drafts of this player only.
    if (event.elementId === 'plans_again') {
        api.data.plan_cards.refresh();
        return;
    }
    const MODES = { runbook: 'Runbook', live_queue: 'Live Queue' };
    const PACES = { standard: 'Standard', relaxed: 'Relaxed' };
    const answer = api.data.plan_cards.cards;
    let found = (answer && answer.output) || answer;
    if (!Array.isArray(found)) {
        // Our own broker gave no list. The stock look-up is asked once, and then its rows count.
        const asked = api.state.plans_again;
        api.setState('plans_again', () => !asked);
        if (!asked) {
            api.data.ready_plans.refresh();
            return;
        }
        found = (api.data.ready_plans.results || []).map((row) => ({ sys_id: row._row_data && row._row_data.uniqueValue,
            ...Object.fromEntries(['name', 'number', 'mode', 'pace', 'seed', 'state'].map((name) => [name, (row[name] && row[name].value) || ''])) }));
    }
    const plans = found.filter((plan) => plan.sys_id && MODES[plan.mode]).map(({ sys_id, name, number, mode, pace, seed, state }) => {
        const practice = Number(seed) >= 1;
        const draft = state === 'draft';
        const title = name || number;
        const said = (text) => ({ button: { 'aria-label': `${text}: ${title}` } });
        return {
            sys_id, mode, pace, title, is_practice: practice, is_draft: draft,
            heading: { label: title, size: 'sm' },
            tagline: { label: `${MODES[mode]}, ${PACES[pace] || pace}`, icon: mode === 'runbook' ? 'change-outline' : 'headset-outline' },
            caption: { label: `${draft ? 'Your draft' : 'Ready'}${practice ? '. Practice only.' : ''}` },
            aria: { play: said('Open this plan'), why: said('Why practice'), ready: said('Mark ready'), delete: said('Delete') },
        };
    });
    api.setState('plans', () => plans);
    api.setState('no_plans', () => plans.length === 0);
}
