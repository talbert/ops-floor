// Writes records.json (the input of to_fluent.py) from the client scripts in src/native and the page
// descriptions below. Ids live in scripts/ids.json. A new name gets a new random id: check it on the
// instance before the first install.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { INDEX, round2 } from './round2.mjs';

const SCOPE = 'x_906694_ofprobe';
const PATH = 'ops-floor-probes';
const APP_SHELL = 'c276387cc331101080d6d3658940ddd2';
const PAGE_TEMPLATE = '19be392623033300f4b4c50947bf65ba';
const UNIFIED_NAV = 'c86a62e2c7022010099a308dc7c26022';
const PART = {
    heading: '1f6e0643eca7a637e36bd7833549ec9e',
    button: 'd37ce8abca89d02905fed903c8e34d8e',
    container: 'd356d14b6e293a3020a244b63d278d8f',
    text: '4335ba6dca80378f7ba7a67cd6667bec',
    card: 'e772e788e32ce32b8daa2ac7b092d2c6',
    url: 'b14f0ac8bb74ad073bee48ebdc206756',
    audio: '48058b886ca5dc3a5cb3f5de8bc2f40c',
    labels: '07639c819178b528f1ece9228c9629b1',
};

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const idsUrl = new URL('scripts/ids.json', root);
const ids = existsSync(idsUrl) ? JSON.parse(readFileSync(idsUrl, 'utf8')) : {};
const id = (name) => (ids[name] ??= randomBytes(16).toString('hex'));

const records = [];
const add = (table, name, fields) => { records.push({ table, sys_id: id(name), fields }); return id(name); };

// The shared include also makes the start values of the pages.
const toolsSource = read('src/native/probe_tools.js');
const tools = new Function(`${toolsSource}\nreturn include;`)()({ imports: {} }, null, null);

// ---- small builders for page JSON ----
const lit = (value) => ({ type: 'JSON_LITERAL', value });
const state = (...address) => ({ type: 'STATE_BINDING', binding: { address } });
const item = (...address) => ({ type: 'REPEATER_ITEM_BINDING', binding: { address, category: 'value' } });
const words = (message) => ({ type: 'TRANSLATION_LITERAL', value: { code: null, comment: '', message } });
const map = (container) => ({ type: 'MAP_CONTAINER', container });

const run = (script, targetId) => ({
    broker: null, clientScript: { payload: lit({}), sysId: id(script) }, conditional: null, declarativeAction: null,
    event: null, operation: null, targetId, type: 'CLIENT_SCRIPT',
});
const on = (elementId, apiName, script) => {
    const key = `${elementId}_${apiName.split('#').pop().toLowerCase()}`;
    return {
        eventMappingId: key, isConfiguration: false, offRowStorageId: null, sourceEventApiName: apiName,
        sourceEventCorrelationId: null, sourceEventDefinition: { apiName, id: null, type: 'UXEVENT' },
        sourceEventSysId: null, targets: [run(script, `${key}_script`)],
    };
};
const node = (elementId, part, propertyValues, more = {}) => ({
    definition: { id: PART[part], type: 'MACROPONENT' }, elementId,
    elementLabel: elementId.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()),
    eventMappings: [], isHidden: lit(null), preset: null, propertyValues, slot: null, styles: null, ...more,
});
const inside = (children, type, styles) => ({
    overrides: {
        composition: children,
        layout: { default: { children: null, items: children.map((c) => ({ element_id: c.elementId, styles: {} })),
            root: null, rules: null, styles, type }, version: '3.1.0' },
    },
});
const box = (elementId, children, type, layoutStyles, styles = null, more = {}) => node(elementId, 'container', {},
    { styles: styles && { default: styles }, ...more, ...inside(children, type, layoutStyles) });

const text = (elementId, tag, value, css, more) => node(elementId, 'text', {
    tag: lit(tag), text: value, css: typeof css === 'string' ? lit(css) : css }, more);
const button = (elementId, label, script, variant) => node(elementId, 'button', {
    label: words(label), ...(variant ? { variant: lit(variant) } : {}) },
{ eventMappings: [on(elementId, 'sn_button.NOW_BUTTON#CLICKED', script)] });

// One square: a clickable card with one text. `from` makes a binding for a key of the square.
const square = (elementId, from, script) => node(elementId, 'card', {
    size: lit('sm'), interaction: lit('click'), hideShadow: lit(true),
    configAria: map({ button: map({ 'aria-label': from('name') }) }) }, {
    eventMappings: script ? [on(elementId, 'sn_card.NOW_CARD#CLICKED', script)] : [],
    ...inside([text(`${elementId}_text`, 'p', from('text'), from('css'))], 'flex', { 'flex-direction': 'column' }),
});

const REPORT_CSS = 'pre { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 13px; line-height: 1.4; margin: 0; }';
const PLAIN_CSS = 'p { font-size: 14px; line-height: 1.4; margin: 0; }';
const report = (elementId, ...address) => text(elementId, 'pre', state(...address), REPORT_CSS);
const row = (elementId, children) => box(elementId, children, 'flex', { 'flex-direction': 'row', 'flex-wrap': 'wrap', gap: '8px' });
const GRID = { 'grid-template-columns': 'repeat(4, minmax(0, 1fr))', gap: '8px' };

// The player draws its own controls. They are hidden from sight here, and the player stays on the page.
const player = (sources, muted) => box('sound_box', [node('sound', 'audio', {
    sources, muted, autoplay: lit(true), loop: lit(false) })], 'flex', { 'flex-direction': 'column' },
{ visibility: 'hidden', overflow: 'hidden', width: '1px', height: '1px' });

// ---- the pages ----
const view = (key) => (name) => state('game', 'view', key, name);
const base = { round: 0, seq: 0, timer: null, base: 0 };
const small = { n: 0, t0: 0, m: tools.measures() };
const first = (probe) => tools.text({ probe, status: 'ready' });
const oneSquare = (i) => tools.square(i, 'idle', 0);
const silent = tools.tone(0, 40, 0);

const board = (kind) => {
    const squares = kind === 'fixed'
        ? box('board', tools.NAMES.map((name, i) => square(`square_${i}`, view(`s${i}`))), 'grid', GRID)
        : { definition: { id: 'REPEATER', type: 'REPEATER' }, elementId: 'squares', elementLabel: 'Squares', eventMappings: [],
            isHidden: lit(null), preset: null, propertyValues: {}, repeatWith: state('game', 'view', 'squares'), slot: null,
            styles: null, ...inside([square('square', (name) => item(name))], 'grid', GRID) };
    return [
        node('head', 'labels', { items: state('game', 'view', 'head') }),
        text('time', 'p', state('game', 'view', 'time'), PLAIN_CSS),
        squares,
        text('line', 'p', state('game', 'view', 'line'), PLAIN_CSS),
        text('step', 'p', state('game', 'view', 'step'), PLAIN_CSS),
        box('choice', [text('choice_keep', 'p', state('game', 'view', 'choice', 'keep'), PLAIN_CSS),
            text('choice_next', 'p', state('game', 'view', 'choice', 'next'), PLAIN_CSS)], 'flex', { 'flex-direction': 'row' }, null,
        { isHidden: { type: 'BINARY', operation: { left: state('game', 'view', 'choice', 'open'), operator: 'EQUAL', right: lit(false) } } }),
        text('count', 'p', state('game', 'view', 'count'), PLAIN_CSS),
        player(state('game', 'view', 'tone'), lit(false)),
    ];
};
const speed = (key, kind, title, route) => ({
    key, route, title, icon: 'list-outline',
    note: 'Press Start and leave the page in front. The run takes about 86 seconds.',
    scripts: { [`${key}_start`]: 'p2_start', [`${key}_reset`]: 'p2_reset' },
    states: { game: { ...base, kind, wrote: 0, view: tools.board(kind) }, report: first('P2'), times: '' },
    body: [row('controls', [button('start', 'Start', `${key}_start`, 'primary'), button('reset', 'Reset', `${key}_reset`)]),
        ...board(kind), report('report', 'report'), report('times', 'times')],
});

const PAGES = [
    {
        key: 'p1', route: 'p1-clock', title: 'P1 Clock', icon: 'home-outline',
        note: 'Press Start and wait 8 seconds. Then press Start again, and Reset after 2 seconds.',
        scripts: { p1_start: 'p1_start', p1_reset: 'p1_reset' },
        states: { game: { ...base, step: 0, ghosts: 0, spare: [], view: { s0: oneSquare(5) } }, report: first('P1') },
        body: [row('controls', [button('start', 'Start', 'p1_start', 'primary'), button('reset', 'Reset', 'p1_reset')]),
            box('board', [square('square_0', view('s0'))], 'flex', { 'flex-direction': 'column' }, { width: '190px' }),
            report('report', 'report')],
    },
    {
        key: 'p3', route: 'p3-card', title: 'P3 Card as a square', icon: 'document-outline',
        note: 'Click, tap, press Enter and Space, and hold Enter on the squares. The second row is as wide as a phone.',
        scripts: { p3_event: 'p3_event' },
        states: { game: { ...small, last: 0, log: [], counts: {}, other: 0, gaps: [], report: first('P3'),
            view: { s0: oneSquare(5), s1: oneSquare(0), s2: oneSquare(1), s3: oneSquare(2), s4: oneSquare(3) } } },
        body: [row('controls', [button('reset', 'Reset', 'p3_event')]),
            box('board', [square('square_0', view('s0'), 'p3_event')], 'flex', { 'flex-direction': 'column' }, { width: '190px' }),
            box('phone_row', [1, 2, 3, 4].map((i) => square(`square_${i}`, view(`s${i}`), 'p3_event')), 'grid',
                { ...GRID, gap: '4px' }, { width: '358px' }),
            report('report', 'game', 'report')],
    },
    {
        key: 'p4', route: 'p4-keys', title: 'P4 Key pad', icon: 'document-outline',
        note: 'Press Start, then type. Type fast, hold a key, paste, click the square and type again, then leave the field.',
        scripts: { p4_event: 'p4_event' },
        states: { game: { ...small, last: null, typed: 0, length: 0, log: [], times: [], inputs: 0, taken: 0, dropped: 0, ignored: 0, pastes: 0,
            shorter: 0, blurs: 0, invalid: 0, waiting: false, afterClick: 0, clicks: 0, quiet: false, report: first('P4'),
            square: oneSquare(5) } },
        body: [row('controls', [button('start', 'Start', 'p4_event', 'primary'), button('reset', 'Reset', 'p4_event'),
            button('error_line', 'Error line on or off', 'p4_event')]),
        box('board', [square('square_0', (name) => state('game', 'square', name), 'p4_event')], 'flex',
            { 'flex-direction': 'column' }, { width: '190px' }),
        node('key_pad', 'url', { label: words('Type the letters here'), manageInvalid: state('game', 'quiet'), invalid: lit(false) },
            { eventMappings: ['INPUT', 'VALUE_SET', 'INVALID_SET'].map((e) => on('key_pad', `sn_input.NOW_INPUT_URL#${e}`, 'p4_event')) }),
        report('report', 'game', 'report')],
    },
    speed('p2f', 'fixed', 'P2 Speed, fixed squares', 'p2-fixed'),
    speed('p2r', 'repeater', 'P2 Speed, Repeater', 'p2-repeater'),
    {
        key: 'p5', route: 'p5-leave', title: 'P5 Leaving the page', icon: 'document-outline',
        note: 'Press Start, open another page, wait, and come back. Then mark the page as unsaved and close the tab.',
        scripts: { p5_event: 'p5_event' },
        pageEvents: { script: 'p5_event', names: ['MACROPONENT_READY', 'MACROPONENT_PROPERTY_CHANGED'] },
        props: [{ name: 'screen', label: 'screen', fieldType: 'json', typeMetadata: null, valueType: 'string', mandatory: false,
            defaultValue: null, description: null, readOnly: false, selectable: false }],
        states: { game: { ...small, ...base, copy: '', ready: 0, active: null, heardOff: 0, heardOn: 0, ticks: 0, ticksAway: 0,
            lastTick: 0, gaps: [], away: [], log: [], report: first('P5') } },
        body: [row('controls', [button('start', 'Start', 'p5_event', 'primary'), button('reset', 'Reset', 'p5_event'),
            button('leave', 'Open another page', 'p5_event'), button('dirty_helper', 'Mark as unsaved, helper', 'p5_event'),
            button('dirty_event', 'Mark as unsaved, event', 'p5_event'), button('clean', 'Mark as saved', 'p5_event')]),
        report('report', 'game', 'report')],
    },
    {
        key: 'p6', route: 'p6-sound', title: 'P6 Sound', icon: 'document-outline',
        note: 'Press Start and listen for 18 seconds. No player controls may be on the screen.',
        scripts: { p6_event: 'p6_event' },
        states: { game: { ...small, ...base, tone: [silent], muted: false, cues: [], counts: {}, log: [], status: 'ready', report: first('P6') } },
        body: [row('controls', [button('start', 'Start', 'p6_event', 'primary'), button('reset', 'Reset', 'p6_event')]),
            (() => {
                const hidden = player(state('game', 'tone'), state('game', 'muted'));
                hidden.overrides.composition[0].eventMappings = ['PLAYED', 'ENDED', 'PAUSED']
                    .map((e) => on('sound', `sn_audio_player.SN_AUDIO_PLAYER#${e}`, 'p6_event'));
                return hidden;
            })(),
            report('report', 'game', 'report')],
    },
];

// ---- the experience ----
const appConfig = add('sys_ux_app_config', 'app_config', { name: 'Ops Floor Probes', active: true,
    description: 'Throwaway pages that measure UI Builder', disable_auto_reflow: false, encode_query_string: false, landing_path: PAGES[0].route });
const registry = add('sys_ux_page_registry', 'registry', { active: true, admin_panel: appConfig, admin_panel_table: 'sys_ux_app_config',
    parent_app: UNIFIED_NAV, path: PATH, root_macroponent: APP_SHELL, title: 'Ops Floor Probes' });

const pageProperty = (name, value, translations = []) => add('sys_ux_page_property', name, {
    name, type: 'json', order: 1000, page: registry, required_translations: translations, sys_domain: 'global', sys_domain_path: '/',
    unique_name: `${SCOPE}.${registry}.root.global.${name}`, value });
pageProperty('chrome_header', { privatePage: { userPrefsEnabled: false, searchEnabled: false, currentScreenLinkConfiguration: {},
    globalTools: { collapsingMenuId: 0, primaryItems: [], secondaryItems: [] } },
publicPage: { menuEnabled: false, searchEnabled: false, logoRoute: {}, actionButtons: [] } });
pageProperty('chrome_footer', { public_page: { enable_footer_topbar: false, footer_topbar_options: {}, enable_footer_bar: false, footer_bar_options: {} } });
// Round 2 has one entry, a page with a button for each of its pages.
const MENU = [...PAGES, INDEX];
pageProperty('chrome_toolbar', MENU.map((p, i) => ({ id: p.key, label: { translatable: true, message: p.title }, icon: p.icon,
    routeInfo: { route: p.route }, group: 'top', order: (i + 1) * 100, badge: {}, presence: {}, availability: {}, viewportInfo: {} })),
MENU.map((p) => ({ message: p.title, code: '', comment: '' })));
pageProperty('chrome_tab', { contextual: [], newTabMenu: [], maxMainTabLimit: 10, maxTotalSubTabLimit: 30 });

// The route ACL and the role in it. The role row is only input for to_fluent.py.
const acl = add('sys_security_acl', 'route_acl', { name: `x.906694.${PATH}.*`, type: { value: 'ux_route', name: 'ux_route' },
    operation: { value: 'read', name: 'read' }, active: true, admin_overrides: true, advanced: false, decision_type: 'allow',
    local_or_existing: 'Existing' });
add('sys_security_acl_role', 'route_acl_role', { sys_security_acl: acl, sys_user_role: { value: '', name: 'admin' } });

const include = add('sys_ux_client_script_include', 'probe_tools', { name: 'probe_tools', api_name: `${SCOPE}.probe_tools`,
    access: 'package_private', script_api_version: '2.0.0', required_translations: '[]', script: toolsSource });

const messages = (nodes, out = new Set()) => {
    JSON.stringify(nodes, (key, value) => {
        if (value && value.type === 'TRANSLATION_LITERAL') out.add(value.value.message);
        return value;
    });
    return [...out].sort().map((message) => ({ message, comment: '' }));
};
const param = (name, value) => ({ description: null, fieldType: typeof value === 'string' ? 'string' : 'json', initialValue: lit(value), label: name,
    name, shape: '', valueType: typeof value === 'string' ? 'string' : 'json' });

for (const p of PAGES) {
    const screenType = add('sys_ux_screen_type', `${p.key}_screen_type`, { name: p.title });
    add('sys_ux_app_route', `${p.key}_route`, { app_config: appConfig, interoperable: false, name: p.title, order: 0,
        parent_macroponent: APP_SHELL, route_type: p.route, screen_type: screenType });
    const composition = [box('main', [node('title', 'heading', { label: words(p.title), level: lit('1') }),
        text('note', 'p', words(p.note), PLAIN_CSS), ...p.body], 'flex', { 'flex-direction': 'column', gap: '12px' }, { padding: '16px' })];
    const page = add('sys_ux_macroponent', `${p.key}_page`, {
        name: `${p.title} default`, category: 'page', extends: PAGE_TEMPLATE, schema_version: '1.0.0', props: p.props ?? '[]', bundles: '[]',
        keyboard_shortcuts: '{}', style_config: '{}', data: '[]', disable_auto_reflow: false,
        internal_event_mappings: p.pageEvents
            ? Object.fromEntries(p.pageEvents.names.map((n) => [n, [run(p.pageEvents.script, `${n.toLowerCase()}_script`)]])) : '{}',
        required_translations: messages(composition),
        form_factors: { custom_ff_1: { 'max-width': 640, reference: 'macroponent' } },
        state_properties: Object.entries(p.states).map(([name, value]) => param(name, value)),
        composition,
        layout: { default: { children: null, items: [{ element_id: 'main', styles: {} }], root: null, rules: null,
            styles: { 'flex-direction': 'column' }, templateId: '5832fd4d53c31010e6bcddeeff7b12db', type: 'flex' },
        queries: [{ layout: { items: [], styles: { 'flex-direction': 'column', height: 'auto', 'min-width': null }, type: 'flex' },
            queryId: 'custom_ff_1' }], version: '3.1.0' },
    });
    for (const [name, file] of Object.entries(p.scripts)) {
        add('sys_ux_client_script', name, { name: `${p.title}, ${file.split('_')[1]}`, macroponent: page, type: 'default', target: 'macroponent',
            script_api_version: '2.0.0', includes: include, required_translations: '[]', script: read(`src/native/${file}.js`) });
    }
    add('sys_ux_screen', `${p.key}_screen`, { name: `${p.title} default`, screen_type: screenType, app_config: appConfig, macroponent: page,
        parent_macroponent: APP_SHELL, order: 0, active: true, disable_auto_reflow: true, disable_interoperable: false, event_mappings: '[]',
        required_translations: '[]', macroponent_config: { bare: lit(true), headerLevel: lit('1'), headingOnlyVisibleToScreenReaders: lit(false),
            interceptNotifications: lit(false), label: lit(''), propagateNotifications: lit(false), scrollable: lit('y') } });
}

round2({ add, id, tools, appConfig, appShell: APP_SHELL, pageTemplate: PAGE_TEMPLATE });

writeFileSync(idsUrl, `${JSON.stringify(ids, null, 4)}\n`);
writeFileSync(new URL('records.json', root), `${JSON.stringify(records, null, 1)}\n`);
console.log(`${records.length} rows, ${new Set(records.map((r) => r.sys_id)).size} ids, ${PAGES.length} pages`);
