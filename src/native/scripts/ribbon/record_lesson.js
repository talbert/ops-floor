function handler({ api, imports }) {
    // Turns the fields of a score row into the facts and the lesson that Handover shows after a shift.
    const { CODES, END_HEADING, endFacts, lesson, num } = imports['x_906694_opsfloor.floor_text']();
    const fields = api.context.props.fields || {};
    const value = (name) => (fields[name] ? fields[name].value : undefined);
    const mode = value('mode');
    if (mode !== 'runbook' && mode !== 'live_queue') return;
    const number = (name) => Number(value(name)) || 0;

    const score = number('score');
    const top = [{ label: 'Score', value: num(score) }];
    const heading = END_HEADING[value('end_reason')] || 'The shift';
    if (!['true', '1', true].includes(value('facts_ok'))) {
        api.setState('sheet', () => ({ heading, lesson: 'This score has no facts, so there is no lesson.', facts: top }));
        return;
    }
    const worst = CODES.indexOf(value('worst_service'));
    const result = {
        mode, score, bestLength: number('best_length'), hoursFinished: number('hours_finished'),
        runbook: { changesClosed: number('changes_closed'), changesFailed: number('changes_failed'), lostByAdding: number('lost_by_adding'),
            backoutsSaved: number('backouts_saved') },
        live: { problemsFixed: number('problems_fixed'), problemsEscalated: number('problems_escalated'), holdsPressed: number('holds_pressed'),
            bestStreak: number('best_streak'), worstSquare: worst < 0 ? null : worst },
    };
    const facts = endFacts(result).map(([label, text]) => ({ label, value: text }));
    api.setState('sheet', () => ({ heading, lesson: lesson(result), facts: [...top, ...facts] }));
}
