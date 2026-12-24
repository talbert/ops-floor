function handler({ api }) {
    // P11. Can a sub-page read a data resource of its parent page? The expected answer is no.
    let seen;
    try {
        const found = api.data && api.data.parent_time;
        seen = found === undefined ? 'none, only by inputs' : JSON.stringify(found).slice(0, 200);
    } catch (e) {
        seen = 'cannot be read: ' + String(e.message || e).slice(0, 100);
    }
    api.setState('parent_data', () => seen);
}
