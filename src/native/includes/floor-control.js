function include({ imports }, api, helpers) {
    // Plays the game on the Shift page. It alone writes the state `game`, always with the function form of setState,
    // because api.state is old inside a timer. One timer moves the run. There is no frame loop.
    const engine = imports['x_906694_opsfloor.floor_engine']();
    const text = imports['x_906694_opsfloor.floor_text']();
    const sound = imports['x_906694_opsfloor.floor_sound']();
    const view = imports['x_906694_opsfloor.floor_view']();

    const LATE_MS = 100; // a timer later than this moves the clock, so that the player loses no time
    const MARK_MS = 400; // WRONG and MISSED in Live Queue
    const ANSWER_MS = 600; // what rises from a square after a press
    const FLASH_MS = 400; // at most one red flash in this time
    const LINE_MS = 1000; // at most one status message in this time
    const HELD_MS = 110; // the same key again in less time is a held key: a slow key repeat comes each 90 ms
    const PAD_MS = 500; // a click this soon after the key pad lost the focus came from the mouse
    const COUNTDOWN = 3;
    const MAX_SEED = 2147483646;
    const NO_TALLY = { points: 0, closed: 0, lapsed: 0, holds: 0, fixed: 0 };
    const NO_FRAME = { kind: '', at: 0, words: '', wordsAt: 0, rank: 0 };

    /** The value of `game` before the first run. It is also the first value in the page. */
    function blank(mode, pace) {
        return drawn({
            mode,
            pace,
            plan: '', // the shift plan of the address
            seed: null, // the fixed seed of that plan
            lit: 'column', // the look of a lit square: column, plain, blue or green
            calm: false, // the player wants less motion
            best: null, // the own best score of this mode and pace
            goals: text.goalsOf(mode, pace, null), // the grades and the own best, lowest first
            again: false, // Play again: the run starts with no count
            screen: 'ready',
            round: 0, // goes up by 1 at each start and each leave
            seq: 0, // goes up by 1 each time the timer is set or cleared
            timer: null, // the one timer
            base: 0, // Date.now() at play time 0, moved on by pauses
            pausedAt: null, // Date.now() of the pause, or of the count before the run
            shownFrom: 0, // play time when the board last came back, or when a late timer moved the clock
            away: false, // the player left the page while the run was starting
            run: null, // the engine state
            // On squares with no ticket: { square, state, until } takes the whole square, { square, quiet: true, kind, words, until }
            // is the answer to a press and ends by its own css, so no write waits for it.
            marks: [],
            frame: NO_FRAME, // over the board: the frame `kind` since `at`, and the banner `words` since `wordsAt`
            lossAt: -FLASH_MS, // play time of the last red frame
            meter: { kind: '', at: 0 }, // the last move of the streak meter: 'rise' or 'drop'
            turnAt: 0, // play time when the time for the next Runbook press began
            line: view.READY,
            urgent: false, // the last status message was a loss
            rank: 0, // how important the line on the page is: a joke must not cover a rule
            waiting: null, // a status message that came too soon after the last one
            saidAt: -LINE_MS, // play time of the last status message
            step: '',
            count: '',
            tone: [],
            alarm: [], // the tones of a loss, in a player of their own, so that no other tone cuts them off
            typed: 0, // how many letters of the key pad are used
            padLeft: 0, // Date.now() when the key pad last lost the focus
            last: null, // { key, at }
            tally: NO_TALLY, // this hour of Live Queue, for the log
            log: [], // { kind: 'change' | 'hour' | 'pause', number, title, at, points, good, text }
            result: null, // the engine result, when the run is over
            view: {},
        });
    }

    // ---- effects outside the state ----

    const sent = new Set();

    /** Does something outside the state, after the update. If the page runs an update twice, it still happens once. */
    function later(g, name, act) {
        const key = `${g.round} ${g.seq} ${name}`;
        helpers.timing.setTimeout(() => {
            if (sent.has(key)) return;
            sent.add(key);
            act();
        }, 0);
    }
    const emit = (g, name, payload) => later(g, name, () => api.emit(`OPSFLOOR_SHIFT#${name}`, payload));
    const focusPad = (g) => later(g, 'focus', () => helpers.focus('key_pad'));
    const say = (g, words, urgent, name = 'line') => later(g, `say ${name}`,
        () => api.emit('OPSFLOOR_SHIFT#SAY', { text: words, urgent }));

    // ---- the state ----

    /** Every write goes through here. A fault stops the clock and tells the page. It never leaves a frozen board. */
    function change(work) {
        api.setState('game', ({ currentValue: g }) => {
            try {
                return work(g);
            } catch (error) {
                console.error(error);
                const next = { ...fresh(g), round: g.round, screen: 'fault', line: text.TEXT.engineFault };
                emit(next, 'FAULT', { round: g.round });
                return drawn(next);
            }
        });
    }

    function stopTimer(g) {
        helpers.timing.clearTimeout(g.timer);
        return { ...g, timer: null, seq: g.seq + 1 };
    }
    const drawn = (g) => ({ ...g, view: view.draw(g) });

    /** A new round with nothing in it. The page empties the key pad outside a run. The last tones stay, or they would play again. */
    function fresh(g, more = {}) {
        const { round, seq } = stopTimer(g);
        const { mode, pace, plan, seed, lit, calm, padLeft, last, tone, alarm } = { ...g, ...more };
        const next = { ...blank(mode, pace), plan, seed, lit, calm, padLeft, last, tone, alarm, round: round + 1, seq, view: g.view, line: '', ...more };
        return { ...next, line: next.line || (next.seed ? view.PRACTICE : view.READY) };
    }

    /** The pace and the plan that the address asks for now. The seed of another plan is not known yet. */
    const asked = (g, { pace = g.pace, plan = g.plan } = {}) => ({ pace, plan, seed: plan === g.plan ? g.seed : null });

    /** The play time of the next write, or null when the run waits for the player. */
    function nextTime(g) {
        if (g.screen !== 'playing') return null;
        const { t } = g.run;
        const times = [
            engine.nextDueAt(g.run),
            ...g.marks.filter((mark) => !mark.quiet).map((mark) => mark.until),
            g.waiting ? g.saidAt + LINE_MS : null,
        ].filter((time) => time !== null);
        return times.length ? Math.max(t, Math.min(...times)) : null;
    }

    function schedule(g) { // only inside an update
        const next = stopTimer(g);
        const due = nextTime(next);
        if (due === null) return next;
        const { round, seq } = next;
        return { ...next, timer: helpers.timing.setTimeout(() => tick(round, seq), Math.max(0, next.base + due - Date.now())) };
    }

    function tick(round, seq) {
        const now = Date.now();
        change((g) => {
            if (g.round !== round || g.seq !== seq || g.screen !== 'playing') return g;
            const due = nextTime(g);
            return apply(onTime(g, now), engine.advance(g.run, due));
        });
    }

    /** Moves the clock when the timer is late: the player could not see what was due. */
    function onTime(g, now) {
        const due = nextTime(g);
        const late = due === null ? 0 : now - (g.base + due);
        return late > LATE_MS ? { ...g, base: g.base + late, shownFrom: due } : g;
    }

    /** Offers a press or a choice to the engine. Gives `g` itself when the engine did not take it. */
    function act(g, now, move) {
        if (g.screen !== 'playing') return g;
        const next = onTime(g, now);
        const out = move(next.run, now - next.base);
        // Add a step sends no event, but the phase of the runbook changes.
        const phase = (run) => run.runbook && run.runbook.phase;
        return out.events.length > 0 || phase(out.state) !== phase(g.run) ? apply(next, out) : g;
    }

    // ---- what a step of the engine shows ----

    const scoreOf = (run) => (run.live ? run.live.score : run.runbook.kept);
    const levelOf = (run) => (run.live ? engine.view(run, run.t).live.multiplier : 1);

    function apply(g, { state: run, events }) {
        const levels = [levelOf(g.run), levelOf(run)];
        const { passed } = text.goalAt(g.goals, scoreOf(run), scoreOf(g.run));
        let next = { ...g, run, marks: g.marks.filter((mark) => mark.until > run.t) };
        const spoken = [];
        for (const event of events) {
            next = noted(marked(next, event), event);
            if (event.type === 'your_turn' || event.type === 'press_ok') next.turnAt = event.at;
            if (event.type === 'your_turn') next.step = '';
            if (event.type === 'step_lit') {
                next.step = text.stepText(event);
                spoken.push([next.step, true, 'step']);
            }
        }
        next = metered(framed(next, events, levels, passed), events, levels);
        next.tone = sound.sourcesFor(events.filter((event) => !sound.isAlarm(event)), g.tone) || g.tone;
        next.alarm = sound.sourcesFor(events.filter(sound.isAlarm), g.alarm) || g.alarm;
        next.result = engine.result(run);
        if (next.result) {
            const { endReason } = next.result;
            // The square that took the last mark stays, so that the player sees why the shift ended.
            const marks = endReason === 'budget_spent' ? next.marks.filter((mark) => mark.until === run.t + MARK_MS) : [];
            next = { ...next, screen: 'over', step: '', waiting: null, marks, line: text.endLine(endReason, events) };
            spoken.push([next.line, false]);
        } else {
            const quip = run.live && !g.waiting ? text.quipFor(events, run.live.tickets, { rank: g.rank, forMs: run.t - g.saidAt }) : null;
            next = messages(events, levels, passed, quip).reduce(offered, next);
            // A joke is not read out: the voice is for what the player needs.
            if (next.rank !== text.RANK.quip && (next.line !== g.line || next.saidAt !== g.saidAt)) spoken.push([next.line, next.urgent]);
        }
        next = drawn(schedule(next));
        for (const words of spoken) say(next, ...words);
        if (next.result) emit(next, 'RUN_OVER', { round: next.round });
        return next;
    }

    /** What a step has to say. A new grade wins over all but the rule of a special hour, and that one goes first. */
    function messages(events, [before, after], passed, quip) {
        const status = text.statusFor(events, after < before ? after : null) || quip;
        if (!passed) return [status];
        const promoted = { text: text.passedText(passed), rank: text.RANK.notice };
        return status && status.rank > promoted.rank ? [status, promoted] : [promoted];
    }

    /** The status line: at most one message a second. The most important one that waits wins, then the newest. */
    function offered(g, message) {
        const waiting = message && (!g.waiting || message.rank >= g.waiting.rank) ? message : g.waiting;
        // Nothing has to wait for a joke.
        if (!waiting || (g.rank !== text.RANK.quip && g.run.t - g.saidAt < LINE_MS)) return { ...g, waiting };
        return { ...g, waiting: null, line: waiting.text, urgent: waiting.rank === text.RANK.loss, rank: waiting.rank, saidAt: g.run.t };
    }

    /** What rises from a square: the points, the step, or why nothing happened. */
    function answerTo(event) {
        switch (event.type) {
            case 'ticket_closed':
                return event.points > 0 ? `+${text.num(event.points)}` : 'Closed';
            case 'hold_cleared':
                return event.points > 0 ? `+${text.num(event.points)}` : '';
            case 'press_ok':
                return `${event.index + 1} of ${event.length}`;
            case 'empty_pressed':
                return 'No ticket';
            default:
                return '';
        }
    }

    /** The engine does not hold WRONG and MISSED of Live Queue, or the answers. A new ticket on the square ends its mark. */
    function marked(g, event) {
        const state = { hold_pressed: 'wrong', ticket_lapsed: 'missed' }[event.type];
        const words = answerTo(event);
        if (!state && !words && event.type !== 'ticket_opened') return g;
        const { square, at } = event;
        const marks = g.marks.filter((mark) => mark.square !== square);
        if (state) marks.push({ square, state, until: at + MARK_MS });
        if (words) marks.push({ square, quiet: true, kind: event.type === 'empty_pressed' ? 'dud' : 'good', words, until: at + ANSWER_MS });
        return { ...g, marks };
    }

    /** The banner for a step, or null. The name of an hour wins, then a grade, then a level of the meter. */
    function bannerFor(events, [before, after], passed) {
        const special = events.find((event) => ['hour_started', 'change_started'].includes(event.type) && event.special);
        if (special) return { words: text.SPECIAL[special.special].banner, rank: 3 };
        const last = events.find((event) => event.last);
        if (last) return { words: text.LAST[last.type === 'hour_started' ? 'live_queue' : 'runbook'].banner, rank: 3 };
        if (passed) return { words: passed.kind === 'best' ? 'NEW BEST' : passed.name.toUpperCase(), rank: 2 };
        return after > before ? { words: `x${after}`, rank: 1 } : null;
    }

    const has = (events, ...types) => events.some((event) => types.includes(event.type));

    /** The frame and the banner over the board. A loss wins over good news, and a banner stays for its time. */
    function framed(g, events, levels, passed) {
        const { t } = g.run;
        let { frame, lossAt } = g;
        if (has(events, 'ticket_lapsed', 'hold_pressed', 'press_wrong')) {
            if (t - lossAt >= FLASH_MS) {
                frame = { ...frame, kind: 'loss', at: t };
                lossAt = t;
            }
        } else if (levels[1] > levels[0] || has(events, 'hour_clean', 'change_closed', 'quiet_started')) {
            frame = { ...frame, kind: 'good', at: t };
        }
        const banner = bannerFor(events, levels, passed);
        if (banner && (banner.rank >= frame.rank || t - frame.wordsAt >= view.BANNER_MS)) frame = { ...frame, ...banner, wordsAt: t };
        return { ...g, frame, lossAt };
    }

    /** The streak meter shakes at each loss, also when it was at the bottom already, and jumps at a new level. */
    function metered(g, events, [before, after]) {
        const kind = has(events, 'ticket_lapsed', 'hold_pressed', 'problem_escalated') ? 'drop' : after > before ? 'rise' : '';
        return kind ? { ...g, meter: { kind, at: g.run.t } } : g;
    }

    /** One line of the log for each change of Runbook and each hour of Live Queue. */
    function noted(g, event) {
        const { tally, log } = g;
        const count = (more) => ({ ...g, tally: { ...tally, ...more } });
        const hourOver = (points) => {
            const parts = [
                `${text.count(tally.closed, 'ticket')} closed`,
                tally.fixed ? `${text.count(tally.fixed, 'problem')} fixed` : '',
                tally.lapsed ? `${text.num(tally.lapsed)} missed` : '',
                tally.holds ? `HOLD pressed ${text.count(tally.holds, 'time')}` : '',
            ];
            const number = event.type === 'hour_started' ? event.hour - 1 : g.run.live.hour;
            return { ...g, tally: NO_TALLY, log: [...log, { kind: 'hour', number, title: `Hour ${number}`, at: event.at, points,
                good: tally.lapsed + tally.holds === 0, text: `${parts.filter(Boolean).join(', ')}.` }] };
        };
        switch (event.type) {
            case 'change_closed':
            case 'change_failed': {
                const good = event.type === 'change_closed';
                return { ...g, log: [...log, { kind: 'change', number: event.change, title: `Change ${event.change}`, at: event.at,
                    points: good ? event.gained : event.saved, good, text: text.statusFor([event]).text }] };
            }
            case 'ticket_closed':
                return count({ closed: tally.closed + 1, points: tally.points + event.points, fixed: tally.fixed + (event.kind === 'problem' ? 1 : 0) });
            case 'ticket_lapsed':
                return count({ lapsed: tally.lapsed + 1 });
            case 'hold_pressed':
                return count({ holds: tally.holds + 1 });
            case 'hour_clean':
            case 'hold_cleared':
                return count({ points: tally.points + event.points });
            case 'hour_started':
                return event.hour > 1 ? hourOver(tally.points) : g;
            case 'run_ended':
                // The points for a complete shift have no event of their own. They belong to the last hour.
                return g.run.live ? hourOver(event.score - log.reduce((sum, line) => sum + line.points, 0)) : g;
            default:
                return g;
        }
    }

    // ---- start, pause, resume, leave ----

    /** The round has its seed. A short count comes first, so that nobody is caught by the first ticket. */
    function begin(g, seed, now, { best = null, notice = '' }) {
        const { mode, pace } = g;
        const next = { ...g, run: engine.createRun({ mode, pace, seed }), best, goals: text.goalsOf(mode, pace, best), base: now, pausedAt: now,
            line: notice || text.TEXT.first[mode] };
        if (g.away) return paused({ ...next, screen: 'counting', away: false }, now);
        if (g.again) return running(next, now, notice);
        const counting = mode === 'runbook' ? counted(next, 1, now, text.TEXT.watch) : counted(next, COUNTDOWN, now);
        say(counting, counting.line, false);
        return counting;
    }

    /**
     * Runs `work` on a round that waits for its seed. Gives false when the round is old. An update can run at once or a
     * moment later. When it has not run yet, the state that this script sees gives the answer.
     */
    function answer(round, work) {
        const now = Date.now();
        const fits = (g) => g.screen === 'starting' && g.round === round;
        let taken = fits(api.state.game);
        change((g) => {
            taken = fits(g);
            return taken ? work(g, now) : g;
        });
        return taken;
    }

    function paused(g, now) {
        if (g.screen === 'starting') return { ...g, away: true };
        if (g.screen !== 'playing' && g.screen !== 'counting') return g;
        const next = { ...stopTimer(g), screen: 'paused', count: '', line: text.TEXT.paused };
        if (g.screen === 'playing') {
            next.pausedAt = now;
            const number = g.log.filter((line) => line.kind === 'pause').length + 1;
            next.log = [...g.log, { kind: 'pause', number, title: 'Paused', at: g.run.t, points: 0, good: true, text: text.TEXT.paused }];
        }
        emit(next, 'PAUSED', { round: next.round });
        return drawn(next);
    }

    /** One second of 3, 2, 1. At 0 the clock runs. */
    function counted(g, left, now, word = String(left)) {
        if (left === 0) {
            // Runbook says what to do now, but not before the first change: that one has its own words.
            const begun = g.run.live || g.run.runbook.change > 0;
            return running(g, now, begun ? text.nowStatus(engine.view(g.run, g.run.t)) : '');
        }
        const next = { ...stopTimer(g), screen: 'counting', count: word };
        const { round, seq } = next;
        next.timer = helpers.timing.setTimeout(() => {
            const at = Date.now();
            change((h) => (h.round === round && h.seq === seq && h.screen === 'counting' ? counted(h, left - 1, at) : h));
        }, 1000);
        return drawn(next);
    }

    /** The clock runs from where it stopped. The board comes back without old answers and banners, or they would play again. */
    function running(g, now, line) {
        const { waiting, run } = g;
        // The line after a pause is the rule of this hour. News of Live Queue that waited, such as a new grade, comes a second later.
        const kept = !line || (run.live && waiting && waiting.rank < text.RANK.rule) ? waiting : null;
        const next = drawn(schedule({ ...g, screen: 'playing', count: '', line, base: g.base + now - g.pausedAt, pausedAt: null,
            shownFrom: g.pausedAt - g.base, frame: NO_FRAME, marks: g.marks.filter((mark) => !mark.quiet),
            waiting: kept, saidAt: line ? g.run.t : g.saidAt, rank: line ? text.RANK.rule : g.rank }));
        if (line) say(next, line, false);
        focusPad(next);
        return next;
    }

    /** A mouse click takes the focus from the key pad just before the press. Enter on a button or a square does not. */
    const byMouse = (g, now) => now - g.padLeft < PAD_MS;

    const isHeld = (g, key, now) => g.last !== null && g.last.key === key && now - g.last.at < HELD_MS;

    /** One letter of the key pad. */
    function struck(g, letter, now) {
        const square = text.LETTERS.indexOf(letter.toUpperCase());
        if (square < 0 && !'12pm'.includes(letter)) return g;
        const next = { ...g, last: { key: letter, at: now } };
        if (isHeld(g, letter, now)) return next;
        if (square >= 0) return act(next, now, (run, t) => engine.press(run, square, t));
        if (letter === '1') return act(next, now, (run, t) => engine.choose(run, 'close', t));
        if (letter === '2') return act(next, now, (run, t) => engine.choose(run, 'extend', t));
        if (letter === 'p') return paused(next, now);
        later(next, 'sound', () => api.emit('OPSFLOOR_SHIFT#SETTING', { name: 'muted' })); // the page changes it and saves it
        return next;
    }

    const canStart = (g) => ['ready', 'over', 'fault'].includes(g.screen);

    return {
        blank,

        /** The page is open: the mode, the pace, the plan and its fixed seed, the look of a lit square, and less motion. */
        ready({ mode, pace, plan = '', seed = null, lit = 'column', calm = false }) {
            change((g) => {
                // A run stays when the page says once more that it is ready.
                if ((g.run || g.screen === 'starting') && g.mode === mode && g.pace === pace && g.plan === plan) return g;
                return drawn(fresh(g, { mode, pace, plan, seed, lit, calm }));
            });
        },

        /** The saved look of a lit square is here. A run that is on goes on. */
        look(lit) {
            change((g) => (g.lit === lit ? g : drawn({ ...g, lit })));
        },

        /** The player wants less motion, or no longer. A run that is on goes on. */
        calmed(calm) {
            change((g) => (g.calm === calm ? g : drawn({ ...g, calm })));
        },

        /** The plan has a fixed seed, so its runs are for practice. A run that is on goes on. */
        planned(plan, seed) {
            change((g) => {
                if (!canStart(g) || g.plan !== plan || g.seed === seed) return g;
                if (g.screen !== 'ready') return { ...g, seed };
                const next = drawn({ ...g, seed, line: view.PRACTICE });
                say(next, next.line, false);
                return next;
            });
        },

        /**
         * Starts a round with the pace and the plan of the address. With `again` the run begins without a count.
         * Gives the new round, or null when a run is already on.
         */
        start(address = {}) {
            const seen = api.state.game;
            let round = canStart(seen) ? seen.round + 1 : null;
            change((g) => {
                if (!canStart(g)) {
                    round = null;
                    return g;
                }
                const next = drawn(fresh(g, { ...asked(g, address), again: address.again === true, screen: 'starting', line: text.TEXT.starting }));
                round = next.round;
                return next;
            });
            return round;
        },

        /** The server gave a run and the own best score, or null. False when the round is old: then drop the answer. */
        issued(round, { seed, best }) {
            return answer(round, (g, now) => begin(g, seed, now, { best }));
        },

        /** A run that is not saved, and why. With no seed it takes the one of the plan, or draws one. */
        practice(round, seed, reason = '') {
            return answer(round, (g, now) => begin(g, seed || g.seed || 1 + Math.floor(Math.random() * MAX_SEED), now,
                { notice: `${reason} ${text.TEXT.practice}`.trim() }));
        },

        /** A click, or Enter or Space, on a square from 0 to 11. */
        press(square, now) {
            const key = `square ${square}`;
            change((g) => {
                // After Enter the focus must stay on the square. A mouse cannot repeat by itself, so all its clicks count.
                const mouse = byMouse(g, now);
                if (mouse) focusPad(g);
                if (!mouse && isHeld(g, key, now)) return { ...g, last: { key, at: now } };
                const next = act(g, now, (run, t) => engine.press(run, square, t));
                return next === g ? g : { ...next, last: { key, at: now } };
            });
        },

        /** The payload of the INPUT event of the key pad. */
        key({ data, fieldValue }, now) {
            change((g) => {
                const field = String(fieldValue || '');
                // `data` is null for a paste or a deletion. When it is missing, the new letters are those after the used ones.
                const letters = data === undefined ? field.slice(g.typed) : data || '';
                return [...letters.toLowerCase()].reduce((next, letter) => struck(next, letter, now), { ...g, typed: field.length });
            });
        },

        /** The key pad lost the focus. */
        padLeft(now) {
            change((g) => ({ ...g, padLeft: now }));
        },

        /** One of the two choice buttons. @param {'close' | 'extend'} choice */
        choose(choice, now) {
            change((g) => {
                const next = act(g, now, (run, t) => engine.choose(run, choice, t));
                // The buttons go away after a choice, so the focus must not stay on one. A shortcut also comes in a pause: then the window keeps it.
                if (next !== g || (g.screen === 'playing' && byMouse(g, now))) focusPad(next);
                return next;
            });
        },

        /** A button beside the game, such as Sound. The letters go on after a mouse click. */
        refocus(now) {
            change((g) => {
                if (g.screen === 'playing' && byMouse(g, now)) focusPad(g);
                return g;
            });
        },

        /** The Pause button, or the player left the page. */
        pause() {
            const now = Date.now();
            change((g) => paused(g, now));
        },

        resume() {
            change((g) => {
                if (g.screen !== 'paused') return g;
                const next = counted({ ...g, line: text.TEXT.resuming }, COUNTDOWN, 0);
                say(next, next.line, false);
                return next;
            });
        },

        /** The run is dropped and not saved. The empty board takes the pace and the plan of the address. */
        leave(address) {
            change((g) => drawn(fresh(g, asked(g, address))));
        },
    };
}
