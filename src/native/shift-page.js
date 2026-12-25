// The Shift page, written once for its two boards, and the builders that its sub-pages and the Lobby share with it.
import { firstGame } from '../../scripts/build-includes.mjs';
import {
    part, SCOPE, SCREEN, box, button, compare, concat, equal, id, input, inside, item, list, lit, loadViewport, map, node, on, page, payload, prop, repeat,
    row, run, send, source, spare, state, text, viewport, words,
} from './kit.mjs';

// ---- small builders ----

export const formula = (operator, ...operands) => ({ type: 'CLIENT_TRANSFORM', transform: { operator, operands: list(...operands) } });
export const when = (condition, yes, no) => formula('IF', condition, yes, no);
export const not = (operand) => ({ type: 'UNARY', operation: { operand, operator: 'NOT' } });
export const either = (left, right) => compare(left, 'OR', right);
export const column = (elementId, children, { css, gap = '12px', ...more } = {}) => box(elementId, children,
    { layout: { 'flex-direction': 'column', gap }, css, ...more });
export const line = (elementId, children, { css, align = 'center', ...more } = {}) => box(elementId, children,
    { layout: { 'flex-direction': 'row', 'flex-wrap': 'wrap', 'align-items': align, gap: '8px' }, css, ...more });
export const heading = (elementId, label, level, more) => node(elementId, 'Heading',
    { label: typeof label === 'string' ? words(label) : label, level: lit(level), variant: lit(`header-${{ 1: 'primary', 2: 'secondary' }[level] ?? 'tertiary'}`),
        hasNoMargin: lit(true) }, more);
const INK = 'rgb(var(--now-color_text--primary, 0, 0, 0))';
export const FRAME = { border: `1px solid ${INK}`, padding: '16px' };
/** Label and value pairs in one row. */
export const numbers = (elementId, items, more) => node(elementId, 'Label value stacked', { items, align: lit('horizontal'), size: lit('md') }, more);
/** One rule: the text component puts its own prefix only before the first selector. */
export const type = (size, more = '') => `p { margin: 0; font-size: ${size}px; line-height: 1.4; font-variant-numeric: tabular-nums; ${more} }`;
export const paragraph = (elementId, value, css = type(16), more = {}) => text(elementId, 'p', typeof value === 'string' ? words(value) : value, css, more);

/** A data entry of a page. A read may run by itself (`eager`). A change waits for EXECUTE. */
export const resource = (elementId, broker, kind, inputs, { eager = false, targets = {} } = {}) => ({
    definition: { id: broker, type: kind }, elementId, elementLabel: elementId, inputValues: inputs,
    eventMappings: Object.entries(targets).map(([event, t]) => on(elementId, event, ...t)), readEvaluationMode: eager ? 'EAGER' : 'EXPLICIT',
});

// ---- the settings of the player ----

/** They stay in one user preference, so they are there on each device. */
export const PREFERENCE = `${SCOPE}.settings`;
const READ_PREFERENCES = '83114bc453231010c495ddeeff7b12d9';
export const SAVE_PREFERENCE = '0b84084c536910105a20ddeeff7b124b';
const readPreference = (elementId, name) => (targets) => resource(elementId, READ_PREFERENCES, 'COMPOSITE',
    { preferences: lit(name), includeRoles: lit(false) }, { eager: true, targets });
export const preferences = readPreference('preferences', PREFERENCE);
/** A mark of its own for a finished lesson, so that no page writes it over with its copy of the settings. */
export const lessonRead = readPreference('lesson_read', `${SCOPE}.lesson`);
/** "No motion" of the platform, for a player who asked for it there. The browser setting needs no read: the css asks for it. */
export const motion = readPreference('motion', 'glide.polaris.animation_disabled');
/** A stock writer uses only what the script sends with EXECUTE. */
export const saveSettings = (targets) => resource('save_settings', SAVE_PREFERENCE, 'GRAPHQL', { name: lit(PREFERENCE), value: lit('') }, { targets });

// ---- relays: how a page tells its shell, and a sub-page its parent, that something happened ----

const NAVIGATE = {
    name: 'NAV_ITEM_SELECTED', apiName: 'sn_canvas_core.NAV_ITEM_SELECTED', sysId: '8b82bf18e5276c8e423b6e4e0889b463',
    label: 'Open page or URL', keys: { external: 'json', fields: 'json', multiInstField: 'string', navigationOptions: 'json', params: 'json',
        passiveNavigation: 'boolean', redirect: 'boolean', route: 'string', targetRoute: 'string', title: 'string' },
};
/** One of our own page events as the target of a relay. */
const ours = (name) => ({ name, apiName: `${SCOPE}.${name}`, sysId: id('sys_ux_event', name), label: name, keys: {} });

/**
 * A relay has three parts: the row, its id in the dispatched events of the page, and the mapping of the screen.
 * Without all three nothing happens, and no error shows. `key` is a name of ids.json or a spare id.
 */
export function relay(pageName, event, key) {
    const name = `${event.name}_RELAY_${id('sys_ux_macroponent', pageName)}`;
    const apiName = `${SCOPE}.${name}`;
    const props = Object.entries(event.keys).map(([key_, fieldType]) => ({ fieldType, interfaceApiName: null, label: key_, mandatory: false,
        name: key_, readOnly: false, typeMetadata: null }));
    const made = row('sys_ux_event', key, { event_name: name, label: `${event.label} Relay (${pageName})`, props, required_translations: [],
        schema_version: '1.0.0' });
    const passed = map(Object.fromEntries(Object.keys(event.keys).map((k) => [k, payload(k)])));
    return {
        rows: [made], dispatched: made.sys_id,
        mapping: { ...on('screen', apiName, send(event.apiName, event.sysId, passed)), sourceEventSysId: made.sys_id,
            sourceEventDefinition: { apiName, id: made.sys_id, type: 'UXEVENT' } },
        /** The target that uses the relay. */
        send: (values = {}) => send(apiName, made.sys_id, lit(Object.fromEntries(Object.keys(event.keys).map((k) => [k, values[k] ?? null])))),
    };
}
/** Opens another page of the game: go.send({ route: 'play' }). */
export const navigation = (pageName, key = `NAV_ITEM_SELECTED_RELAY, on ${pageName}`) => relay(pageName, NAVIGATE, key);
/** Shift events that only the boards use, so they are not in ids.json: name to id. */
export const SHIFT_EVENTS = { 'OPSFLOOR_SHIFT#WINDOW': spare('C_shift', 18), 'OPSFLOOR_SHIFT#SETTING': spare('C_shift', 28), 'OPSFLOOR_SHIFT#CHOICE': spare('C_shift', 37) };
/** Tells the Shift page one of the events of design section 9. */
export const toParent = (pageName, eventName, key) => relay(pageName, ours(eventName), key);
/** The parts of page() that a list of relays needs. */
export const relayed = (relays) => ({ dispatched: relays.map((r) => r.dispatched), screen: { event_mappings: relays.map((r) => r.mapping) } });

export const shiftOf = (mode, pace) => ({ route: 'shift', fields: { mode }, params: { pace } });

// ---- our own include, which the scripts of the Shift page share ----

export const FLOOR_SHIFT = spare('C_shift', 0);
const FLOOR = ['floor_engine', 'floor_text', 'floor_sound', 'floor_view', 'floor_control'];
const listed = (names) => names.map((name) => id('sys_ux_client_script_include', name));
export const floorShift = row('sys_ux_client_script_include', FLOOR_SHIFT, {
    name: 'floor_shift', api_name: `${SCOPE}.floor_shift`, access: 'package_private', script_api_version: '2.0.0', required_translations: [],
    includes: listed(FLOOR).join(','), script: source('scripts/page-shift/floor_shift.js'),
});

// ---- the page ----

const START_RUN = 'bcc6aa3ede2503cd4cd3268554454b03';
const SAVE_SCORE = 'e1822f10f614aa70ec58382224d4869b';
export const DAILY_NOTE = 'c28ddaf9793a6947fa47719787e24030';
const LOOK_UP = 'b997a84053021010cbc2ddeeff7b1228';
const DONE = 'sn_uxf.DATA_OP_SUCCEEDED';
const FAILED = 'sn_uxf.DATA_OP_FAILED';
/** What a player can press in a message at the top of the page. */
const NOTICES = { 'NOW_UXF_PAGE#NOTIFICATION_ACTION_CLICKED': '6288f9404ccdc73d40f5d3b13100ffb5', 'NOW_UXF_PAGE#RECORD_LINK_CLICKED': 'b94818a0cc2cebbe41369181e4c8d6a6' };
const HELP_PLACE = { controllerDependencyMap: {}, name: 'Ops Floor help', sysId: id('sys_ux_extension_point', 'Ops Floor help') };
const SCRIPTS = ['shift_ready', 'shift_start', 'shift_run_issued', 'shift_practice', 'shift_press', 'shift_key', 'shift_pad_left', 'shift_choice',
    'shift_pause', 'shift_resume', 'shift_leave', 'shift_active', 'shift_run_over', 'shift_save', 'shift_saved', 'shift_save_failed',
    'shift_settings', 'shift_fault'];
const MORE_SCRIPTS = ['shift_say', 'shift_paused', 'shift_plan', 'shift_side', 'shift_window', 'shift_loaded', 'shift_notice', 'shift_noted']; // no names in ids.json: they take spare ids

/**
 * The commands with Alt. They work without the key pad, and only on a page that names the shortcut in keyboard_shortcuts.
 * The platform sends the code of a script only when something else than a shortcut names it too: a part of the page or an event.
 * So a command names the script of a button, or sends a page event.
 * An action key is a name that no component knows: the type page_level sends the keys to the page, and nothing else answers.
 */
const BUTTON = part('Button');
const COMMANDS = [
    { key: 'P', label: 'Ops Floor: pause the shift', action: 'OPSFLOOR_PAUSE', script: 'shift_pause', modes: ['runbook', 'live_queue'], definition: 29, shortcut: 30 },
    { key: '1', label: 'Ops Floor: close the change', action: 'OPSFLOOR_CLOSE', choice: 'close', modes: ['runbook'], definition: 31, shortcut: 32 },
    { key: '2', label: 'Ops Floor: add a step', action: 'OPSFLOOR_ADD', choice: 'extend', modes: ['runbook'], definition: 33, shortcut: 34 },
];
export const commands = COMMANDS.flatMap(({ key, label, action, definition, shortcut }) => [
    row('sys_ux_keyboard_shortcut_definition', spare('C_shift', definition), { name: label, component: BUTTON, action_key: action, action_payload: '{}' }),
    // The install runs no rule, so both systems are written here, with the letter in upper case.
    row('sys_ux_keyboard_shortcut', spare('C_shift', shortcut), { name: label, label, description: label, active: true, order: 0,
        category: 'page_actions', type: 'page_level', definition: spare('C_shift', definition), shortcut: JSON.stringify({
            mac: { shiftKey: false, altKey: true, metaKey: false, key }, windows: { shiftKey: false, altKey: true, ctrlKey: false, key } }) }),
]);

/** @param {{ mode: 'runbook' | 'live_queue', name: string, order: number, spares: number[] }} board */
export function shiftPage({ mode, name, order, spares }) {
    const pageName = `Ops Floor Shift ${name}`;
    const runbook = mode === 'runbook';
    const mine = COMMANDS.filter((c) => c.modes.includes(mode));
    const ids = Object.fromEntries([...SCRIPTS.map((s) => [s, `${s}, on ${pageName}`]), ...MORE_SCRIPTS.map((s, i) => [s, spare('C_shift', spares[i])])]);
    const script = (s) => run(ids[s]);
    const go = navigation(pageName);
    const seen = (...address) => state('game', 'view', ...address);
    const is = (screen) => equal(seen('screen'), lit(screen));
    const canStart = either(is('ready'), is('fault'));
    const asking = state('asking');
    const press = (elementId, label, name_, more) => button(elementId, label, more, script(name_));

    const board = repeat('board', seen('squares'), [node('square', 'Card Base Container', {
        size: lit('sm'), interaction: lit('click'), hideShadow: lit(true), configAria: map({ button: map({ 'aria-label': item('name') }) }),
    }, {
        eventMappings: [on('square', 'sn_card.NOW_CARD#CLICKED', script('shift_press'))],
        ...inside([text('square_text', 'p', item('text'), item('css'))]),
    })], { type: 'grid', layout: { 'grid-template-columns': 'repeat(4, minmax(0, 1fr))', gap: '8px' } });

    // The first settings keep the field free of the line "URL is invalid" and never turn it into a link. Outside a run the
    // field is read only. It then shows a dash, and when it opens again it is empty: the letters of the last run are gone.
    const keyPad = node('key_pad', 'Input URL', {
        label: words(`Key pad: type here.${runbook ? ' 1 close, 2 add,' : ''} P pause, M sound`),
        manageInvalid: lit(true), invalid: lit(false), manageValue: lit(true), value: lit(''), readonly: either(canStart, is('over')),
    }, {
        eventMappings: [on('key_pad', 'sn_input.NOW_INPUT_URL#INPUT', script('shift_key')),
            on('key_pad', 'sn_input.NOW_INPUT_URL#INVALID_SET', script('shift_pad_left'))],
        // A phone must not open its own keyboard over the board.
        styles: { default: { flex: '1 1 160px', 'max-width': '560px', 'min-width': '0' }, queries: [{ queryId: 'custom_ff_1', value: { display: 'none' } }] },
    });

    // The two choices stand under the board and never over it, so a quick press on a square can never be a choice.
    const choice = (elementId, what) => node(elementId, 'Card Base Container', {
        size: lit('sm'), interaction: lit('click'), hideShadow: lit(true), configAria: map({ button: map({ 'aria-label': seen('choice', `${what}Name`) }) }),
    }, {
        styles: { default: { flex: '3 1 220px', 'min-width': '0' } }, eventMappings: [on(elementId, 'sn_card.NOW_CARD#CLICKED', script('shift_choice'))],
        ...inside([text(`${elementId}_text`, 'p', seen('choice', what, 'text'), seen('choice', what, 'css'))]),
    });
    const choices = line('choices', [choice('close_button', 'keep'), choice('extend_button', 'next')],
        { css: { flex: '6 1 448px', 'min-width': '0' }, isHidden: not(seen('choice', 'open')) });

    // The end of the run. The main button stands here at all widths: in the place of the choices, close to the board, also when
    // Handover stands far below or does not load. After a failed save it is Save again, but not after a refusal for good: then
    // Save again could not help. Handover has Change mode.
    const noSaveAgain = either(not(equal(state('save', 'state'), lit('failed'))), state('save', 'final'));
    const endPart = line('end_part', [
        press('save_again_button', 'Save again', 'shift_save', { variant: 'primary', isHidden: noSaveAgain }),
        press('again_button', 'Play again', 'shift_start', { props: { variant: when(noSaveAgain, lit('primary'), lit('secondary')) } }),
        paragraph('save_line', concat(seen('total'), state('save', 'message')), type(16, 'font-weight: 700;')),
    ], { isHidden: not(is('over')) });

    // The window of a pause. Leave run asks in the same window, because the shell shows one window at a time.
    const moved = (what) => on('paused_window', `sn_uxf_page.CANVAS_MODAL#${what}`, script('shift_window'));
    const pausedWindow = node('paused_window', 'Custom modal', { size: lit('md'), defer: lit(true) }, {
        eventMappings: [moved('OPENED'), moved('CLOSED')],
        ...inside([column('paused_body', [
            heading('paused_heading', 'Paused', '2'),
            column('stay_paused', [
                paragraph('paused_text', 'The clock has stopped.'),
                line('paused_actions', [press('resume_button', 'Resume', 'shift_resume', { variant: 'primary' }),
                    press('ask_leave_button', 'Leave run', 'shift_leave', { variant: 'secondary' })]),
            ], { isHidden: asking }),
            column('leave_window', [
                paragraph('leave_text', 'Leave the run? The score is not saved.'),
                paragraph('leave_ranked', 'This is your one ranked try of the day. If you leave it, only practice is left for today.', undefined, { isHidden: not(state('ticket', 'ranked')) }),
                line('leave_actions', [press('stay_button', 'Stay', 'shift_leave', { variant: 'primary' }),
                    press('leave_button', 'Leave run', 'shift_leave', { variant: 'secondary' })]),
            ], { isHidden: not(asking) }),
            // The rules are the page of the collection "Ops Floor help", the same one as beside a score sheet.
            viewport('help_area', { propertyValues: { pageCollectionMode: lit(true) }, extensionPoints: [HELP_PLACE] }),
        ], { css: { padding: '16px' } })]),
    });
    // The same buttons on the page, for a player who has closed the window with Esc or its X.
    const pausedPart = column('paused_part', [
        heading('page_paused_heading', 'Paused', '2'),
        line('page_paused_actions', [press('page_resume_button', 'Resume', 'shift_resume', { variant: 'primary' }),
            press('page_leave_button', 'Leave run', 'shift_leave', { variant: 'secondary' })]),
    ], { css: FRAME, isHidden: not(is('paused')) });

    // The server gives a run in a moment. A player who does not want to wait for a slow answer plays a practice run.
    const waitPart = column('wait', [
        node('wait_loader', 'Loader Custom', { label: words('Starting the shift.'), size: lit('md'), announceLabel: lit(true) }),
        line('wait_actions', [press('stop_waiting_button', 'Stop waiting', 'shift_practice', { variant: 'secondary' }),
            paragraph('wait_note', 'Then this is a practice run. Its score is not saved.', type(14))]),
    ], { isHidden: not(is('starting')) });
    const covered = seen('hidden');

    // A layer over another part, which takes no press.
    const over = (elementId, field) => text(elementId, 'p', seen(field, 'text'), seen(field, 'css'),
        { styles: { default: { position: 'absolute', inset: '0', 'z-index': '1', 'pointer-events': 'none' } } });
    // Over the board: the count, the frame and the last mark. The banner stands over the changes or the hours, where no ticket can be.
    const [boardFrame, banner] = [over('board_frame', 'frame'), over('banner', 'banner')];
    // What the run is after, beside the board. The next grade or the own best, a bar on the way to it, and in Runbook a caller.
    const chase = column('chase', [
        text('chase_goal', 'p', seen('chase', 'text'), type(22, 'font-weight: 700;')),
        node('chase_bar', 'Progress bar', { label: words(''), value: seen('chase', 'value'), max: seen('chase', 'max'), size: lit('sm'),
            configAria: map({ progressbar: map({ 'aria-label': seen('chase', 'name') }) }) }),
        ...(runbook ? [node('caller', 'Carousel text', { items: seen('caller'), announceLabel: lit('none'), css: lit('* { font-size: 16px; line-height: 1.4; }') })] : []),
    ], { gap: '8px', isHidden: either(canStart, is('over')) });

    const pace = when(equal(state('game', 'pace'), lit('relaxed')), words('Relaxed'), words('Standard'));
    const onOff = (setting, on_, off) => when(state('settings', setting), words(on_), words(off));
    /** A button that stays pressed while its setting is on, with the setting in words beside it. */
    const setting = (elementId, icon, isOn, label) => line(`${elementId}_part`, [node(elementId, 'Button stateful', { icon: lit(icon), size: lit('md'),
        variant: lit('tertiary'), manageSelected: lit(true), selected: isOn, tooltipContent: label, configAria: map({ button: map({ 'aria-label': label }) }) },
    { eventMappings: [on(elementId, 'sn_button.NOW_BUTTON_STATEFUL#SELECTED_SET', script('shift_settings'))] }), paragraph(`${elementId}_word`, label, type(14))]);

    // Changes and hours. The two parts get a new value only at a new change or a new hour.
    const progress = runbook
        ? node('changes_done', 'Stepper', { items: seen('progress', 'steps'), selectedItem: seen('progress', 'now'), manageSelectedItem: lit(true),
            readonly: lit(true), size: lit('sm'), labelPosition: lit('bottom') })
        : node('hours_done', 'Progress bar', { label: seen('progress', 'label'), value: seen('progress', 'value'), max: seen('progress', 'max'),
            size: lit('sm'), labelPosition: lit('top') });

    const game = firstGame(mode);
    // While the board is hidden, its place keeps its height: three rows of squares, each with 8 px of its card, and two gaps.
    // Runbook also has the bar of the time over the board: 14 px and a gap.
    const [, squareHeight] = /min-height: (.*?);/.exec(game.view.squares[0].css);
    const stage = { 'min-height': `calc(3 * ${squareHeight} + ${runbook ? 62 : 40}px)` };

    // From the top of the page to the buttons under the board: at most 650 px. shift-page.test.mjs adds it up.
    const body = [column('shift_root', [
        line('top_bar', [
            box('title_part', [heading('title', concat(words(`${name}, `), pace), '1')], { css: { flex: '1 1 auto' } }),
            ...(runbook ? [setting('steps_button', 'list-outline', state('settings', 'say_steps'), onOff('say_steps', 'Show each step: on', 'Show each step: off'))] : []),
            setting('sound_button', 'speaker-outline', not(state('settings', 'muted')), onOff('muted', 'Sound: off', 'Sound: on')),
            press('pause_button', 'Pause', 'shift_pause', { variant: 'secondary', isHidden: not(is('playing')) }),
        ]),
        line('numbers', [
            box('progress_part', [progress, banner], { css: { flex: runbook ? '2 1 300px' : '1 1 280px', 'min-width': '280px', 'max-width': runbook ? '480px' : '360px', position: 'relative' }, props: {
                ariaRegionName: words(runbook ? 'Changes' : 'Hours') } }),
            // The life meter stands close to the left corner of the board, and it has a fixed place too.
            text('lives', 'p', seen('lives', 'text'), seen('lives', 'css'), { styles: { default: { flex: '0 0 auto', height: '44px', 'min-width': '148px' } } }),
            numbers('head', seen('head'), { styles: { default: { flex: runbook ? '1 1 230px' : '1 1 160px', 'min-width': '0' } } }),
            // The streak has a fixed place, so nothing moves when it grows.
            ...(runbook ? [] : [text('combo', 'p', seen('combo', 'text'), seen('combo', 'css'),
                { styles: { default: { flex: '0 0 auto', height: '44px', 'min-width': '132px' } } })]),
        ]),
        line('status', [
            paragraph('line', seen('line'), type(16, 'min-height: 1.4em; font-weight: 700;'), { styles: { default: { flex: '1 1 320px', 'min-width': '0' } } }),
            ...(runbook ? [paragraph('step', concat(words('Step '), seen('step')), type(16, 'min-height: 1.4em;'), { isHidden: not(state('settings', 'say_steps')) })] : []),
        ]),
        line('floor', [
            column('board_area', [
                // Nobody can study the board in a pause.
                column('services', [
                    // The text is one space that does not break. The css draws the bar on it.
                    ...(runbook ? [text('time_line', 'p', lit('\u00a0'), seen('time'), { styles: { default: { width: '100%' } } })] : []),
                    column('board_stage', [board, boardFrame], { css: { position: 'relative' } }),
                ], { gap: '8px', props: { ariaRegionName: words('Services') }, isHidden: covered }),
                column('cover', [pausedPart, waitPart, heading('count', seen('count'), '1', { isHidden: not(is('counting')) })],
                    { css: stage, isHidden: not(covered) }),
                line('actions', [
                    ...(runbook ? [choices] : []),
                    press('start_button', 'Start the shift', 'shift_start', { variant: 'primary', isHidden: not(canStart) }),
                    endPart,
                    keyPad,
                ], { css: { 'min-height': '66px' } }),
            ], { gap: '8px', css: { flex: '3 1 640px', 'min-width': '0' } }),
            column('side_area', [chase, viewport('side')], { css: { flex: '1 1 300px', 'min-width': '0' } }),
        // The warning frame stands 6 px around the board, so the words beside it keep away from it.
        ], { align: 'flex-start', css: { gap: '16px' } }),
        // The player draws no controls in here. It starts with no source, because it plays its first one at once.
        box('sound_box', [node('tone_player', 'Audio player', { sources: seen('tone'), muted: state('settings', 'muted'), autoplay: lit(true), loop: lit(false) }),
            // The sound of a loss has a player of its own, so it does not cut off another tone.
            node('alert_player', 'Audio player', { sources: seen('alarm'), muted: state('settings', 'muted'), autoplay: lit(true), loop: lit(false) }),
            // The pulse repeats one beat by itself, so it needs no write for each beat. With no pulse it has a file with no sound, and plays it once.
            node('pulse_player', 'Audio player', { sources: seen('pulse', 'sources'), muted: state('settings', 'muted'), autoplay: lit(true),
                loop: not(equal(seen('pulse', 'level'), lit(0))) })],
            { css: { visibility: 'hidden', overflow: 'hidden', width: '1px', height: '1px' } }),
    ], { gap: '8px', css: { padding: '8px 16px', 'max-width': '1440px' }, props: { ariaRegionName: words('Ops Floor') } })];

    const heard = (event) => `${SCOPE}.${event}`;
    const eventId = (event) => SHIFT_EVENTS[event] ?? id('sys_ux_event', event);
    /** The place in the window gets its page before the window opens. The window event itself does not load a page. */
    const loadRules = loadViewport('help_area', 'help-rules', {}, { mode }, { conditional: equal(payload('isOpen'), lit(true)) });
    /** Opens or closes the window, in the form that worked in probe P10. With no viewport every key of one is null. */
    const moveWindow = send('sn_canvas_core.MODAL_SELECTED', '882eed4091382d3a41f1bb3f382ae089', map({
        bare: lit(true), displayOptions: lit(null), headerLabel: words('Paused'), modalId: lit("[component-id$='paused_window']"), preserveState: lit(false),
        showModal: payload('isOpen'), viewportElementId: lit(null), viewportFields: lit(null), viewportParams: lit(null), viewportRoute: lit(null) }));
    const HANDLED = {
        'OPSFLOOR_SHIFT#SAY': ['shift_say'], 'OPSFLOOR_SHIFT#PAUSED': ['shift_paused'], 'OPSFLOOR_SHIFT#RUN_OVER': ['shift_run_over'],
        'OPSFLOOR_SHIFT#FAULT': ['shift_fault'], 'OPSFLOOR_BRIEFING#START_REQUESTED': ['shift_start'],
        'OPSFLOOR_HANDOVER#PLAY_AGAIN_REQUESTED': ['shift_start'], 'OPSFLOOR_HANDOVER#SAVE_AGAIN_REQUESTED': ['shift_save'],
        'OPSFLOOR_SHIFT#SETTING': ['shift_settings'],
        ...(runbook && { 'OPSFLOOR_SHIFT#CHOICE': ['shift_choice'] }),
    };
    const links = relayed([go]);
    const rows = page(pageName, {
        collection: 'Ops Floor Shift', body, overlays: [pausedWindow], props: [input('mode', { mandatory: true }), input('pace'), input('plan'), input('go'), SCREEN],
        first: {
            game,
            ticket: { round: 0, run_id: '', best: null, before: null, practice: false, ranked: false },
            telling: { id: '', note: '', round: 0, run_id: '' }, // the note on the ranked try that the server does not have yet
            save: { round: 0, state: 'none', attempt: 0, pressedAt: 0, again: false, final: false, number: '', sys_id: '', rank: null, is_best: false, message: '' },
            settings: { muted: false, say_steps: false, skip_notice: false, lit: 'column', knows_runbook: false, knows_live_queue: false },
            settings_known: false, asking: false,
            settings_early: {}, // what the player changed since the last read of the settings began
            was_here: true, // false while the player is on another page
            go_used: '', // the last `go` of the address that is dealt with, by a start or by words: a press on Play in the Lobby
        },
        resources: [
            preferences({ 'sn_uxf.DATA_FETCH_SUCCEEDED': [script('shift_loaded')] }),
            motion({ 'sn_uxf.DATA_FETCH_SUCCEEDED': [script('shift_loaded')] }),
            saveSettings({ [FAILED]: [script('shift_settings')] }),
            resource('start_run', START_RUN, 'TRANSFORM', { mode: lit(mode), pace: lit('standard'), plan: lit(''), round: lit(0) },
                { targets: { [DONE]: [script('shift_run_issued')], [FAILED]: [script('shift_practice')] } }),
            resource('save_score', SAVE_SCORE, 'TRANSFORM', { run_id: lit(''), score: lit({}), facts: lit({}), round: lit(0) },
                { targets: { [DONE]: [script('shift_saved')], [FAILED]: [script('shift_save_failed')] } }),
            // The run does not wait for this answer. While none comes, the page sends the note again.
            resource('daily_note', DAILY_NOTE, 'TRANSFORM', { run_id: lit(''), note: lit('opened'), round: lit(0) }, { targets: { [DONE]: [script('shift_noted')] } }),
            // Only for the words before the start: a plan with a fixed seed is for practice. The server decides at the start.
            resource('plan_row', LOOK_UP, 'COMPOSITE', { table: lit(`${SCOPE}_plan`), encodedQuery: concat(lit('sys_id='), prop('plan')),
                returnFields: lit('name,seed'), orderBy: lit(''), sortType: lit('asc'), limit: lit('1'), offset: lit(null), queryCategory: lit(''),
                returnFieldMetadata: lit(false) }, { targets: { 'sn_uxf.DATA_FETCH_SUCCEEDED': [script('shift_plan')] } }),
        ],
        handled: [...Object.keys(HANDLED), 'OPSFLOOR_HANDOVER#CHANGE_MODE_REQUESTED', 'OPSFLOOR_SHIFT#WINDOW'].map(eventId).concat(Object.values(NOTICES)),
        dispatched: links.dispatched,
        events: {
            MACROPONENT_READY: [loadViewport('side', 'briefing', { mode }, {}), script('shift_ready')],
            MACROPONENT_PROPERTY_CHANGED: [script('shift_active'), script('shift_ready')],
            MACROPONENT_VIEWPORT_LOAD_COMPLETED: [script('shift_side')],
            [heard('OPSFLOOR_SHIFT#WINDOW')]: [loadRules, moveWindow],
            ...Object.fromEntries(Object.keys(NOTICES).map((event) => [`sn_uxf_page.${event}`, [script('shift_notice')]])),
            ...Object.fromEntries(Object.entries(HANDLED).map(([event, scripts]) => [heard(event), scripts.map(script)])),
            [heard('OPSFLOOR_HANDOVER#CHANGE_MODE_REQUESTED')]: [go.send({ route: 'play' })],
        },
        shortcuts: Object.fromEntries(mine.map((c) => [spare('C_shift', c.shortcut),
            c.choice ? send(heard('OPSFLOOR_SHIFT#CHOICE'), eventId('OPSFLOOR_SHIFT#CHOICE'), lit({ choice: c.choice })) : script(c.script)])),
        scripts: [...SCRIPTS, ...MORE_SCRIPTS].map((s) => ({ name: ids[s], label: s, code: source(`scripts/page-shift/${s}.js`), includes: FLOOR })),
        page: { disable_auto_reflow: true },
        screen: { ...links.screen, order, screen_condition: `mode=${mode}` },
    });
    // The kit knows only the includes of ids.json, so ours is added here.
    for (const { table, fields } of rows) if (table === 'sys_ux_client_script') fields.includes += `,${FLOOR_SHIFT}`;
    return [...go.rows, ...rows];
}
