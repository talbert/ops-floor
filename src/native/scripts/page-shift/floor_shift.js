function include({ imports }, api, helpers) {
    // Everything of the Shift page outside the clock: the run id, the save, the sub-page beside the board and the messages.
    // The clock and the state `game` belong to floor_control.
    const control = imports['x_906694_opsfloor.floor_control'](api, helpers);
    const { CODES, TEXT, apiReason, num } = imports['x_906694_opsfloor.floor_text']();

    const LIMIT_MS = 10000; // no answer in this time counts as no answer
    const MAX_SEED = 2147483646;
    const NO_SAVE = { round: 0, state: 'none', attempt: 0, again: false, number: '', sys_id: '', rank: null, is_best: false, message: '' };

    const say = (text, urgent = false) => api.emit('OPSFLOOR_SHIFT#SAY', { text, urgent });
    /** The shell shows a dot on the tab of a page that is not clean. */
    const setDirty = (isDirty) => helpers.screen.updateStatus({ isDirty });
    /** The button that had the focus is hidden now, and the next one shows a moment later. */
    const focusSoon = (elementId, ms = 100) => helpers.timing.setTimeout(() => helpers.focus(elementId), ms);
    const notify = (id, status, icon, content) => api.emit('NOW_UXF_PAGE#ADD_NOTIFICATIONS',
        { items: [{ id, status, icon, content, action: { type: 'dismiss' } }] });

    // ---- the address ----

    const address = () => {
        const { pace, plan } = api.context.props;
        return { pace: pace === 'relaxed' ? 'relaxed' : 'standard', plan: plan || '' };
    };

    function open() {
        const next = address();
        // The board belongs to one mode, so the mode comes from the first value of the state and not from the address.
        control.ready({ mode: api.state.game.mode, ...next, lit: api.state.settings.lit });
        if (next.plan) api.data.plan_row.refresh();
        focusSoon('start_button', 200);
    }

    /** The address has another pace or plan. Only the player drops an open run or a score that is not saved. */
    function moved() {
        const { game, save } = api.state;
        const next = address();
        if (next.pace === game.pace && next.plan === game.plan) return;
        const isOn = ['starting', 'playing', 'paused', 'counting'].includes(game.screen);
        if (!isOn && !['saving', 'failed'].includes(save.state)) {
            leave();
            return;
        }
        const words = isOn ? 'A shift is still open here. Finish it or leave it. Then the new one can start.'
            : 'The last score is not saved yet. Play again starts the new shift.';
        notify('opsfloor_address', 'info', 'circle-info-outline', words);
        say(words);
    }

    // ---- the place beside the board ----

    const show = (route, params) => api.emit('MACROPONENT_VIEWPORT_LOAD_REQUESTED',
        { viewportElementId: 'side', route, fields: { mode: api.state.game.mode }, params });
    /** While a run is on, the briefing has no button to start one. */
    const showBriefing = (running) => show('briefing', { running: running ? 'yes' : 'no' });
    function showHandover(save, best = api.state.ticket.best) {
        const { round, result, log } = api.state.game;
        const { state, number, sys_id, rank, is_best, message } = save;
        show('handover', { facts: { round, practice: state === 'practice', result, log, best,
            save: { state, number, sys_id, rank, is_best, message } } });
    }

    // ---- the bodies of the two calls ----

    const scoreBody = (r) => ({ score: r.score, duration_ms: r.durationMs, end_reason: r.endReason, best_length: r.bestLength,
        hours_finished: r.hoursFinished, budget_left: r.budgetLeft, engine_version: r.engineVersion });

    function factsBody({ runbook, live }) {
        const change = runbook || {};
        const ticket = live || {};
        return {
            changes_closed: change.changesClosed || 0,
            changes_failed: change.changesFailed || 0,
            lost_by_adding: change.lostByAdding || 0,
            backouts_saved: change.backoutsSaved || 0,
            tickets_closed: ticket.closed || 0,
            tickets_lapsed: ticket.lapsed || 0,
            holds_pressed: ticket.holdsPressed || 0,
            problems_fixed: ticket.problemsFixed || 0,
            problems_escalated: ticket.problemsEscalated || 0,
            best_streak: ticket.bestStreak || 0,
            worst_service: CODES[ticket.worstSquare] || '',
        };
    }

    /** The answer of our broker in a DATA_OP event, or null. A refusal is an answer too: { ok: false, code, message }. */
    function answerOf(event) {
        const { data } = event.payload || {};
        const output = data && data.output;
        return output && typeof output.ok === 'boolean' ? output : null;
    }

    // ---- the start ----

    /** A run without a run id. An update runs after those before it, so a run that has its id by then stays as it is. */
    function practice(round, seed = null, reason = '') {
        control.practice(round, seed, reason);
        api.setState('ticket', ({ currentValue: t }) => (t.round === round && !t.run_id ? { ...t, practice: true } : t));
    }

    function start() {
        const { game, save: last } = api.state;
        // The server drops the last run at a new start, so the start waits for the save. The limit of the save ends the wait.
        if (last.state === 'saving') {
            const message = `${TEXT.saving} Then the next shift starts.`;
            api.setState('save', ({ currentValue: old }) => (old.state === 'saving' ? { ...old, again: true, message } : old));
            if (!last.again) say(message);
            return;
        }
        const { mode } = game;
        const { pace, plan } = address();
        const seed = plan === game.plan ? game.seed : null;
        const round = control.start({ pace, plan });
        if (round === null) return; // a run is on
        api.setState('ticket', () => ({ round, run_id: '', best: null, practice: false }));
        api.setState('save', () => ({ ...NO_SAVE, round }));
        api.emit('NOW_UXF_PAGE#CLEAR_NOTIFICATIONS', {});
        showBriefing(true);
        setDirty(true);
        // A plan with a fixed seed is for practice only.
        if (seed) {
            practice(round);
            return;
        }
        api.data.start_run.execute({ mode, pace, plan, round });
        helpers.timing.setTimeout(() => practice(round), LIMIT_MS);
    }

    /** The answer of start_run. */
    function issued(event) {
        const answer = answerOf(event);
        const { round, data, message, seed: planSeed } = answer || { round: api.state.game.round };
        const isSeed = (seed) => Number.isInteger(seed) && seed >= 1 && seed <= MAX_SEED;
        if (!data || !data.run_id || !isSeed(data.seed)) {
            // A plan with a fixed seed is refused with its seed, so the practice run has the board of the plan.
            practice(round, isSeed(planSeed) ? planSeed : null, message);
            return;
        }
        control.issued(round, data);
        const best = Number.isInteger(data.best) ? data.best : null;
        api.setState('ticket', ({ currentValue: t }) => (t.round === round && !t.practice ? { ...t, run_id: data.run_id, best } : t));
    }

    // ---- the save ----

    /** Changes the state `save`, then shows what is new. `api.state` is old in a timer, so the update itself looks at the round. */
    function change(round, next, best) {
        api.setState('save', ({ currentValue: old }) => {
            const save = old.round === round ? next(old) : old;
            if (save !== old) helpers.timing.setTimeout(() => shown(save, best), 0);
            return save;
        });
    }

    function shown(save, best) {
        const goesOn = save.state === 'saved' && save.again;
        if (!goesOn) showHandover(save, best);
        // The end of the run is still being read out, so this waits a moment.
        const words = `${TEXT.score} ${num(api.state.game.result.score)}. ${save.message}`;
        if (save.state !== 'saving') helpers.timing.setTimeout(() => say(words), 1000);
        setDirty(save.state === 'saving' || save.state === 'failed');
        if (save.state === 'failed') notify('opsfloor_save', 'critical', 'circle-exclamation-outline', save.message);
        if (goesOn) api.emit('OPSFLOOR_HANDOVER#PLAY_AGAIN_REQUESTED', {});
    }

    const failed = (reason) => (old) => (old.state === 'saved' ? old
        : { ...old, state: 'failed', again: false, message: `${TEXT.notSaved} ${reason}` });
    /** A failure that does not name its round. It counts only while a save is out, or it could mark a new run. */
    const failedNow = (reason) => change(api.state.game.round, (old) => (old.state === 'saving' ? failed(reason)(old) : old));

    /** The run is over, or the player asks once more. The same run id and the same numbers go out: the server keeps one row. */
    function save() {
        const { game, ticket } = api.state;
        const { round, result } = game;
        if (!result || ticket.round !== round || ['saving', 'saved', 'practice'].includes(api.state.save.state)) return;
        if (!ticket.run_id) {
            change(round, (old) => ({ ...old, state: 'practice', message: TEXT.practice }));
            return;
        }
        const attempt = api.state.save.attempt + 1;
        api.emit('NOW_UXF_PAGE#CLEAR_NOTIFICATIONS', {});
        change(round, (old) => ({ ...old, state: 'saving', attempt, message: TEXT.saving }));
        api.data.save_score.execute({ run_id: ticket.run_id, score: scoreBody(result), facts: factsBody(result), round });
        helpers.timing.setTimeout(() => change(round, (old) => (old.state === 'saving' && old.attempt === attempt
            ? failed(apiReason('network'))(old) : old)), LIMIT_MS);
    }

    /** The answer of save_score, also when it is a refusal. */
    function saved(event) {
        const answer = answerOf(event);
        if (!answer) {
            failedNow(apiReason('bad_answer'));
            return;
        }
        if (!answer.ok) {
            change(answer.round, failed(answer.message));
            return;
        }
        const { number, sys_id, rank, is_best, best } = answer.data;
        api.setState('ticket', ({ currentValue: t }) => (t.round === answer.round ? { ...t, best } : t));
        change(answer.round, (old) => ({ ...old, state: 'saved', number, sys_id, rank, is_best,
            message: is_best ? TEXT.savedBest : TEXT.saved }), best);
    }

    /** No answer came back. */
    const saveFailed = () => failedNow(apiReason(''));

    // ---- the end without a score ----

    /** Leave run asks first. */
    function ask(isAsking) {
        api.setState('asking', () => isAsking);
        if (isAsking) say('Leave the run? The score is not saved.');
        focusSoon(isAsking ? 'stay_button' : 'resume_button');
    }

    /** Drops what is on the board, and draws the empty board that the address asks for. */
    function leave() {
        const old = api.state.game.plan;
        const next = address();
        control.leave(next);
        api.setState('asking', () => false);
        api.setState('save', () => NO_SAVE);
        api.emit('NOW_UXF_PAGE#CLEAR_NOTIFICATIONS', {});
        showBriefing(false);
        setDirty(false);
        if (next.plan && next.plan !== old) api.data.plan_row.refresh();
        focusSoon('start_button');
    }

    return { control, say, setDirty, focusSoon, showBriefing, open, moved, ask, start, issued, practice, save, saved, saveFailed, leave };
}
