// The pages of round 2: P4 again, P7, P8, P10 to P13, P16 and P17. scripts/p22.mjs holds the pages of P22.
// make-records.mjs calls round2() after the pages of round 1. The rows of round 1 stay as they are.
import { readFileSync } from 'node:fs';
import {
    COLLECTION_SHELL, LAYOUT, REPORT_CSS, SCOPE, box, button, call, concat, data, either, equal, field, formula, go, input, inside, item, lit,
    list, loadViewport, map, messages, named, node, on, payload, prop, repeat, report, resource, row, run, send, session, setState, shown, state,
    states, text, title, viewport, words,
} from './kit2.mjs';
import { chartOf, partPages } from './p22.mjs';

const source = (name) => readFileSync(new URL(`../src/native/${name}.js`, import.meta.url), 'utf8');
const BROKER_ACL = { value: '6d9c40e9531210101cb3ddeeff7b12f6', name: 'ux_data_broker' };
const TABS = 'b324da974cef96f2db1d484cfeda4e3e';
const OWN_WINDOW = '9c2e3b0978b3250ef3081204f151026a';
const ITEMS = 'x_906694_ofprobe_item';
const FETCHED = 'sn_uxf.DATA_FETCH_SUCCEEDED';
const FETCH_FAILED = 'sn_uxf.DATA_FETCH_FAILED';
const DONE = 'sn_uxf.DATA_OP_SUCCEEDED';
const FAILED = 'sn_uxf.DATA_OP_FAILED';

/** The first page of round 2. make-records.mjs puts it in the side menu. */
export const INDEX = { key: 'r2', title: 'Round 2', icon: 'list-outline', route: 'round-2' };

export function round2({ add, id, tools, appConfig, appShell, pageTemplate }) {
    const log = add('sys_ux_client_script_include', 'probe_log', { name: 'probe_log', api_name: `${SCOPE}.probe_log`,
        access: 'package_private', script_api_version: '2.0.0', required_translations: '[]', script: source('probe_log') });

    // ---- builders of rows ----
    const event = (name, label, fields) => add('sys_ux_event', `r2_event_${name.toLowerCase()}`, { event_name: name, label, description: label,
        props: fields.map((f) => field(f)), required_translations: '[]', schema_version: '1.0.0' });
    const say = (name, value) => send(`${SCOPE}.${name}`, id(`r2_event_${name.toLowerCase()}`), value);

    const broker = (table, key, fields) => {
        const row_ = add(table, key, { api_name: `${SCOPE}.${fields.name}`, private: false, schema_version: '1.0.0', required_translations: '[]', ...fields });
        if (table === 'sys_ux_data_broker_transform' || table === 'sys_ux_data_broker_rest') {
            const acl = add('sys_security_acl', `${key}_acl`, { name: row_, type: BROKER_ACL, operation: { value: 'execute', name: 'execute' },
                active: true, admin_overrides: true, advanced: false, decision_type: 'allow', local_or_existing: 'Existing' });
            add('sys_security_acl_role', `${key}_acl_role`, { sys_security_acl: acl, sys_user_role: { value: '', name: 'admin' } });
        }
        return row_;
    };
    const transform = (key, name, props, body, mutates = false) => broker('sys_ux_data_broker_transform', key, { name,
        description: `Ops Floor Probes: ${name}`, mutates_server_data: mutates, props, output_schema: '', script: `function transform(input) {\n    ${body}\n}` });

    /** The key of the script `file` on a page. */
    const scriptId = (key, file) => id(`${key}_${file}_script`);
    const tools_ = (key) => {
        const note = run(scriptId(key, 'note'));
        return {
            note,
            script: (file) => run(scriptId(key, file)),
            press: (elementId, label, targets = [], variant) => button(elementId, label, [note, ...targets], variant),
            heard: (elementId, names, targets = []) => names.map((n) => on(elementId, n, note, ...targets)),
            reset: () => button('reset', 'Reset', [note]),
        };
    };
    const game = (probe, wanted, resources = [], facts = {}) => {
        const g = { probe, n: 0, t0: 0, counts: {}, log: [], facts, wanted, data: resources };
        return { ...g, answers: {}, report: JSON.stringify({ probe, status: 'ready', missing: wanted }) };
    };

    /** One page with its route, scripts and screen. `body` is in the layout, `overlays` are not. */
    const page = (p) => {
        const owner = id(`${p.key}_page`);
        const screenType = p.screenType ?? add('sys_ux_screen_type', `${p.key}_screen_type`, { name: p.title });
        const inCollection = Boolean(p.collection);
        const parent = p.parent ? id(`${p.parent[0]}_page`) : inCollection ? COLLECTION_SHELL : appShell;
        const routes = p.routes ?? [{ key: `${p.key}_route`, parent, element: p.parent?.[1] }];
        for (const r of routes) {
            add('sys_ux_app_route', r.key, { app_config: inCollection ? '' : appConfig, interoperable: false, name: p.tab ?? p.title, order: p.order ?? 0,
                parent_macroponent: r.parent, route_type: p.route, screen_type: screenType,
                ...(r.element ? { parent_macroponent_composition_element_id: r.element } : {}),
                ...(p.fields ? { fields: p.fields.join(',') } : {}), ...(p.optional ? { optional_parameters: p.optional.join(',') } : {}),
                ...(inCollection ? { extension_point: p.collection } : {}) });
        }
        const main = box('main', [...(p.title && !p.small ? [title('title', p.title, '1')] : []), ...(p.note ? [text('note', p.note)] : []), ...p.body],
            { layout: { 'flex-direction': 'column', gap: '12px' }, css: { padding: '16px' }, ...(p.main ?? {}) });
        const composition = [main, ...(p.roots ?? []), ...(p.overlays ?? [])];
        const rootItems = [main, ...(p.roots ?? [])].map((n) => ({ element_id: n.elementId, styles: {} }));
        add('sys_ux_macroponent', `${p.key}_page`, {
            name: `${p.title} default`, category: inCollection ? 'sub_page' : 'page', extends: pageTemplate, schema_version: '1.0.0',
            props: p.props ?? '[]', bundles: p.bundles ?? '[]', keyboard_shortcuts: '{}', style_config: p.styleConfig ?? '{}', data: p.data ?? '[]',
            disable_auto_reflow: false, ...(inCollection ? { extension_point: p.collection } : {}),
            internal_event_mappings: Object.fromEntries(Object.entries(p.events ?? {}).map(([n, t]) => [n, named(`page_${n.split(/[#.]/).pop().toLowerCase()}`, t)])),
            ...(p.handled ? { handled_events: p.handled.join(',') } : {}), ...(p.dispatched ? { dispatched_events: p.dispatched.join(',') } : {}),
            required_translations: messages(composition), form_factors: { custom_ff_1: { 'max-width': 640, reference: 'macroponent' } },
            state_properties: states(p.states), composition,
            layout: { default: { children: null, items: rootItems, root: null, rules: null, styles: { 'flex-direction': 'column' }, templateId: LAYOUT, type: 'flex' },
                queries: [{ layout: { items: [], styles: { 'flex-direction': 'column', height: 'auto', 'min-width': null }, type: 'flex' },
                    queryId: 'custom_ff_1' }], version: '3.1.0' },
            ...(p.pageFields ?? {}),
        });
        for (const [name, code] of Object.entries({ ...(p.quiet ? {} : { note: source('note') }), ...(p.scripts ?? {}) })) {
            add('sys_ux_client_script', `${p.key}_${name}_script`, { name: `${p.title}, ${name.replace(/_/g, ' ')}`, macroponent: owner, type: 'default',
                target: 'macroponent', script_api_version: '2.0.0', includes: log, required_translations: '[]', script: code });
        }
        add('sys_ux_screen', `${p.key}_screen`, { name: `${p.title} default`, screen_type: screenType, app_config: inCollection ? '' : appConfig,
            macroponent: owner, parent_macroponent: parent, order: p.screenOrder ?? 0, active: p.active ?? true, disable_auto_reflow: true, disable_interoperable: false,
            event_mappings: p.screenEvents ?? '[]', required_translations: '[]', ...(p.condition ? { screen_condition: p.condition } : {}),
            macroponent_config: { bare: lit(true), headerLevel: lit('1'), headingOnlyVisibleToScreenReaders: lit(false), interceptNotifications: lit(false),
                label: lit(''), propagateNotifications: lit(false), scrollable: lit('y'), ...(p.config ?? {}) } });
        return owner;
    };

    // ======== P8: server code in a broker ========
    const p8Props = [field('round', 'number', true, 0), field('ms', 'number', false, 0)];
    const require_ = `require('${SCOPE}/ops-floor-probes/0.0.1/src/server/probe-core.ts')`;
    const p8Brokers = {
        p8_require: transform('r2_broker_p8_require', 'P8 Module from the broker', p8Props, `const { answer } = ${require_};\n    return answer(input, 'broker with module');`, true),
        p8_plain: transform('r2_broker_p8_plain', 'P8 Script include', p8Props, 'return new OpsFloorProbeServer().plain(input);', true),
        p8_module: transform('r2_broker_p8_module', 'P8 Module from a script include', p8Props, 'return new OpsFloorProbeServer().answer(input);', true),
    };
    p8Brokers.p8_slow = p8Brokers.p8_module;
    const answer = (door) => source('p8_answer').replace("'__DOOR__'", `'${door}'`);
    {
        const t = tools_('p8');
        const ask = t.script('ask');
        const doors = Object.keys(p8Brokers);
        page({ key: 'p8', route: 'p8-server', title: 'P8 Server code in a broker',
            note: 'Press "Ask all three" and wait. Then press "Ask, 12 seconds" and wait 15 seconds. Then press "Ask twice".',
            states: { game: game('P8', doors.slice(0, 3).map((d) => `${d} answered`), doors) },
            data: doors.map((d) => resource(d, p8Brokers[d], 'TRANSFORM', { round: 0, ms: 0 }, { eager: false,
                targets: { [DONE]: [run(scriptId('p8', d))], [FAILED]: [run(scriptId('p8', d))] } })),
            scripts: { ask: source('p8_ask'), ...Object.fromEntries(doors.map((d) => [d, answer(d)])) },
            body: [row('controls', [button('ask_all', 'Ask all three', [ask], 'primary'), button('ask_slow', 'Ask, 12 seconds', [ask]),
                button('ask_twice', 'Ask twice', [ask]), t.reset()]), report()] });
    }

    // ======== P7: two saves at once ========
    const save = transform('r2_broker_p7_save', 'P7 Save a run id', [field('run_id', 'string', true), field('wait_ms', 'number', false, 0)],
        'return new OpsFloorProbeServer().save(input);', true);
    const count = transform('r2_broker_p7_count', 'P7 Count the rows', [field('run_id', 'string', true)], 'return new OpsFloorProbeServer().count(input);', true);
    {
        const t = tools_('p7');
        const press = t.script('save');
        const heard = { [DONE]: [t.script('answer')], [FAILED]: [t.script('answer')] };
        page({ key: 'p7', route: 'p7-saves', title: 'P7 Two saves at once',
            note: 'Press one button, and wait for the verdict in the report. Do this for each of the three buttons, three times.',
            states: { game: game('P7', [], ['p7_save', 'p7_save_2', 'p7_count']) },
            data: [resource('p7_save', save, 'TRANSFORM', { run_id: '', wait_ms: 0 }, { eager: false, targets: heard }),
                resource('p7_save_2', save, 'TRANSFORM', { run_id: '', wait_ms: 0 }, { eager: false, targets: heard }),
                resource('p7_count', count, 'TRANSFORM', { run_id: '' }, { eager: false, targets: { [DONE]: [t.script('counted')], [FAILED]: [t.script('counted')] } })],
            scripts: { save: source('p7_save'), answer: source('p7_answer'), counted: source('p7_counted') },
            body: [row('controls', [button('both_doors', 'Both doors at once', [press], 'primary'), button('same_door', 'Broker twice at once', [press]),
                button('one_by_one', 'Save, then save again', [press]), t.reset()]), report()] });
    }

    // ======== P4 again: the key pad ========
    {
        const t = tools_('p4b');
        const key = t.script('key');
        const pad = (elementId, message, settings) => node(elementId, 'Input URL', { label: words(message), ...settings },
            { eventMappings: ['INPUT', 'VALUE_SET', 'INVALID_SET'].map((e) => on(elementId, `sn_input.NOW_INPUT_URL#${e}`, key)) });
        const square = node('square', 'Card Base Container', { size: lit('sm'), interaction: lit('click'), hideShadow: lit(true),
            configAria: map({ button: map({ 'aria-label': item('name') }) }) }, {
            eventMappings: [on('square', 'sn_card.NOW_CARD#CLICKED', key)],
            ...inside([node('square_text', 'Stylized text', { tag: lit('p'), text: item('text'), css: item('css') })], 'flex', { 'flex-direction': 'column' }) });
        page({ key: 'p4b', route: 'p4-keys-2', title: 'P4 Key pad again',
            note: 'For each field: press its Focus button, type q w e r a s d f, paste a word, hold one key for two seconds, delete a letter, and leave the field with Tab. Then press squares with the mouse, and with Tab and Enter.',
            states: { game: game('P4 again', []), squares: tools.NAMES.map((name, i) => ({ ...tools.square(i, 'idle', 0), square: i })) },
            scripts: { key: source('p4b_key') },
            body: [row('controls', [button('focus_a', 'Focus field A', [key], 'primary'), button('focus_b', 'Focus field B', [key]),
                button('focus_c', 'Focus field C', [key]), t.reset()]),
            // A: the four settings of section 10. The field keeps its own error state off and its own value empty.
            pad('pad_a', 'A: four settings', { manageInvalid: lit(true), invalid: lit(false), manageValue: lit(true), value: lit('') }),
            // B: the start value is a valid address.
            pad('pad_b', 'B: starts with an address', { value: lit('https://ops.example/') }),
            // C: a container that hides what is under the field.
            box('frame_c', [pad('pad_c', 'C: error line cut off', {})], { layout: { 'flex-direction': 'column' }, css: { height: '64px', overflow: 'hidden' } }),
            repeat('squares', state('squares'), [square], { type: 'grid', layout: { 'grid-template-columns': 'repeat(4, minmax(0, 1fr))', gap: '8px' } }),
            report()] });
    }

    // ======== P17: our own controller and preset ========
    const lesson = transform('r2_broker_p17_lesson', 'P17 Lesson of a score', [field('points', 'number', true, 0)],
        "var points = Number(input.points);\n    return { title: 'Score ' + points, lesson: points < 500 ? 'Close changes sooner.' : 'Good pace.' };");
    const ctrlNext = event('PROBE_CTRL#NEXT', 'Next score', ['step']);
    const ctrlChanged = event('PROBE_CTRL#CHANGED', 'Score changed', ['points']);
    const ctrlBody = add('sys_ux_macroponent', 'p17_controller_body', { name: 'Ops Floor Probe score controller', category: 'controller', schema_version: '1.0.0',
        description: 'Holds one score and its lesson.', props: [input('start', 'number')], state_properties: states({ points: 250 }), bundles: '[]',
        composition: '[]',
        layout: { default: { children: null, items: [], root: null, rules: null, styles: { 'flex-direction': 'column' }, templateId: LAYOUT, type: 'flex' }, version: '3.0.0' },
        form_factors: '{}', keyboard_shortcuts: '{}', style_config: '{}', disable_auto_reflow: false,
        required_translations: '[]', handled_events: ctrlNext, dispatched_events: ctrlChanged,
        data: [resource('lesson', lesson, 'TRANSFORM', { points: state('points') })],
        output_prop_mapping: { points: state('points'), title: data('lesson', 'output', 'title'), lesson: data('lesson', 'output', 'lesson'),
            answer: data('lesson', 'output') },
        internal_event_mappings: { MACROPONENT_READY: named('ctrl_ready', [run(id('p17_ctrl_script'))]),
            [`${SCOPE}.PROBE_CTRL#NEXT`]: named('ctrl_next', [run(id('p17_ctrl_script'))]) } });
    add('sys_ux_client_script', 'p17_ctrl_script', { name: 'Ops Floor Probe score controller, next', macroponent: ctrlBody, type: 'default', target: 'macroponent',
        script_api_version: '2.0.0', required_translations: '[]', script: source('p17_controller') });
    const controller = add('sys_ux_controller', 'p17_controller', { name: 'Ops Floor Probe score', description: 'One score and its lesson.',
        controller_macroponent: ctrlBody, controller_config_guidance: '{}' });
    const presetRow = (key, name, component, properties) => add('sys_ux_component_preset', key, { name, description: name, component, controller,
        controller_dependencies: '[]', properties, event_handlers: '[]', hide_component: '', is_repeater: false, is_repeated_element: false,
        allow_extended_component: false, required_translations: '[]' });
    const titlePreset = presetRow('p17_preset_title', 'Probe score title', '1f6e0643eca7a637e36bd7833549ec9e',
        { label: { type: 'DATA_OUTPUT_BINDING', binding: { address: ['title'] } }, level: lit('2') });
    const lessonPreset = presetRow('p17_preset_lesson', 'Probe score lesson', '4335ba6dca80378f7ba7a67cd6667bec',
        { text: { type: 'DATA_OUTPUT_BINDING', binding: { address: ['lesson'] } }, tag: lit('p') });
    {
        const t = tools_('p17');
        const next = (operationName) => call('score_ctrl', controller, operationName, lit({ step: 300 }));
        page({ key: 'p17', route: 'p17-controller', title: 'P17 Controller and preset',
            note: 'The heading under this line must say "Score 250". Press "Next score": it must say "Score 550", and the lesson changes.',
            states: { game: game('P17', ['score_ctrl CHANGED', 'next_score CLICKED'], ['score_ctrl']) },
            data: [{ definition: { id: controller, type: 'CONTROLLER' }, dependencies: {}, elementId: 'score_ctrl', elementLabel: 'Score controller',
                eventMappings: [on('score_ctrl', `${SCOPE}.PROBE_CTRL#CHANGED`, t.note)], inputValues: { start: lit(250) } }],
            body: [node('preset_title', 'Heading', {}, { preset: { controllerElementId: 'score_ctrl', disabledEventTargetIds: [], id: titlePreset } }),
                node('preset_lesson', 'Stylized text', {}, { preset: { controllerElementId: 'score_ctrl', disabledEventTargetIds: [], id: lessonPreset } }),
                text('no_preset', concat(words('The same title with no preset: '), data('score_ctrl', 'title'))),
                row('controls', [t.press('next_score', 'Next score', [next('PROBE_CTRL#NEXT')], 'primary'), t.press('read', 'Read the data'), t.reset()]),
                text('raw', shown(data('score_ctrl'))), report()] });
    }

    // ======== P11: sub-pages ========
    const childSays = event('PROBE_CHILD_SAYS', 'The sub-page says something', ['text', 'variant']);
    const heardChild = event('PROBE_HEARD_CHILD', 'The page heard the sub-page', ['text', 'variant']);
    const screenMapping = [on('screen', `${SCOPE}.PROBE_CHILD_SAYS`, say('PROBE_HEARD_CHILD', map({ text: payload('text'), variant: payload('variant') })))];
    {
        const t = tools_('p11');
        const facts = { round: 3, score: 850, words: ['one', 'two'] };
        const load = (kind) => loadViewport('area', 'p11-part', { kind }, { facts });
        page({ key: 'p11', route: 'p11-sub-pages', title: 'P11 Sub-pages',
            note: 'Press Red, Blue and Green. Each time, read the name of the sub-page, and press its button "Tell the parent".',
            states: { game: game('P11', ['page MACROPONENT_VIEWPORT_LOAD_COMPLETED', 'page PROBE_HEARD_CHILD'], ['parent_time']) },
            data: [resource('parent_time', '5d46138853231010c495ddeeff7b121d', 'TRANSFORM', {})],
            handled: [heardChild],
            events: { [`${SCOPE}.PROBE_HEARD_CHILD`]: [t.note], 'sn_uxf.MACROPONENT_VIEWPORT_LOAD_COMPLETED': [t.note], 'sn_uxf.MACROPONENT_PAGE_ERROR_OCCURRED': [t.note] },
            body: [row('controls', [t.press('red', 'Red', [load('red')], 'primary'), t.press('blue', 'Blue', [load('blue')]),
                t.press('green', 'Green, no variant of its own', [load('green')]), t.press('read', 'Read the data'), t.reset()]),
            box('frame', [viewport('area')], { css: { border: '1px solid', 'min-height': '180px' } }), report()] });
        // The same sub-pages also load into the window of P10: one path, two parents.
        const routes = [{ key: 'p11_part_route', parent: id('p11_page'), element: 'area' }, { key: 'p11_part_window_route', parent: id('p10_page'), element: 'window_area' }];
        const partType = add('sys_ux_screen_type', 'p11_part_screen_type', { name: 'P11 Part' });
        const variants = [['red', 'kind=red'], ['blue', 'kind=blue'], ['other', '']];
        variants.forEach(([kind, condition], i) => page({
            key: `p11_${kind}`, route: 'p11-part', title: `P11 Part ${kind}`, small: true, screenType: partType, routes: i ? [] : routes,
            fields: ['kind'], optional: ['facts'], condition, screenOrder: condition ? 100 + i : 0, parent: ['p11', 'area'], dispatched: [childSays],
            screenEvents: screenMapping, props: [input('kind', 'string', true), input('facts', 'json')], states: { parent_data: 'not looked for yet' }, quiet: true,
            scripts: { look: source('p11_look') },
            body: [title('part_title', `This is the ${kind} sub-page`), text('part_kind', concat(words('Input kind: '), prop('kind'))),
                text('part_facts', concat(words('Input facts: '), shown(prop('facts')))),
                text('part_score', concat(words('Score in the facts: '), prop('facts', 'score'))),
                text('part_parent', concat(words('Data of the parent page: '), state('parent_data'))),
                button('look', 'Look for the data of the parent', [run(scriptId(`p11_${kind}`, 'look'))]),
                button('tell', 'Tell the parent', [say('PROBE_CHILD_SAYS', lit({ text: 'hello', variant: kind }))], 'primary')],
        }));
    }

    // ======== P12: page collections and tabs ========
    const tabCollection = add('sys_ux_extension_point', 'p12_tabs_collection', { name: 'Ops Floor Probe tabs', app_shell: COLLECTION_SHELL, component: TABS,
        controller_dependencies: '[]' });
    const partCollection = add('sys_ux_extension_point', 'p12_part_collection', { name: 'Ops Floor Probe parts', type: 'viewport', app_shell: COLLECTION_SHELL,
        controller_dependencies: '[]' });
    {
        const t = tools_('p12');
        const inCollection = (key, route, name, order, more) => page({ key, route, title: `P12 ${name}`, tab: name, small: true, quiet: true, order,
            collection: tabCollection, states: { ready: true }, body: [title('tab_title', `Page of the tab ${name}`), ...(more?.body ?? [])], ...(more?.page ?? {}) });
        inCollection('p12_one', 'probe-tab-one', 'One', 100);
        inCollection('p12_two', 'probe-tab-two', 'Two', 200);
        inCollection('p12_three', 'probe-tab-three', 'Three', 300);
        // The page of tab Four is not active. Its tab must stay away.
        inCollection('p12_four', 'probe-tab-four', 'Four, must not show', 150, { page: { active: false } });
        const embedded = (key, route, name) => page({ key, route, title: `P12 ${name}`, small: true, quiet: true, collection: partCollection, optional: ['word'],
            props: [input('word')], states: { ready: true },
            body: [title('embedded_title', name), text('embedded_word', concat(words('Input word: '), prop('word')))] });
        embedded('p12_embedded', 'probe-embedded', 'Embedded page');
        const point = (sysId, name) => ({ controllerDependencyMap: {}, name, sysId });
        const tab = (elementId, items, children, more = {}, settings = {}) => node(elementId, 'Tabs', { items: lit([]), ariaLabel: words(more.label), ...settings }, {
            items, extensionPoints: more.points ?? [], eventMappings: t.heard(elementId, ['now_uxf_tab_set.UXF_TAB_SET#TAB_SELECTED']),
            overrides: { composition: children, layout: null } });
        const local = (id_, name, order, type = 'local') => ({ icon: null, id: id_, label: words(name), order, type });
        const panel = (slot, children) => box(slot, children, { slot, name: slot, css: { padding: '12px' } });
        page({ key: 'p12', route: 'p12-collections', title: 'P12 Page collections and tabs',
            note: 'Click every tab, and press "Load the embedded page". Then use the arrow keys on each row of tabs.',
            states: { game: game('P12', ['collection_tabs TAB_SELECTED', 'fixed_tabs TAB_SELECTED', 'choice_tabs TAB_SELECTED', 'page MACROPONENT_VIEWPORT_LOAD_COMPLETED'], ['state_choices', 'choice_tab_data']) },
            data: [resource('state_choices', '8e8b6d6353211010cbc2ddeeff7b12cc', 'COMPOSITE', { table: ITEMS, element: 'state', dependentValue: '' }),
                resource('choice_tab_data', '00ed7a51c7111010ae8df4b503c260fe', 'TRANSFORM', { items: data('state_choices', 'items') })],
            events: { 'sn_uxf.MACROPONENT_VIEWPORT_LOAD_COMPLETED': [t.note] },
            body: [title('head_1', 'Tabs from a page collection'),
                tab('collection_tabs', [{ id: 'probe_collection', type: 'extension_point', extensionPoint: tabCollection, order: 100, icon: null,
                    label: words('Collection') }], [viewport('probe_collection', { name: 'probe_collection', slot: 'probe_collection',
                    propertyValues: { pageCollectionMode: lit(true) } })], { label: 'Tabs from a page collection', points: [point(tabCollection, 'Ops Floor Probe tabs')] }),
                title('head_2', 'One page of a collection, with an input'),
                row('controls', [t.press('load_embedded', 'Load the embedded page', [loadViewport('embedded_area', 'probe-embedded', {}, { word: 'arrived' })], 'primary'),
                    t.press('read', 'Read the data'), t.reset()]),
                viewport('embedded_area', { propertyValues: { pageCollectionMode: lit(true) }, extensionPoints: [point(partCollection, 'Ops Floor Probe parts')] }),
                title('head_3', 'Fixed tabs and tabs from a Repeater'),
                tab('fixed_tabs', [local('tab_a', 'Fixed A', 100), local('tab_b', 'Fixed B', 200), local('tab_c', 'Repeated', 300, 'template')], [
                    panel('tab_a', [text('tab_a_text', 'Text of tab A')]), panel('tab_b', [text('tab_b_text', 'Text of tab B')]),
                    repeat('tab_c', lit([{ label: 'Hour 1', word: 'first' }, { label: 'Hour 2', word: 'second' }]),
                        [text('tab_c_text', concat(words('Repeated text: '), item('word')))], { slot: 'tab_c' }),
                ], { label: 'Fixed tabs' }),
                title('head_4', 'Tabs from the choices of a field'),
                tab('choice_tabs', [], [], { label: 'Tabs from choices' }, { dynamicTabData: data('choice_tab_data', 'output'),
                    viewportConfiguration: lit({ enableDataDrivenTabs: true, validation: { name: { required: true }, order: { required: false }, icon: { required: false } } }) }),
                text('choice_raw', concat(words('Data for the tabs: '), shown(data('choice_tab_data')))), report()] });
    }

    // ======== P13: layout parts ========
    {
        const t = tools_('p13');
        const cell = (elementId, message) => box(elementId, [text(`${elementId}_text`, message)], { css: { border: '1px solid', padding: '8px' } });
        const cards = [{ name: 'DNS', lit: true, left: 2 }, { name: 'Power', lit: false, left: 0 }, { name: 'Email', lit: true, left: 5 }];
        const line = (elementId, name, wanted, value) => text(elementId, concat(words(`${name}. Must be ${wanted}: `), shown(value, 120)));
        page({ key: 'p13', route: 'p13-layout', title: 'P13 Layout parts',
            note: 'Press "Next part" three times, "Change the look" twice, and the two bar buttons. Make the window smaller than 1024 and 640 pixels.',
            states: { game: game('P13', ['next_part CLICKED', 'look CLICKED', 'dock_button CLICKED', 'panel_button CLICKED']), show: 'first', loud: true, cards },
            styleConfig: { classes: [{ name: 'probe-loud', default: { base: { 'background-color': 'rgb(0, 76, 153)', color: 'rgb(255, 255, 255)', padding: '12px' } } },
                { name: 'probe-quiet', default: { base: { border: '1px dashed', padding: '12px' } } }], rules: [] },
            pageFields: { root_component_config: { role: 'main', label: 'Layout parts' } },
            config: { __hasUtilityPanel: lit(true) },
            overlays: [
                box('dock', [text('dock_text', 'Bottom bar'), t.press('dock_button', 'Button in the bottom bar')], {
                    hoistedContent: { id: 'zoneThreeHoistTarget', position: 'windowManager', type: 'INJECTION_POINT_SOURCE' },
                    layout: { display: 'flex', 'flex-direction': 'row', 'align-items': 'center', gap: '8px', 'padding-right': '10px', width: '100%' } }),
                box('side_panel', [text('side_text', 'Left panel'), t.press('panel_button', 'Button in the left panel')], {
                    hoistedContent: { id: 'utilityPanel', position: 'left', type: 'INJECTION_POINT_SOURCE' },
                    layout: { display: 'flex', 'flex-direction': 'column', height: '100%', gap: '8px' }, css: { padding: '12px', width: '200px' } })],
            body: [
                title('head_1', '1. Conditional renderer'),
                either('one_part', [equal(state('show'), lit('first')), text('part_first', 'Part 1 of 3')],
                    [equal(state('show'), lit('second')), text('part_second', 'Part 2 of 3')], [lit(true), text('part_last', 'Part 3 of 3')]),
                row('controls', [t.press('next_part', 'Next part', [setState('show', formula('IF', equal(state('show'), lit('first')), lit('second'),
                    formula('IF', equal(state('show'), lit('second')), lit('last'), lit('first'))))], 'primary'),
                t.press('look', 'Change the look', [setState('loud', formula('IF', state('loud'), lit(false), lit(true)))]), t.reset()]),
                title('head_2', '2. Style class: blue ground or dashed line'),
                box('classy', [text('classy_text', 'Box with a style class')], { styleClass: formula('IF', state('loud'), lit('probe-loud'), lit('probe-quiet')) }),
                title('head_3', '3. Grid areas: Top over Side and Board'),
                box('areas', [cell('area_board', 'Board'), cell('area_side', 'Side'), cell('area_top', 'Top')], { type: 'grid',
                    layout: { display: 'grid', 'grid-template-areas': '"top top" "side board"', 'grid-template-columns': '1fr 3fr', gap: '8px' },
                    cells: { area_board: { 'grid-area': 'board' }, area_side: { 'grid-area': 'side' }, area_top: { 'grid-area': 'top' } } }),
                title('head_4', '4. Formulas with no script'),
                line('f_sum', 'SUM', '7', formula('SUM', list(lit(2), lit(5)))),
                line('f_pick', 'PICK', '["DNS","Power","Email"]', formula('PICK', state('cards'), lit('name'))),
                line('f_any', 'ANY_EQ', 'true', formula('ANY_EQ', state('cards'), lit('name'), lit('Power'))),
                line('f_all', 'ALL_GTE', 'true', formula('ALL_GTE', state('cards'), lit('left'), lit(0))),
                line('f_where', 'WHERE_EQ', 'two cards', formula('WHERE_EQ', state('cards'), lit('lit'), lit(true))),
                line('f_len', 'LEN', '3', formula('LEN', state('cards'))),
                line('f_range', 'RANGE', '[1,2,3] or [1,2]', formula('RANGE', lit(1), lit(3))),
                line('f_index', 'INDEXOF', '1', formula('INDEXOF', list(lit('a'), lit('b')), lit('b'))),
                line('f_parse', 'PARSE', '{"a":1}', formula('PARSE', lit('{"a":1}'))),
                title('head_5', '5. Width'),
                text('width_text', { type: 'CLIENT_RESPONSIVE_QUERY', default: words('Wide: 640 pixels or more'), queries: [{ queryId: 'custom_ff_1', value: words('Narrow: less than 640 pixels') }] }),
                report()] });
    }

    // ======== P10: windows ========
    const WINDOW = ['bare', 'displayOptions', 'headerLabel', 'modalId', 'preserveState', 'showModal', 'viewportElementId', 'viewportFields', 'viewportParams', 'viewportRoute'];
    const windowEvent = event('PROBE_WINDOW', 'Open or close a window', WINDOW);
    {
        const t = tools_('p10');
        const show = (elementId, more = {}) => say('PROBE_WINDOW', lit({ bare: false, displayOptions: null, headerLabel: null, modalId: `[component-id$='${elementId}']`,
            preserveState: false, showModal: true, viewportElementId: null, viewportFields: null, viewportParams: null, viewportRoute: null, ...more }));
        const heard = (elementId, scope, names = []) => [...t.heard(elementId, names), ...t.heard(elementId, [`${scope}.CANVAS_MODAL#OPENED`, `${scope}.CANVAS_MODAL#CLOSED`])];
        const PAGE = 'sn_uxf_page.NOW_UXF_PAGE#';
        const floating = (operation, value) => call('floating_ctrl', '7cac5d4077343110c9d933c1fa5a99a6', operation, lit(value));
        const DIALOG = { instanceId: 'probe_dialog', compositionId: 'floating_window' };
        const openDialog = floating('UXF#OPEN_DIALOG', { ...DIALOG, category: 'probe', dialogTitle: 'Floating window', hideOthers: false, minimizedTitle: 'Floating', payload: { word: 'arrived' } });
        const link = (elementType, originalElementId) => ({ bundleInstanceId: '_1', elementType, originalElementId });
        const names = ['OPENED_SET', 'CLOSE', 'MINIMIZE'].map((n) => `sn_modeless_dialog.NOW_MODELESS_DIALOG#${n}`);
        page({ key: 'p10', route: 'p10-windows', title: 'P10 Windows',
            note: 'Open each window with Tab and Enter, not with the mouse. Press its button, close it, and press Enter once more: when the same window opens again, focus came back to the button.',
            states: { game: game('P10', ['open_custom CLICKED', 'window_button CLICKED', 'confirm_window POSITIVE_BUTTON_CLICKED', 'confirm_window NEGATIVE_BUTTON_CLICKED',
                'destroy_window CONFIRM_CLICKED', 'destroy_window CANCEL_CLICKED', 'custom_window OPENED', 'custom_window CLOSED', 'alert_window CLOSED',
                'page PROBE_HEARD_CHILD', 'popover_button CLICKED', 'floating_button CLICKED', 'page LOADER_ACTION_CLICKED', 'page NOTIFICATION_ACTION_CLICKED']) },
            handled: [windowEvent, heardChild],
            bundles: [{ definitionId: '50436e784311311011d75aaa3ab8f296', instanceId: '_1', name: 'Modeless dialog 1', useByReference: false }],
            data: [{ bundleLinks: [link('controller', 'modeless_dialog_controller')], definition: { id: '7cac5d4077343110c9d933c1fa5a99a6', type: 'CONTROLLER' },
                dependencies: {}, elementId: 'floating_ctrl', elementLabel: 'Floating windows', eventMappings: [], inputValues: {} }],
            events: {
                [`${SCOPE}.PROBE_WINDOW`]: [send('sn_canvas_core.MODAL_SELECTED', '882eed4091382d3a41f1bb3f382ae089', map(Object.fromEntries(WINDOW.map((k) => [k, payload(k)]))))],
                [`${SCOPE}.PROBE_HEARD_CHILD`]: [t.note],
                ...Object.fromEntries([`${PAGE}LOADER_ACTION_CLICKED`, `${PAGE}NOTIFICATION_ACTION_CLICKED`, `${PAGE}LOADING_STATUS_CHANGED`,
                    'sn_uxf_page.NOW_UXF_VIEWPORT_MODAL#MODAL_CONTENT_LOADED', 'sn_uxf.MACROPONENT_PAGE_ERROR_OCCURRED', 'sn_uxf.MACROPONENT_POPOVER_ERROR_OCCURRED']
                    .map((n) => [n, n.endsWith('LOADER_ACTION_CLICKED')
                        ? [t.note, send(`${PAGE}SET_LOADING_STATE`, '0404f68486f1baab1dc7ef2a27a3de50', lit({ action: null, label: null, loading: false, nonBlocking: false }))] : [t.note]])),
            },
            body: [row('controls', [t.press('open_custom', 'Our own window', [show('custom_window', { bare: true, headerLabel: 'Our own window' })], 'primary'),
                t.press('open_confirm', 'Yes or no', [show('confirm_window')]), t.press('open_destroy', 'Leave the run', [show('destroy_window')]),
                t.press('open_alert', 'One button', [show('alert_window')]),
                t.press('open_viewport', 'A sub-page in a window', [show('viewport_window', { bare: true, headerLabel: 'A sub-page', viewportElementId: 'window_area',
                    viewportRoute: 'p11-part', viewportFields: { kind: 'blue' }, viewportParams: { facts: { score: 640 } } })]),
                t.press('open_popover', 'Popover', [send('sn_uxf.MACROPONENT_POPOVER_OPEN_REQUESTED', 'f8988b50c3602110ebed34897940dd57',
                    lit({ popoverElementId: "[component-id$='popover']", popoverTargetElementId: null, popoverTriggerElement: null }))]),
                t.reset()]),
            row('floating_controls', [t.press('open_floating', 'Floating window', [openDialog]),
                t.press('retitle', 'New title', [floating('UXF#UPDATE_DIALOG', { ...DIALOG, dialogTitle: 'Second title', minimizedTitle: 'Second' })]),
                t.press('dirty', 'Mark it as unsaved', [floating('UXF#DIRTY_DIALOG', { instanceId: 'probe_dialog', isDirty: true })]),
                t.press('clean', 'Mark it as saved', [floating('UXF#DIRTY_DIALOG', { instanceId: 'probe_dialog', isDirty: false })]),
                t.press('hide', 'Make it small', [floating('UXF#HIDE_DIALOG', { instanceId: 'probe_dialog' })]),
                t.press('close', 'Close it', [floating('UXF#CLOSE_DIALOG', { instanceId: 'probe_dialog' })])]),
            row('page_controls', [
                t.press('loader', 'Loader with a button', [send(`${PAGE}SET_LOADING_STATE`, '0404f68486f1baab1dc7ef2a27a3de50',
                    lit({ action: { label: 'Stop waiting' }, label: 'Wait for the button', loading: true, nonBlocking: false }))]),
                t.press('notice', 'Notice with a button', [send(`${PAGE}ADD_NOTIFICATIONS`, '49fe7d575f983bb3f8eea3fa8d40694c', map({ items: list(map({ id: lit('probe_notice'),
                    status: lit('warning'), icon: lit('circle-info-outline'), content: words('Save failed.'), action: lit({ type: 'custom', label: 'Save again' }) })) }))]),
                t.press('no_notice', 'Remove the notice', [send(`${PAGE}CLEAR_NOTIFICATIONS`, 'e1270f814da9399ec7c51a2cf36ecfa8')]),
                t.press('bad_page', 'Ask for a page that is not there', [show('viewport_window', { bare: true, headerLabel: 'No page', viewportElementId: 'window_area', viewportRoute: 'no-such-page' })]),
                t.press('bad_popover', 'Ask for a popover that is not there', [send('sn_uxf.MACROPONENT_POPOVER_OPEN_REQUESTED', 'f8988b50c3602110ebed34897940dd57',
                    lit({ popoverElementId: "[component-id$='nothing']", popoverTargetElementId: null, popoverTriggerElement: null }))])]),
            report()],
            overlays: [
                node('custom_window', OWN_WINDOW, { size: lit('md'), defer: lit(true) }, { eventMappings: heard('custom_window', 'sn_uxf_page'),
                    ...inside([box('window_body', [text('window_text', 'Text in our own window'), row('window_row', [t.press('window_button', 'Say hello', [], 'primary'),
                        t.press('window_close', 'Close this window', [show('custom_window', { showModal: false })])])], { css: { padding: '16px' } })]) }),
                node('confirm_window', '13ecfe155b630010b913cbd59b81c7d6', { headerLabel: words('Stop the shift?'), content: words('The shift is still running.'),
                    primaryButtonLabel: words('Stop'), secondaryButtonLabel: words('Go on'), size: lit('sm'), defer: lit(true) },
                { eventMappings: heard('confirm_window', 'sn_canvas_core', ['POSITIVE', 'NEGATIVE'].map((n) => `sn_canvas_chrome.NOW_CONFIRM_MODAL#${n}_BUTTON_CLICKED`)) }),
                node('destroy_window', '637fc6a75b230010b913cbd59b81c779', { headerLabel: words('Leave the run?'), content: words('The run is not saved.'),
                    primaryButtonLabel: words('Leave run'), secondaryButtonLabel: words('Stay'), size: lit('sm'), defer: lit(true) },
                { eventMappings: heard('destroy_window', 'sn_canvas_core', ['CONFIRM', 'CANCEL'].map((n) => `sn_canvas_chrome.NOW_CONFIRM_DESTROY_MODAL#${n}_CLICKED`)) }),
                node('alert_window', '05d8b1515b230010b913cbd59b81c71a', { headerLabel: words('The shift is over'), content: words('Three changes failed.'),
                    buttonLabel: words('Close'), size: lit('sm'), defer: lit(true) }, { eventMappings: heard('alert_window', 'sn_canvas_core') }),
                node('viewport_window', OWN_WINDOW, { size: lit('md'), defer: lit(true) }, { eventMappings: heard('viewport_window', 'sn_uxf_page'),
                    ...inside([viewport('window_area')]) }),
                node('popover', 'de328a48e97cdcc50a5043e029bf0a66', { positioningToTrigger: lit('auto'), hideTail: lit(false), focusPanel: lit(true), opened: lit(false) },
                    { overrides: { composition: [box('popover_body', [text('popover_text', 'Text in the popover'), t.press('popover_button', 'Button in the popover')],
                        { slot: 'content', layout: { display: 'flex', 'flex-direction': 'column', width: '250px', gap: '8px' }, css: { padding: '12px' } })] } }),
            ],
            roots: [{ definition: { id: 'REPEATER', type: 'REPEATER' }, elementId: 'floating_windows', elementLabel: 'Floating windows', eventMappings: [],
                isHidden: lit(null), propertyValues: {}, slot: null, styles: null, scratchPad: { uib: { type: 'modeless' } },
                preset: { controllerElementId: 'floating_ctrl', disabledEventTargetIds: [], id: 'a571a832434d711025f01220bfb8f2f9' },
                overrides: { composition: [either('floating_choice', [equal(item('compositionId'), lit('floating_window')), {
                    ...node('floating_window', '49f8386797ee87db5a39da2e3d7a39c3', {}, { eventMappings: t.heard('floating_window', names) }),
                    bundleLink: link('root', 'modeless_dialog_default'), preset: { controllerElementId: 'floating_ctrl', disabledEventTargetIds: [], id: '31fdb4e14399311025f01220bfb8f2e6' },
                    overrides: { composition: [box('floating_body', [text('floating_text', 'Text in the floating window'), t.press('floating_button', 'Button in the floating window'),
                        t.press('floating_close', 'Close from inside', [floating('UXF#CLOSE_DIALOG', { instanceId: 'probe_dialog' })])],
                    { slot: 'content', css: { padding: '12px', height: '100%', overflow: 'auto' }, bundleLink: link('member', 'container') })] },
                }])] } }] });
    }

    // ======== P16: data parts ========
    const itemsQuery = broker('sys_ux_data_broker_graphql', 'r2_broker_p16_graphql', { name: 'P16 Items with GraphQL', description: 'Ops Floor Probes: five items',
        mutates_server_data: false, type: 'query', props: [field('condition', 'string', false, '')],
        query: `query ($condition: String) { GlideRecord_Query { ${ITEMS}(queryConditions: $condition, pagination: { limit: 5 }) { _rowCount _results { number { value displayValue } title { value displayValue } state { value displayValue } } } } }` });
    const itemsRest = broker('sys_ux_data_broker_rest', 'r2_broker_p16_rest', { name: 'P16 Items with REST', description: 'Ops Floor Probes: five items',
        mutates_server_data: false, api_url: `/api/${SCOPE}/probe/items`, http_method: 'GET', parameters: '[]', request_body: '', props: '[]' });
    const titles = broker('sys_ux_data_broker_scriptlet', 'r2_broker_p16_titles', { name: 'P16 Titles in one line', description: 'Ops Floor Probes: joins the titles',
        mutates_server_data: false, props: [field('answer', 'json')], script: source('p16_titles') });
    const internal = (type, ...address) => ({ type, binding: { address } });
    const composite = broker('sys_ux_data_broker_composite', 'r2_broker_p16_composite', { name: 'P16 Items, composite', description: 'Ops Floor Probes: a query and a scriptlet',
        mutates_server_data: false, props: [field('condition', 'string', false, '')], operations: '[]',
        data_drivers: {
            rows: { definition: { id: itemsQuery, type: 'GRAPHQL' }, elementId: 'rows', elementLabel: 'Rows',
                inputValues: { condition: internal('BROKER_INTERNAL_INPUT_BINDING', 'condition') } },
            titles: { definition: { id: titles, type: 'SCRIPTLET' }, elementId: 'titles', elementLabel: 'Titles',
                inputValues: { answer: internal('BROKER_INTERNAL_STATE_BINDING', 'rows', 'output') } } },
        output_properties: [{ name: 'titles', label: 'Titles', description: 'The titles in one line', origin: { type: 'data', id: 'titles' } }] });
    {
        const t = tools_('p16');
        const created = [DONE, FAILED];
        const heard = (names) => Object.fromEntries(names.map((n) => [n, [t.note]]));
        const read = { targets: heard([FETCHED, FETCH_FAILED]) };
        const READS = {
            multiple: ['b997a84053021010cbc2ddeeff7b1228', 'COMPOSITE', { table: ITEMS, encodedQuery: '', returnFields: 'number,title,state,points', limit: '5', orderBy: 'number', sortType: 'asc' }],
            collection: ['21f155c65310101024e5ddeeff7b1210', 'GRAPHQL', { table: ITEMS, encodedQuery: '', returnFields: 'number,title', limit: '5' }],
            single: ['9664d48053461010cbc2ddeeff7b128e', 'COMPOSITE', { table: ITEMS, recordId: data('multiple', 'results', '0', '_row_data', 'uniqueValue'), returnFields: 'number,title,state' }],
            count_items: ['546cccd25310101024e5ddeeff7b123b', 'GRAPHQL', { table: ITEMS, encodedQuery: '', groupBy: '', returnRowCount: true }],
            graphql: [itemsQuery, 'GRAPHQL', { condition: '' }],
            rest: [itemsRest, 'REST', {}],
            composite: [composite, 'COMPOSITE', { condition: '' }],
            now_time: ['5d46138853231010c495ddeeff7b121d', 'TRANSFORM', {}],
            dates: ['8c0463224334211089418f2c8ab8f27b', 'TRANSFORM', { startDateTime: '2026-01-05 09:00:00', endDateTime: '2026-01-05 10:00:00', timeZone: 'UTC', isConvertToScheduleDateTime: false }],
            app_scope: ['d0106f40431211108b2b53c5abb8f2e5', 'TRANSFORM', {}],
            settings: ['268e647553121010c495ddeeff7b1250', 'COMPOSITE', { properties: 'glide.ui.date_format' }],
            me: ['84ac0df353211010cbc2ddeeff7b12a6', 'COMPOSITE', { userSysId: session('user', 'sys_id') }],
            my_settings: ['83114bc453231010c495ddeeff7b12d9', 'COMPOSITE', { preferences: 'rowcount', includeRoles: false }],
            choices: ['8e8b6d6353211010cbc2ddeeff7b12cc', 'COMPOSITE', { table: ITEMS, element: 'state', dependentValue: '' }],
            watcher: ['bba46ec077223010f5025df90f5a9920', 'CLIENT_STATE', { table: ITEMS, filterConditions: 'titleISNOTEMPTY', subscribe: true }],
            browser: ['50bb4265532010105a20ddeeff7b121c', 'CLIENT_STATE', {}],
            shell: ['7fc30640532110105a20ddeeff7b1276', 'CLIENT_STATE', {}],
        };
        const change = { eager: false, targets: Object.fromEntries(created.map((n) => [n, [t.note, ...['multiple', 'graphql', 'composite', 'rest', 'count_items', 'collection']
            .map((r) => call(r, READS[r][0], 'REFRESH'))]])) };
        const watch = { targets: { 'sn_record_watcher.RECORD_WATCHER#MESSAGE_RECEIVED': [t.note] } };
        const CHANGES = {
            create: ['beda4252770300108d070d74c810618f', 'GRAPHQL', { table: ITEMS, templateFields: 'title=Made by the page^state=draft^points=10', useSetDisplayValue: false }],
            update_many: ['43f97dd2770300108d070d74c81061c2', 'GRAPHQL', { table: ITEMS, query: 'state=draft', templateFields: 'state=ready^points=20' }],
            delete_many: ['f97b8252770300108d070d74c81061a9', 'GRAPHQL', { table: ITEMS, query: 'title=Made by the page' }],
        };
        const kinds = Object.entries(READS);
        const change_ = (name) => call(name, CHANGES[name][0], 'EXECUTE', lit(CHANGES[name][2]));
        page({ key: 'p16', route: 'p16-data', title: 'P16 Data parts',
            note: 'Press "Make a row" twice, "Set all to ready", "Delete the rows", and wait for the counts after each press. Then press "Read the data".',
            states: { game: game('P16', ['make CLICKED', 'set_ready CLICKED', 'delete CLICKED'], [...Object.keys(READS), ...Object.keys(CHANGES)]) },
            data: [...kinds.map(([name, [broker_, type, inputs]]) => resource(name, broker_, type, inputs, name === 'watcher' ? watch : type === 'CLIENT_STATE' ? {} : read)),
                ...Object.entries(CHANGES).map(([name, [broker_, type, inputs]]) => resource(name, broker_, type, inputs, change))],
            body: [row('controls', [t.press('make', 'Make a row', [change_('create')], 'primary'), t.press('set_ready', 'Set all to ready', [change_('update_many')]),
                t.press('delete', 'Delete the rows', [change_('delete_many')]), t.press('read', 'Read the data'), t.reset()]),
            ...kinds.map(([name]) => text(`show_${name}`, concat(words(`${name.replace(/_/g, ' ')}: `), shown(data(name), 300)))), report()] });
        formPage({ page, tools_, game, add, id });
    }

    // ======== P22: the parts, one page for each group ========
    const groups = partPages({ page, tools_, game });

    // ======== the first page ========
    const PAGES = [['p4-keys-2', 'P4 Key pad again'], ['p7-saves', 'P7 Two saves at once'], ['p8-server', 'P8 Server code in a broker'], ['p10-windows', 'P10 Windows'],
        ['p11-sub-pages', 'P11 Sub-pages'], ['p12-collections', 'P12 Page collections and tabs'], ['p13-layout', 'P13 Layout parts'], ['p16-data', 'P16 Data parts'],
        ['p16-forms', 'P16 Forms, lists and a chart'], ['p17-controller', 'P17 Controller and preset'], ...groups];
    page({ key: INDEX.key, route: INDEX.route, title: INDEX.title, note: 'Open each page and follow its first line. Each page writes its results as JSON at the end.', quiet: true,
        states: { ready: true }, body: [box('links', PAGES.map(([route, label]) => button(`go_${route.replace(/-/g, '_')}`, label, [go(route)])),
            { layout: { 'flex-direction': 'column', 'align-items': 'flex-start', gap: '8px' } })] });
    return { pages: PAGES.length };
}

// ======== P16, second page: form, second form, record list, list menu, chart ========
function formPage({ page, tools_, game, add, id }) {
    const t = tools_('p16f');
    const { form, list: listBundle } = JSON.parse(readFileSync(new URL('bundles.json', import.meta.url), 'utf8'));
    // The bundles as UI Builder writes them, with their controllers under our names.
    const renamed = (value, names) => JSON.parse(JSON.stringify(value), (key, v) => (typeof v === 'string' && names[v] && key !== 'originalElementId' ? names[v] : v));
    const formData = renamed(form.data, { record: 'form_ctrl' });
    const listData = renamed(listBundle.data, { list_controller: 'list_ctrl' });
    const newest = data('newest', 'results', '0', '_row_data', 'uniqueValue');
    formData[0].inputValues = { ...formData[0].inputValues, inputTable: lit(ITEMS), inputSysId: newest };
    listData[0].inputValues = { ...listData[0].inputValues, table: lit(ITEMS), columns: lit('number,title,state,points'), filter: lit(''), fixedFilter: lit(''),
        listTitle: words('Probe items') };
    const menu = add('sys_ux_list_menu_config', 'p16f_menu', { name: 'Ops Floor Probe lists', description: 'Two lists for probe P16', active: true });
    const category = add('sys_ux_list_category', 'p16f_menu_items', { configuration: menu, title: 'Items', description: 'Items', order: 100, active: true });
    [['all', 'All items', ''], ['ready', 'Ready items', 'state=ready']].forEach(([key, name, condition], i) => add('sys_ux_list', `p16f_menu_${key}`, {
        title: name, table: ITEMS, columns: 'number,title,state,points', condition, configuration: menu, category, order: (i + 1) * 100, active: true }));
    listData[0].inputValues.listMenuConfigurationId = lit(menu);
    page({ key: 'p16f', route: 'p16-forms', title: 'P16 Forms, lists and a chart',
        note: 'Make a row on the P16 Data parts page first. Then change a title in the first form and leave the field, press a row in the list, and press an entry of the list menu.',
        states: { game: game('P16 forms', ['plain_list ROW_CLICKED'], ['newest', 'form_ctrl', 'list_ctrl', 'second_form']) },
        bundles: [{ ...form.bundle, instanceId: '_1' }, { ...listBundle.bundle, instanceId: '_2' }],
        data: [resource('newest', 'b997a84053021010cbc2ddeeff7b1228', 'COMPOSITE', { table: ITEMS, encodedQuery: '', returnFields: 'number,title', limit: '1', orderBy: 'number', sortType: 'desc' }),
            ...formData, ...listData,
            resource('second_form', 'dc6e87a5232200100e4bc50947bf654b', 'CLIENT_STATE', { table: ITEMS, sysId: newest, formParams: '{}', actionConfigId: '', headerConfigId: '',
                ribbonConfigId: '', viewRuleConfigId: '', highlightedValueConfigId: '', view: '', forcedViewName: '', query: '', showActivityStreamInDetails: false, detailsContext: null })],
        body: [row('controls', [t.press('read', 'Read the data', [], 'primary'), t.reset()]),
            text('show_form', concat(words('Form controller: '), shown(data('form_ctrl'), 300))), text('show_second', concat(words('Second form: '), shown(data('second_form'), 300))),
            title('head_1', 'Form bundle'),
            box('form_box', renamed(form.nodes, { record: 'form_ctrl' }).filter((n) => ['form_default', 'domain_form_layout'].includes(n.elementId)), { css: { 'min-height': '200px' } }),
            title('head_2', 'Second form, display only'),
            node('second_view', 'Display only form', { table: lit(ITEMS), sysId: newest, view: lit(''), workspaceConfigId: lit(''), displayMode: lit('read-only') }),
            title('head_3', 'List component'),
            node('plain_list', 'List', { table: lit(ITEMS), columns: lit('number,title,state,points'), query: lit(''), fixedQuery: lit(''), listTitle: words('Items, plain list'),
                hideHeader: lit(false), view: lit(''), selectedListId: lit(''), menuSelection: lit(null),
                actionConfigId: lit(''), highlightedValueConfigId: lit('') }, { eventMappings: t.heard('plain_list', ['ROW_CLICKED', 'DATA_FETCH_SUCCEEDED', 'DATA_FETCH_FAILED']
                .map((n) => `sn_record_list_con.NOW_RECORD_LIST_CONNECTED#${n}`)) }),
            title('head_4', 'List menu and Record list bundle'),
            box('list_box', [node('list_menu', '9c14401e25035251d5ea66326d73bdfb', {}, { preset: { controllerElementId: 'list_ctrl', disabledEventTargetIds: [], id: '259c0fea9323ce154fa0d7f25995808e' } }),
                ...renamed(listBundle.nodes, { list_controller: 'list_ctrl' }).filter((n) => n.elementId === 'list_bundle')],
            { type: 'grid', layout: { display: 'grid', 'grid-template-columns': '240px minmax(0, 1fr)', gap: '12px' } }),
            title('head_5', 'Chart'), box('charts', [node('chart_bar', 'Vertical bar', chartOf('Items by state'))], { css: { height: '320px' } }),
            report()],
        overlays: [...renamed(form.nodes, { record: 'form_ctrl' }).filter((n) => ['modalcontainerviewport', 'reference_info_popover'].includes(n.elementId)),
            ...renamed(listBundle.nodes, { list_controller: 'list_ctrl' }).filter((n) => n.elementId === 'list_viewport_modal')],
    });
}
