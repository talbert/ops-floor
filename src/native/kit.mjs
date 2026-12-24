// Small builders for the records and the page JSON of the native game.
// A file in src/native/pages exports `records`. scripts/native.mjs turns it into Fluent source.
// Ids come from ids.json, component ids from parts.json. Nothing here talks to an instance.
import { readFileSync } from 'node:fs';

const json = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
export const ids = json('ids.json');
const parts = json('parts.json');

export const SCOPE = 'x_906694_opsfloor';
export const APP_SHELL = ids.platform.workspace_app_shell;
const PAGE_TEMPLATE = ids.platform.page_template;
const DEFAULT_LAYOUT = '5832fd4d53c31010e6bcddeeff7b12db';

// ---- ids ----

/** The id of a record of ids.json. A name that is not there stops the build. */
export function id(table, name) {
    const found = ids.records[table]?.[name];
    if (!found) throw new Error(`ids.json has no ${table} "${name}". Take a spare id, or ask the integrator.`);
    return found;
}
/** Spare id number i of an owner, such as spare('C_shift', 0). Use each number for one record only. */
export function spare(owner, i) {
    const found = ids.spare[owner]?.[i];
    if (!found) throw new Error(`ids.json has no spare id ${i} for ${owner}.`);
    return found;
}
export const part = (label) => {
    if (!parts[label]) throw new Error(`parts.json has no component "${label}".`);
    return parts[label];
};
/** One row. `name` is a name of ids.json, or an id of 32 characters such as a spare one. */
export const row = (table, name, fields) => ({ table, sys_id: /^[0-9a-f]{32}$/.test(name) ? name : id(table, name), fields });
/** The code of a script file in src/native. */
export const source = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

// ---- values ----

export const lit = (value) => ({ type: 'JSON_LITERAL', value });
export const words = (message, comment = '') => ({ type: 'TRANSLATION_LITERAL', value: { code: null, comment, message } });
export const state = (...address) => ({ type: 'STATE_BINDING', binding: { address } });
export const data = (...address) => ({ type: 'DATA_OUTPUT_BINDING', binding: { address } });
export const prop = (...address) => ({ type: 'CONTEXT_BINDING', binding: { address, category: 'props' } });
export const session = (...address) => ({ type: 'CONTEXT_BINDING', binding: { address, category: 'session' } });
export const payload = (...address) => ({ type: 'EVENT_PAYLOAD_BINDING', binding: { address } });
/** A key of the item of the Repeater around this node. With no key: the whole item. */
export const item = (...address) => ({ type: 'REPEATER_ITEM_BINDING', binding: { address, category: 'value' } });
export const map = (container) => ({ type: 'MAP_CONTAINER', container });
export const list = (...container) => ({ type: 'LIST_CONTAINER', container });
export const concat = (...values) => ({ type: 'CLIENT_TRANSFORM', transform: { operator: 'CONCAT', operands: list(...values) } });
export const compare = (left, operator, right) => ({ type: 'BINARY', operation: { left, operator, right } });
export const equal = (left, right) => compare(left, 'EQUAL', right);
/**
 * One value for a wide page and one from 640 px down, the one break that page() makes. It also fits `isHidden`.
 * `default` and `queries` stand inside `value`. Without that key the server stops, and the page is white with no message.
 */
export const onPhone = (wide, narrow) => ({ type: 'CLIENT_RESPONSIVE_QUERY', value: { default: wide, queries: [{ queryId: 'custom_ff_1', value: narrow }] } });
/** A value from a script of the same page, in a row with the type "transform". The script only reads: it gets no setState and no emit. */
export const scripted = (script) => ({ type: 'CLIENT_TRANSFORM_SCRIPT',
    script: { apiVersion: '2.0.0', controllerElementId: null, inlineScript: null, scriptSysId: /^[0-9a-f]{32}$/.test(script) ? script : id('sys_ux_client_script', script), target: null } });
/** The payload of an event from a script, `function evaluateEvent({ api, event })`. UI Builder keeps such a script inside the handler, in no row. */
export const scriptedPayload = (code) => ({ type: 'CLIENT_TRANSFORM_SCRIPT',
    script: { apiVersion: '1.0.0', controllerElementId: null, inlineScript: code, scriptSysId: null, target: null } });

// ---- targets and handlers ----

const target = (type, targetId, more) => ({
    broker: null, clientScript: null, conditional: null, declarativeAction: null, event: null, operation: null, targetId, type, ...more,
});
/** Run a client script of the same page. `script` is a name of ids.json, or an id. */
export const run = (script, more) => target('CLIENT_SCRIPT', null, { clientScript: { payload: lit({}),
    sysId: /^[0-9a-f]{32}$/.test(script) ? script : id('sys_ux_client_script', script) }, ...more });
/** Send an event. `apiName` is the full name, `sysId` its sys_ux_event row. */
export const send = (apiName, sysId, value = lit({}), more) => target('EVENT', null, { event: { apiName, sysId, payload: value }, ...more });
/** Send one of our own page events, such as OPSFLOOR_SHIFT#SAY. */
export const say = (name, value, more) => send(`${SCOPE}.${name}`, id('sys_ux_event', name), value, more);
export const setState = (name, value, more) => send('sn_uxf.MACROPONENT_STATE_UPDATE_REQUESTED', '32408b42ff7a10109046e490703bf176',
    map({ propName: lit(name), value }), more);
export const loadViewport = (viewportElementId, route, fields = {}, params = {}, more) => send('sn_uxf.MACROPONENT_VIEWPORT_LOAD_REQUESTED',
    'f49aa75023071010b1e3c50947bf65de', lit({ fields, params, route, viewportElementId }), more);
/** Call a data resource. REFRESH is for a read, EXECUTE for a change. */
export const call = (elementId, dataBrokerId, operationName, value = lit({}), more) => target('DATABROKER_OP', null, {
    operation: { dataBrokerId, operationName, parentResourceId: elementId, payload: value }, ...more });

const named = (key, targets) => targets.map((t, i) => ({ ...t, targetId: t.targetId ?? `${key}_${i + 1}` }));
const keyOf = (elementId, apiName) => `${elementId}_${apiName.split(/[#.]/).pop().toLowerCase()}`;
/** A handler on a component: on('start_button', 'sn_button.NOW_BUTTON#CLICKED', run(...)). */
export const on = (elementId, apiName, ...targets) => ({
    eventMappingId: keyOf(elementId, apiName), isConfiguration: false, offRowStorageId: null, sourceEventApiName: apiName,
    sourceEventCorrelationId: null, sourceEventDefinition: { apiName, id: null, type: 'UXEVENT' }, sourceEventSysId: null,
    targets: named(keyOf(elementId, apiName), targets),
});

// ---- nodes ----

const label = (elementId) => elementId.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
export const node = (elementId, component, propertyValues = {}, more = {}) => ({
    definition: { id: part(component), type: component === 'Tabs' ? 'MACROPONENT_VIEWPORT' : 'MACROPONENT' }, elementId,
    elementLabel: label(elementId), eventMappings: [], isHidden: lit(null), preset: null, propertyValues, slot: null, styles: null, ...more,
});
/** The children of a node. `version` is needed: without it every child is 0 by 0 px. */
export const inside = (children, type = 'flex', styles = { 'flex-direction': 'column' }) => ({
    overrides: {
        composition: children,
        layout: { default: { children: null, items: children.map((c) => ({ element_id: c.elementId, styles: {} })), root: null,
            rules: null, styles, type }, version: '3.1.0' },
    },
});
// A Container draws two elements. `css` goes to the outer one, and the children stand in the inner one, which reads only `layout`.
// So a word about the place of the children in `css` did nothing: it moves to `layout` here.
const OF_CHILDREN = ['gap', 'flex-wrap', 'flex-direction', 'align-items', 'justify-content'];
export const box = (elementId, children, { type, layout, css, props = {}, ...more } = {}) => {
    const moves = ([key]) => Boolean(layout) && OF_CHILDREN.includes(key);
    const all = Object.entries(css ?? {});
    const outer = Object.fromEntries(all.filter((one) => !moves(one)));
    return node(elementId, 'Container', props, {
        styles: Object.keys(outer).length ? { default: outer } : null, ...more,
        ...inside(children, type, layout && { ...layout, ...Object.fromEntries(all.filter(moves)) }),
    });
};
/** Repeats its children for each entry of a list. It can stand as a grid. */
export const repeat = (elementId, repeatWith, children, { type, layout, ...more } = {}) => ({
    definition: { id: 'REPEATER', type: 'REPEATER' }, elementId, elementLabel: label(elementId), eventMappings: [], isHidden: lit(null),
    preset: null, propertyValues: {}, repeatWith, slot: null, styles: null, ...more, ...inside(children, type, layout),
});
/** A place for a sub-page. It stays empty until a handler sends loadViewport. */
export const viewport = (elementId, more = {}) => ({
    definition: { id: 'MACROPONENT_VIEWPORT_HEADLESS', type: 'MACROPONENT_VIEWPORT_HEADLESS' }, elementId, elementLabel: label(elementId),
    eventMappings: [], isHidden: lit(null), preset: null, propertyValues: {}, slot: null, styles: null, ...more,
});
export const text = (elementId, tag, value, css, more) => node(elementId, 'Stylized text',
    { tag: lit(tag), text: value, css: typeof css === 'string' ? lit(css) : css }, more);
export const button = (elementId, message, { variant, props = {}, ...more } = {}, ...targets) => node(elementId, 'Button',
    { label: words(message), ...(variant ? { variant: lit(variant) } : {}), ...props },
    { eventMappings: targets.length ? [on(elementId, 'sn_button.NOW_BUTTON#CLICKED', ...targets)] : [], ...more });

// ---- pages ----

/** Every text of a page, for required_translations. */
export function messages(...trees) {
    const found = new Set();
    JSON.stringify(trees, (key, value) => {
        if (value?.type === 'TRANSLATION_LITERAL') found.add(value.value.message);
        return value;
    });
    return [...found].sort().map((message) => ({ message, comment: '' }));
}
const kindOf = (value) => (value !== null && typeof value === 'object' ? 'json' : typeof value);
/** The state values of a page, from an object of first values. */
export const states = (first) => Object.entries(first).map(([name, value]) => ({ description: null, fieldType: kindOf(value),
    initialValue: lit(value), label: name, name, shape: '', valueType: kindOf(value) }));
/** One entry of the page `props`: an address parameter, or an input of a sub-page. */
export const input = (name, { fieldType = 'string', valueType = 'string', mandatory = false } = {}) => ({ name, label: name, fieldType,
    typeMetadata: null, valueType, mandatory, defaultValue: null, description: null, readOnly: false, selectable: false });
/** A page needs this one to hear `isActive` when the player leaves and comes back. */
export const SCREEN = input('screen', { fieldType: 'json' });

const APP = ids.installed.app_config;

/**
 * The page collection and its routes. A route is { key, route, fields, optional, parent, parentElement }:
 * `key` is its name in ids.json, `parent` a page name when the route loads into a viewport.
 */
export const collection = (name, routes, app = APP) => [
    row('sys_ux_screen_type', name, { name }),
    ...routes.map((r) => row('sys_ux_app_route', r.key, {
        app_config: app, interoperable: false, name, order: 0, route_type: r.route ?? r.key, screen_type: id('sys_ux_screen_type', name),
        parent_macroponent: r.parent ? id('sys_ux_macroponent', r.parent) : APP_SHELL,
        ...(r.parentElement ? { parent_macroponent_composition_element_id: r.parentElement } : {}),
        ...(r.fields ? { fields: r.fields.join(',') } : {}), ...(r.optional ? { optional_parameters: r.optional.join(',') } : {}),
    })),
];

/**
 * One page: the page row, its client scripts and its screen.
 * `events` maps a page event to its targets. `shortcuts` does the same for a key shortcut, by the sys_id of its row. `scripts` is a list of { name, code, includes }: `name` is the name in
 * ids.json, or an id with `label`; `includes` are names of our client script includes, also the ones another include uses.
 * `page` and `screen` add or replace fields of the two rows.
 */
export function page(name, { collection: group, body, overlays = [], props = [], first = {}, resources = [], events = {}, handled = [],
    dispatched = [], scripts = [], shortcuts = {}, css = { 'flex-direction': 'column' }, page: pageFields = {}, screen = {}, app = APP, parent }) {
    const owner = id('sys_ux_macroponent', name);
    const composition = [...body, ...overlays];
    return [
        row('sys_ux_macroponent', name, {
            name, category: 'page', extends: PAGE_TEMPLATE, schema_version: '1.0.0', props, bundles: [],
            keyboard_shortcuts: Object.fromEntries(Object.entries(shortcuts).map(([key, targets], i) => [key, named(`page_shortcut_${i + 1}`, [targets].flat())])),
            style_config: {}, data: resources, disable_auto_reflow: false,
            internal_event_mappings: Object.fromEntries(Object.entries(events)
                .map(([event, targets]) => [event, named(keyOf('page', event), [targets].flat())])),
            ...(handled.length ? { handled_events: handled.join(',') } : {}),
            ...(dispatched.length ? { dispatched_events: dispatched.join(',') } : {}),
            required_translations: messages(composition), state_properties: states(first), composition,
            form_factors: { custom_ff_1: { 'max-width': 640, reference: 'macroponent' } },
            layout: { default: { children: null, items: body.map((n) => ({ element_id: n.elementId, styles: {} })), root: null, rules: null,
                styles: css, templateId: DEFAULT_LAYOUT, type: 'flex' },
            queries: [{ layout: { items: [], styles: { ...css, height: 'auto', 'min-width': null }, type: 'flex' }, queryId: 'custom_ff_1' }],
            version: '3.1.0' },
            ...pageFields,
        }),
        ...scripts.map((s) => row('sys_ux_client_script', s.name, {
            name: s.label ?? s.name.split(',')[0], macroponent: owner, type: s.type ?? 'default', target: 'macroponent',
            script_api_version: '2.0.0', required_translations: s.texts ?? [], script: s.code,
            ...(s.includes?.length ? { includes: s.includes.map((i) => id('sys_ux_client_script_include', i)).join(',') } : {}),
        })),
        row('sys_ux_screen', name, {
            name, screen_type: id('sys_ux_screen_type', group), app_config: app, macroponent: owner,
            parent_macroponent: parent ? id('sys_ux_macroponent', parent) : APP_SHELL, order: 1000, active: true, disable_auto_reflow: true,
            disable_interoperable: false, event_mappings: [], required_translations: [],
            macroponent_config: { bare: lit(true), headerLevel: lit('1'), headingOnlyVisibleToScreenReaders: lit(false),
                interceptNotifications: lit(false), label: lit(''), propagateNotifications: lit(false), scrollable: lit('y') },
            ...screen,
        }),
    ];
}
