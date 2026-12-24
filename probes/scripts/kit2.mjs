// Builders for the pages of round 2. The caller gives `add` and `id`, so the ids stay in ids.json.
import { readFileSync } from 'node:fs';

const json = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
export const parts = json('parts.json');
export const SCOPE = 'x_906694_ofprobe';
export const COLLECTION_SHELL = '76a83a645b122010b913030a1d81c780';
export const LAYOUT = '5832fd4d53c31010e6bcddeeff7b12db';

// ---- values ----
export const lit = (value) => ({ type: 'JSON_LITERAL', value });
export const words = (message) => ({ type: 'TRANSLATION_LITERAL', value: { code: null, comment: '', message } });
export const state = (...address) => ({ type: 'STATE_BINDING', binding: { address } });
export const data = (...address) => ({ type: 'DATA_OUTPUT_BINDING', binding: { address } });
export const prop = (...address) => ({ type: 'CONTEXT_BINDING', binding: { address, category: 'props' } });
export const session = (...address) => ({ type: 'CONTEXT_BINDING', binding: { address, category: 'session' } });
export const payload = (...address) => ({ type: 'EVENT_PAYLOAD_BINDING', binding: { address } });
export const item = (...address) => ({ type: 'REPEATER_ITEM_BINDING', binding: { address, category: 'value' } });
export const map = (container) => ({ type: 'MAP_CONTAINER', container });
export const list = (...container) => ({ type: 'LIST_CONTAINER', container });
export const formula = (operator, ...operands) => ({ type: 'CLIENT_TRANSFORM', transform: { operator, operands: list(...operands) } });
export const concat = (...values) => formula('CONCAT', ...values);
export const compare = (left, operator, right) => ({ type: 'BINARY', operation: { left, operator, right } });
export const equal = (left, right) => compare(left, 'EQUAL', right);
/** Any value as text, cut to `size` letters. It needs no script. */
export const shown = (value, size = 400) => formula('SLICE', formula('STRING', value), lit(0), lit(size));

// ---- targets and handlers ----
const target = (type, more) => ({
    broker: null, clientScript: null, conditional: null, declarativeAction: null, event: null, operation: null, targetId: null, type, ...more,
});
/** `script` is the 32 letter id of a client script of the same page. */
export const run = (script) => target('CLIENT_SCRIPT', { clientScript: { payload: lit({}), sysId: script } });
export const send = (apiName, sysId, value = lit({})) => target('EVENT', { event: { apiName, sysId, payload: value } });
export const setState = (name, value) => send('sn_uxf.MACROPONENT_STATE_UPDATE_REQUESTED', '32408b42ff7a10109046e490703bf176',
    map({ propName: lit(name), value }));
export const loadViewport = (viewportElementId, route, fields = {}, params = {}) => send('sn_uxf.MACROPONENT_VIEWPORT_LOAD_REQUESTED',
    'f49aa75023071010b1e3c50947bf65de', lit({ fields, params, route, viewportElementId }));
export const go = (route) => send('sn_canvas_core.NAV_ITEM_SELECTED', '8b82bf18e5276c8e423b6e4e0889b463', lit({ route, fields: null, params: null }));
export const call = (elementId, dataBrokerId, operationName, value = lit({})) => target('DATABROKER_OP', {
    operation: { dataBrokerId, operationName, parentResourceId: elementId, payload: value } });

export const named = (key, targets) => targets.map((t, i) => ({ ...t, targetId: `${key}_${i + 1}` }));
const keyOf = (elementId, apiName) => `${elementId}_${apiName.split(/[#.]/).pop().toLowerCase()}`;
export const on = (elementId, apiName, ...targets) => ({
    eventMappingId: keyOf(elementId, apiName), isConfiguration: false, offRowStorageId: null, sourceEventApiName: apiName,
    sourceEventCorrelationId: null, sourceEventDefinition: { apiName, id: null, type: 'UXEVENT' }, sourceEventSysId: null,
    targets: named(keyOf(elementId, apiName), targets),
});

// ---- nodes ----
const label = (elementId) => elementId.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
export const part = (name) => {
    if (!parts[name]) throw new Error(`parts.json has no component "${name}".`);
    return parts[name];
};
const bare = (elementId, definition, propertyValues, more) => ({ definition, elementId, elementLabel: label(elementId), eventMappings: [],
    isHidden: lit(null), preset: null, propertyValues, slot: null, styles: null, ...more });
/** `component` is a label of parts.json, or an id of 32 letters. */
export const node = (elementId, component, propertyValues = {}, more = {}) => bare(elementId, {
    id: /^[0-9a-f]{32}$/.test(component) ? component : part(component).id,
    type: ['Tabs'].includes(component) ? 'MACROPONENT_VIEWPORT' : 'MACROPONENT' }, propertyValues, more);
export const inside = (children, type = 'flex', styles = { 'flex-direction': 'column', gap: '8px' }, cells = {}) => ({
    overrides: {
        composition: children,
        layout: { default: { children: null, items: children.filter((c) => !c.hoistedContent).map((c) => ({ element_id: c.elementId,
            styles: cells[c.elementId] ?? {} })), root: null, rules: null, styles, type }, version: '3.1.0' },
    },
});
/** The children of a component with named slots. Such a parent has no layout of its own. */
export const slotted = (children) => ({ overrides: { composition: children } });
export const box = (elementId, children, { type, layout, cells, css, props = {}, ...more } = {}) => node(elementId, 'Container', props,
    { styles: css ? { default: css } : null, ...more, ...inside(children, type, layout, cells) });
export const row = (elementId, children, more = {}) => box(elementId, children,
    { layout: { 'flex-direction': 'row', 'flex-wrap': 'wrap', gap: '8px' }, ...more });
export const repeat = (elementId, repeatWith, children, { type, layout, ...more } = {}) => bare(elementId, { id: 'REPEATER', type: 'REPEATER' }, {},
    { repeatWith, ...more, ...inside(children, type, layout) });
export const viewport = (elementId, more = {}) => bare(elementId,
    { id: 'MACROPONENT_VIEWPORT_HEADLESS', type: 'MACROPONENT_VIEWPORT_HEADLESS' }, { pageCollectionMode: lit(false) }, more);
/** The first true entry of [condition, node] is on the screen. */
export const either = (elementId, ...choices) => bare(elementId, { id: 'CONDITIONAL', type: 'CONDITIONAL' }, {},
    { overrides: null, conditionals: choices.map(([condition, child]) => ({ condition, item: child })) });
export const REPORT_CSS = 'pre { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 13px; line-height: 1.4; margin: 0; }';
export const PLAIN_CSS = 'p { font-size: 14px; line-height: 1.4; margin: 0; overflow-wrap: anywhere; }';
export const text = (elementId, value, css = PLAIN_CSS, more = {}) => node(elementId, 'Stylized text',
    { tag: lit(css === REPORT_CSS ? 'pre' : 'p'), text: typeof value === 'string' ? words(value) : value, css: lit(css) }, more);
export const report = () => text('report', state('game', 'report'), REPORT_CSS);
export const title = (elementId, message, level = '2') => node(elementId, 'Heading', { label: typeof message === 'string' ? words(message) : message,
    level: lit(level) });
export const button = (elementId, message, targets, variant = 'secondary', more = {}) => node(elementId, 'Button',
    { label: words(message), variant: lit(variant) }, { eventMappings: [on(elementId, 'sn_button.NOW_BUTTON#CLICKED', ...targets)], ...more });

// ---- pages ----
export const messages = (trees) => {
    const found = new Set();
    JSON.stringify(trees, (key, value) => {
        if (value?.type === 'TRANSLATION_LITERAL') found.add(value.value.message);
        return value;
    });
    return [...found].sort().map((message) => ({ message, comment: '' }));
};
const kindOf = (value) => (value !== null && typeof value === 'object' ? 'json' : typeof value);
export const states = (first) => Object.entries(first).map(([name, value]) => ({ description: null, fieldType: kindOf(value),
    initialValue: lit(value), label: name, name, shape: '', valueType: kindOf(value) }));
export const input = (name, fieldType = 'string', mandatory = false) => ({ name, label: name, fieldType, typeMetadata: null, valueType: 'string',
    mandatory, defaultValue: null, description: null, readOnly: false, selectable: false });
/** One input of a broker or one field of an event. */
export const field = (name, fieldType = 'string', mandatory = false, defaultValue = '') => ({ name, label: name, description: name, readOnly: false,
    fieldType, mandatory, defaultValue });
/** A data entry of a page. A read runs by itself, a change waits for EXECUTE. */
export const resource = (elementId, id, type, inputs = {}, { eager = true, more = {}, targets = {} } = {}) => ({
    definition: { id, type }, elementId, elementLabel: label(elementId),
    eventMappings: Object.entries(targets).map(([event, t]) => on(elementId, event, ...t)),
    inputValues: Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, v && v.type ? v : lit(v)])),
    readEvaluationMode: eager ? 'EAGER' : 'EXPLICIT', ...more,
});
