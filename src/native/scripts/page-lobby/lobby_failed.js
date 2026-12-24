function handler({ api, event, helpers, imports }) {
    // A change of a plan or a setting did not reach the server. What the player typed stays in the fields.
    api.emit('NOW_UXF_PAGE#ADD_NOTIFICATIONS', { items: [{ id: 'plan_notice', status: 'critical', icon: 'circle-exclamation-outline',
        content: 'That was not saved. Try again.', action: { type: 'dismiss' } }] });
}
