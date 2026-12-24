// The ribbon of the score sheet, and our own controller "Lesson" with its three presets.
import { id, lit, input, messages, part, row, run, source, state, states } from '../kit.mjs';
import { CONFIG, SCORE, extra } from '../records.js';

// ---- the ribbon: a card of the player ----

const CARD = '931154a48710230084aca571d5cb0bc3'; // the ribbon component "Customer 360"
const setting = id('sys_aw_ribbon_setting', 'Customer 360');
/** One option of the card. The platform keeps the options of a setting in this table, and sends them in the file of the setting. */
const option = (key, variable, value, order) => row('sys_variable_value', extra(key), { document: 'sys_aw_ribbon_setting', document_key: setting, variable, value, order });
/** now-sdk cannot write options, so the setting is an XML file. scripts/actions/make-files.mjs writes it into the metadata folder. */
export const files = [[
    row('sys_aw_ribbon_setting', 'Customer 360', { name: 'Ops Floor player', table: SCORE, component: CARD, width: 12, order: 100, is_inheritable: false,
        experience_restricted: true, active: true }),
    option('ribbon player', '8281d4a48710230084aca571d5cb0bc2', 'player', 100),
    option('ribbon table', '98335ca48710230084aca571d5cb0b43', 'sys_user', 200),
    option('ribbon fields', '67b59cf08750230084aca571d5cb0b76', 'name,title,location', 300),
]];
const ribbon = [
    row('sys_ux_ribbon_config', 'Ops Floor score sheet', { name: 'Ops Floor score sheet', description: 'The player of a score.' }),
    row('sys_ux_ribbon_config_setting', 'Customer 360', { configuration: CONFIG.ribbon, ribbon: setting, table: SCORE, width: 12, order: 100, specificity: 20, active: true }),
];

// ---- the controller ----

const body = extra('lesson body');
const LAYOUT = '5832fd4d53c31010e6bcddeeff7b12db';
const sheet = { heading: '', lesson: '', facts: [] };
const learn = id('sys_ux_client_script', 'record_lesson, on Ops Floor Score sheet');
const controller = id('sys_ux_controller', 'Lesson');
const preset = (key, name, component, properties) => row('sys_ux_component_preset', extra(key), {
    name, description: name, component: part(component), controller, controller_dependencies: [], event_handlers: [], hide_component: '', is_repeater: false,
    is_repeated_element: false, allow_extended_component: false, required_translations: [], properties,
});
const output = (name) => ({ type: 'DATA_OUTPUT_BINDING', binding: { address: [name] } });

const lesson = [
    row('sys_ux_macroponent', body, {
        name: 'Ops Floor Lesson controller', category: 'controller', description: 'Reads the fields of a score and gives its heading, facts and lesson.', schema_version: '1.0.0',
        props: [input('fields', { fieldType: 'json', valueType: 'json' })], state_properties: states({ sheet }), bundles: [], composition: [], data: [],
        layout: { default: { children: null, items: [], root: null, rules: null, styles: { 'flex-direction': 'column' }, templateId: LAYOUT, type: 'flex' }, version: '3.0.0' },
        form_factors: {}, keyboard_shortcuts: {}, style_config: {}, disable_auto_reflow: false, required_translations: messages([]),
        output_prop_mapping: { heading: state('sheet', 'heading'), lesson: state('sheet', 'lesson'), facts: state('sheet', 'facts') },
        // The fields arrive after the start, so the script runs again when they change.
        internal_event_mappings: { MACROPONENT_READY: [run(learn, { targetId: 'lesson_ready' })], MACROPONENT_PROPERTY_CHANGED: [run(learn, { targetId: 'lesson_changed' })] },
    }),
    row('sys_ux_client_script', learn, { name: 'record_lesson', macroponent: body, type: 'default', target: 'macroponent', script_api_version: '2.0.0',
        required_translations: [], script: source('scripts/ribbon/record_lesson.js'), includes: id('sys_ux_client_script_include', 'floor_text') }),
    row('sys_ux_controller', 'Lesson', { name: 'Ops Floor Lesson', description: 'The heading, the facts and the lesson of one score.', controller_macroponent: body,
        controller_config_guidance: {} }),
    preset('preset lesson heading', 'Ops Floor lesson: heading', 'Heading', { label: output('heading'), level: lit('2'), variant: lit('header-secondary') }),
    preset('preset lesson text', 'Ops Floor lesson: text', 'Stylized text', { text: output('lesson'), tag: lit('p') }),
    preset('preset lesson facts', 'Ops Floor lesson: facts', 'Label value stacked', { items: output('facts'), align: lit('vertical') }),
];

export const records = [...ribbon, ...lesson];
