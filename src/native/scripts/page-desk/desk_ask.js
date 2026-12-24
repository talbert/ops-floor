/** Writes the question that the lead sees. It keeps the ids of the plans, so the answer changes just these plans and no later one. */
function handler({ api, event, helpers }) {
    const work = async () => {
        const { played, mine } = api.state.board;
        const say = (words, ...values) => helpers.translate(words, ...values);
        const one = event.context && event.context.item && event.context.item.value;
        // The question opens at once. It must not show the last question while this one gets its words.
        api.setState('ask', { step: 'none', kind: '', ids: [], text: '', label: '' });
        if (event.elementId === 'delete_drafts_button') {
            const n = mine.count;
            api.setState('ask', { step: 'asked', kind: 'delete', ids: mine.plans.map((plan) => plan.id),
                text: n === 1 ? await say('Delete your one draft? It cannot be brought back.') : await say('Delete your {0} drafts? They cannot be brought back.', String(n)),
                label: await say('Delete drafts') });
        } else if (event.elementId === 'retire_all_button') {
            const n = played.count;
            api.setState('ask', { step: 'asked', kind: 'retire', ids: played.plans.map((plan) => plan.id),
                text: n === 1 ? await say('Retire the one played plan? A retired plan stays retired.') : await say('Retire the {0} played plans? A retired plan stays retired.', String(n)),
                label: await say('Retire plans') });
        } else if (one) {
            api.setState('ask', { step: 'asked', kind: 'retire', ids: [one.id],
                text: await say('Retire the plan {0}? A retired plan stays retired.', one.name), label: await say('Retire plan') });
        }
    };
    return work();
}
