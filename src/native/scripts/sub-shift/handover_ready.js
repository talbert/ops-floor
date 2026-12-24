function handler({ api, event, helpers, imports }) {
    // Turns the facts of the run into the words and lines of Handover. It runs again when the save changes the facts.
    const { TEXT, END_HEADING, GRADES, GRADE_AT, gradeOf, endFacts, lesson, num } = imports['x_906694_opsfloor.floor_text']();
    const { name, value } = event.payload || {};
    const isOpen = !name; // a changed property comes with its name
    if (!isOpen && name !== 'facts') return;

    const sent = isOpen ? api.context.props.facts : value;
    const facts = typeof sent === 'string' && sent ? JSON.parse(sent) : sent;
    if (!facts || !facts.result) return;
    const { round, pace, calm, caller, result, log, best, before, practice, daily, save } = facts;
    const isRunbook = result.mode === 'runbook';

    const ranked = practice ? [] : [[TEXT.best, Number.isInteger(best) ? num(best) : TEXT.noBest], [TEXT.rank, save.rank ? num(save.rank) : TEXT.rankLater]];
    const items = (pairs) => pairs.map(([label, text]) => ({ label, value: text }));
    const pointsText = (points) => (points === 1 ? '1 point' : `${num(points)} points`);
    // A pause is a line of the log, but it has no points.
    const rows = log.map((line) => ({ title: line.title, points: line.kind === 'pause' ? 'the clock stopped' : pointsText(line.points), text: line.text }));

    // How far the shift came, in words and with no blame. The stars show the grade of the score.
    const isComplete = ['all_changes_used', 'shift_complete'].includes(result.endReason);
    const RESULT = practice ? { label: 'PRACTICE', color: 'info', icon: 'circle-info-outline', about: TEXT.practice }
        : isComplete ? { label: 'Complete', color: 'positive', icon: 'circle-check-outline', about: 'The shift came to its normal end.' }
            : { label: isRunbook ? `${result.runbook.changesClosed} of 6 changes closed` : `Reached hour ${Math.min(8, result.hoursFinished + 1)}`,
                color: 'low', icon: 'clock-outline', about: 'The shift ended early.' };
    const grade = gradeOf(result.mode, pace, result.score);
    const title = GRADES[grade - 1];
    // `before` is the best score at the start of the run: the answer of the save already holds the new one.
    const isNewGrade = !practice && save.state === 'saved' && grade > (Number.isInteger(before) ? gradeOf(result.mode, pace, before) : 1);
    // The server says is_best for an equal score too. NEW BEST needs more points than before, like the goal on the board.
    const isNewBest = !practice && save.is_best && result.score > (Number.isInteger(before) ? before : 0);
    const toNext = GRADES[grade] ? `${num(GRADE_AT[result.mode][pace][grade - 1] - result.score)} more for ${GRADES[grade]}.` : 'The top grade.';
    const LOOK = { saved: { icon: 'circle-check-outline', status: 'positive' }, failed: { icon: 'circle-exclamation-outline', status: 'critical' } };

    // The Timeline: each change or hour takes one hour of a day from 8 o'clock. A pause is a mark between them.
    const at = (minutes) => `2026-01-05 ${String(8 + Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}:00`;
    const ranges = { good: [], bad: [] };
    const pauses = [];
    let now = 0;
    for (const line of log) {
        const description = `${line.title}: ${line.kind === 'pause' ? '' : `${pointsText(line.points)}. `}${line.text}`;
        if (line.kind === 'pause') {
            pauses.push({ formattedTimestamp: at(now), description, data: {} });
        } else {
            ranges[line.good ? 'good' : 'bad'].push({ formattedStart: at(now), formattedEnd: at(now + 55), description, data: {} });
            now += 60;
        }
    }
    const range = (label, color, found) => ({ name: label, color, label, ranges: found });
    const times = {
        empty: now === 0 && !pauses.length, start: at(0), end: at(Math.max(now, 60)),
        events: pauses.length ? [{ name: 'Pause', icon: 'clockOutline', iconHref: '', color: '', label: 'Pause', labelPlural: 'Pauses', events: pauses }] : [],
        ranges: [range('No loss', '#183E05', ranges.good), range('With a loss', '#B3261E', ranges.bad)].filter((one) => one.ranges.length),
    };

    api.setState('sheet', () => ({
        heading: END_HEADING[result.endReason], result: RESULT, is_best: isNewBest, calm, stars: { rating: grade, about: `${grade} of 5 stars: ${title}.` },
        grade: `${isNewGrade ? 'New grade: ' : ''}${title}. ${toNext}`, caller, save: save.message, failed: save.state === 'failed', boxed: practice || save.state === 'failed',
        look: LOOK[save.state] || { icon: 'circle-info-outline', status: 'info' }, lesson: lesson(result), facts: items([...ranked, ...endFacts(result)]), rows,
    }));
    // The score rolls from 0 once for each run, and not again when the save changes the facts.
    if (api.state.round !== round) {
        const showScore = () => api.setState('score', () => [{ label: num(result.score) }]);
        api.setState('round', () => round);
        if (calm) {
            showScore();
        } else {
            api.setState('score', () => [{ label: '0' }]);
            helpers.timing.setTimeout(showScore, 300);
        }
    }
    // One picture for a run, the rarest reason first. It waits for the save, because only its answer knows a best score, and a
    // save that failed is no moment for a party. No reason, no picture.
    // The part reads its file when it comes into the page, so the list is empty for a moment before the next picture. The wait
    // also lets the score begin to roll first.
    const reason = isNewGrade ? 'grade' : isNewBest ? 'best' : daily && save.state === 'saved' ? 'daily' : isComplete ? 'shift_done' : '';
    const cheer = calm || ['saving', 'failed'].includes(save.state) ? '' : reason;
    if (api.state.cheered !== `${round} ${cheer}`) {
        api.setState('cheered', () => `${round} ${cheer}`);
        api.setState('cheer', () => []);
        if (cheer) helpers.timing.setTimeout(() => api.setState('cheer', () => [{ name: cheer }]), 300);
    }
    api.emit('MACROPONENT_VIEWPORT_LOAD_REQUESTED', { viewportElementId: 'log_area', route: 'log', fields: { mode: api.context.props.mode }, params: { rows, times } });
    // A Heading cannot take the focus, so it goes to the next action when the save has ended. It waits a moment, because
    // the last press on the board may still be on its way, and it must not start a new run.
    if (save.state !== 'saving') {
        helpers.timing.setTimeout(() => helpers.focus(save.state === 'failed' ? 'handover_save_again' : 'handover_play_again'), 1000);
    }
}
