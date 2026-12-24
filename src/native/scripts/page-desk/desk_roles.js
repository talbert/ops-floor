/** Shows "Under the floor" to an admin: the picker runs for nobody else. Then it asks which app their application picker is on. */
function handler({ api }) {
    const { matchedRoles } = api.data.builder_check.output || {};
    const isBuilder = Array.isArray(matchedRoles) && matchedRoles.length > 0;
    api.setState('is_builder', isBuilder);
    if (isBuilder) api.data.app_picker.refresh();
}
