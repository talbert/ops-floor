function handler({ api, event, helpers, imports }) {
    // The shift of the day in the Lobby, in High scores and on the Wallboard: turns the answer of the server into words.
    // In the Lobby it also ends an open ranked try, after the question.
    if (event.elementId === 'end_daily') {
        api.data.daily_note.execute({ run_id: '', note: 'left', round: 0 });
        return;
    }
    const { num } = imports['x_906694_opsfloor.floor_text']();
    const answer = api.data.daily.output || {};
    const day = answer.result || answer;
    if (!day.plan || !day.mine) return;
    const MODES = { runbook: 'Runbook', live_queue: 'Live Queue' };
    const PACES = { standard: 'Standard', relaxed: 'Relaxed' };
    const { boards, mine, names, next } = day;
    const count = (n, one, more) => `${num(n)} ${n === 1 ? one : more}`;
    const points = (n) => count(n, 'point', 'points');

    const own = {
        none: 'You have one ranked try, at the pace chosen in the Lobby. After it you can practice as often as you like.',
        open: `Your ranked try has been open since ${mine.started}, Denver time. Go on in its tab. If that tab is gone, end the try here, and practice opens.`,
        ended: 'Your ranked try of today is over. You can practice on this board as often as you like.',
        saved: `You have ${points(mine.points)}: place ${mine.place} of ${mine.of}, ${PACES[mine.pace]}. Practice is open.`,
    }[mine.state];
    const others = names.length > 6 ? `${names.slice(0, 6).join(', ')} and ${names.length - 6} more` : names.join(', ');
    const streak = day.streak > 1 ? `${day.streak} shifts of the day in a row. Weekends off do not count against you.`
        : day.days_played > 0 ? `${count(day.days_played, 'shift of the day', 'shifts of the day')} played.` : '';
    // The three best of a pace. An empty pace shows nothing.
    const rows = (pace) => boards[pace].top.map((one, i) => ({ id: `${pace}${i}`, who: `${one.place}. ${one.player}`, points: num(one.points) }));

    api.setState('daily', () => ({
        is_known: true, plan: day.plan, mode: day.mode, is_open: mine.state === 'open', is_ranked: mine.state === 'none', name: day.name, line: day.line,
        game: `Today: ${MODES[day.mode]}. Everybody gets the same board.`, own, streak,
        button: mine.state === 'none' ? `Play ${day.name}` : 'Practice this board',
        standard: rows('standard'), relaxed: rows('relaxed'),
        played: names.length ? `Played today: ${others}.` : 'Nobody has played it yet. You can be the first.',
        next: `Next: ${next.name}, ${MODES[next.mode]}. It opens at midnight, Denver time.`,
        days: day.my_days.map((one) => ({ id: one.day, what: `${one.day}, ${one.name}`, how: `${MODES[one.mode]}, ${PACES[one.pace]}`,
            points: one.points === null ? 'Played, no score' : points(one.points), sys_id: one.score })),
    }));

    // Only the Lobby has a picture: the calendar with the tick, while the ranked try of today is saved. It plays when it comes into
    // the page and then stays as the sign "done". A player who wants less motion has none. The words of the card say the same.
    if (!api.state.cheer) return;
    const switches = api.data.motion.result; // not there yet: this script runs again when it comes
    const isCalm = !switches || (switches.preferences || []).some((one) => one && one.name === 'glide.polaris.animation_disabled' && String(one.value) === 'true');
    const isDone = mine.state === 'saved' && !isCalm;
    if (isDone !== api.state.cheer.length > 0) api.setState('cheer', () => (isDone ? [{ name: 'daily' }] : []));
}
