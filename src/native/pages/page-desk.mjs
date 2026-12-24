// Shift desk: the page for leads. Plans by state, the filter of all shifts, the newest rows, the numbers of the rules,
// and the way into UI Builder.
import { readFileSync } from 'node:fs';
import * as rules from '../../client/game/engine/config.js';
import {
    SCOPE, SCREEN, box, button, call, collection, concat, data, equal, id, ids, inside, item, lit, map, node, on, page, payload, repeat, run,
    send, session, setState, source, spare, state, words,
} from '../kit.mjs';
import { FRAME, column, heading, line, navigation, not, paragraph, relay, relayed, resource, type, when } from '../shift-page.js';
import { WIDGET_CLICKED, dashboardPart } from './dashboard.mjs';

const NAME = 'Ops Floor Shift desk';
const OWNER = 'F_leads_and_charts';
const PLANS = `${SCOPE}_plan`;
const SCORES = `${SCOPE}_score`;
const ME = 'DYNAMIC90d1921e5f510100a9ad2572f2b477fe'; // the filter "is (dynamic) Me"
const json = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

// ---- the scripts ----

const TEXTS = {
    desk_ask: ['Delete your one draft? It cannot be brought back.', 'Delete your {0} drafts? They cannot be brought back.', 'Delete drafts',
        'Retire the one played plan? A retired plan stays retired.', 'Retire the {0} played plans? A retired plan stays retired.', 'Retire plans',
        'Retire the plan {0}? A retired plan stays retired.', 'Retire plan'],
    desk_result: ['The page could not check the result. Look at the board.', 'Deleted: {0}. Not deleted: {1}.', 'Retired: {0}. Not retired: {1}.',
        'Deleted: {0}.', 'Retired: {0}.'],
    desk_saved: ['The plan is saved.'],
};
const SCRIPTS = {
    desk_filter: 'desk_filter, on Ops Floor Shift desk',
    ...Object.fromEntries(['desk_ready', 'desk_roles', 'desk_board', 'desk_open', 'desk_pick', 'desk_ask', 'desk_do', 'desk_written', 'desk_result',
        'desk_saved', 'desk_feed', 'desk_last'].map((name, i) => [name, spare(OWNER, 15 + i)])),
};
const CHART_OPEN = spare(OWNER, 27); // the same script as on Ops review
const script = (name) => run(SCRIPTS[name]);

// ---- the data ----

const READ = 'sn_uxf.DATA_FETCH_SUCCEEDED';
const UNREAD = 'sn_uxf.DATA_FETCH_FAILED';
const DONE = 'sn_uxf.DATA_OP_SUCCEEDED';
const FAILED = 'sn_uxf.DATA_OP_FAILED';
const LOOK_UP = 'b997a84053021010cbc2ddeeff7b1228';
const MOST = 50; // the board shows this many plans of a state, and a write takes no more
const plans = (elementId, query, target, fields = 'number,name,mode,pace,owner') => resource(elementId, LOOK_UP, 'COMPOSITE', {
    table: lit(PLANS), encodedQuery: query, returnFields: lit(fields), orderBy: lit('sys_created_on'), sortType: lit('desc'), limit: lit(String(MOST)),
    offset: lit(null), queryCategory: lit(''), returnFieldMetadata: lit(false),
}, { eager: true, targets: { [READ]: [script(target)], ...(target === 'desk_result' ? { [UNREAD]: [script(target)] } : {}) } });
const STATES = [['draft', 'Draft'], ['ready', 'Ready'], ['played', 'Played'], ['retired', 'Retired']];

/** Several tables in one list, newest first. The keys of an entry are those of the broker. */
const feedSource = (table, name, fields) => ({ table, query: '', sort_field: 'sys_created_on', sys_id: name, fields });
const NOTICE = ['sn_uxf_page.NOW_UXF_PAGE#ADD_NOTIFICATIONS', '49fe7d575f983bb3f8eea3fa8d40694c'];

// The Form bundle, as UI Builder writes it. The form is a part of this page, so it does not touch the title of the tab.
const form = json('../scripts/page-desk/form-bundle.json');
const FORM = form.data[0].definition.id;
const [formController, ...formMore] = JSON.parse(JSON.stringify(form.data), (key, v) => (v === 'record' && key !== 'originalElementId' ? 'plan_form' : v));
const formNodes = JSON.parse(JSON.stringify(form.nodes), (key, v) => (v === 'record' && key !== 'originalElementId' ? 'plan_form' : v));
const formNode = (...names) => formNodes.filter((n) => names.includes(n.elementId));
formController.inputValues = { ...formController.inputValues, inputTable: lit(PLANS), inputSysId: state('picked', 'id'), isMappedToAppShell: lit(false) };
formController.eventMappings = [...formController.eventMappings,
    on('plan_form', 'sn_now_record_form.CTRL_RECORD#ADD_NOTIFICATION_REQUESTED', send(...NOTICE, map({ items: payload('items') }))),
    on('plan_form', 'sn_now_record_form.CTRL_RECORD#FORM_SUBMIT_COMPLETED', script('desk_saved'))];

const resources = [
    ...STATES.map(([name]) => plans(`${name}_plans`, lit(`state=${name}`), 'desk_board')),
    plans('my_drafts', lit(`state=draft^owner${ME}`), 'desk_board'),
    // What a write left alone. It waits with a filter that finds nothing.
    plans('plans_left', state('left_query'), 'desk_result', 'number'),
    resource('retire_plans', '43f97dd2770300108d070d74c81061c2', 'GRAPHQL', { table: lit(PLANS), query: lit('sys_id=none'), templateFields: lit('state=retired') },
        { targets: { [DONE]: [script('desk_written')], [FAILED]: [script('desk_written')] } }),
    resource('delete_plans', 'f97b8252770300108d070d74c81061a9', 'GRAPHQL', { table: lit(PLANS), query: lit('sys_id=none') },
        { targets: { [DONE]: [script('desk_written')], [FAILED]: [script('desk_written')] } }),
    formController, ...formMore,
    resource('feed', '9d736b7b776031104b5497228a1061e8', 'GRAPHQL', {
        dataSources: lit([feedSource(PLANS, 'plans', 'number,name,state,sys_created_on'), feedSource(SCORES, 'shifts', 'number,mode,pace,score,sys_created_on')]),
        sort_order: lit('descend'), pageCursor: lit(''), pageSize: lit(20), pageNumber: lit(0),
    }, { eager: true, targets: { [READ]: [script('desk_feed')] } }),
    resource('last_shifts', '21f155c65310101024e5ddeeff7b1210', 'GRAPHQL', { table: lit(SCORES), encodedQuery: lit(''),
        returnFields: lit('number,player,mode,pace,score,sys_created_on'), orderBy: lit('sys_created_on'), sortType: lit('desc'), limit: lit('10'),
        offset: lit(null), queryCategory: lit(''), returnRowCount: lit(true), returnTableMetadata: lit(false), returnFieldMetadata: lit(false),
    }, { eager: true, targets: { [READ]: [script('desk_last')] } }),
    // The broker of the application picker runs only for an admin, so UI Builder administrators without admin do not see this part.
    resource('builder_check', '585971d1ff5032100856ffffffffff7f', 'TRANSFORM', { roleNames: lit('admin') },
        { eager: true, targets: { [READ]: [script('desk_roles')] } }),
    resource('app_picker', 'd0106f40431211108b2b53c5abb8f2e5', 'TRANSFORM', {}),
];

// ---- windows and ways out ----

const go = navigation(NAME);
const windows = relay(NAME, {
    name: 'MODAL_SELECTED', apiName: 'sn_canvas_core.MODAL_SELECTED', sysId: '882eed4091382d3a41f1bb3f382ae089', label: 'Open or close modal dialog',
    keys: { bare: 'boolean', displayOptions: 'json', headerLabel: 'string', modalId: 'string', preserveState: 'boolean', showModal: 'boolean',
        viewportElementId: 'string', viewportFields: 'json', viewportParams: 'json', viewportRoute: 'string' },
}, 'MODAL_SELECTED_RELAY, on Ops Floor Shift desk');
const askWindow = (showModal) => windows.send({ modalId: "[component-id$='ask_window']", showModal, headerLabel: showModal ? 'Please check' : '', bare: false,
    preserveState: false });
const ask = (elementId, label, more) => button(elementId, label, { variant: 'secondary', ...more }, script('desk_ask'), askWindow(true));

const window_ = node('ask_window', 'Custom modal', { size: lit('sm'), defer: lit(true) }, inside([column('ask_content', [
    paragraph('ask_text', state('ask', 'text')),
    line('ask_buttons', [
        button('ask_no_button', 'Change nothing', { variant: 'primary' }, askWindow(false)),
        node('ask_yes_button', 'Button', { label: state('ask', 'label'), variant: lit('secondary'), disabled: not(equal(state('ask', 'step'), lit('asked'))) },
            { eventMappings: [on('ask_yes_button', 'sn_button.NOW_BUTTON#CLICKED', script('desk_do'), askWindow(false))] }),
    ]),
], { css: { padding: '16px' } })]));

// ---- parts ----

const INK = type(16);
const strong = type(16, 'font-weight: 700;');
const small = type(14);
const part = (elementId, children, more) => column(elementId, children, { css: FRAME, ...more });
/** A button whose words come from a row. */
const rowButton = (elementId, label, ...targets) => node(elementId, 'Button', { label, variant: lit('tertiary'), size: lit('sm') },
    { eventMappings: [on(elementId, 'sn_button.NOW_BUTTON#CLICKED', ...targets)] });

// The board is four columns of cards. The stock Kanban Board showed no lane in the browser test, so it is not used. A press opens a plan under the board, and Retire asks first.
const spoken = (label) => map({ button: map({ 'aria-label': concat(words(label), lit(': '), item('name')) }) });
const count = (name) => state('board', name, 'count');
const lane = ([name, label]) => column(`lane_${name}`, [
    line(`${name}_head`, [heading(`${name}_heading`, label, '3'), node(`${name}_count`, 'Badge', { value: count(name), status: lit('low'), variant: lit('primary') })]),
    paragraph(`${name}_none`, 'No plan here.', small, { isHidden: not(equal(count(name), lit(0))) }),
    repeat(`${name}_cards`, state('board', name, 'plans'), [part(`${name}_card`, [
        paragraph(`${name}_name`, item('name'), strong),
        paragraph(`${name}_about`, item('about'), small),
        line(`${name}_buttons`, [
            // The words on the button are the same on each card, so its spoken name says the plan.
            button(`${name}_show`, 'Show below', { variant: 'tertiary', props: { size: lit('sm'), configAria: spoken('Show below') } }, script('desk_pick')),
            ...(name === 'retired' ? [] : [ask(`${name}_retire`, 'Retire', { props: { size: lit('sm'), configAria: spoken('Retire') } })]),
        ]),
    ], { gap: '4px' })], { layout: { 'flex-direction': 'column', gap: '8px' } }),
], { css: { flex: '1 1 240px', 'min-width': '0' }, gap: '8px', props: { ariaRegionName: words(`${label} plans`) } });

const noPlan = equal(state('picked', 'id'), lit(null));
const planTab = [
    paragraph('board_note', `Each column shows the newest ${MOST} plans.`, small),
    line('board', STATES.map(lane), { align: 'stretch', css: { gap: '16px' } }),
    line('board_buttons', [
        ask('retire_all_button', 'Retire all played plans', { props: { disabled: equal(count('played'), lit(0)) } }),
        ask('delete_drafts_button', 'Delete my drafts', { props: { disabled: equal(count('mine'), lit(0)) } }),
    ]),
    paragraph('no_plan', 'Press "Show below" on a plan to see its form and its steps here.', INK, { isHidden: not(noPlan) }),
    column('picked_plan', [
        heading('picked_heading', state('picked', 'name'), '2'),
        line('picked_parts', [
            part('editor', [
                heading('editor_heading', 'Edit', '3'),
                paragraph('editor_note', 'You can change your own drafts. The plans of other players you can only retire.', small),
                box('form_box', formNode('form_default', 'domain_form_layout'), { css: { 'min-height': '240px' } }),
                line('editor_buttons', [button('save_button', 'Save', { variant: 'primary' }, call('plan_form', FORM, 'CTRL_RECORD#SAVE_FORM'))]),
            ], { css: { ...FRAME, flex: '1 1 440px', 'min-width': '0' } }),
            part('steps', [
                heading('steps_heading', 'Prepare a shift', '3'),
                paragraph('steps_note', 'The steps that the owner of the plan has done.', small),
                node('plan_playbook', 'Playbook', { parentTable: lit(PLANS), parentSysId: state('picked', 'id'),
                    playbookExperienceId: lit(id('sys_playbook_experience', 'Prepare a shift')), resolvedPlaybookContexts: lit(null), userSession: session('user'),
                    userId: lit(null), recordGeneratorQuery: lit(null), compactMode: lit(null), onlyShowSelectedPlaybook: lit(null), activityView: lit('stacked'),
                    daClientActionContract: lit(null), selectedPlaybookContextId: lit(''), selectedLaneContextId: lit(''), selectedActivityContextId: lit(''),
                    enableFullWidthCards: lit(false), hidePriorityIndicator: lit(false) }, { styles: { default: { 'min-height': '240px' } } }),
            ], { css: { ...FRAME, flex: '1 1 360px', 'min-width': '0' } }),
        ], { align: 'stretch', css: { gap: '16px' } }),
    ], { isHidden: noPlan }),
];

const ROW_CLICKED = 'sn_record_list_con.NOW_RECORD_LIST_CONNECTED#ROW_CLICKED';
const shiftTab = [
    paragraph('filter_note', 'Build a filter and press Run. The list below follows.', small),
    node('shift_filter', 'Condition Builder', { componentVersion: lit('1'), tableName: lit(SCORES), encodedQuery: state('desk_query'), hideActionBar: lit(false),
        hideLoadFilter: lit(true), hideSaveFilter: lit(true), hideRecordCount: lit(false), hideFilterOverview: lit(true), hideEditorDescription: lit(true),
        hideDotWalking: lit(false), hideSets: lit(false), hideRelatedListQueryConditions: lit(true), hideSortBy: lit(true), hideSortByDescription: lit(true),
        fieldInclusionList: lit([]), fieldExclusionList: lit([]), hideErrors: lit(false), showReferenceLookup: lit(true) },
    { eventMappings: [on('shift_filter', 'now-condition-buil.NOW_CONDITION_BUILDER#ENCODED_QUERY_SET', script('desk_filter'))] }),
    line('in_use', [button('clear_filter_button', 'Clear the filter', { variant: 'tertiary' }, setState('desk_query', lit('')))],
        { isHidden: equal(state('desk_query'), lit('')) }),
    box('shift_list_box', [node('shift_list', 'List', { table: lit(SCORES), query: state('desk_query'), fixedQuery: lit(''), listTitle: words('All shifts'),
        columns: lit('number,player,mode,pace,score,end_reason,sys_created_on'), limit: lit(20), headingLevel: lit(2), hideHeader: lit(false), hideFilterPanel: lit(true), hideInlineEditing: lit(true),
        hideRowSelector: lit(true), hidePersonalization: lit(true), hideListSharing: lit(true), hideOptionToSaveAs: lit(true), wordWrap: lit(true), view: lit(''),
        selectedListId: lit(''), menuSelection: lit(null), actionConfigId: lit(''), highlightedValueConfigId: lit('') },
    { eventMappings: [on('shift_list', ROW_CLICKED, script('desk_open'))] })], { css: { 'min-height': '480px' } }),
];

/** One line for each row: its number opens the record. */
const rows = (name, title, none) => part(`${name}_part`, [
    heading(`${name}_heading`, title, '2'),
    paragraph(`${name}_none`, none, INK, { isHidden: not(equal(state(name, 'count'), lit(0))) }),
    repeat(`${name}_rows`, state(name, 'rows'), [line(`${name}_row`, [
        rowButton(`${name}_open`, item('number'), script('desk_open')), paragraph(`${name}_text`, item('text'), INK), paragraph(`${name}_when`, item('when'), small),
    ])], { layout: { 'flex-direction': 'column', gap: '4px' } }),
], { css: { ...FRAME, flex: '1 1 400px', 'min-width': '0' } });
const newTab = [
    line('news', [rows('feed', 'Newest plans and shifts', 'Nothing to show. If there are shifts beside this, the feed did not load.'),
        rows('last', 'Last ten shifts', 'Nobody has played yet.')], { align: 'stretch', css: { gap: '16px' } }),
    heading('chart_heading', 'All play', '2'),
    // A chart needs a fixed height around it.
    box('chart_box', [dashboardPart('desk_dashboard', lit(id('par_dashboard_tab', 'All play')), {
        eventMappings: [on('desk_dashboard', WIDGET_CLICKED, run(CHART_OPEN))], styles: { default: { height: '100%' } } })], { css: { height: '640px' } }),
];

const NUMBERS = ['ENGINE_VERSION', 'PACE_FACTOR', 'RUNBOOK', 'LIVE'];
const rulesText = ['// The numbers of the game, in milliseconds and points. To change them, the app needs a new version.',
    ...NUMBERS.map((name) => `const ${name} = ${JSON.stringify(rules[name], null, 4)};`)].join('\n\n');
const { version } = json('../../../package.json');
const ruleTab = [
    paragraph('version', `Ops Floor ${version}, rules ${rules.ENGINE_VERSION}. The numbers below are read only.`, INK),
    // The editor has no height of its own.
    box('code_box', [node('rule_numbers', 'Now Code Editor', { language: lit('javascript'), content: lit(rulesText), readOnly: lit(true), scope: lit(SCOPE),
        disableDebugging: lit(true), disableMinimap: lit(true), hideToolbar: lit(false), hideGutter: lit(false) }, { styles: { default: { height: '100%' } } })], { css: { height: '560px' } }),
];

const TABS = [['plans', 'Plans', planTab], ['shifts', 'All shifts', shiftTab], ['newest', 'Newest', newTab], ['numbers', 'Numbers of the rules', ruleTab]];
const tabs = node('desk_tabs', 'Tabs', { items: lit([]), ariaLabel: words('Shift desk') }, {
    items: TABS.map(([key, label], i) => ({ icon: '', id: key, label: words(label), order: (i + 1) * 100, type: 'local' })),
    overrides: { composition: TABS.map(([key, , children]) => column(key, children, { slot: key, css: { padding: '16px 0' }, gap: '16px' })), layout: null },
});

// ---- under the floor ----

const BUILDER = '/now/builder/ui';
const GAME = ids.installed.registry;
const link = (elementId, label, href) => node(elementId, 'Text link', { label: words(label), href: lit(href), opensWindow: lit(true), underlined: lit(true),
    iconEnd: lit('open-link-right-outline'), configAria: lit({ 'aria-label': `${label}, opens a new browser tab` }) });
const { scopeId } = json('../../../now.config.json');
const underTheFloor = part('under_the_floor', [
    heading('under_heading', 'Under the floor', '2'),
    paragraph('under_text', 'Every page of this game is made in UI Builder. Look at how it works.', INK),
    paragraph('picker_text', when(equal(data('app_picker', 'output', 'applicationId'), lit(scopeId)), words('Your application picker is on Ops Floor, so UI Builder lets you edit.'),
        words('Your application picker is not on Ops Floor, so UI Builder shows the pages read only.')), small),
    line('under_links', [
        link('builder_link', 'Open this page in UI Builder', `${BUILDER}/edit/experience/${GAME}/${id('sys_ux_app_route', 'shift-desk')}/${id('sys_ux_screen', NAME)}`),
        link('pages_link', 'See all pages of the game', `${BUILDER}/experience/${GAME}`),
        link('settings_link', 'Game settings in UI Builder', `${BUILDER}/experience-settings/${GAME}`),
        button('theme_button', 'Theme check', { variant: 'tertiary' }, go.send({ route: 'theme-check' })),
    ], { css: { gap: '16px' } }),
], { isHidden: not(state('is_builder')) });

// ---- the page ----

const links = relayed([go, windows]);
const none = { plans: [], count: 0 };
const rowsNow = { rows: [], count: 0 };
export const records = [
    ...collection(NAME, [{ key: 'shift-desk' }]),
    ...go.rows, ...windows.rows,
    ...page(NAME, {
        collection: NAME, props: [SCREEN], resources,
        body: [column('desk_root', [heading('desk_heading', 'Shift desk', '1'), tabs, underTheFloor], { gap: '16px', css: { padding: '16px' },
            props: { ariaRegionName: words('Shift desk') } })],
        overlays: [window_, ...formNode('modalcontainerviewport', 'reference_info_popover')],
        first: {
            desk_query: '', board: { draft: none, ready: none, played: none, retired: none, mine: none }, picked: { id: null, name: '' },
            ask: { step: 'none', kind: '', ids: [], text: '', label: '' }, left_query: 'sys_id=none', feed: rowsNow, last: rowsNow, is_builder: false,
        },
        events: { MACROPONENT_READY: [script('desk_ready')] },
        dispatched: links.dispatched,
        scripts: [
            ...Object.entries(SCRIPTS).map(([label, name]) => ({ name, label, code: source(`scripts/page-desk/${label}.js`),
                texts: (TEXTS[label] ?? []).map((message) => ({ message, comment: '' })) })),
            { name: CHART_OPEN, label: 'desk_chart_open', code: source('scripts/dashboard/review_open.js') },
        ],
        page: { disable_auto_reflow: true, bundles: [{ ...form.bundle, instanceId: '_1' }] },
        screen: { ...links.screen, order: 1000 },
    }),
];
