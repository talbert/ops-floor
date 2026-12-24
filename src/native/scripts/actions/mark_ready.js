(function runStep(inputs) {
    function answer(message, status, icon, updated) {
        return { message: message, alertStatus: status, alertIcon: icon, updated: updated };
    }
    var ids = String(inputs.sysIDs || '').split(',').filter(function (one) {
        return /^[0-9a-f]{32}$/.test(one);
    }).slice(0, 50);
    if (!ids.length || inputs.table != 'x_906694_opsfloor_plan') {
        return answer(gs.getMessage('Pick one or more of your own drafts.'), 'info', 'circle-info-outline', false);
    }
    var plan = new GlideRecordSecure('x_906694_opsfloor_plan');
    plan.addQuery('sys_id', 'IN', ids.join(','));
    plan.addQuery('owner', gs.getUserID());
    plan.addQuery('state', 'draft');
    plan.query();
    var ready = 0;
    while (plan.next()) {
        plan.setValue('state', 'ready');
        if (plan.update()) {
            ready++;
        }
    }
    if (!ready) {
        return answer(gs.getMessage('No plan changed. Only your own drafts can become ready.'), 'info', 'circle-info-outline', false);
    }
    var left = ids.length - ready;
    var words = ready == 1 ? gs.getMessage('1 plan is ready.') : gs.getMessage('{0} plans are ready.', [String(ready)]);
    if (left) {
        words += ' ' + gs.getMessage('Not changed: {0}. Only your own drafts can become ready.', [String(left)]);
    }
    return answer(words, 'positive', 'check-fill', true);
})(inputs);
