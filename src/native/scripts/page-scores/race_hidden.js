function evaluateProperty({ api, helpers }) {
    // Yes hides the line about the first place. The top row is the first place only when the scores are here, on page one, and
    // the list has a mode, a pace and no other filter. Each filter in use has its pill.
    const { status, page_number: page, pills } = api.state;
    const used = (pills || []).map((one) => one.pillValue).join();
    return status !== 'ready' || page !== 0 || used !== 'mode,pace';
}
