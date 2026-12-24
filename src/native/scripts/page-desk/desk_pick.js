/** Shows one plan of the board under it: its form and its playbook. */
function handler({ api, event }) {
    const plan = event.context.item.value;
    api.setState('picked', { id: plan.id, name: plan.name });
}
