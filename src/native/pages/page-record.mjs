// The record page: a score sheet that nobody can change, and a shift plan that its owner can change.
// It is the page "Standard record page" of the platform, on the same Form controller and with the same presets. Taken
// out: Agent Assist, the email template and the two tabs that only task records need.
import { SCREEN, box, button, call, collection, compare, concat, data, equal, id, input, lit, node, on, page, payload, prop, repeat, row, run, source, spare, map, words } from '../kit.mjs';
import { PLAN, SCORE, extra, formConfig, lessonController, lessonNodes, missing, scores } from '../records.js';
import { areaFor } from '../player-parts.js';
import { either, not, paragraph, resource, when } from '../shift-page.js';
import { HELP } from './collections.mjs';

const FORM = '029f04e053610110ac9bddeeff7b1294'; // the Form controller
const CHECK_ROLES = '585971d1ff5032100856ffffffffff7f'; // "Check session user roles": everybody may run it, and an admin has every role
const RECORD = 'record';
const sheet = 'Ops Floor Score sheet';
const plan = 'Ops Floor Shift plan';

const preset = (presetId) => ({ preset: { controllerElementId: RECORD, disabledEventTargetIds: [], id: presetId } });
/** A preset with its own hide rule. A node with any isHidden, also an empty one, turns that rule off, so this one has none. */
const ruled = (presetId) => ({ ...preset(presetId), isHidden: undefined });
const css = (styles) => ({ styles: { default: styles } });
const record = (...address) => data(RECORD, ...address);
const field = (name) => record('form', 'fields', name, 'value');
const sent = (...keys) => map(Object.fromEntries(keys.map((key) => [key, payload(key)])));

// ---- the Form controller ----

const ctrl = (name) => `sn_now_record_form.CTRL_RECORD#${name}`;
const toShell = (apiName, sysId, value) => ({ broker: null, clientScript: null, conditional: equal(record('inputs', 'isMappedToAppShell'), lit(true)),
    declarativeAction: null, event: { apiName, sysId, payload: value }, operation: null, targetId: null, type: 'EVENT' });
const formController = {
    definition: { id: FORM, type: 'CONTROLLER' }, dependencies: {}, elementId: RECORD, elementLabel: 'Record', readEvaluationMode: 'EAGER',
    preset: { controllerElementId: null, disabledEventTargetIds: [], id: 'c22a5b134fb2351043475c11b1ce0ba8' },
    eventMappings: [
        on(RECORD, ctrl('POPOVER_OPEN_REQUESTED'), { ...toShell('sn_uxf.MACROPONENT_POPOVER_OPEN_REQUESTED', 'f8988b50c3602110ebed34897940dd57', map({
            popoverElementId: lit("[component-id$='reference_info_popover']"), popoverTargetElementId: payload('popoverTriggerElement', 'nowId'),
            popoverTriggerElement: payload('popoverTriggerElement') })), conditional: null }),
        on(RECORD, ctrl('SCREEN_STATUS_CHANGED'), toShell('sn_canvas_core.SCREEN_STATUS_CHANGED', 'f71f58643791ec0183da148626eb757d', sent('hasUpdate', 'icon',
            'isDirty', 'message', 'primaryItem', 'screenKey', 'screenParams', 'secondaryItems', 'status', 'title', 'tooltipPreview'))),
        on(RECORD, ctrl('FORM_LOADING_STATE_CHANGED'), toShell('sn_uxf_page.NOW_UXF_PAGE#SET_LOADING_STATE', '0404f68486f1baab1dc7ef2a27a3de50', sent('loading', 'label'))),
    ],
    inputValues: {
        activityLogs: prop('activityLogs'), detailsContext: prop('activityLogs'), fields: prop('fields'), inputExtraParams: prop('extraParams'), inputQuery: prop('query'),
        inputSysId: prop('sysId'), inputTable: prop('table'), isMappedToAppShell: lit(true), screen: prop('screen'), shouldSuppressGlobalEvents: lit(true),
        userPrefs: prop('userPrefs'), view: lit('ops_floor'), ...formConfig,
        // A new plan has its own short view. An empty name leaves the choice to the view rules.
        forcedViewName: when(equal(prop('sysId'), lit('-1')), lit('ops_floor_new'), prop('views')),
    },
};

// ---- tabs ----

/** Tabs that keep their content on the page. A tab: { id, label, order, icon, hide, type, content }. */
const tabs = (elementId, presetId, items, props, more) => ({
    ...node(elementId, 'Tabs', { fixedWidth: lit(false), dynamicTabData: lit(null), items: { type: 'LIST_CONTAINER', container: [] }, size: lit('md'),
        showInlinePadding: lit(true), viewportConfiguration: lit({ validation: { name: { required: true }, order: { required: false }, icon: { required: false } },
            enableDataDrivenTabs: true }), ...props }, { ...ruled(presetId), ...more }),
    items: items.map(({ id: key, label, order, icon = null, hide = lit(null), type = 'local' }) => ({ conditional: hide, icon, id: key, label: words(label), order, type })),
    overrides: { composition: items.map(({ id: key, content }) => ({ ...content, slot: key })) },
});
const pane = (elementId, children, { padding = 'var(--now-scalable-space--lg)', ...more } = {}) => box(elementId, children,
    { layout: { 'flex-direction': 'column', gap: '12px' }, css: { width: '100%', height: '100%', overflow: 'auto', padding, 'box-sizing': 'border-box' }, ...more });
const remember = (elementId, event, operation, value) => on(elementId, `now_resizable_pane.NOW_RESIZABLE_PANES#${event}`, call(RECORD, FORM, `SRP_UI_CTRL#${operation}`, map(value)));
const sizes = (elementId, name) => remember(elementId, 'PANE_SIZES#CHANGED', 'HANDLE_NOW_RESIZABLE_PANES#PANE_SIZES#CHANGED',
    { name: lit(name), dividerPosition: payload('dividerPosition'), interaction: payload('interaction') });

const formNode = (slot = null) => node('form', 'Form', { scrollableHost: lit(null), inRecordPageTab: lit(false), isSectionMenuHidden: lit(false), isSectionTitleHidden: lit(false),
    isRemovePaddingLeft: lit(false), disableCollapse: lit(false), isContextMenuHidden: lit(false), isFormOptionsHidden: lit(false), inUiBuilder: lit(true) },
{ slot, ...preset('187b98f917f400e17ab765dee8b4fb04'), ...css({ 'margin-top': 'var(--now-scalable-space--lg)', 'padding-inline-end': 'var(--now-scalable-space--lg)' }) });

/** The form on the left, the handover notes on the right. */
const planDetails = pane('details_tab', [
    node('details_resizable_panes', 'Resizable panes', {
        rightPaneConstraints: lit('{"minRatio": 20, "minPixels": 275}'), leftPaneConstraints: lit('{"minRatio": 20, "minPixels": 204}'),
        defaultDividerPosition: record('formDividerPosition'), disabled: lit(false), defaultDisplayedPane: record('formLayoutConfig', 'defaultDisplayedPane'),
        actionBar: record('formLayoutConfig', 'actionBar'),
        actionBarConfig: map({ leftIcon: lit('record-activity-details-outline'), middleIcon: lit('record-activity-stream-outline'), rightIcon: lit('record-activity-outline'),
            leftTooltip: words('Only the plan'), middleTooltip: words('The plan and its handover notes'), rightTooltip: words('Only the handover notes') }),
    }, {
        ...preset('3ddc688e42bc07eff5a0984d93e1cbb0'), ...css({ width: '100%', height: '100%' }),
        eventMappings: [
            remember('details_resizable_panes', 'PANE_DISPLAYED#CHANGED', 'SAVE_USER_PREFERENCES', { value: payload('displayedPane'), key: lit('details_pane') }),
            sizes('details_resizable_panes', 'form'),
        ],
        overrides: { composition: [
            formNode('left'),
            node('stackable_side_by_side_panel', 'Stackable Side By Side Panel', { initialMode: lit('stacked') }, {
                slot: 'right', ...preset('9fe92d17e05fdb497036d3cb62d277fa'),
                overrides: { composition: [
                    node('activity_stream_compose', 'Activity Stream Compose', { journalFieldSettings: lit(null), canPostMandatoryFields: lit(false),
                        allowJournalFieldSettingsOverrides: lit(true), useTabs: lit(true), title: words('Write a handover note') },
                    { slot: 'sbs-left-top', ...preset('2d14943d858c1db31f4aaeb0f8f6a938') }),
                    node('activity_stream', 'Activity Stream', { showTileAvatars: lit(false), showConversationFilter: lit(true), title: words('Handover notes'), showTileIcons: lit(true) },
                        { slot: 'sbs-right-bottom', ...preset('9cac0b2562f3b3bdd2039e0becc94f69') }),
                ] },
            }),
        ] },
    }),
], { padding: '0' });

const ROW = 'sn_record_list_con.NOW_RECORD_LIST_CONNECTED#ROW_CLICKED';
const OPEN_ROW = extra('script row');
/** A list of other shifts beside the open one. */
const shiftList = (elementId, title, query, columns, script) => box(`${elementId}_frame`, [
    node(elementId, 'List', { table: lit(SCORE), columns: lit(columns), query: lit('ORDERBYDESCsys_created_on'), fixedQuery: query, listTitle: words(title), hideHeader: lit(false),
        view: lit(''), selectedListId: lit(''), menuSelection: lit(null), actionConfigId: lit(''), highlightedValueConfigId: formConfig.highlightedValueConfigId, limit: lit(20),
        hideQuickEdit: lit(true), hideInlineEditing: lit(true) }, { eventMappings: [on(elementId, ROW, run(script))] }),
], { css: { height: '100%', 'min-height': '320px' } });

/** The change log of a plan. The table keeps an audit, so the platform fills this list. */
const history = pane('record_history_tab', [node('record_history_related_list', 'List - Related', { view: lit('Default'), limit: lit(null) }, preset('a93554759c571d193bbe0083f3e1dd8d'))],
    { padding: '0' });
/** The related lists of the form, such as the shifts from a plan. The controller gives one tab for each. */
const relatedLists = repeat('related_lists', undefined, [node('list_related', 'List - Related', {}, preset('4e106040332f87d1ac089faa2f01a491'))], preset('8bbec89bce311554517350ae545d6a9b'));
delete relatedLists.repeatWith;
const related = { id: 'related_lists_tab', label: 'Related list', order: 200, type: 'template', content: relatedLists };
const isNew = equal(prop('sysId'), lit('-1'));

// ---- the page ----

const readable = either(not(record('isValid')), not(record('acl', 'canRead')));
const STOCK_BOX = '9aeb8ba90de3e59686276ced85f01329';

const header = box('top_container', [
    box('header_title_row', [
        node('primary_field', 'Heading', {}, ruled('e61aa04af8f8f7b18abc73e3f61ab4e8')),
        node('record_tags', 'Record tags', {}, ruled('bb47e4096486f87229798213f0f2dd25')),
    ], { layout: { 'flex-direction': 'row', 'align-items': 'center', gap: '8px' }, css: { flex: '1 1 320px', 'min-width': '0' } }),
    box('top_right_container', [
        node('form_record_presence', 'Form record presence', {}, { isHidden: readable, ...preset('9b4d683a06ba0776ae4fb859635deaa9') }),
        node('ui_action_bar', 'Action bar', { daClientActionContract: lit(null), fixedButtonNumber: lit(0) }, { isHidden: readable, ...preset('2def2c8299bd8376a39d3adfdb576b66') }),
    ], { layout: { 'flex-direction': 'row', 'align-items': 'center', 'justify-content': 'flex-end', gap: '8px' } }),
    node('secondary_items', 'Display value block', { delimiter: lit(''), displayInline: lit(false), hideLabels: lit(false), layoutType: lit('dynamic'), maxLinesPerValue: lit(1),
        rowsBeforeToggleShown: lit(2), title: words('') }, {
        // With an empty list, this part says that it is not configured.
        isHidden: either(missing(RECORD, 'form', 'header', 'transformedSecondaryItems'), equal(record('form', 'header', 'transformedSecondaryItems', 'length'), lit(0))), ...preset('06f0936926a6997bd5b952e61fea9290'), ...css({ flex: '1 1 100%' }),
        eventMappings: [on('secondary_items', 'sn_now_record_side.NOW_DISPLAY_VALUE_BLOCK#LINK_CLICKED', call(RECORD, FORM, 'RECORD#NAV_ITEM_SELECTED', map({
            fields: map({ sysId: payload('item', 'data', 'sysId'), table: payload('item', 'data', 'table') }) })))],
    }),
], { ...ruled(STOCK_BOX), layout: { 'flex-direction': 'row', 'flex-wrap': 'wrap', gap: '12px' }, css: { padding: 'var(--now-scalable-space--lg)' } });

const popover = node('reference_info_popover', 'Custom popover', { positions: lit(null) }, {
    ...preset('79ebea45f4861cca5a2606fb0217d3a6'),
    overrides: { composition: [box('reference_info_content', [
        node('open_record_button', 'Button', {}, { ...preset('2c9b775ba59d59482acacfd67c793517'), ...css({ 'align-self': 'flex-end' }) }),
        node('display_only_record_form', 'Display only form', {}, { ...preset('d47e3591999fa213338037c11623e30f'), ...css({ 'min-height': '80px', 'min-width': '320px' }) }),
    ], { slot: 'content', css: { padding: '12px' } })] },
});
const dialogs = { ...node('modal_container_viewport', 'Viewport Modal', {}, preset('b76d5b8043432110379ea5dccbb8f297')),
    extensionPoints: [{ controllerElementId: RECORD, name: 'Record page modals', sysId: 'e38960c1c30301103581a5a1d840dd45' }] };
dialogs.definition.type = 'MACROPONENT_VIEWPORT';

const LAYOUT = '5832fd4d53c31010e6bcddeeff7b12db';
const layout = (children) => ({ default: { children: null, items: children.map((n) => ({ element_id: n.elementId, styles: n.elementId === 'resizable_panes' ? { 'min-width': '0', 'min-height': '0' } : {} })),
    root: null, rules: null, templateId: LAYOUT, type: 'grid',
    styles: { width: '100%', height: '100%', display: 'grid', 'grid-template-rows': 'max-content max-content max-content minmax(420px, 1fr) max-content', 'grid-template-columns': 'minmax(0, 1fr)' } },
version: '3.1.0' });

const PROPS = [SCREEN, input('activityLogs', { fieldType: 'json' }), input('extraParams'), input('fields'), input('table', { mandatory: true }), input('sysId', { mandatory: true }),
    input('query'), input('userPrefs', { fieldType: 'json' }), input('views'), input('selectedTab')];

function recordPage({ name, screen, main, side, onSide = [], ribbon = [], resources = [], scripts, play }) {
    const body = [
        header,
        box('ribbon_container', [
            // A row of cards has a fixed height of 209 px. Cards in columns are as high as their text.
            node('ribbon', 'Ribbon', { orientation: lit('vertical'), transparentBackground: lit(false) }, ruled('1ec6e4584e27cec152a3aa1458d32ad3')),
            ...ribbon,
        ], { ...ruled(STOCK_BOX), css: { width: '100%' } }),
        box('warning_messages_container', [
            node('security_constraints', 'Heading', {}, ruled('abde2a176dbec6a2c889b214adf6c1ba')),
            node('record_not_found', 'Heading', {}, ruled('abceeaa72dc8c1f3b48eb274e3f6cab4')),
        ], { ...ruled(STOCK_BOX), css: { width: '100%' } }),
        node('resizable_panes', 'Resizable panes', { rightPaneConstraints: record('sidebarPaneContraints'), defaultDividerPosition: record('sidebarDividerPosition'),
            disabled: record('sidebarDisabled'), leftPaneConstraints: lit('{"minRatio": 20, "minPixels": 320}') }, {
            ...ruled('e8db8b59f978c9e9329d1140af585dc7'), ...css({ width: '100%' }), eventMappings: [sizes('resizable_panes', 'form_and_realted_list')],
            overrides: { composition: [
                tabs('record_page_tabs', 'abc439a2c9c33b26a86ce612d541a42f', main, { selectedTab: prop('selectedTab'), spaceBetweenItems: lit('none'), enableCollapsing: lit(false),
                    initiallyCollapsed: lit(false), position: lit('top'), maxWidth: lit(240), hideLabel: lit(false) }, { slot: 'left' }),
                tabs('contextual_sidebar', 'abcdd4a6c98b3d26c14c3a1bd54ea42e', side, { selectedTabIndex: lit(0), spaceBetweenItems: lit('sm'), enableCollapsing: lit(true),
                    // Icons only: a closed side bar is 48 px wide. It opens at the start when the player left it open.
                    initiallyCollapsed: compare(prop('userPrefs', 'workspace.showAgentAssist'), 'NOT_EQUAL', lit('true')),
                    position: lit('right'), maxWidth: lit(null), hideLabel: lit(true) }, { slot: 'right', ...css({ width: '100%', overflow: 'hidden' }),
                    eventMappings: onSide.length ? [on('contextual_sidebar', 'now_uxf_tab_set.UXF_TAB_SET#TAB_SELECTED', ...onSide)] : [] }),
            ] },
        }),
        node('domain_form_layout', 'Domain Form Layout', {}, ruled('83581462835c111ce7b6f31b42c23b26')),
    ];
    return page(name, {
        collection: 'Ops Floor Record', props: PROPS, body, overlays: [dialogs, popover], resources: [formController, ...resources], scripts,
        handled: ['b94818a0cc2cebbe41369181e4c8d6a6', id('sys_ux_event', 'OPSFLOOR_RECORD#PLAY_REQUESTED')],
        events: {
            'sn_uxf_page.NOW_UXF_PAGE#RECORD_LINK_CLICKED': [call(RECORD, FORM, 'SRP_UI_CTRL#RECORD_LINK_CLICKED', map({ table: payload('table'), sysId: payload('sys_id') }))],
            'x_906694_opsfloor.OPSFLOOR_RECORD#PLAY_REQUESTED': [run(play)],
        },
        page: { layout: layout(body), form_factors: {}, root_component_config: { bare: true } }, screen,
    });
}

// ---- the facts under the title ----

/**
 * The page reads these rows. The field "Secondary fields" of the header is only for the older workspace. The platform makes a
 * link of a reference, and that link would open the user record on our score sheet. So no fact is a reference: the card
 * shows the player of a score, and the form shows the owner of a plan.
 */
const facts = (header, from, fields) => fields.map((field, i) => row('sys_aw_form_header_secondary_values', spare('E_records', from + i),
    { form_header: header, field, order: (i + 1) * 100, active: true }));

// ---- the score sheet ----

const COMPARE = extra('script score best');
const RULES = spare('E_records', 65);
const PLAY_SHEET = 'record_play, on Ops Floor Score sheet';
const PLAY_PLAN = 'record_play, on Ops Floor Shift plan';
const playCode = source('scripts/page-record/record_play.js');

const VERSION = data('this_shift', 'results', '0', 'engine_version', 'value');
const NONE = lit('sys_id=-1');
const sheetPage = recordPage({
    name: sheet, play: PLAY_SHEET, screen: { order: 1000 },
    resources: [
        // The form does not show the version of the engine. The best shift is one of the same season, so an old shift stands beside old ones.
        scores('this_shift', concat(lit('sys_id='), prop('sysId')), 'number,engine_version'),
        scores('my_best', when(field('mode'), when(VERSION, concat(lit('playerDYNAMIC90d1921e5f510100a9ad2572f2b477fe^mode='), field('mode'), lit('^pace='), field('pace'),
            lit('^engine_version='), VERSION, lit('^sys_id!='), prop('sysId')), NONE), NONE), 'number,score', { targets: [run(RULES)] }),
        lessonController(record('form', 'fields')),
    ],
    main: [
        { id: 'details', label: 'Details', order: 0, content: pane('details_tab', [formNode()]) },
        { id: 'other_shifts', label: 'Other shifts', order: 100, content: pane('other_shifts_tab', [
            box('compare_line', [
                button('compare_button', 'Compare with my best', { variant: 'primary', props: { disabled: not(data('my_best', 'results', '0')) } }, run(COMPARE)),
                paragraph('compare_text', when(data('my_best', 'results', '0'), concat(words('Your best other shift in this mode and pace: '), data('my_best', 'results', '0', 'score', 'displayValue')),
                    words('You have no other shift in this mode and pace yet.'))),
            ], { layout: { 'flex-direction': 'row', 'flex-wrap': 'wrap', 'align-items': 'center', gap: '12px' } }),
            shiftList('other_shifts_list', 'Shifts of this player in this mode', when(field('mode'), concat(lit('player='), field('player'), lit('^mode='), field('mode'),
                lit('^sys_id!='), prop('sysId')), NONE), 'number,sys_created_on,pace,score,end_reason', OPEN_ROW),
        ]) },
    ],
    side: [
        { id: 'lesson', label: 'Lesson', order: 100, icon: 'lightbulb-outline', content: pane('lesson_tab', lessonNodes('lesson')) },
        // The rules are a page of the collection "Ops Floor help". The Paused window of a shift shows the same page.
        { id: 'rules', label: 'Rules', order: 200, icon: 'book-outline', content: pane('rules_tab', [areaFor('help_area', HELP)]) },
    ],
    // Only the open tab is on the page, so the help loads each time that a tab opens.
    onSide: [run(RULES)],
    scripts: [{ name: PLAY_SHEET, code: playCode }, { name: OPEN_ROW, label: 'record_row', code: source('scripts/page-record/record_row.js') },
        { name: COMPARE, label: 'record_compare', code: source('scripts/page-record/record_compare.js') },
        { name: RULES, label: 'record_rules', code: source('scripts/page-record/record_rules.js') }],
});

// ---- the shift plan ----

const planPage = recordPage({
    name: plan, play: PLAY_PLAN, screen: { order: 100, screen_condition: `table=${PLAN}` },
    resources: [resource('history_check', CHECK_ROLES, 'TRANSFORM', { roleNames: lit('itil') }, { eager: true })],
    main: [
        { id: 'details', label: 'Details', order: 0, content: planDetails },
        { id: 'prepare', label: 'Prepare', order: 100, hide: isNew, content: pane('prepare_tab', [
            node('prepare_playbook', 'Playbook', { parentTable: prop('table'), parentSysId: prop('sysId'), playbookExperienceId: lit(id('sys_playbook_experience', 'Prepare a shift')),
                activityView: lit('stacked'), compactMode: lit(null), daClientActionContract: lit(null), enableFullWidthCards: lit(true), hidePriorityIndicator: lit(true),
                recordGeneratorQuery: lit(null), selectedActivityContextId: lit(''), selectedLaneContextId: lit(''), selectedPlaybookContextId: lit(''), userId: lit(null), userSession: lit(null) }),
        ]) },
        // The Form controller writes the history only for a tab with this id. The broker behind the list runs only for itil, so
        // everybody else would open an empty tab. The tab stays away until the check has answered.
        { id: 'recordHistory', label: 'Record history', order: 300, content: history,
            hide: either(either(record('isNew'), not(record('isAudited'))), not(data('history_check', 'output', 'matchedRoles', '0'))) },
        related,
    ],
    side: [
        { id: 'attachments', label: 'Attachments', order: 100, icon: 'paperclip-outline', content: pane('attachments_tab', [node('attachment', 'Attachments', {}, preset('91616e506c60c163a00d1ac6f5568746'))]) },
        { id: 'templates', label: 'Templates', order: 200, icon: 'document-outline', content: pane('templates_tab', [node('form_templates', 'Record templates',
            { bare: lit(true), refreshRequested: record('templatesRefresh'), hideMyTemplates: lit(false) }, preset('7288829a5f3eac46f3ba9b509e985f1e'))]) },
    ],
    scripts: [{ name: PLAY_PLAN, code: playCode }],
});

export const records = [
    ...collection('Ops Floor Record', [{ key: 'record', fields: ['table', 'sysId'], optional: ['query', 'extraParams', 'views', 'selectedTab'] }]),
    ...sheetPage, ...planPage,
    ...facts(extra('header score'), 69, ['mode', 'pace', 'score', 'end_reason']),
    ...facts(extra('header plan'), 74, ['number', 'mode', 'pace', 'state']),
];
