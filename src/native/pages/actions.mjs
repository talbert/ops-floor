// The buttons of the record pages and of the lists: one configuration holds them all, and each table has one layout.
import { id, lit, map, payload, row, source, words } from '../kit.mjs';
import { CONFIG, PLAN, SCORE, extra } from '../records.js';

const MODEL = { form: '360935e9534723003eddddeeff7b127d', list: 'c3547169534723003eddddeeff7b126c', field: '15920e6d534723003eddddeeff7b1244' };
const PLAYER = 'x_906694_opsfloor.player';
const LEAD = 'x_906694_opsfloor.lead';
const PLAY = 'OPSFLOOR_RECORD#PLAY_REQUESTED';
const PICK = 'OPSFLOOR_LIST#COMPARE_REQUESTED';
const OURS = { active: true, sys_domain: 'global' };

// ---- the events that the buttons send to a page ----

const events = [[PLAY, 'Play requested', ['table', 'sys_id', 'pace']], [PICK, 'Shifts picked in a list', ['sys_ids']]].map(([name, label, keys]) => row('sys_ux_event', name, {
    event_name: name, label, required_translations: [], schema_version: '1.0.0',
    props: keys.map((key) => ({ fieldType: 'string', interfaceApiName: null, label: key, mandatory: false, name: key, readOnly: false, typeMetadata: null })),
}));

/** What a button sends: a definition, one field for each key, and the values of the model that fill it. */
function sends(name, key, model, fields, fixed = {}) {
    const definition = id('sys_declarative_action_payload_definition', name);
    const table = `var__m_sys_declarative_action_payload_field_${definition}`;
    return [
        row('sys_declarative_action_payload_definition', name, { label: `Ops Floor ${name}`, action_key: `OPSFLOOR_${name.toUpperCase().replace(/ /g, '_')}`,
            applicable_to: model, payload_field_table: table,
            payload_template: JSON.stringify({ ...Object.fromEntries(fields.map(([field]) => [field, `{{${field}}}`])), ...fixed }) }),
        ...fields.map(([field, , spareName], i) => row('sys_declarative_action_payload_field', extra(spareName), { name: table, model_id: definition, model: definition,
            element: field, label: field, column_label: field, internal_type: 'string', max_length: 100, configurable: true, active: true, order: (i + 1) * 100 })),
        row('sys_declarative_action_payload_mapping', extra(`payload ${key}`), { label: `Ops Floor ${name}`, model, action_payload_definition: definition,
            payload_map: `${fields.map(([field, token]) => `${field}=${token}`).join('^')}^EQ` }),
    ];
}
const RECORD = (key) => [['table', '{{table}}', `field ${key} table`], ['sys_id', '{{sysId}}', `field ${key} sys_id`]];
const payloads = [
    ...sends('Play this shift', 'play', MODEL.form, RECORD('play'), { pace: '' }),
    ...sends('Play relaxed', 'relaxed', MODEL.form, RECORD('relaxed'), { pace: 'relaxed' }),
    ...sends('Play this mode', 'mode', MODEL.form, RECORD('mode'), { pace: '' }),
    ...sends('Compare', 'compare', MODEL.list, [['sys_ids', '{{sysIds}}', 'field compare']]),
    ...sends('Debrief', 'debrief', MODEL.list, [['sys_ids', '{{sysIds}}', 'field debrief']]),
];

// ---- the buttons ----

/** One button, and its link to the configuration. So it shows in this app only. */
const action = (name, fields) => [
    row('sys_declarative_action_assignment', name, {
        label: name, action_name: `ops_floor_${name.toLowerCase().replace(/ /g, '_')}`, action_type: 'type', button_type: 'secondary', enabled: true,
        experience_restricted: true, enable_for_all_experiences: false, specificity: 12, record_selection_required: false, confirmation_required: false,
        required_user_role_names: PLAYER, read_access: false, write_access: false, create_access: false, delete_access: false, ...OURS, ...fields,
    }),
    row('sys_ux_m2m_action_assignment_action_config', name, { action_assignment: id('sys_declarative_action_assignment', name), action_configuration: CONFIG.actions }),
];
/** A button of a record page or a list that sends its values to the page. */
const toPage = (name, table, model, more) => action(name, { table, model, declarative_action_type: 'uxf_client_action',
    client_action: id('sys_declarative_action_payload_definition', name), ...(model === MODEL.form ? { form_position: 'action_bar' } : {}), ...more });
const ON_A_SAVED_ROW = '!current.isNewRecord()';

const buttons = [
    ...toPage('Play this shift', PLAN, MODEL.form, { button_type: 'primary', order: 100, record_conditions: 'state!=retired^EQ', script_condition: ON_A_SAVED_ROW }),
    ...toPage('Play relaxed', PLAN, MODEL.form, { order: 200, record_conditions: 'state!=retired^EQ', script_condition: ON_A_SAVED_ROW }),
    ...toPage('Play this mode', SCORE, MODEL.form, { button_type: 'primary', order: 100 }),
    ...toPage('Debrief', SCORE, MODEL.list, { order: 100, record_selection_required: true }),
    ...toPage('Compare', SCORE, MODEL.list, { button_type: 'primary', order: 200, record_selection_required: true }),
    ...action('New seed', { table: PLAN, model: MODEL.field, action_type: 'field', field_type: 'integer', field_name: 'seed', declarative_action_type: 'client_script',
        client_script: source('scripts/actions/new_seed.js'), design_icon: 'sync_outline', button_position: 'right', tooltip: 'New seed', order: 100,
        write_access: true, model_conditions: 'fieldName=seed^readonly=false^EQ', confirmation_required: true,
        confirmation_message: 'Set a new seed? A plan with a seed is a practice shift. No score is saved.' }),
    ...action('Retire', { table: PLAN, model: MODEL.form, form_position: 'action_bar', declarative_action_type: 'server_script', button_type: 'primary-negative',
        server_script: source('scripts/actions/retire.js'), required_user_role_names: LEAD, record_conditions: 'state!=retired^EQ', script_condition: ON_A_SAVED_ROW,
        confirmation_required: true, confirmation_message: 'Retire this plan? Players cannot start it any more.', order: 500 }),
    ...action('Mark ready', { table: PLAN, model: MODEL.list, declarative_action_type: 'interaction', interaction: id('sys_ui_interaction', 'Mark ready'), button_type: 'primary',
        interaction_input_map: JSON.stringify({ sysIDs: '{{sysIds}}', table: '{{table}}' }), record_selection_required: true, order: 100 }),
];

// ---- where a button lands: the page that holds it turns it into a page event ----

const lands = (key, name, page, element, event, keys) => row('sys_ux_addon_event_mapping', extra(key), {
    name: `${page}, ${name}`, parent_macroponent: id('sys_ux_macroponent', page), source_element_id: element,
    source_da: id('sys_declarative_action_assignment', name), target_event: id('sys_ux_event', event),
    target_payload_mapping: map(Object.fromEntries(keys.map((k) => [k, payload(k)]))), ...OURS,
});
const RECORD_KEYS = ['table', 'sys_id', 'pace'];
const landings = [
    lands('map play', 'Play this shift', 'Ops Floor Shift plan', 'ui_action_bar', PLAY, RECORD_KEYS),
    lands('map relaxed', 'Play relaxed', 'Ops Floor Shift plan', 'ui_action_bar', PLAY, RECORD_KEYS),
    lands('map mode', 'Play this mode', 'Ops Floor Score sheet', 'ui_action_bar', PLAY, RECORD_KEYS),
    ...['Logbook', 'Debrief'].flatMap((page) => ['Compare', 'Debrief'].map((name) => lands(`map ${page.toLowerCase()} ${name.toLowerCase()}`, name,
        `Ops Floor ${page}`, 'record_list_header_1', PICK, ['sys_ids']))),
];

// ---- the layout of the buttons on the two record pages ----

const SAVE = '9996176753111010ac9bddeeff7b120b'; // the Save button of the platform
const formAction = (name, table, fields) => row('sys_ux_form_action', name, { name: `Ops Floor ${name}`, table, active: true, specificity: 10, ...fields });
const declared = (name, table) => formAction(name, table, { action_type: 'declarative_action', declarative_action: id('sys_declarative_action_assignment', name) });
const layout = (name, table) => row('sys_ux_form_action_layout', name, { name: `Ops Floor ${name}`, table, action_config: CONFIG.actions,
    use_layout_items_only: true, specificity: 20, order: 0, active: true });
const place = (name, label, table, fields) => row('sys_ux_form_action_layout_item', name, { name: `Ops Floor ${name}`, label, table, order: 0, overflow: false, active: true, ...fields });
/** Two or more buttons under one: a split button (1) or a menu (0). */
const group = (name, type, actions) => row('sys_ux_form_action_layout_group', name, { name: `Ops Floor ${name}`, table: PLAN, type, use_m2m: false, active: true,
    actions: actions.map((a) => id('sys_ux_form_action', a)).join(',') });
const put = (name, layoutName, item, table, order, variant) => row('sys_ux_m2m_action_layout_item', name, { ux_form_action_layout: id('sys_ux_form_action_layout', layoutName),
    ux_form_action_layout_item: id('sys_ux_form_action_layout_item', item), table, order, variant, display_type: '0', active: true });

/**
 * now-sdk keeps only one form action without a UI action: it takes the empty ui_action for the key. So these four are XML
 * files, which scripts/actions/make-files.mjs writes into the metadata folder.
 */
export const files = [declared('Play this shift', PLAN), declared('Play relaxed', PLAN), declared('Play this mode', SCORE), declared('Retire', PLAN)].map((r) => [r]);

const layouts = [
    formAction('Copy plan', PLAN, { action_type: 'ui_action', ui_action: id('sys_ui_action', 'Copy plan') }),
    layout('score', SCORE), layout('plan', PLAN),
    group('Play', '1', ['Play this shift', 'Play relaxed']), group('More', '0', ['Copy plan', 'Retire']),
    place('Play this mode', 'Play this mode', SCORE, { item_type: 'action', action: id('sys_ux_form_action', 'Play this mode') }),
    place('Play this shift', 'Play this shift', PLAN, { item_type: 'group', layout_group: id('sys_ux_form_action_layout_group', 'Play') }),
    place('Save', 'Save', PLAN, { item_type: 'action', action: SAVE }),
    place('More', 'More', PLAN, { item_type: 'group', layout_group: id('sys_ux_form_action_layout_group', 'More') }),
    // ids.json names these rows after the buttons. Play and More hold two buttons each, so Save and More use the names that are left.
    put('Play this mode', 'score', 'Play this mode', SCORE, 100, 'primary'),
    put('Play this shift', 'plan', 'Play this shift', PLAN, 100, 'primary'),
    put('Play relaxed', 'plan', 'Save', PLAN, 200, 'secondary'),
    put('Copy plan', 'plan', 'More', PLAN, 300, 'secondary'),
];

// ---- a copy of a plan, and the steps of Mark ready ----

const copyPlan = row('sys_ui_action', 'Copy plan', {
    name: 'Copy plan', action_name: 'copy_plan', table: PLAN, active: true, client: true, order: 300, show_insert: false, show_update: true,
    form_button: false, form_context_menu: false, form_link: false, list_action: false, list_choice: false, list_button: false, isolate_script: true,
    ui11_compatible: false, ui16_compatible: false, format_for_configurable_workspace: true, form_button_v2: true, form_menu_button_v2: false,
    condition: `gs.hasRole('${PLAYER}') && !current.isNewRecord()`, comments: 'Makes a draft of your own from this plan.',
    client_script_v2: source('scripts/actions/copy_plan_client.js'), script: source('scripts/actions/copy_plan_server.js'),
});

const STEP = { script: 'f4c23be1ffb622109557ffffffffff8e', notice: '0ca277e1ffb622109557ffffffffffc4', branch: 'd7263b29ffb622109557ffffffffff65',
    refresh: '5988393aff232210d893fffffffffffe' };
const result = (key) => payload('server_script_1-success', 'result', key);
const sent = (name) => ({ type: 'DATA_OUTPUT_BINDING', binding: { address: ['inputs', name] } });
const step = (stepId, label, stepDefinition, inputs, nextSteps = {}) => ({ id: stepId, label, stepDefinition, inputs, nextSteps, nextStepsOrder: JSON.stringify(Object.keys(nextSteps)) });
const steps = {
    server_script_1: step('server_script_1', 'Make the drafts ready', STEP.script, {
        inputDefinitions: [{ name: 'sysIDs', type: 'string' }, { name: 'table', type: 'string' }],
        inputValues: { sysIDs: sent('sysIDs'), table: sent('table') }, requiredUserRoles: PLAYER, script: source('scripts/actions/mark_ready.js'),
    }, { success: ['add_alert_notification_1', 'if_else_1'] }),
    add_alert_notification_1: step('add_alert_notification_1', 'Say what changed', STEP.notice, {
        action: map({ type: lit('dismiss') }), content: result('message'), enableFocus: lit(false), expanded: lit(false), header: words(''),
        icon: result('alertIcon'), status: result('alertStatus'), textLinkProps: map({}),
    }),
    if_else_1: step('if_else_1', 'Did a plan change?', STEP.branch, { branches: [
        { eventType: 'if', formula: result('updated'), id: 'if', label: 'IF', script: '', type: 'formula' },
        { eventType: 'else', formula: null, id: 'else', label: 'ELSE', script: '', type: 'formula' },
    ] }, { if: ['refresh_list_1'], else: [] }),
    refresh_list_1: step('refresh_list_1', 'Draw the list again', STEP.refresh, { hideLoader: lit(false) }, { success: [] }),
};
const textInput = (name, label) => ({ defaultValue: '', description: label, label, name, required: true, type: 'string', typeMetadata: { translatable: false } });
const markReady = row('sys_ui_interaction', 'Mark ready', {
    label: 'Ops Floor Mark ready', description: 'Makes your own draft plans ready, says what changed, and draws the list again.', active: true,
    type: '7b91c765ff7222109557ffffffffffc5', inputs: [textInput('table', 'Table'), textInput('sysIDs', 'Picked plans')], steps, on_start: 'server_script_1',
    step_definitions: Object.values(STEP).join(','), required_translations: ['ELSE', 'IF'].map((message) => ({ message, code: '', comment: '' })),
});

export const records = [
    ...events, ...payloads,
    row('sys_ux_action_config', 'Ops Floor actions', { name: 'Ops Floor actions', description: 'All buttons of the score sheet, the shift plan and the lists of the game.' }),
    ...buttons, ...landings, ...layouts, copyPlan, markReady,
];
