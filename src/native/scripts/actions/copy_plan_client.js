function onClick(g_form) {
    g_modal.confirm(getMessage('Copy this plan?'), getMessage('The copy is a draft, and it is yours. You can change it.'), function (yes) {
        if (yes) {
            g_form.submit('copy_plan');
        }
    }, { cancelTitle: getMessage('Keep the plan'), confirmTitle: getMessage('Copy') });
}
