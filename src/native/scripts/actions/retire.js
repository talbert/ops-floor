(function retire() {
    // The table lets only a lead do this. A refusal shows its own message.
    current.setValue('state', 'retired');
    if (current.update()) {
        gs.addInfoMessage(gs.getMessage('The plan is retired. Players cannot start it now.'));
    }
})();
