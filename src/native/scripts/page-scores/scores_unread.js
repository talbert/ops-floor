function handler({ api, event, helpers, imports }) {
    // The list did not come. The page says so, and Refresh tries again.
    api.setState('status', () => 'failed');
}
