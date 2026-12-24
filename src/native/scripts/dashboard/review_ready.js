/** The tab shows a short name and an icon. The icon goes in a moment later, because the shell sets the title first. */
function handler({ helpers }) {
    helpers.screen.updateStatus({ title: 'Ops review' });
    helpers.timing.setTimeout(() => helpers.screen.updateStatus({ icon: 'chart-spline-outline' }), 100);
}
