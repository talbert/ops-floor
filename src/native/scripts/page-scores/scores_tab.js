function handler({ api, event, helpers, imports }) {
    // Remembers the open tab, so that a press on a chart can go back to the list.
    const { selectedTab } = event.payload || {};
    const id = selectedTab && typeof selectedTab === 'object' ? selectedTab.id : selectedTab;
    if (['scores', 'today', 'mine', 'stats'].includes(id) && id !== api.state.tab) api.setState('tab', () => id);
}
