// The Shift page, written once for its two boards, and the builders that its sub-pages and the Lobby share with it.
import { firstGame } from '../../scripts/build-includes.mjs';
import {
    SCOPE, SCREEN, box, button, compare, concat, equal, id, input, inside, item, list, lit, loadViewport, map, node, on, page, payload, prop, repeat,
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
/** One rule: the text component puts its own prefix only before the first selector. */
export const type = (size, more = '') => `p { margin: 0; font-size: ${size}px; line-height: 1.4; font-variant-numeric: tabular-nums; ${more} }`;
export const paragraph = (elementId, value, css = type(16), more = {}) => text(elementId, 'p', typeof value === 'string' ? words(value) : value, css, more);

/** A data entry of a page. A read may run by itself (`eager`). A change waits for EXECUTE. */
export const resource = (elementId, broker, kind, inputs, { eager = false, targets = {} } = {}) => ({
    definition: { id: broker, type: kind }, elementId, elementLabel: elementId, inputValues: inputs,
    eventMappings: Object.entries(targets).map(([event, t]) => on(elementId, event, ...t)), readEvaluationMode: eager ? 'EAGER' : 'EXPLICIT',
});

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
/** Opens another page of the game: go.send({ route: 'floor' }). */
export const navigation = (pageName, key = `NAV_ITEM_SELECTED_RELAY, on ${pageName}`) => relay(pageName, NAVIGATE, key);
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
const LOOK_UP = 'b997a84053021010cbc2ddeeff7b1228';
const DONE = 'sn_uxf.DATA_OP_SUCCEEDED';
const FAILED = 'sn_uxf.DATA_OP_FAILED';
const SCRIPTS = ['shift_ready', 'shift_start', 'shift_run_issued', 'shift_practice', 'shift_press', 'shift_key', 'shift_pad_left', 'shift_choice',
    'shift_pause', 'shift_resume', 'shift_leave', 'shift_active', 'shift_run_over', 'shift_save', 'shift_saved', 'shift_save_failed',
    'shift_settings', 'shift_fault'];
const MORE_SCRIPTS = ['shift_say', 'shift_paused', 'shift_plan']; // no names in ids.json: they take spare ids

/** @param {{ mode: 'runbook' | 'live_queue', name: string, order: number, spares: number[] }} board */
export function shiftPage({ mode, name, order, spares }) {
    const pageName = `Ops Floor Shift ${name}`;
    const runbook = mode === 'runbook';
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

    // These four settings keep the field free of the line "URL is invalid" and never turn it into a link.
    const keyPad = node('key_pad', 'Input URL', {
        label: words(`Key pad: Q W E R, A S D F, Z X C V${runbook ? ', 1 close, 2 add' : ''}, P pause, M sound`),
        manageInvalid: lit(true), invalid: lit(false), manageValue: lit(true), value: lit(''),
    }, {
        eventMappings: [on('key_pad', 'sn_input.NOW_INPUT_URL#INPUT', script('shift_key')),
            on('key_pad', 'sn_input.NOW_INPUT_URL#INVALID_SET', script('shift_pad_left'))],
        // A phone must not open its own keyboard over the board.
        styles: { default: { 'max-width': '560px' }, queries: [{ queryId: 'custom_ff_1', value: { display: 'none' } }] },
    });

    const choice = (elementId, label, note, variant) => column(`${elementId}_part`, [press(elementId, label, 'shift_choice', { variant }),
        paragraph(`${elementId}_note`, seen('choice', note), type(14))], { gap: '4px' });
    const choices = line('choices', [choice('close_button', 'Close the change (1)', 'keep', 'primary'),
        choice('extend_button', 'Add a step (2)', 'next', 'secondary')], { isHidden: not(seen('choice', 'open')) });

    // The fallback for probe P10: a framed part of the page in place of the window.
    const pausedWindow = column('paused_window', [
        heading('paused_heading', 'Paused.', '2'),
        line('paused_actions', [press('resume_button', 'Resume', 'shift_resume', { variant: 'primary' }),
            press('ask_leave_button', 'Leave run', 'shift_leave', { variant: 'secondary' })], { isHidden: asking }),
        column('leave_window', [
            paragraph('leave_text', 'Leave the run? The score is not saved.'),
            line('leave_actions', [press('stay_button', 'Stay', 'shift_leave', { variant: 'primary' }),
                press('leave_button', 'Leave run', 'shift_leave', { variant: 'secondary' })]),
        ], { isHidden: not(asking) }),
    ], { css: FRAME, isHidden: not(is('paused')) });

    // The fallback for probe P11: the end of the run, also when Handover does not load beside the board.
    const endPart = column('end_part', [
        paragraph('save_line', state('save', 'message'), type(16, 'font-weight: 700;')),
        line('end_actions', [press('again_button', 'Play again', 'shift_start', { variant: 'primary' }),
            press('save_again_button', 'Save again', 'shift_save', { variant: 'secondary', isHidden: not(equal(state('save', 'state'), lit('failed'))) }),
            button('change_mode_button', 'Change mode', { variant: 'secondary' }, go.send({ route: 'floor' }))]),
    ], { css: FRAME, isHidden: not(is('over')) });

    const pace = when(equal(state('game', 'pace'), lit('relaxed')), words('Relaxed'), words('Standard'));
    const onOff = (setting, on_, off) => when(state('settings', setting), words(on_), words(off));
    const setting = (elementId, label) => node(elementId, 'Button', { label, variant: lit('tertiary') },
        { eventMappings: [on(elementId, 'sn_button.NOW_BUTTON#CLICKED', script('shift_settings'))] });

    const body = [column('shift_root', [
        line('top_bar', [
            box('title_part', [heading('title', concat(words(`${name}, `), pace), '1')], { css: { flex: '1 1 auto' } }),
            ...(runbook ? [setting('steps_button', onOff('say_steps', 'Show each step: on', 'Show each step: off'))] : []),
            setting('sound_button', onOff('muted', 'Sound: off', 'Sound: on')),
            press('pause_button', 'Pause', 'shift_pause', { variant: 'secondary', isHidden: not(is('playing')) }),
        ]),
        node('head', 'Label value tabbed', { items: seen('head'), size: lit('md') }),
        paragraph('line', seen('line'), type(16, 'min-height: 1.4em; font-weight: 700;')),
        line('floor', [
            column('board_area', [
                ...(runbook ? [paragraph('time_line', concat(words('Time '), seen('time')), type(16, 'min-height: 1.4em;')),
                    paragraph('step', concat(words('Step '), seen('step')), type(16, 'min-height: 1.4em;'), { isHidden: not(state('settings', 'say_steps')) })] : []),
                heading('count', seen('count'), '2', { isHidden: not(is('counting')) }),
                pausedWindow,
                // Nobody can study the board in a pause.
                column('services', [board], { props: { ariaRegionName: words('Services') }, isHidden: either(is('paused'), is('counting')) }),
                keyPad,
                ...(runbook ? [choices] : []),
                press('start_button', 'Start the shift', 'shift_start', { variant: 'primary', isHidden: not(canStart) }),
                endPart,
            ], { css: { flex: '1 1 640px', 'min-width': '0' } }),
            column('side_area', [viewport('side')], { css: { flex: '1 1 300px', 'min-width': '0' } }),
        ], { align: 'flex-start' }),
        // The player draws no controls in here. It starts with no source, because it plays its first one at once.
        box('sound_box', [node('tone_player', 'Audio player', { sources: seen('tone'), muted: state('settings', 'muted'), autoplay: lit(true), loop: lit(false) })],
            { css: { visibility: 'hidden', overflow: 'hidden', width: '1px', height: '1px' } }),
    ], { css: { padding: '16px', 'max-width': '1440px' }, props: { ariaRegionName: words('Ops Floor'), type: lit('main') } })];

    const heard = (event) => `${SCOPE}.${event}`;
    const HANDLED = {
        'OPSFLOOR_SHIFT#SAY': ['shift_say'], 'OPSFLOOR_SHIFT#PAUSED': ['shift_paused'], 'OPSFLOOR_SHIFT#RUN_OVER': ['shift_run_over'],
        'OPSFLOOR_SHIFT#FAULT': ['shift_fault'], 'OPSFLOOR_BRIEFING#START_REQUESTED': ['shift_start'],
        'OPSFLOOR_HANDOVER#PLAY_AGAIN_REQUESTED': ['shift_start'], 'OPSFLOOR_HANDOVER#SAVE_AGAIN_REQUESTED': ['shift_save'],
    };
    const links = relayed([go]);
    const rows = page(pageName, {
        collection: 'Ops Floor Shift', body, props: [input('mode', { mandatory: true }), input('pace'), input('plan'), SCREEN],
        first: {
            game: firstGame(mode),
            ticket: { round: 0, run_id: '', best: null, practice: false },
            save: { round: 0, state: 'none', attempt: 0, again: false, number: '', sys_id: '', rank: null, is_best: false, message: '' },
            settings: { muted: false, say_steps: false, skip_notice: false, lit: 'ink' },
            asking: false,
        },
        resources: [
            resource('start_run', START_RUN, 'TRANSFORM', { mode: lit(mode), pace: lit('standard'), plan: lit(''), round: lit(0) },
                { targets: { [DONE]: [script('shift_run_issued')], [FAILED]: [script('shift_practice')] } }),
            resource('save_score', SAVE_SCORE, 'TRANSFORM', { run_id: lit(''), score: lit({}), facts: lit({}), round: lit(0) },
                { targets: { [DONE]: [script('shift_saved')], [FAILED]: [script('shift_save_failed')] } }),
            // Only for the words before the start: a plan with a fixed seed is for practice. The server decides at the start.
            resource('plan_row', LOOK_UP, 'COMPOSITE', { table: lit(`${SCOPE}_plan`), encodedQuery: concat(lit('sys_id='), prop('plan')),
                returnFields: lit('name,seed'), orderBy: lit(''), sortType: lit('asc'), limit: lit('1'), offset: lit(null), queryCategory: lit(''),
                returnFieldMetadata: lit(false) }, { targets: { 'sn_uxf.DATA_FETCH_SUCCEEDED': [script('shift_plan')] } }),
        ],
        handled: [...Object.keys(HANDLED), 'OPSFLOOR_HANDOVER#CHANGE_MODE_REQUESTED'].map((event) => id('sys_ux_event', event)),
        dispatched: links.dispatched,
        events: {
            MACROPONENT_READY: [loadViewport('side', 'briefing', { mode }, {}), script('shift_ready')],
            MACROPONENT_PROPERTY_CHANGED: [script('shift_active'), script('shift_ready')],
            ...Object.fromEntries(Object.entries(HANDLED).map(([event, scripts]) => [heard(event), scripts.map(script)])),
            [heard('OPSFLOOR_HANDOVER#CHANGE_MODE_REQUESTED')]: [go.send({ route: 'floor' })],
        },
        scripts: [...SCRIPTS, ...MORE_SCRIPTS].map((s) => ({ name: ids[s], label: s, code: source(`scripts/page-shift/${s}.js`), includes: FLOOR })),
        page: { disable_auto_reflow: true },
        screen: { ...links.screen, order, screen_condition: `mode=${mode}` },
    });
    // The kit knows only the includes of ids.json, so ours is added here.
    for (const { table, fields } of rows) if (table === 'sys_ux_client_script') fields.includes += `,${FLOOR_SHIFT}`;
    return [...go.rows, ...rows];
}
