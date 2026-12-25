function handler({ api, event, helpers, imports }) {
    // The lesson on How to play: one change of Runbook, and four tickets of Live Queue. The player presses the squares of the real
    // board, with no clock, no score and nothing saved. This one script hears every part of the lesson, and the answers of the reads.
    const { lesson: board } = imports['x_906694_opsfloor.floor_view']();
    const { CODES, NAMES } = imports['x_906694_opsfloor.floor_text']();
    const { sourcesFor } = imports['x_906694_opsfloor.floor_sound']();

    const STEPS = ['network', 'dns', 'email', 'power'].map((code) => CODES.indexOf(code));
    const FIRST = 3; // the steps of the change. The fourth is the one that the player may add
    const [WAIT_MS, LIT_MS, DARK_MS] = [700, 850, 300];
    const TWICE_MS = 600; // the second press of a double click, or of a key that stays down, comes within this time
    const TICKETS = [
        { kind: 'incident', on: 'email', presses: 1, title: 'Press the INCIDENT', text: 'An incident needs one press.' },
        { kind: 'major', on: 'payroll', presses: 3, title: 'Press the MAJOR three times', text: 'The dots show how many presses are left.' },
        { kind: 'incident', on: 'website', presses: 1, hold: 'server', title: 'Leave HOLD alone', text: 'HOLD is planned maintenance. Press only the INCIDENT.' },
        { kind: 'problem', on: 'database', presses: 5, title: 'Fix the PROBLEM', text: 'It needs five presses. It is the cause of other tickets, so fix it early.' },
    ].map((one) => ({ ...one, square: CODES.indexOf(one.on), holdSquare: CODES.indexOf(one.hold) }));
    const START = {
        runbook: { title: 'Runbook: a memory game', text: 'Some squares light up, one after the other. Then you press them in the same order.' },
        live_queue: { title: 'Live Queue: a speed game', text: 'Tickets land on the squares. You press them before their time runs out.' },
    };

    // ---- one step of the lesson ----

    const later = (ms, fn) => helpers.timing.setTimeout(fn, ms);
    const say = (message) => api.emit('SEISMIC_ARIA_LIVE_REGION_UPDATE_REQUESTED', { message, type: 'polite', replaceContent: false, triggers: '' });

    /**
     * `make` gets the lesson of now and gives { change, shown, sound, say, focus, wait }, or null to leave all as it is. `shown` are the
     * squares that are not empty. `wait` is [ms, make] for the step that follows by itself. That one comes only while `turn` is
     * still the turn of now, so a press on Start again ends it. api.state is old in a timer, so all is worked out in the update.
     */
    function step(make, turn) {
        let isDone = false;
        api.setState('lesson', ({ currentValue: old }) => {
            const made = turn !== undefined && old.turn !== turn ? null : make(old);
            if (!made) return old;
            const { muted } = api.state.look;
            const next = { ...old, ...made.change, since: made.change && made.change.at ? Date.now() : old.since, turn: old.turn + 1, squares: board(made.shown || {}, api.state.look, old.squares),
                tone: (made.sound && !muted && sourcesFor([made.sound], old.tone)) || old.tone };
            // The update can run more than once with the same value.
            if (!isDone) {
                isDone = true;
                later(0, () => {
                    const { title, text } = made.change || {};
                    const words = made.say || [title, text].filter(Boolean).join('. ');
                    if (words.trim()) say(words);
                    // The Lobby then stops asking for the lesson.
                    if (made.isEnd) api.data.save_lesson.execute({ name: 'x_906694_opsfloor.lesson', value: 'done' });
                    if (made.focus) later(100, () => helpers.focus(made.focus));
                    if (made.wait) later(made.wait[0], () => step(made.wait[1], next.turn));
                });
            }
            return next;
        });
    }
    const AGAIN = { go: '', other: 'Start again' };
    const start = (mode) => ({ change: { mode, at: 'start', done: 0, left: 0, ...START[mode], go: 'Show me', other: '' } });
    const good = (old, square, words) => ({ [square]: { mark: { kind: 'good', words, id: old.turn } } });
    const over = (mode, first, shown, sound) => ({
        change: { at: 'over', ...(mode === 'runbook'
            ? { title: 'That is Runbook. You are ready', go: 'Play Runbook', other: 'Learn Live Queue',
                text: `${first} A real game has 6 rounds, called changes. A wrong press fails a change, and the board tells you how to save half of the points. Three failed changes end the game. The bar over the board is your time for each press.` }
            : { title: 'That is Live Queue. You are ready', go: 'Play Live Queue', other: 'Learn Runbook',
                text: 'In a real game each ticket has a bar of time. When a ticket runs out, you lose marks. You start with 5, and the board calls them your error budget. At zero the game ends. It takes 2 minutes.' }) },
        shown, sound, focus: 'lesson_go', isEnd: true,
    });

    // ---- Runbook ----

    const watch = (count) => ({ change: { at: 'watch', count, done: 0, ...AGAIN, title: 'Watch', text: 'Do not press yet. Remember the order.' }, focus: 'lesson_other', wait: [WAIT_MS, () => light(count, 0)] });
    const light = (count, i) => ({ shown: { [STEPS[i]]: { state: 'lit', id: i + 1 } }, sound: { type: 'step_lit', square: STEPS[i], ms: 250 }, say: NAMES[STEPS[i]], wait: [LIT_MS, () => dark(count, i)] });
    const dark = (count, i) => ({ wait: [DARK_MS, () => (i + 1 < count ? light(count, i + 1)
        : { change: { at: 'turn', title: 'Your turn', text: `Press the same ${count} squares, in the same order.` } })] });

    function repeat(old, square) {
        const wanted = STEPS[old.done];
        if (square !== wanted) {
            return { change: { title: 'Look for THIS ONE', text: `Not that one. The next one is ${NAMES[wanted]}. Here you can go on. In a real game, a wrong press fails the round.` }, shown: { [wanted]: { state: 'right', id: old.turn } }, sound: { type: 'press_wrong', square } };
        }
        const done = old.done + 1;
        const shown = good(old, square, 'Right');
        if (done < old.count) return { change: { done, title: 'Your turn', text: `Right. ${old.count - done} to go.` }, shown, sound: { type: 'press_ok', square } };
        const sound = { type: 'run_clean', length: done };
        if (done > FIRST) return over('runbook', 'You kept 110 points in place of 30.', shown, sound);
        return { change: { at: 'choose', done, title: 'Well done. Keep, or try for more?', go: 'Keep 30', other: 'Try for 110',
            text: 'You have 30 points, but they are not safe yet. Keep them, and the round ends. Or add one more square and try for 110. If you then miss, you lose points.' }, shown, sound, focus: 'lesson_go' };
    }

    // ---- Live Queue ----

    const tickets = ({ kind, square, holdSquare, presses }, left, id) => ({ [square]: { state: kind, left: presses > 1 ? left : 0, total: presses > 1 ? presses : 0, id },
        ...(holdSquare >= 0 && { [holdSquare]: { state: 'hold', id } }) });
    const ticket = (i) => ({ change: { at: 'ticket', done: i, left: TICKETS[i].presses, ...AGAIN, title: TICKETS[i].title, text: TICKETS[i].text }, shown: tickets(TICKETS[i], TICKETS[i].presses, i + 1) });

    function answer(old, square) {
        const one = TICKETS[old.done];
        const name = one.kind.toUpperCase();
        if (square !== one.square) {
            const isHold = square === one.holdSquare;
            return { change: { text: isHold ? `That was HOLD. In a real game it costs a mark. Press the ${name}.` : `No ticket there. Press the ${name}.` },
                shown: tickets(one, old.left, old.done + 1), sound: isHold ? { type: 'hold_pressed', square } : null };
        }
        if (old.left > 1) return { change: { left: old.left - 1, text: one.text }, say: ' ', shown: tickets(one, old.left - 1, old.done + 1), sound: { type: 'ticket_hit', square } };
        const sound = { type: 'ticket_closed', square, kind: one.kind, streak: 1 };
        const shown = good(old, square, 'Closed');
        if (old.done + 1 === TICKETS.length) return over('live_queue', '', shown, sound);
        return { change: { at: 'wait', left: 0 }, shown, sound, wait: [LIT_MS, () => ticket(old.done + 1)] };
    }

    // ---- who called ----

    const { at, mode: played, since } = api.state.lesson;
    if (['lesson_go', 'lesson_other'].includes(event.elementId) && Date.now() - since < TWICE_MS) {
        // The words of the two buttons have just changed, so this press was for the old ones. A key that stays down goes on waiting.
        api.setState('lesson', ({ currentValue: old }) => ({ ...old, since: Date.now() }));
    } else if (event.elementId === 'lesson_mode') {
        const picked = event.payload.value && event.payload.value[0];
        step(({ mode, at: now }) => {
            const next = START[picked] ? picked : mode;
            return next !== mode || now === 'over' ? start(next) : null; // the same game once more, after its end
        });
    } else if (event.elementId === 'lesson_go') {
        if (at === 'over') api.emit('NAV_ITEM_SELECTED', { route: 'shift', fields: { mode: played }, params: { pace: 'standard', go: String(Date.now()) } });
        else step((old) => (old.at === 'choose' ? over('runbook', 'You kept 30 points.') : old.at !== 'start' ? null : old.mode === 'runbook' ? watch(FIRST) : { ...ticket(0), focus: 'lesson_other' }));
    } else if (event.elementId === 'lesson_other') {
        step((old) => (old.at === 'choose' ? watch(STEPS.length)
            : { ...start(old.at !== 'over' ? old.mode : old.mode === 'runbook' ? 'live_queue' : 'runbook'), focus: 'lesson_go' }));
    } else if (event.elementId === 'lesson_square') {
        const { square } = event.context.item.value;
        step((old) => (old.at === 'turn' ? repeat(old, square) : old.at === 'ticket' ? answer(old, square) : null));
    } else if (event.payload && event.payload.name) {
        // Another part of the page has changed. Only a return to the page counts: the settings can be new, and a finished lesson
        // starts from the front. The shell sends `screen` for each press too, so only a change of `isActive` is a return.
        const { name, value } = event.payload;
        if (name !== 'screen' || !value || typeof value.isActive !== 'boolean') return;
        api.setState('was_here', ({ currentValue: before }) => {
            if (value.isActive && !before) later(0, () => {
                api.data.preferences.refresh();
                api.data.motion.refresh();
                step((old) => (old.at === 'over' ? start(old.mode) : null));
            });
            return value.isActive;
        });
    } else {
        // The settings of the player are here: the sound, the look of a lit square and less motion. The lesson does not wait for them.
        const read = (key) => (((api.data[key] || {}).result || {}).preferences || []).find((one) => one && one.value) || {};
        let saved = null;
        try {
            saved = JSON.parse(read('preferences').value || 'null');
        } catch (e) {
            // a value that somebody typed by hand
        }
        const { muted, lit } = saved || {};
        api.setState('look', () => ({ muted: muted === true, lit: ['plain', 'blue', 'green'].includes(lit) ? lit : 'column', calm: String(read('motion').value) === 'true' }));
    }
}
