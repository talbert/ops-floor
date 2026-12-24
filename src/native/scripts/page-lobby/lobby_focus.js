function handler({ api, event, helpers, imports }) {
    // The Rules window has closed. The focus goes back to the button that opened it.
    helpers.timing.setTimeout(() => helpers.focus('lobby_rules'), 100);
}
