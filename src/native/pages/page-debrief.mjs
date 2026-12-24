// Debrief: pick a shift and read it, or put two shifts side by side. And the Logbook: all lists of the game.
// Both use the List menu and the Record list bundle of the platform on one List controller.
import { SCREEN, SCOPE, button, call, collection, concat, data, equal, id, input, item, lit, node, on, page, prop, run, say, setState, source, state, words } from '../kit.mjs';
import { FETCHED, SCORE, extra, form, lessonController, lessonNodes, recordList, scores } from '../records.js';
import { FRAME, column, either, formula, heading, line, not, paragraph, type, when } from '../shift-page.js';

const DEBRIEF = 'Ops Floor Debrief';
const LOGBOOK = 'Ops Floor Logbook';
const PICK = 'debrief_pick, on Ops Floor Debrief';
const COMPARE = 'debrief_compare, on Ops Floor Debrief';
const OPEN = extra('script logbook compare');
const ASKED = 'OPSFLOOR_LIST#COMPARE_REQUESTED';
const UNREAD = 'sn_uxf.DATA_FETCH_FAILED';
const MY_SHIFTS = id('sys_ux_list', 'My shifts');

// ---- Debrief: the facts that can stand side by side ----

const FACTS = {
    score: 'Score', end_reason: 'How it ended', mode: 'Mode', pace: 'Pace', best_length: 'Longest runbook', changes_closed: 'Changes closed', changes_failed: 'Changes failed',
    lost_by_adding: 'Points lost by adding steps', backouts_saved: 'Points saved by backing out', hours_finished: 'Hours finished', budget_left: 'Budget left',
    tickets_closed: 'Tickets closed', tickets_lapsed: 'Tickets lapsed', holds_pressed: 'Holds pressed', problems_fixed: 'Problems fixed',
    problems_escalated: 'Problems that became major', best_streak: 'Best streak', worst_service: 'Worst service',
};
const FIRST = ['score', 'end_reason', 'mode', 'pace', 'changes_closed', 'tickets_closed'];
const factNames = { facts: Object.fromEntries(Object.entries(FACTS).map(([name, label]) => [name, { label }])) };

// ---- Debrief: data ----

/** The shift in the form: the one that the player pressed, or else the newest one. */
const NEWEST = data('newest_score', 'results', '0', '_row_data', 'uniqueValue');
const SHOWN = when(state('shown'), state('shown'), NEWEST);
const nothing = either(equal(SHOWN, lit(null)), not(SHOWN));
const shown = (name, key = 'displayValue') => data('picked_score', 'results', '0', name, key);
const best = (...address) => data('my_best', 'results', '0', ...address);
const NONE = lit('sys_id=-1');
const lookUps = [
    scores('newest_score', lit('playerDYNAMIC90d1921e5f510100a9ad2572f2b477fe'), 'number', { orderBy: 'sys_created_on' }),
    scores('picked_score', when(nothing, NONE, concat(lit('sys_id='), SHOWN)), 'number,player,mode,pace,score,end_reason,sys_created_on,engine_version'),
    // The best shift of the same season: the two seasons count points in their own way.
    scores('my_best', when(shown('mode', 'value'), concat(lit('playerDYNAMIC90d1921e5f510100a9ad2572f2b477fe^mode='), shown('mode', 'value'), lit('^pace='), shown('pace', 'value'),
        lit('^engine_version='), shown('engine_version', 'value'), lit('^sys_id!='), SHOWN), NONE), 'number,score'),
    // Our own GraphQL broker reads both shifts in one call. The look-up under it steps in when the broker gives no two rows.
    { definition: { id: id('sys_ux_data_broker_graphql', 'compare_shifts'), type: 'GRAPHQL' }, elementId: 'compare_shifts', elementLabel: 'compare_shifts',
        eventMappings: [FETCHED, UNREAD].map((event) => on('compare_shifts', event, run(COMPARE))), inputValues: { queryConditions: state('pair_query') }, readEvaluationMode: 'EAGER' },
    { ...scores('compare_rows', state('pair_query'), ['number', 'player', 'plan', ...Object.keys(FACTS)].join(','), { limit: '2', targets: [run(COMPARE)] }), readEvaluationMode: 'EXPLICIT' },
];

const sheet = form('sheet_form', when(nothing, lit(''), lit(SCORE)), when(nothing, lit(''), SHOWN));
const list = recordList('debrief_list_ctrl', {
    listName: 'debrief_list',
    inputs: { listId: lit(MY_SHIFTS), recordCountLimit: lit(50), onlyEnableSelectionWhenRequiredByActions: lit(false), showListCreation: lit(false) },
    onPicked: [run(PICK)], onRow: [run(PICK)],
});

// ---- Debrief: the small window that floats ----

const FLOATING = '7cac5d4077343110c9d933c1fa5a99a6'; // the controller of the Modeless dialog bundle
const link = (elementType, originalElementId) => ({ bundleInstanceId: '_3', elementType, originalElementId });
const floating = (operation, value) => call('floating_ctrl', FLOATING, `UXF#${operation}`, lit({ instanceId: 'lesson_window', ...value }));
const floatingPreset = (key) => ({ controllerElementId: 'floating_ctrl', disabledEventTargetIds: [], id: key });
const lessonWindow = {
    definition: { id: 'REPEATER', type: 'REPEATER' }, elementId: 'floating_windows', elementLabel: 'Floating windows', eventMappings: [], isHidden: lit(null), propertyValues: {},
    slot: null, styles: null, scratchPad: { uib: { type: 'modeless' } }, preset: floatingPreset('a571a832434d711025f01220bfb8f2f9'),
    overrides: { composition: [{
        definition: { id: 'CONDITIONAL', type: 'CONDITIONAL' }, elementId: 'floating_choice', elementLabel: 'Floating choice', eventMappings: [], isHidden: lit(null), preset: null,
        propertyValues: {}, slot: null, styles: null, overrides: null,
        conditionals: [{ condition: equal(item('compositionId'), lit('floating_lesson')), item: {
            ...node('floating_lesson', 'Modeless Dialog', { width: lit(380), height: lit(420), position: lit('bottom-right') }),
            bundleLink: link('root', 'modeless_dialog_default'), preset: floatingPreset('31fdb4e14399311025f01220bfb8f2e6'),
            overrides: { composition: [{ ...column('floating_body', lessonNodes('floating'), { css: { padding: '16px', height: '100%', overflow: 'auto' } }), slot: 'content',
                bundleLink: link('member', 'container') }] },
        } }],
    }] },
};

// ---- Debrief: the page ----

const pickedCount = formula('LEN', state('picked'));
const isPair = equal(pickedCount, lit(2));

const details = column('sheet_panel', [
    { ...node('sheet_empty', 'Empty state', { heading: lit({ label: 'No shift to read yet' }), content: words('Play a shift, or press a shift in the list.'), illustration: lit('no-data'),
        alignment: lit('vertical-centered') }), isHidden: not(nothing) },
    column('sheet_body', [
        node('sheet_player', 'Contact card', {
            avatarSrc: lit(''), headingName: shown('player'), headingLevel: lit(2), headingVariant: lit('header-secondary'), headingBadges: lit([]), subHeadingBadges: lit([]),
            subHeadingTitles: { type: 'LIST_CONTAINER', container: [{ type: 'MAP_CONTAINER', container: { label: shown('number') } }] },
            content: { type: 'LIST_CONTAINER', container: [['Score', shown('score')], ['Mode', shown('mode')], ['Pace', shown('pace')], ['How it ended', shown('end_reason')]]
                .map(([label, value]) => ({ type: 'MAP_CONTAINER', container: { label: words(label), value } })) },
            hideBorder: lit(true), ariaLabel: words('The player of this shift'),
        }),
        column('sheet_lesson', lessonNodes('sheet_lesson'), { css: FRAME }),
        line('sheet_actions', [
            button('best_button', 'Compare with my best', { variant: 'primary', props: { disabled: not(best()) } },
                say(ASKED, { type: 'MAP_CONTAINER', container: { sys_ids: concat(SHOWN, lit(','), best('_row_data', 'uniqueValue')) } })),
            button('float_button', 'Lesson in a small window', { variant: 'secondary' }, floating('OPEN_DIALOG', { compositionId: 'floating_lesson', category: 'ops_floor',
                dialogTitle: 'Lesson', hideOthers: false, minimizedTitle: 'Lesson', payload: {} })),
        ]),
        column('sheet_form_box', sheet.body, { css: { 'min-height': '320px' } }),
    ], { isHidden: nothing }),
], { css: { flex: '2 1 400px', 'min-width': '0' } });

const compareArea = column('compare_area', [
    line('compare_head', [
        heading('compare_title', 'Two shifts side by side', '2'),
        button('compare_close', 'Close the comparison', { variant: 'secondary' }, setState('comparing', lit(false))),
    ], { css: { 'justify-content': 'space-between' } }),
    { ...paragraph('compare_wait', state('compare_note')), isHidden: not(equal(formula('LEN', state('compared')), lit(0))) },
    { ...node('compare_table', 'Comparator', { mode: lit('diff'), comparisonData: state('compared') }), isHidden: equal(formula('LEN', state('compared')), lit(0)) },
    heading('facts_title', 'Facts to compare', '3'),
    node('facts_picker', 'List selector', { mode: lit('manual'), viewType: lit('twoPanels'), tableName: lit('facts'), itemsRoot: lit('facts'), items: lit(factNames),
        selectedItems: lit([FIRST.map((name) => ({ id: name, label: FACTS[name] }))]), availableLabel: words('More facts'), selectedLabel: words('Facts in the comparison'),
        search: lit('contains'), headersLevel: lit(4), hideResetWarning: lit(true) },
    { eventMappings: [on('facts_picker', 'sn_list-selector.SN_LIST_SELECTOR#SELECTED_ITEM_SET', run(COMPARE))], styles: { default: { height: '320px' } } }),
], { css: FRAME, isHidden: not(state('comparing')) });

const bar = line('pick_bar', [
    paragraph('pick_text', when(isPair, words('2 shifts picked.'), when(equal(pickedCount, lit(0)), words('Tick two shifts in the list to compare them.'),
        concat(formula('STRING', pickedCount), words(' picked. Tick two shifts to compare them.')))), type(16)),
    button('pick_button', 'Compare', { variant: 'primary', props: { disabled: not(isPair) } },
        say(ASKED, { type: 'MAP_CONTAINER', container: { sys_ids: concat(state('picked', '0'), lit(','), state('picked', '1')) } })),
], { css: { ...FRAME, position: 'sticky', bottom: '0', 'z-index': '1', 'background-color': 'rgb(var(--now-color_background--primary, 255, 255, 255))' }, isHidden: state('comparing') });

const MENU = { flex: '0 1 220px', 'min-width': '180px' };
const TABLE = { flex: '2 1 480px', 'min-width': '0', height: '640px' };

const debrief = [
    ...collection(DEBRIEF, [{ key: 'debrief', optional: ['sysId', 'other'] }]),
    ...page(DEBRIEF, {
        collection: DEBRIEF, props: [input('sysId'), input('other'), SCREEN],
        first: { shown: '', picked: [], pair: [], read_again: '', facts: FIRST, comparing: false, compared: [], compare_note: 'Reading the two shifts.', pair_query: 'sys_id=-1', fact_names: factNames, fact_table: 'facts' },
        resources: [...lookUps, list.resource, sheet.resource, lessonController(data('sheet_form', 'form', 'fields')),
            { bundleLinks: [link('controller', 'modeless_dialog_controller')], definition: { id: FLOATING, type: 'CONTROLLER' }, dependencies: {}, elementId: 'floating_ctrl',
                elementLabel: 'Floating windows', eventMappings: [], inputValues: {}, readEvaluationMode: 'EAGER' }],
        handled: [id('sys_ux_event', ASKED)],
        events: { MACROPONENT_READY: [run(PICK)], MACROPONENT_PROPERTY_CHANGED: [run(PICK)], [`${SCOPE}.${ASKED}`]: [run(PICK)] },
        body: [column('debrief_root', [
            heading('debrief_title', 'Debrief', '1'),
            paragraph('debrief_text', 'Press a shift to read it. Tick two shifts to compare them.'),
            compareArea,
            line('debrief_parts', [column('menu_box', [list.menu], { css: MENU }), column('list_box', [list.rows], { css: TABLE }), details], { align: 'stretch' }),
            bar,
        ], { css: { padding: '16px' }, props: { ariaRegionName: words('Debrief') } }), lessonWindow],
        overlays: [...sheet.overlays, list.overlay],
        scripts: [{ name: PICK, code: source('scripts/page-debrief/debrief_pick.js') }, { name: COMPARE, code: source('scripts/page-debrief/debrief_compare.js') }],
        page: { bundles: [sheet.bundle, list.bundle, { definitionId: '50436e784311311011d75aaa3ab8f296', instanceId: '_3', name: 'Modeless dialog 1', useByReference: false }] },
    }),
];

// ---- Logbook ----

const logbookList = recordList('logbook_list_ctrl', {
    inputs: { listId: when(prop('listId'), prop('listId'), lit(MY_SHIFTS)), tinyId: prop('tinyId'), onlyEnableSelectionWhenRequiredByActions: lit(true) },
});
const logbook = [
    ...collection(LOGBOOK, [{ key: 'list', optional: ['listId', 'tinyId'] }]),
    ...page(LOGBOOK, {
        collection: LOGBOOK, props: [input('listId'), input('tinyId'), SCREEN], resources: [logbookList.resource], handled: [id('sys_ux_event', ASKED)],
        events: { [`${SCOPE}.${ASKED}`]: [run(OPEN)] },
        body: [line('logbook_root', [
            column('menu_box', [heading('logbook_title', 'Logbook', '1'), logbookList.menu], { css: MENU }),
            column('list_box', [logbookList.rows], { css: { flex: '2 1 480px', 'min-width': '0', height: '100%' } }),
        ], { align: 'stretch', css: { padding: '16px', height: '100%', 'box-sizing': 'border-box' }, props: { ariaRegionName: words('Logbook') } })],
        overlays: [logbookList.overlay],
        scripts: [{ name: OPEN, label: 'logbook_compare', code: source('scripts/page-debrief/logbook_compare.js') }],
        page: { bundles: [logbookList.bundle] },
    }),
];

export const records = [...debrief, ...logbook];
