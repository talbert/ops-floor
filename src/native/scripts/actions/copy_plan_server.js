(function copyPlan() {
    // It reads and writes with the rights of the player. The table sets the owner and the state of the new row.
    var plan = new GlideRecordSecure('x_906694_opsfloor_plan');
    if (!plan.get(current.getUniqueValue())) {
        gs.addErrorMessage(gs.getMessage('You cannot copy this plan.'));
        return;
    }
    var copy = new GlideRecordSecure('x_906694_opsfloor_plan');
    copy.initialize();
    ['mode', 'pace', 'seed'].forEach(function (name) {
        copy.setValue(name, plan.getValue(name));
    });
    copy.setValue('name', ('Copy of ' + plan.getValue('name')).substring(0, 100));
    if (!copy.insert()) {
        gs.addErrorMessage(gs.getMessage('The plan was not copied.'));
        return;
    }
    gs.addInfoMessage(gs.getMessage('This is your copy. It is a draft.'));
    action.setRedirectURL(copy);
})();
