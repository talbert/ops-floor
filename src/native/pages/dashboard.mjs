// Ops review: the dashboard "Ops review", the two pages that show it, the list behind a chart and one saved chart.
// The charts sit in the dashboard rows, so UI Builder and Platform Analytics both know them.
import { SCOPE, SCREEN, collection, ids, input, lit, node, on, page, part, prop, id, row, run, session, source, spare, APP_SHELL, words } from '../kit.mjs';
import { SEASON } from '../player-parts.js';
import { column, heading, when } from '../shift-page.js';

const OWNER = 'F_leads_and_charts';
const SCORE = `${SCOPE}_score`;
const PLAYER = 'ff226427ca494f0eb2def56e0a8f2056'; // the role made by Role() in security.now.ts
const SIMPLE_LIST = '8515f3e853031010ffa5ddeeff7b1297'; // the stock page "Simple List"
const DASHBOARD = id('par_dashboard', 'Ops review');
const DAY = 'sys_created_on';

// ---- the charts ----

const SINCE = 'Shifts since the facts were added.';
const FACTS = 'facts_ok=true';
const COST = `${FACTS}^worst_serviceISNOTEMPTY`;
const SOURCE_ID = 'ops_floor_scores';

const from = (filterQuery) => [{ isDatabaseView: false, allowRealTime: true, label: 'Ops Floor Score', sourceType: 'table', tableOrViewName: SCORE,
    filterQuery, preferredVisualizations: [part('Single score')], id: SOURCE_ID, dataCategories: ['trend', 'group', 'simple'] }];
/** Without a format of its own, a best score or an average shows two decimals. */
const digits = (decimalPrecision) => ({ customFormat: true, rounding: 'HALF_UP', decimalPrecision, abbreviationEnabled: false, numberInTooltipsEnabled: true,
    thousandSeparatorEnabled: true });
/** measure('AVG', 'score', 'Average score'). A count needs no field. */
const measure = (aggregateFunction, aggregateField, label, n = 1, decimals = 0) => ({ dataSource: SOURCE_ID, id: `measure_${n}`, label, aggregateFunction,
    ...(aggregateField ? { aggregateField } : {}), axisId: 'primary', numberFormat: digits(decimals) });
const SHIFTS = measure('COUNT', '', 'Shifts');

const field = (groupByField, isChoice = true) => ({ dataSource: SOURCE_ID, groupByField, isRange: false, isChoice, isPaBucket: false });
const by = (name, { choice = true, top = 'ALL', ...more } = {}) => ({ groupBy: [field(name, choice)], maxNumberOfGroups: top,
    numberOfGroupsBasedOn: 'NO_OF_GROUP_BASED_ON_PER_METRIC', showOthers: false, hideZeroValues: false, disableRanges: true, ...more });
/** Two directions, as the heatmap and the pivot table of the platform write them. */
const across = (first, second) => [by(first, { categoryIndex: 0 }), by(second, { categoryIndex: 1 })];
const over = (trendByFrequency, metrics) => ({ trendByFrequency, trendByMinuteInterval: null,
    trendByFields: metrics.map((m) => ({ field: DAY, metric: m.id })) });

/** The settings that every chart shares. The install adds none, so all of them stand here. */
const COMMON = {
    configVersion: '23.0.0-ci-SNAPSHOT', colorConfig: { type: 'default' }, newReporting: false, showTotalAggregate: false, showSubAggregate: false,
    showFirstGroupAggregate: false, showSecondGroupAggregate: false, hideMatrixAggregate: false, wrapTitle: true, showHeaderSeparator: false,
    showHeader: true, headingLevel: 2, showBorder: true, bareBorder: false, telemetry: null, showDataPassthrough: false, dataPassthrough: null,
    sortBy: 'value', sortByOrder: 'desc', trendBy: null, groupBy: null, showChange: false, showChangePercentage: false, showTarget: false,
    showForecast: false, showForecastRange: false, showTrend: false, showConfidenceBand: false, showGapPercentage: false, showSparkline: false,
    showMetricLabel: false, showThreshold: false, showComment: false, followFilters: true, showFilterIcon: true, enableRealTimeUpdate: false,
    enableDrilldown: true, enableCustomEmptyState: true, emptyStateIllustration: 'no-data', emptyStateHeading: 'No shifts here yet.',
    emptyStateContent: 'Play a shift, or clear the filter above.', emptyStateAlignment: 'vertical-centered', filterConfigurations: '@state.parFilters',
    showMaximumRange: false, allowChangeDateRange: false, showDateRangeByDefault: false, applyDateRange: false, numberOfPeriods: 3,
    showAbsolutePeriod: false, scoreType: null, showChangeFrom: 'previous', period: 'M', dateFormat: 'default',
};
const LEGEND = { showLegend: true, showLegendValue: false, legendPosition: 'bottom', legendHorizontalAlignment: 'center', legendExpandToFit: false };
const REGISTER = { showDataLabels: true, dataLabelsType: 'both', truncationType: 'end', showRegister: true, registerPosition: 'bottom',
    registerOrientation: 'horizontal', showRegisterOnSameLine: false, showRegisterValue: true, legendHorizontalAlignment: 'center',
    legendExpandToFit: false, showRegisterPercentage: false, showTotalValue: false };
const BARS = { ...LEGEND, yAxisHidden: false, yAxisPosition: 'bottom', yAxisShowGrid: true, xAxisWrapLabels: true, xAxisMaxLabelSize: 100,
    xAxisTruncationType: 'end', yAxisStyle: 'clean', showDataLabels: true, dataLabelPosition: 'middle', showStackedValues: 'none',
    showOverlappingLabels: false, chartVariation: 'grouped', xAxisTitle: '', yAxisTitle: '' };
// The legend stands above the lines, away from the days. A mark on each point shows a line that has only one day or one week.
const LINES = { ...LEGEND, legendPosition: 'top', showMarkers: true, extensionType: 'line', chartVariation: 'side-by-side', showDataLabels: false,
    disableTooltip: false, showXGrid: false,
    showYGrid: true, hideYAxis0: false, yAxis0Position: 'left', yAxis0Title: '', yAxis0From: '', yAxis0To: '', hideYAxis1: true, hideYAxis2: true,
    hideYAxis3: true, hideYAxis4: true, yAxisStyle: 'default', lineStrokeWidth: '2', xAxisTitle: '', dataCategory: 'group' };
const ARC = { gaugeArcAngle: '180', innerRadius: 0.7, valueLabelSize: 'md', scoreLabel: 'none', scoreSize: 'auto', showZero: true,
    showLabelFirst: false, showRangeLimit: true, showRangeLabels: false, showRegister: false, registerPosition: 'bottom',
    registerOrientation: 'horizontal', legendHorizontalAlignment: 'center', rangesConfig: {} };
const GRID = { showZero: true, freezeHeader: true, freezeFooter: false, showPivotExpanded: true, freezeFirstColumn: true, showAlternateRowColors: false,
    showAlternateColumnColors: false, showRowDividers: true, truncateFirstColumn: true, wrapColumnHeader: false, truncateColumnHeader: true,
    showColumnDividers: true, showRowAggregate: true, showColumnAggregate: true, newReporting: true, dataCategory: 'group', showTotalAggregate: true,
    showFirstGroupAggregate: true, showSecondGroupAggregate: true };

const FAMILY = { Area: { ...LINES, extensionType: 'area', chartVariation: 'stacked' }, Step: { ...LINES, extensionType: 'step' },
    Line: LINES, Scatter: { ...LINES, extensionType: 'scatter' }, Column: { ...LINES, extensionType: 'bar', showDataLabels: true },
    Pie: REGISTER, 'Semi donut': REGISTER, 'Vertical bar': BARS, Pareto: BARS, Bubble: BARS, Boxplot: { ...BARS, yAxisPosition: 'left' },
    Heatmap: { ...LEGEND, showZero: true, showDataLabels: true }, 'Pivot Table': GRID, Gauge: ARC, Dial: ARC,
    'Single score': { scoreSize: 'md', headingPosition: 'top', sparklineStyle: 'area', scoreIcon: '', iconStyle: 'background', showScoreDate: false,
        useRelativeScoreTime: false, showScoreUpdateTime: false, showZero: true } };

/** One chart: its kind, its title, the shifts it reads and what it shows. */
export const chart = (kind, headerTitle, query, { metrics = [SHIFTS], groups = null, each, ...more } = {}) => ({
    ...COMMON, ...FAMILY[kind], ...(each && !groups?.length && metrics.length === 1 ? { showLegend: false } : {}), headerTitle,
    dataSources: from(query), metrics, groupBy: groups, trendBy: each ? over(each, metrics) : null, ...more });

const LIST = { fixedQuery: '', followFilters: true, groupByField: '', hideViewAll: false, hideHighlightedValues: true, showBorder: true, bare: false,
    highlightedValueConfigId: '', hideHighlightContent: true, highlightContent: { patterns: [], color: '' }, hideLinks: false, wordWrap: false,
    overrideWordWrapUserPref: false, maxCharLimit: 4000, hideEmptyStateImage: false, hidePersonalization: true, hideDotwalk: true,
    hideColumnReorder: true, hideRowSelector: true, hideColumnGrouping: true, hideColumnResizing: false, hideColumnFiltering: true,
    hideColumnSorting: false, hideHeader: false, hideTitle: false, hideTitleRowCount: true, hideLastRefreshedText: true, hideRefreshButton: true,
    hideInlineEditing: true, isDashboard: true, filterConfigurations: '@state.parFilters' };
const shiftList = (listTitle, columns, query, limit = 10) => ({ ...LIST, listTitle, table: SCORE, columns, query, limit, maxColumns: columns.split(',').length });

const choiceFilter = (filterId, filterName, name) => {
    const place = { type: 'table', table: { id: SCORE }, field: { id: name, type: 'choice', reference: '' } };
    return { filterId, filterName, filterComponentType: 'multiselect', datasource: { encodedQuery: '', ...place }, targets: [place], defaultSelectedItems: [],
        dateFilterView: 'calendar-reldates', sort: 'ASC', filterElementType: 'pill', filterElementLayout: 'vertical', isShowSelectedValueInPill: true,
        enableClearFilter: true, enableResetToDefault: false, maxElements: 500, selectedElements: [], filterConfigurations: [], cascadeScope: '' };
};
/** Heading and not Rich text: a text part of a dashboard is one of these two, and Rich text takes raw HTML. */
const sentence = (first) => ({ label: first, variant: 'header-tertiary', level: '2', wontWrap: false, hasNoMargin: false, align: 'start' });

// ---- the dashboard ----

const RUNBOOK = 'mode=runbook';
const QUEUE = 'mode=live_queue';
/** The charts of points read only this season. The charts that count shifts, and the lists, read both. */
const averageScore = measure('AVG', 'score', 'Average score');

/**
 * A widget is [id, name, kind, x, y, w, h, settings]. The grid has 48 columns.
 * A tab is [name, first sentence, widgets]. The sentence says what to look for.
 */
const own = (name) => id('par_dashboard_widget', name);
const LAST_WEEK = `${DAY}ONLast 7 days@javascript:gs.beginningOfLast7Days()@javascript:gs.endOfLast7Days()`;
/** The two modes count points in their own way, so each mode has its own gauge and its own full arc:
 * the goal of Runbook, and the most points that a full Live Queue shift can earn. */
const gauge = (name, mode, maxValue) => chart('Gauge', `Average ${name} score, last 7 days. The full arc is ${maxValue.toLocaleString('en-US')} points.`,
    `${mode}^${LAST_WEEK}${SEASON}`, { metrics: [averageScore], minValue: 0, maxValue });
const bestOfDay = (name, mode) => chart('Step', `Best ${name} score of each day`, `${mode}${SEASON}`, { each: 'date', metrics: [measure('MAX', 'score', 'Best score')] });
// The dashboard draws its fold button over the first 47 px of this part. So the first three columns stay empty.
export const TOP = [
    [spare(OWNER, 1), 'Mode filter', 'Filter', 3, 0, 13, 7, choiceFilter(spare(OWNER, 1), 'Mode', 'mode')],
    [spare(OWNER, 2), 'Pace filter', 'Filter', 16, 0, 12, 7, choiceFilter(spare(OWNER, 2), 'Pace', 'pace')],
    [own('Number of shifts'), 'Number of shifts', 'Single score', 28, 0, 20, 7, chart('Single score', 'Number of shifts', '')],
];
export const TABS = [
    ['All play', 'Look at the last week. Is it higher or lower than the week before? Press a mark or a number to see the shifts behind it.', [
        [own('Shifts for each week by mode'), 'Shifts for each week by mode', 'Area', 0, 4, 48, 16,
            chart('Area', 'Shifts for each week, by mode', '', { each: 'week', groups: [by('mode')] })],
        [own('Best score of each day'), 'Best Runbook score of each day', 'Step', 0, 20, 24, 18, bestOfDay('Runbook', RUNBOOK)],
        [spare(OWNER, 31), 'Best Live Queue score of each day', 'Step', 24, 20, 24, 18, bestOfDay('Live Queue', QUEUE)],
        [own('Average of the last 7 days'), 'Runbook average of the last 7 days', 'Gauge', 0, 38, 16, 14, gauge('Runbook', RUNBOOK, 1000)],
        [spare(OWNER, 32), 'Live Queue average of the last 7 days', 'Gauge', 16, 38, 16, 14, gauge('Live Queue', QUEUE, 175000)],
        [own('Mode by pace'), 'Mode by pace', 'Pivot Table', 32, 38, 16, 14,
            chart('Pivot Table', 'Shifts, mode by pace', '', { groups: across('mode', 'pace') })],
        [own('Calendar'), 'Calendar', 'Calendar Report', 0, 52, 48, 32, {
            table: SCORE, reportSource: '', encodedQuery: '', startDateField: DAY, hideEndDate: true, endDateField: '', eventDisplayFields: 'number,mode,score',
            componentTitle: 'Shifts by date', componentDescription: '', showDescription: false, headerTitleAlignment: 'start', lineClamp: 1, headingLevel: 2,
            headingVariant: false, hideDevSettings: false, followFilters: true, showFilterOverview: true, viewType: 'MONTH', eventColor: '',
            filterConfigurations: '@state.parFilters', refreshRequest: '', allowHighlightField: false, highlightFieldId: '' }],
        [own('Latest shifts'), 'Latest shifts', 'List - Simple', 0, 84, 48, 18,
            shiftList('Latest shifts', 'number,player,mode,pace,score,sys_created_on', `ORDERBYDESC${DAY}`)],
    ]],
    ['Runbook', 'Look at how shifts end. Many shifts that end with three failed changes mean that players add a step too often.', [
        [own('How shifts end'), 'How shifts end', 'Pie', 0, 4, 24, 18,
            chart('Pie', 'How Runbook shifts end', RUNBOOK, { groups: [by('end_reason')] })],
        [own('Spread of scores'), 'Spread of scores', 'Boxplot', 24, 4, 24, 18,
            chart('Boxplot', 'Spread of Runbook scores, by pace. Half of all scores are inside the box. The line in the box is the middle score.', `${RUNBOOK}${SEASON}`,
                { groups: [by('pace'), by('number', { choice: false })], metrics: [measure('MAX', 'score', 'Score')] })],
        [spare(OWNER, 7), 'Average score of each day', 'Scatter', 0, 22, 48, 18,
            chart('Scatter', 'Average Runbook score of each day, by pace', `${RUNBOOK}${SEASON}`, { each: 'date', metrics: [averageScore], groups: [by('pace')] })],
        [own('Score against play time'), 'Score against play time', 'List - Simple', 0, 40, 48, 18,
            shiftList('Score next to play time, longest shift first', 'number,pace,duration_ms,score,best_length,end_reason', `${RUNBOOK}^ORDERBYDESCduration_ms`)],
    ]],
    ['Live Queue', 'Look at hour 8. A shift that gets there has kept some of its error budget.', [
        [own('Hours finished'), 'Hours finished', 'Vertical bar', 0, 4, 24, 18,
            chart('Vertical bar', 'Live Queue shifts, by hours finished', QUEUE, { groups: [by('hours_finished', { choice: false })], showLegend: false,
                sortByOrder: 'desc', xAxisTitle: 'Hours finished', yAxisTitle: 'Shifts' })],
        [own('Best streaks'), 'Best streaks', 'Line', 24, 4, 24, 18,
            chart('Line', `Best streak of each day. ${SINCE}`, `${QUEUE}^${FACTS}`, { each: 'date', metrics: [measure('MAX', 'best_streak', 'Best streak')] })],
        [own('Share of the error budget used'), 'Share of the error budget used', 'Dial', 0, 22, 24, 14,
            chart('Dial', 'Error budget left at the end, on average. The full arc is 5 marks. The empty part was used.', QUEUE,
                { metrics: [measure('AVG', 'budget_left', 'Marks left', 1, 1)], minValue: 0, maxValue: 5 })],
        [spare(OWNER, 8), 'How Live Queue shifts end', 'Semi donut', 24, 22, 24, 14,
            chart('Semi donut', 'How Live Queue shifts end', QUEUE, { groups: [by('end_reason')] })],
    ]],
    ['Problems', `Look for the service that comes first in every chart. ${SINCE} Older shifts have no facts.`, [
        [own('Fixed against became a major'), 'Fixed against became a major', 'Column', 0, 4, 24, 18,
            chart('Column', `Problems for each week: fixed, or became a major. ${SINCE}`, FACTS, { each: 'week', groups: [],
                metrics: [measure('SUM', 'problems_fixed', 'Fixed', 1), measure('SUM', 'problems_escalated', 'Became a major', 2)] })],
        [own('Services that cost the most'), 'Services that cost the most', 'Pareto', 24, 4, 24, 18,
            chart('Pareto', `Shifts in which a service cost the most. ${SINCE}`, COST, { groups: [by('worst_service')] })],
        [own('Costly service by hours finished'), 'Costly service by hours finished', 'Heatmap', 0, 22, 24, 22,
            chart('Heatmap', `Costliest service, by hours finished. ${SINCE}`, `${COST}^${QUEUE}`, { groups: across('worst_service', 'hours_finished') })],
        [own('Tickets missed for each service'), 'Tickets missed for each service', 'Vertical bar', 24, 22, 24, 22,
            chart('Vertical bar', `Tickets missed, by the costliest service of the shift. ${SINCE}`, `${COST}^${QUEUE}`,
                { groups: [by('worst_service')], metrics: [measure('SUM', 'tickets_lapsed', 'Tickets missed')], showLegend: false })],
        [spare(OWNER, 9), 'Tickets missed by service and pace', 'Bubble', 0, 44, 48, 20,
            chart('Bubble', `Tickets missed, by service and pace. A larger circle means more missed tickets. ${SINCE}`, `${COST}^${QUEUE}`,
                { groups: [by('worst_service'), by('pace')], metrics: [measure('SUM', 'tickets_lapsed', 'Tickets missed')] })],
    ]],
];

const canvasRow = (sysId, tab = '') => row('par_dashboard_canvas', sysId, { dashboard: DASHBOARD, dashboard_tab: tab, layout: '[]' });
const widgetRow = (canvas) => ([sysId, name, kind, x, y, w, h, settings]) => row('par_dashboard_widget', sysId, {
    name, canvas, component: part(kind), component_props: settings, x, y, w, h });
const TOP_CANVAS = spare(OWNER, 0);

const dashboard = [
    row('par_dashboard', 'Ops review', { name: 'Ops review', description: 'Numbers and charts of all shifts of Ops Floor.', active: true, certified: false,
        grid: 48, ready_to_migrate: 'Not Applicable' }),
    canvasRow(TOP_CANVAS),
    ...TOP.map(widgetRow(TOP_CANVAS)),
    ...TABS.flatMap(([name, first, widgets], i) => {
        const canvas = id('par_dashboard_canvas', name);
        return [
            row('par_dashboard_tab', name, { name, dashboard: DASHBOARD, order: i + 1, active: true }),
            canvasRow(canvas, id('par_dashboard_tab', name)),
            widgetRow(canvas)([spare(OWNER, 3 + i), `What to look for, ${name}`, 'Heading', 0, 0, 48, 4, sentence(first)]),
            ...widgets.map(widgetRow(canvas)),
        ];
    }),
    // Only the game shows the dashboard, and only players may read it.
    row('par_dashboard_visibility', 'game', { dashboard: DASHBOARD, experience: ids.installed.registry }),
    row('par_dashboard_permission', 'player', { dashboard: DASHBOARD, role: PLAYER, can_read: true, can_write: false, can_share: false, owner: false }),
];

// ---- the pages ----

/** The Dashboard component with nothing to edit or share: the rows above are the source. */
export const dashboardPart = (elementId, tabSysId, more = {}) => node(elementId, 'Dashboard', {
    dashboardSysId: lit(''), defaultDashboard: lit(DASHBOARD), tabSysId, experienceId: lit(ids.installed.registry), userInfo: session('user'),
    defaultDrilldowns: lit(false), drilldownToCoreUI: lit(false), editMode: lit(''), element: lit(null), exportMode: lit(''), filterId: lit(null),
    globalFilters: lit(null), hideCreateNewButton: lit(true), hideDashboardPicker: lit(true), hideEditButton: lit(true), hideShareButton: lit(true),
    hideHeader: lit(true), queryInactive: lit(false), showPrintPreview: lit(false), useAsEmbedded: lit(true),
}, more);
export const WIDGET_CLICKED = 'sn_dashboard.DASHBOARD_DESIGNER#WIDGET_CLICKED';

const GROUP = 'Ops Floor Ops review';
const ALL_PLAY = lit(id('par_dashboard_tab', 'All play'));
function reviewPage(name, first, spares, screen) {
    const [open, ready] = spares.map((i) => spare(OWNER, i));
    const tab = prop('tabSysId');
    return page(name, {
        collection: GROUP, props: [input('tabSysId'), SCREEN],
        body: [column('review_root', [
            heading('review_heading', 'Ops review', '1'),
            dashboardPart('review_dashboard', when(tab, tab, first),
                { eventMappings: [on('review_dashboard', WIDGET_CLICKED, run(open))], styles: { default: { height: '100%', 'min-height': '640px' } } }),
        ], { css: { padding: '16px', height: '100%' }, props: { ariaRegionName: words('Ops review') } })],
        events: { MACROPONENT_READY: [run(ready)] },
        scripts: [
            { name: open, label: 'review_open', code: source('scripts/dashboard/review_open.js') },
            { name: ready, label: 'review_ready', code: source('scripts/dashboard/review_ready.js') },
        ],
        page: { disable_auto_reflow: true }, screen,
    });
}

const LIST_CONFIG = { bare: lit(true), headerLevel: lit('1'), headingOnlyVisibleToScreenReaders: lit(false), interceptNotifications: lit(false),
    label: lit(''), propagateNotifications: lit(false), scrollable: lit('y') };

// One saved chart, on the Lobby and on the tab Stats of High scores: the component "Saved data visualization" takes its id.
export const SHIFTS_THIS_WEEK = spare(OWNER, 14);
const week = `${DAY}ONThis week@javascript:gs.beginningOfThisWeek()@javascript:gs.endOfThisWeek()`;

export const records = [
    ...dashboard,
    row('par_visualization', SHIFTS_THIS_WEEK, { name: 'Shifts this week', description: 'The number of Ops Floor shifts since the start of the week.',
        type: 'single_score', macroponent: part('Single score'), active: true, certified: false,
        properties: chart('Single score', 'Shifts this week', week) }),
    // A saved chart has a sharing list of its own. With no row in it, only an admin sees the chart.
    row('par_visualization_permission', spare(OWNER, 33), { component: SHIFTS_THIS_WEEK, role: PLAYER, write: false, can_share: false, owner: false }),
    ...collection(GROUP, [{ key: 'home', optional: ['tabSysId'] }]),
    ...reviewPage(GROUP, lit(''), [10, 11], {}),
    ...reviewPage('Ops Floor Ops review lead', ALL_PLAY, [12, 13], { order: 100 }),
    row('sys_ux_applicability_m2m_screen', 'Ops Floor Ops review lead: leads', {
        screen: id('sys_ux_screen', 'Ops Floor Ops review lead'), applicability: id('sys_ux_applicability', 'Ops Floor leads'), active: true }),
    // The list behind a chart is the stock page, so it keeps its own filter, sort and column tools.
    ...collection('Ops Floor Simple list', [{ key: 'simplelist', fields: ['table'], optional: ['listTitle', 'query', 'disableInlineEditing'] }]),
    row('sys_ux_screen', 'Ops Floor Simple list', { name: 'Ops Floor Simple list', screen_type: id('sys_ux_screen_type', 'Ops Floor Simple list'),
        app_config: ids.installed.app_config, macroponent: SIMPLE_LIST, parent_macroponent: APP_SHELL, order: 1000, active: true,
        disable_auto_reflow: false, disable_interoperable: false, event_mappings: [], required_translations: [], macroponent_config: LIST_CONFIG }),
];
