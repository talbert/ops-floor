function handler({ api, event, helpers, imports }) {
    // Turns the facts of the run into the words and lines of Handover. It runs again when the save changes the facts.
    const { TEXT, END_HEADING, endFacts, lesson, num } = imports['x_906694_opsfloor.floor_text']();
    const { name, value } = event.payload || {};
    const isOpen = !name; // a changed property comes with its name
    if (!isOpen && name !== 'facts') return;

    const sent = isOpen ? api.context.props.facts : value;
    const facts = typeof sent === 'string' && sent ? JSON.parse(sent) : sent;
    if (!facts || !facts.result) return;
    const { result, log, best, practice, save } = facts;

    const numbers = [[TEXT.score, num(result.score)]];
    if (!practice) {
        numbers.push([TEXT.best, Number.isInteger(best) ? num(best) : TEXT.noBest]);
        numbers.push([TEXT.rank, save.rank ? num(save.rank) : TEXT.rankLater]);
    }
    const items = (pairs) => pairs.map(([label, text]) => ({ label, value: text }));
    const pointsText = (points) => (points === 1 ? '1 point' : `${num(points)} points`);
    // A pause is a line of the log, but it has no points.
    const rows = log.map((line) => ({ title: line.title, points: line.kind === 'pause' ? 'the clock stopped' : pointsText(line.points), text: line.text }));

    api.setState('sheet', () => ({
        heading: END_HEADING[result.endReason], numbers: items(numbers), save: save.message, failed: save.state === 'failed',
        lesson: lesson(result), facts: items(endFacts(result)), rows,
    }));
    api.emit('MACROPONENT_VIEWPORT_LOAD_REQUESTED', { viewportElementId: 'log_area', route: 'log', fields: {}, params: { rows } });
    // A Heading cannot take the focus, so it goes to the next action when the save has ended. It waits a moment, because
    // the last press on the board may still be on its way, and it must not start a new run.
    if (save.state !== 'saving') {
        helpers.timing.setTimeout(() => helpers.focus(save.state === 'failed' ? 'handover_save_again' : 'handover_play_again'), 1000);
    }
}
