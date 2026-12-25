function handler({ api, event, helpers, imports }) {
    // The shift of the day in the Lobby, in High scores and on the Wallboard: turns the answer of the server into words.
    // In the Lobby it also ends an open ranked try, after the question.
    if (event.elementId === 'end_daily') {
        // The day of the card when the question opened. A Lobby can be open since yesterday, and today has a try of its own.
        api.data.daily_note.execute({ run_id: api.state.ending, note: 'left', round: 0 });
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
        open: `Your ranked try has been open since ${mine.started}, Denver time. In the Lobby you can go on with it, or end it. Then practice opens.`,
        ended: 'Your ranked try of today is over. You can practice on this board as often as you like.',
        saved: `You have ${points(mine.points)}: place ${mine.place} of ${mine.of}, ${PACES[mine.pace]}. Practice is open.`,
    }[mine.state];
    const others = names.length > 6 ? `${names.slice(0, 6).join(', ')} and ${names.length - 6} more` : names.join(', ');
    const streak = day.streak > 1 ? `${day.streak} shifts of the day in a row. Weekends off do not count against you.`
        : day.days_played > 0 ? `${count(day.days_played, 'shift of the day', 'shifts of the day')} played.` : '';
    // The three best of a pace. An empty pace shows nothing.
    const rows = (pace) => boards[pace].top.map((one, i) => ({ id: `${pace}${i}`, who: `${one.place}. ${one.player}`, points: num(one.points) }));

    // The page can stay open for days, so it reads the next shift when the day of Denver ends. A long timer stops while a computer
    // sleeps, so this one looks at the clock twice a minute. After a read that fails, it asks again in ten minutes.
    let due = Date.now() + day.next_in_ms;
    const timer = helpers.timing.setInterval(() => {
        if (Date.now() < due) return;
        due = Date.now() + 600000;
        api.data.daily.refresh();
    }, 30000);

    const shown = {
        timer, is_known: true, plan: day.plan, mode: day.mode, is_open: mine.state === 'open', open_pace: mine.pace || 'standard', is_ranked: mine.state === 'none', name: day.name, line: day.line,
        game: `Today: ${MODES[day.mode]}. Everybody gets the same board.`, own, streak,
        button: mine.state === 'none' ? 'Play the shift of the day' : 'Practice this board',
        standard: rows('standard'), relaxed: rows('relaxed'),
        // A try without a score is told to nobody, so these words are about scores only.
        played: names.length ? `Played today: ${others}.` : `Nobody has a score yet.${mine.state === 'ended' ? '' : ' You can be the first.'}`,
        next: `Next: ${next.name}, ${MODES[next.mode]}. It opens at midnight, Denver time.`,
        days: day.my_days.map((one) => ({ id: one.day, what: `${one.day}, ${one.name}`, how: `${MODES[one.mode]}, ${PACES[one.pace]}`,
            points: one.is_open ? 'Still open' : one.points === null ? 'Played, no score' : points(one.points), sys_id: one.score })),
    };
    // Each answer brings a new timer and stops the one before it, so a page has one, also after many scores.
    api.setState('daily', ({ currentValue: old }) => {
        if (old.timer !== timer) helpers.timing.clearInterval(old.timer);
        return { ...shown, was_open: shown.is_open || (old.plan === shown.plan && old.was_open) };
    });

    // Only the Lobby has a picture: the calendar with the tick, while the ranked try of today is saved. It plays when it comes into
    // the page and then stays as the sign "done". A player who wants less motion has none. The words of the card say the same.
    if (!api.state.cheer) return;
    const switches = api.data.motion.result; // not there yet: this script runs again when it comes
    const isCalm = !switches || (switches.preferences || []).some((one) => one && one.name === 'glide.polaris.animation_disabled' && String(one.value) === 'true');
    const isDone = mine.state === 'saved' && !isCalm;
    if (isDone !== api.state.cheer.length > 0) api.setState('cheer', () => (isDone ? [{ name: 'daily' }] : []));
}
