function include({ imports }, api, helpers) {
    // Everything of the Shift page outside the clock: the run id, the save, the sub-page beside the board and the messages.
    // The clock and the state `game` belong to floor_control.
    const control = imports['x_906694_opsfloor.floor_control'](api, helpers);
    const { CALLERS, CODES, TEXT, apiReason, num } = imports['x_906694_opsfloor.floor_text']();

    const SCORE = 'x_906694_opsfloor_score';
    const PREFERENCE = 'x_906694_opsfloor.settings';
    const NO_MOTION = 'glide.polaris.animation_disabled';
    const LIMIT_MS = 10000; // no answer in this time counts as no answer
    const GO_MS = 15000; // a press on Play in the Lobby starts a run for this long, so a reload or an old link starts none
    const LAST_PRESS_MS = 600; // Play again comes in the place of the choices, so the second press of a double click must not start a run
    const LOOKS = ['column', 'plain', 'blue', 'green'];
    const MAX_SEED = 2147483646;
    const TABS = { runbook: { title: 'Runbook', icon: 'change-outline' }, live_queue: { title: 'Live Queue', icon: 'headset-outline' } };
    const NO_SAVE = { round: 0, state: 'none', attempt: 0, pressedAt: 0, again: false, final: false, number: '', sys_id: '', rank: null, is_best: false, message: '' };
    const NO_NOTE = { id: '', note: '', round: 0, run_id: '' };

    const say = (text, urgent = false) => api.emit('OPSFLOOR_SHIFT#SAY', { text, urgent });
    /**
     * The shell shows a dot on the tab of a page that is not clean, and asks before the player leaves it. It keeps the dot
     * for the part that began the events. So the page calls this in one place only: when the sub-page has loaded. The
     * start, each answer of the save, a leave and a fault all load a sub-page, after they wrote the state.
     */
    const markTab = () => helpers.screen.updateStatus({ isDirty: isOn() || isUnsaved() });
    const isOn = () => ['starting', 'playing', 'paused', 'counting'].includes(api.state.game.screen);
    /** Save again can still help. After a refusal for good there is no score to lose. */
    const canSaveAgain = ({ state, final }) => state === 'failed' && !final;
    const isUnsaved = () => api.state.save.state === 'saving' || canSaveAgain(api.state.save);
    /** The page is on the screen. On a hidden page no run starts, and no window opens over another page. */
    const isHere = () => !api.context.props.screen || api.context.props.screen.isActive !== false;
    /** The button that had the focus is hidden now, and the next one shows a moment later. */
    const focusSoon = (elementId, ms = 100) => helpers.timing.setTimeout(() => helpers.focus(elementId), ms);
    const notify = (id, status, icon, content, more) => api.emit('NOW_UXF_PAGE#ADD_NOTIFICATIONS',
        { items: [{ id, status, icon, content, action: { type: 'dismiss' }, ...more }] });

    // ---- the settings ----

    const rowsOf = (read) => ((read && read.result) || {}).preferences || [];
    /** The platform has a switch against motion. Its value is the text `true`. */
    const isCalm = () => rowsOf(api.data.motion).some((one) => one && one.name === NO_MOTION && String(one.value) === 'true');
    const knows = (settings) => settings[`knows_${api.state.game.mode}`] === true;

    /** One of the two reads is here: the settings of the game, or the switch against motion. */
    function loaded() {
        const calm = isCalm();
        if (calm !== Boolean(api.state.game.calm)) control.calmed(calm);
        if (api.data.preferences.result) loadedSettings();
    }

    const saveSettings = (settings) => api.data.save_settings.execute({ name: PREFERENCE, value: JSON.stringify(settings) });

    /**
     * The saved settings are here. Only values that the game knows are taken over. What the player changed while they were
     * on their way wins, and is saved together with them. It stays in `settings_early` until the player comes back to the page,
     * because this can run again with the same old answer: the switch against motion also ends here.
     */
    function loadedSettings() {
        const { settings: old, settings_known: known, settings_early: early, game } = api.state;
        const found = rowsOf(api.data.preferences).find((one) => one && one.name === PREFERENCE);
        let saved = null;
        try {
            saved = JSON.parse((found && found.value) || 'null');
        } catch (e) {
            // a value that somebody typed by hand
        }
        const base = !saved || typeof saved !== 'object' ? old : { muted: saved.muted === true, say_steps: saved.say_steps === true,
            skip_notice: saved.skip_notice === true, lit: LOOKS.includes(saved.lit) ? saved.lit : 'column', // an old record says ink
            knows_runbook: saved.knows_runbook === true, knows_live_queue: saved.knows_live_queue === true };
        const settings = { ...base, ...early };
        api.setState('settings', () => settings);
        api.setState('settings_known', () => true);
        if (Object.keys(early).some((name) => base === old || early[name] !== base[name])) saveSettings(settings);
        control.look(settings.lit);
        if (known) return;
        tellPractice(game.seed, settings);
        // A press in the Lobby starts the run before the settings are here. A player who knows the rules needs none.
        if (isOn() && knows(settings)) showBriefing(true, settings);
    }

    /** Turns one setting over, and saves all of them with the user. Before the old ones are here, a save would lose them, so it waits. */
    function setting(name) {
        const { settings: old, settings_known: known } = api.state;
        const next = { ...old, [name]: !old[name] };
        api.setState('settings', () => next);
        api.setState('settings_early', ({ currentValue: early }) => ({ ...early, [name]: next[name] }));
        if (known) saveSettings(next);
    }
    /** After the first finished run of a mode, its rules make way for the chase. */
    const learned = () => { if (!knows(api.state.settings)) setting(`knows_${api.state.game.mode}`); };
    const settingFailed = () => notify('opsfloor_setting', 'warning', 'circle-info-outline', 'Your setting was not saved. It counts until you close this page.');

    /** The notice before a run that is not saved. The player can turn it off here and in the Lobby. */
    function tellPractice(seed, settings) {
        if (!seed || settings.skip_notice || api.state.game.screen !== 'ready') return;
        notify('opsfloor_practice', 'info', 'circle-info-outline', 'This plan is for practice. Each run is the same, and its score is not saved.',
            { action: { type: 'acknowledge', label: 'Do not show this again' } });
    }

    /** The plan of the address is here. */
    function planned(plan, seed) {
        control.planned(plan, seed);
        if (api.state.settings_known) tellPractice(seed, api.state.settings);
    }

    /** A press in a message. The shell puts a name of its own before the id of the message. */
    function noticePressed({ alertId = '', action, table, sys_id: direct, sysId = direct }) {
        if (sysId) {
            api.emit('NAV_ITEM_SELECTED', { route: 'record', fields: { table: table || SCORE, sysId }, params: {} });
        } else if (action && action.type === 'acknowledge') {
            if (alertId.endsWith('opsfloor_save')) save();
            if (alertId.endsWith('opsfloor_practice')) {
                setting('skip_notice');
                api.emit('NOW_UXF_PAGE#CLEAR_NOTIFICATIONS', {});
                focusSoon('start_button');
            }
        }
    }

    // ---- the address ----

    const address = () => {
        const { pace, plan } = api.context.props;
        return { pace: pace === 'relaxed' ? 'relaxed' : 'standard', plan: plan || '' };
    };

    /** A press on Play in the Lobby: its moment stands in the address as `go`. It counts once, and only while it is new. */
    function isFresh() {
        const { go } = api.context.props;
        const age = go ? Date.now() - Number(go) : -1;
        return age >= 0 && age <= GO_MS && go !== api.state.go_used;
    }
    function freshGo() {
        if (!isFresh()) return false;
        const { go } = api.context.props;
        api.setState('go_used', () => go);
        return true;
    }
    /** Two events can bring the same press, and each sees the old state. The update runs in order, so only the first one acts. */
    function once(act) {
        const { go } = api.context.props;
        api.setState('go_used', ({ currentValue: used }) => {
            if (used !== go) helpers.timing.setTimeout(act, 50);
            return go;
        });
    }
    /** No press starts this board, so the page says what Start will use. It says so once for each address. */
    function tooOld(plan) {
        api.setState('go_used', () => api.context.props.go || '');
        tellDaily(plan);
    }

    function open() {
        const next = address();
        const wasHere = isHere();
        api.setState('was_here', () => wasHere);
        if (next.plan && !isDaily(next.plan)) api.data.plan_row.refresh();
        // On a hidden page the press on Play waits for back().
        if (isHere() && freshGo()) {
            // The first value of the state is the empty board of this mode, so the start needs no ready() before it. The
            // start counts the rounds from the state that this script sees, and ready() would add one that it does not see.
            if (isCalm()) control.calmed(true);
            start();
        } else {
            // The board belongs to one mode, so the mode comes from the first value of the state and not from the address.
            control.ready({ mode: api.state.game.mode, ...next, lit: api.state.settings.lit, calm: isCalm() });
            if (!isFresh()) tooOld(next.plan);
            focusSoon('start_button', 200);
        }
        // The shell gives the tab the name of the collection. It can do so a moment after this script, so the name goes out twice.
        const nameTab = () => helpers.screen.updateStatus(TABS[api.state.game.mode]);
        nameTab();
        helpers.timing.setTimeout(nameTab, 100);
    }

    /**
     * The address has another pace, plan or `go`. Only the player drops an open run or a score that is not saved. The new
     * values can come one by one and in any order: a new pace with an unused `go` waits for the event of `go`, and the start
     * comes a moment after `go`, as an event of the page, so that it reads the whole address. On a hidden page `go` waits for back().
     */
    function moved(name) {
        const { game } = api.state;
        const next = address();
        if (isFresh() && (name !== 'go' || !isHere())) return;
        const pressed = isFresh();
        if (!pressed && next.pace === game.pace && next.plan === game.plan) return;
        if (!isOn() && !isUnsaved()) {
            if (pressed) once(() => api.emit('OPSFLOOR_BRIEFING#START_REQUESTED', {}));
            else leave();
            return;
        }
        const words = isOn() ? 'A shift is still open here. Finish it or leave it. Then the new one can start.'
            : isRankedUnsaved() ? 'The score of your ranked try is not saved yet. Press Save again first. Then Play again starts the new shift.'
            : 'The last score is not saved yet. Play again starts the new shift.';
        const tell = () => {
            notify('opsfloor_address', 'info', 'circle-info-outline', words);
            say(words);
        };
        if (pressed) once(tell);
        else tell();
    }

    /** The player is back on this page. The Lobby can have changed the settings, and a press on Play can wait here. */
    function back() {
        if (api.state.settings_known) api.setState('settings_early', () => ({})); // they are saved
        api.data.preferences.refresh();
        const { go } = api.context.props;
        const isLate = Boolean(go) && go !== api.state.go_used && !isFresh();
        if (isFresh() || (!isOn() && !isUnsaved())) moved('go');
        if (isLate && !isOn() && !isUnsaved()) tooOld(address().plan);
        paused();
    }

    // ---- the place beside the board ----

    const show = (route, params) => api.emit('MACROPONENT_VIEWPORT_LOAD_REQUESTED',
        { viewportElementId: 'side', route, fields: { mode: api.state.game.mode }, params });
    /** While a run is on, the briefing has no button. After the first finished run it is not there at all: the chase has its place. */
    const showBriefing = (running, settings = api.state.settings) => show('briefing', { running: !running ? 'no' : knows(settings) ? 'yes' : 'first' });
    function showHandover(save, best = api.state.ticket.best) {
        const { round, pace, calm, run, view, result, log } = api.state.game;
        const { state, final, number, sys_id, rank, is_best, message } = save;
        // Nobody can read a caller while the tickets come, so Live Queue tells one at the end. Runbook keeps its last one.
        const caller = api.state.game.mode === 'live_queue' ? CALLERS[run.seed % CALLERS.length] : view.caller[0].label;
        show('handover', { facts: { round, pace, calm, caller, practice: state === 'practice', result, log, best, before: api.state.ticket.before, daily: api.state.ticket.ranked,
            save: { state, final, number, sys_id, rank, is_best, message } } });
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

    // ---- the shift of the day ----

    /** It has a day in the place of a plan. The server gives one ranked try, then practice on the same board. */
    const isDaily = (plan) => /^daily-\d{4}-\d\d-\d\d$/.test(plan);
    const DAILY_LOST = 'No answer came. Your ranked try is not used up. Press Start to try again.';
    const tellPlayer = (words) => {
        notify('opsfloor_daily', 'info', 'circle-info-outline', words);
        say(words);
    };

    /** The page can open with no press on Play, for example after a reload. Then Start must not use the ranked try by surprise. */
    function tellDaily(plan) {
        if (isDaily(plan)) tellPlayer('This is the shift of the day. Start uses your one ranked try. If you have had it, Start is practice.');
    }

    /** The ranked try did not start, and practice would tell the board. So the page goes back to the empty board. */
    function refused(round, reason) {
        api.setState('ticket', ({ currentValue: t }) => {
            if (t.round !== round || t.run_id || t.practice || t.refused) return t;
            helpers.timing.setTimeout(() => {
                leave();
                tellPlayer(reason);
            }, 0);
            return { ...t, refused: true };
        });
    }

    /** No run came: a ranked try waits, each other run goes on as practice. */
    const noRun = (round, plan = api.state.game.plan) => (isDaily(plan) ? refused(round, DAILY_LOST) : practice(round));

    /** The one ranked score of the day waits for Save again. */
    const isRankedUnsaved = () => canSaveAgain(api.state.save) && api.state.ticket.ranked;

    /**
     * Tells the server that the board of the ranked try has opened, or that the player has left the try. Until the server knows the
     * first, the Lobby offers the try once more, and a second start would throw this run away. Until it knows the second, the try
     * stays open and practice stays closed. The run does not wait for the answer. The state `telling` holds the last note until the
     * server has it. Each note goes out from an update of that state, so `opened` never goes out after `left`.
     */
    function tell(note, round, runId) {
        const next = { id: `${note} ${round} ${Date.now()}`, note, round, run_id: runId };
        api.setState('telling', () => {
            helpers.timing.setTimeout(() => repeatNote(next), 0);
            return next;
        });
    }
    const sendNote = ({ run_id, note, round }) => api.data.daily_note.execute({ run_id, note, round });
    /** Each time after twice the wait. The first wait is shorter than the 8 seconds before the server allows a second start. */
    function repeatNote(mine, wait = 3000) {
        sendNote(mine);
        helpers.timing.setTimeout(() => api.setState('telling', ({ currentValue: now }) => {
            if (now.id === mine.id) helpers.timing.setTimeout(() => repeatNote(mine, 2 * wait), 0);
            return now;
        }), wait);
    }

    /** The answer of daily_note. Only `save_failed` can go better the next time. A late answer to `opened` does not end `left`. */
    function noted(event) {
        const answer = answerOf(event);
        if (!answer || answer.code === 'save_failed') return;
        const isOpen = answer.ok && ['issued', 'playing'].includes(answer.data.state);
        api.setState('telling', ({ currentValue: now }) => (now.round === answer.round && !(now.note === 'left' && isOpen) ? NO_NOTE : now));
    }

    // ---- the start ----

    /** A run without a run id. An update runs after those before it, so a run that has its id by then stays as it is. */
    function practice(round, seed = null, reason = '') {
        control.practice(round, seed, reason);
        api.setState('ticket', ({ currentValue: t }) => (t.round === round && !t.run_id ? { ...t, practice: true } : t));
    }

    /** `again` is a press on Play again. It needs no count, unless the address has changed. */
    function start({ again = false } = {}) {
        const { game, save: last, telling } = api.state;
        if (!isHere()) {
            stay(game.round);
            return;
        }
        if (again && game.screen === 'over' && Date.now() - game.base - game.run.t < LAST_PRESS_MS) return;
        // Play again has the focus after a press on Save again, so the second press of a double click, or a key that stays down, comes here.
        if (last.state === 'saving' && Date.now() - last.pressedAt < LAST_PRESS_MS) {
            api.setState('save', ({ currentValue: old }) => ({ ...old, pressedAt: Date.now() }));
            return;
        }
        // The server drops the last run at a new start, so the start waits for the save. The limit of the save ends the wait.
        if (last.state === 'saving') {
            const message = `${TEXT.saving} Then the next shift starts.`;
            api.setState('save', ({ currentValue: old }) => (old.state === 'saving' ? { ...old, again: true, message } : old));
            if (!last.again) say(message);
            return;
        }
        const { mode } = game;
        const { pace, plan } = address();
        // A new start would drop that score.
        if (isRankedUnsaved()) {
            say(`${last.message} Press Save again first.`);
            focusSoon('save_again_button');
            return;
        }
        const seed = plan === game.plan ? game.seed : null;
        const round = control.start({ pace, plan, again: again && pace === game.pace && plan === game.plan });
        if (round === null) return; // a run is on
        api.setState('ticket', () => ({ round, run_id: '', best: null, before: null, practice: false, ranked: false }));
        api.setState('save', () => ({ ...NO_SAVE, round }));
        api.emit('NOW_UXF_PAGE#CLEAR_NOTIFICATIONS', {});
        showBriefing(true);
        // The last run is gone, so its `opened` stops. Its `left` goes on, and once more now: before it the server refuses practice.
        if (telling.note === 'left') sendNote(telling);
        else api.setState('telling', () => NO_NOTE);
        // A plan with a fixed seed is for practice only.
        if (seed) {
            practice(round);
            return;
        }
        api.data.start_run.execute({ mode, pace, plan, round });
        helpers.timing.setTimeout(() => noRun(round, plan), LIMIT_MS);
    }

    /** The answer of start_run. */
    function issued(event) {
        const answer = answerOf(event);
        const { round, data, message, seed: planSeed } = answer || { round: api.state.game.round };
        const isSeed = (seed) => Number.isInteger(seed) && seed >= 1 && seed <= MAX_SEED;
        if (!data || !data.run_id || !isSeed(data.seed)) {
            // A plan with a fixed seed is refused with its seed, so the practice run has the board of the plan.
            // The ranked try is refused with a seed only when it is over. Then each new start is practice on its board.
            if (isDaily(api.state.game.plan) && !isSeed(planSeed)) refused(round, message || DAILY_LOST);
            else practice(round, isSeed(planSeed) ? planSeed : null, message);
            return;
        }
        const opens = control.issued(round, data);
        const ranked = isDaily(api.state.game.plan);
        const best = Number.isInteger(data.best) ? data.best : null;
        api.setState('ticket', ({ currentValue: t }) => (t.round === round && !t.practice ? { ...t, run_id: data.run_id, best, before: best, ranked } : t));
        if (opens && ranked) tell('opened', round, data.run_id);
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

    /** The player pressed Play again during the save, and then left the page. So the next run does not start, and Handover shows. */
    const stay = (round, best) => change(round, (old) => (old.state === 'saved' && old.again ? { ...old, again: false } : old), best);

    function shown(save, best) {
        const goesOn = save.state === 'saved' && save.again;
        if (goesOn && !isHere()) {
            stay(save.round, best);
            return;
        }
        if (!goesOn) showHandover(save, best);
        // The end of the run is still being read out, so this waits a moment.
        const words = `${TEXT.score} ${num(api.state.game.result.score)}. ${save.message}`;
        if (save.state !== 'saving') helpers.timing.setTimeout(() => say(words), 1000);
        // The focus goes to the main button under the board. It waits too, because the last press on the board may still be on
        // its way, and it must not start a new run.
        if (save.state !== 'saving' && !goesOn) {
            helpers.timing.setTimeout(() => api.setState('save', ({ currentValue: old }) => {
                if (old.round === save.round && old.state === save.state) focusSoon(canSaveAgain(save) ? 'save_again_button' : 'again_button', 0);
                return old;
            }), 1000);
        }
        if (save.state === 'failed') notify('opsfloor_save', 'critical', 'circle-exclamation-outline', save.message,
            canSaveAgain(save) ? { action: { type: 'acknowledge', label: 'Save again' } } : {});
        if (save.state === 'saved' && save.sys_id && !goesOn) {
            notify('opsfloor_saved', 'positive', 'circle-check-outline', `${save.message} Number ${save.number}.`,
                { textLinkProps: { label: 'Open the score sheet', href: `/${SCORE}.do?sys_id=${save.sys_id}`, opensWindow: false } });
        }
        if (goesOn) api.emit('OPSFLOOR_HANDOVER#PLAY_AGAIN_REQUESTED', {});
    }

    const failed = (reason) => (old) => (old.state === 'saved' ? old
        : { ...old, state: 'failed', again: false, message: `${TEXT.notSaved} ${reason}` });
    /** A failure that does not name its round. It counts only while a save is out, or it could mark a new run. */
    const failedNow = (reason) => change(api.state.game.round, (old) => (old.state === 'saving' ? failed(reason)(old) : old));

    /** The clock has ended the run. */
    function over() {
        learned();
        save();
    }

    /** The run is over, or the player asks once more. The same run id and the same numbers go out: the server keeps one row. */
    function save() {
        const { game, ticket } = api.state;
        const { round, result } = game;
        const { state, final } = api.state.save;
        if (!result || ticket.round !== round || final || ['saving', 'saved', 'practice'].includes(state)) return;
        if (!ticket.run_id) {
            change(round, (old) => ({ ...old, state: 'practice', message: TEXT.practice }));
            return;
        }
        const attempt = api.state.save.attempt + 1;
        api.emit('NOW_UXF_PAGE#CLEAR_NOTIFICATIONS', {});
        change(round, (old) => ({ ...old, state: 'saving', attempt, pressedAt: attempt > 1 ? Date.now() : 0, message: TEXT.saving }));
        api.data.save_score.execute({ run_id: ticket.run_id, score: scoreBody(result), facts: factsBody(result), round });
        // The pressed Save again is hidden now. Play again stays, and a press on it waits for the save.
        if (attempt > 1) focusSoon('again_button');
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
            // Only `save_failed` can go better the next time. After another refusal the ranked try is over, and practice opens.
            const final = answer.code !== 'save_failed';
            const { ticket } = api.state;
            if (final && ticket.ranked && ticket.round === answer.round) tell('left', answer.round, ticket.run_id);
            change(answer.round, (old) => (old.state === 'saved' ? old : { ...failed(answer.message)(old), final }));
            return;
        }
        const { number, sys_id, rank, is_best, best, daily } = answer.data;
        const today = daily && daily.place ? ` Shift of the day: place ${daily.place} of ${daily.of}.` : '';
        api.setState('ticket', ({ currentValue: t }) => (t.round === answer.round ? { ...t, best } : t));
        change(answer.round, (old) => ({ ...old, state: 'saved', number, sys_id, rank, is_best,
            message: (is_best ? TEXT.savedBest : TEXT.saved) + today }), best);
    }

    /** No answer came back. */
    const saveFailed = () => failedNow(apiReason(''));

    // ---- the window of a pause ----

    const showWindow = (isOpen) => api.emit('OPSFLOOR_SHIFT#WINDOW', { isOpen });

    /** The run has stopped, or the player is back on a page with a stopped run. */
    function paused() {
        if (api.state.game.screen !== 'paused' || !isHere()) return;
        say('Paused.');
        showWindow(true);
    }

    /** The window has opened, or closed: by a button, by Esc or by its X. Then the page shows Resume too. */
    function windowMoved(isOpen) {
        const { screen } = api.state.game;
        if (isOpen) {
            focusSoon(api.state.asking ? 'stay_button' : 'resume_button');
        } else if (screen === 'paused') {
            api.setState('asking', () => false);
            focusSoon('page_resume_button');
        } else if (screen === 'ready') {
            focusSoon('start_button');
        }
    }

    function resume() {
        showWindow(false);
        control.resume();
    }

    // ---- the end without a score ----

    /** Leave run asks first, in the same window. */
    function ask(isAsking) {
        api.setState('asking', () => isAsking);
        if (isAsking) say(`Leave the run? The score is not saved.${api.state.ticket.ranked ? ' This is your one ranked try of the day.' : ''}`);
        focusSoon(isAsking ? 'stay_button' : 'resume_button');
    }

    /** Drops what is on the board, and draws the empty board that the address asks for. */
    function leave() {
        const { plan: old, round } = api.state.game;
        // The player ends a ranked try. The server closes it, so that practice opens at once.
        if (isOn() && api.state.ticket.ranked) tell('left', round, api.state.ticket.run_id);
        const next = address();
        if (api.state.game.screen === 'paused') showWindow(false);
        control.leave(next);
        api.setState('asking', () => false);
        api.setState('save', () => NO_SAVE);
        api.emit('NOW_UXF_PAGE#CLEAR_NOTIFICATIONS', {});
        showBriefing(false);
        if (next.plan && next.plan !== old && !isDaily(next.plan)) api.data.plan_row.refresh();
        focusSoon('start_button');
    }

    return { loaded, setting, settingFailed, planned, noticePressed, control, say, markTab, focusSoon, showBriefing, open, moved, back, paused, showWindow, windowMoved, resume, ask, start, issued, practice, noRun, noted, over, save, saved, saveFailed, leave };
}
