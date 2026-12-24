/** The tab shows a short name and an icon. The icon goes in a moment later, because the shell sets the title first. */
function handler({ helpers }) {
    helpers.screen.updateStatus({ title: 'Shift desk' });
    helpers.timing.setTimeout(() => helpers.screen.updateStatus({ icon: 'clipboard-outline' }), 100);
}
