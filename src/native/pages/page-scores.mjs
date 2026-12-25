// High scores: the list of everybody, my own shifts, and charts. One state, `filters`, holds every filter of the list.
import { SCOPE, SCREEN, collection, data, input, inside, item, list, map, page, payload, row, scripted, scriptedPayload, session, setState, source, spare } from '../kit.mjs';
import {
    FRAME, ME, MODES, NARROW, PACES, PAGE, READ, SCORES, SEASON, UNREAD, WIDE, button, cards, change, choices, column, concat, count, equal, fold, group, heading, line, lit,
    myNumbers, node, note, on, pair, panel, repeat, rows, scriptsOf, select, smallList, state, strong, tab, tabs, watcher, weekChart, words,
} from '../player-parts.js';
import { DAY as TODAY, dailyCard, dailyDays, dailyRead, dailyScript, readAgain } from '../daily-parts.js';
import { navigation, not, relayed } from '../shift-page.js';

const NAME = 'Ops Floor High scores';
const own = (i) => spare('D_player_pages', i);
const go = navigation(NAME);
const INCLUDE = own(1);
const NAMED = ['scores_ready', 'scores_filter', 'scores_query', 'scores_open'];
const MORE = ['scores_rows', 'scores_unread', 'scores_count', 'scores_tab', 'scores_news', 'scores_mine', 'scores_stats', 'scores_chart', 'scores_search'];
const scripts = scriptsOf('page-scores', { ...Object.fromEntries(NAMED.map((s) => [s, `${s}, on ${NAME}`])), ...Object.fromEntries(MORE.map((s, i) => [s, own(20 + i)])) });
const { run } = scripts;
const dayScript = dailyScript(own(29));
/** Two scripts that give a value to a part. They have the name of the part and of its property, as UI Builder writes it. */
const RACE = { text: own(59), hidden: own(57) };
const raceScripts = [
    { name: RACE.text, label: 'race_text/text', type: 'transform', code: source('scripts/page-scores/race_text.js'), texts: [
        'First place has {0} points.', 'First place has {0} points. You have no score here yet.', 'First place is yours, with {0} points.', 'First place has {0} points. Your best is {1}. {2} to go.',
    ].map((message) => ({ message, comment: '' })) },
    { name: RACE.hidden, label: 'race_line/isHidden', type: 'transform', code: source('scripts/page-scores/race_hidden.js') },
];
const press = (elementId, label, script, more) => button(elementId, label, more, run(script));
/** Opens the board of the filters. A script makes the address, because "Both" is no board. */
const playHere = () => {
    const target = go.send();
    return { ...target, event: { ...target.event, payload: scriptedPayload(source('scripts/page-scores/play_here.js')) } };
};
const status = (name) => equal(state('status'), lit(name));
const filter = (elementId, component, event, props) => change(elementId, component, event, props, run('scores_filter'));
const MODE_ITEMS = [{ id: 'all', label: 'Both' }, ...choices(MODES)];
const PACE_ITEMS = [{ id: 'all', label: 'Both' }, ...choices(PACES)];
const DAY = lit('yyyy-MM-dd');

// ---- the list of everybody ----

const WORST = { website: 'Website', email: 'Email', payroll: 'Payroll', service_desk: 'Service Desk', server: 'Web Server', dns: 'DNS', database: 'Database',
    sign_in: 'Sign-in', power: 'Power', network: 'Network', storage: 'Storage', directory: 'Directory' };
const ENDS = { all_changes_used: 'All changes used', three_failed: 'Three failed changes', shift_complete: 'Shift complete', budget_spent: 'Error budget spent' };
const values = (names) => Object.entries(names).map(([value, displayValue]) => ({ value, displayValue }));

const more = fold('more_filters', 'More filters', [
    line('more_line', [
        select('place_filter', 'Which shifts', { all: 'Everybody', mine: 'Only mine', today: 'Today', week: 'This week' }, state('filters', 'place'), run('scores_filter')),
        filter('day_filter', 'Date-Time', 'sn_date_time.NOW_DATE_TIME#VALUE_SET', { label: words('Day of the shift'), type: lit('date'), format: DAY, value: state('filters', 'day') }),
        filter('number_filter', 'Input', 'sn_input.NOW_INPUT#VALUE_SET', { name: lit('number'), label: words('Number of a shift'), value: state('filters', 'number'), maxlength: lit(40) }),
    ], { align: 'flex-end', css: { gap: '16px' } }),
    filter('quick_filter', 'Quick Filter', 'sn_quick_filter.SN_QUICK_FILTERS#SELECTED_FILTERS_SET', { selectedFilters: state('filters', 'quick'), defaultFilters: lit([]),
        filters: lit({ worst_service: { displayValue: 'Worst service', values: values(WORST) }, end_reason: { displayValue: 'How it ended', values: values(ENDS) } }) }),
]);

// These cards are made here. The card part of the platform ("Data set", below) reads a fixed condition, so it cannot follow
// the filters of this tab or its pages.
const scoreCards = repeat('score_cards_area', state('rows'), [node('score_card', 'Card Base Container',
    { size: lit('sm'), interaction: lit('click'), hideShadow: lit(true), configAria: item('aria') },
    { eventMappings: [on('score_card', 'sn_card.NOW_CARD#CLICKED', run('scores_open'))], ...inside([
        node('score_card_head', 'Card Base Header', { heading: item('heading'), tagline: item('tagline'), caption: item('caption'), dropdowns: lit([]), actions: lit([]) }),
    ]) })], { type: 'grid', layout: { 'grid-template-columns': 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))', gap: '12px' },
    isHidden: not(equal(state('view'), lit('cards'))) });

const everybody = tab('scores', 'High scores', 'star-outline', [
    line('score_filters', [
        group('mode_filter', 'Mode', MODE_ITEMS, state('filters', 'mode'), run('scores_filter')),
        group('pace_filter', 'Pace', PACE_ITEMS, state('filters', 'pace'), run('scores_filter')),
        group('view_choice', 'Show as', [{ id: 'cards', label: 'Cards', icon: 'grid-outline' }, { id: 'list', label: 'List', icon: 'list-outline' }],
            state('view'), setState('view', payload('value', 0))),
        press('refresh_button', 'Refresh', 'scores_query', { variant: 'tertiary' }),
    ], { align: 'flex-end', css: { gap: '16px' } }),
    more,
    line('used_line', [
        node('used_filters', 'Pill list', { title: words('Filters in use. Press one to take it away.'), pills: state('pills'), maxPillLimit: lit(10), headingLevel: lit('3') },
            { eventMappings: [on('used_filters', 'now_pill_list.NOW_PILL_CLICKED', run('scores_filter'))] }),
        press('clear_filters', 'Clear the filters', 'scores_filter', { variant: 'tertiary' }),
    ]),
    line('race_line', [strong('race_text', scripted(RACE.text)), button('race_button', 'Play this board', { variant: 'secondary' }, playHere())], { isHidden: scripted(RACE.hidden) }),
    line('news_line', [strong('news_text', 'A new shift is saved.'), press('news_button', 'Show it', 'scores_query', { variant: 'secondary' })], { isHidden: not(state('news')) }),
    node('score_loader', 'Skeleton Loader Custom', { shape: lit('rectangle'), lines: lit(4) }, { isHidden: not(status('loading')) }),
    line('score_fault', [strong('fault_text', 'The scores did not load.'), press('again_button', 'Try again', 'scores_query', { variant: 'secondary' })], { isHidden: not(status('failed')) }),
    node('score_empty', 'Empty state', { heading: lit({ label: 'No shifts here yet' }), content: words('Play one, or take a filter away.'), illustration: lit('no-data'),
        actions: lit([{ id: 'play', label: 'Play a shift', variant: 'primary' }]) }, { isHidden: not(status('empty')),
        eventMappings: [on('score_empty', 'sn_template_messag.NOW_TEMPLATE_MESSAGE_EMPTY_STATE#ACTION_CLICKED', playHere())] }),
    column('score_area', [
        scoreCards,
        smallList('score_list', 'High scores', SCORES, 'number,player,mode,pace,score,sys_created_on', { limit: 10, targets: [run('scores_open')],
            query: concat(state('list_query'), lit('^ORDERBYDESCscore')), isHidden: not(equal(state('view'), lit('list'))) }),
        node('score_pages', 'Pagination control', { total: state('total'), pageSizes: lit([10]), selectedPageSize: lit(10), hidePageSizeControl: lit(true), selectedPage: state('page_number') },
            { isHidden: not(equal(state('view'), lit('cards'))), eventMappings: [on('score_pages', 'sn_pagination_cont.NOW_PAGINATION_CONTROL#SELECTED_PAGE_SET', run('scores_query'))] }),
    ], { isHidden: not(status('ready')) }),
]);

// ---- my shifts ----

const tile = (name, label, value) => node(`tile_${name}`, 'Card Base Container', { size: lit('sm'), interaction: lit('click'), hideShadow: lit(true),
    configAria: map({ button: map({ 'aria-label': words(`Show the list for: ${label}`) }) }) }, {
    eventMappings: [on(`tile_${name}`, 'sn_card.NOW_CARD#CLICKED', run('scores_mine'))], styles: { default: { flex: '1 1 160px' } },
    ...inside([note(`tile_${name}_label`, label), strong(`tile_${name}_value`, value), note(`tile_${name}_mark`, 'Shown below', { isHidden: not(equal(state('tile'), lit(name))) })]) });

const mine = tab('mine', 'My shifts', 'user-outline', [
    line('mine_top', [group('mine_mode', 'Mode', choices(MODES), state('mine_mode'), run('scores_mine'))]),
    pair('mine_pair', [
        column('mine_side', [
            node('player_card', 'Contact card', { avatarSrc: lit(''), headingName: session('user', 'fullName'), headingBadges: lit([]), subHeadingTitles: lit([{ label: 'Shift lead of Ops Floor' }]),
                subHeadingBadges: lit([]), content: state('mine', 'facts'), ariaLabel: words('Your card') },
            { eventMappings: [on('player_card', 'sn_contact_card.SN_CONTACT_CARD#ITEM_CLICKED', run('scores_mine'))] }),
            panel('calendar_part', [heading('calendar_heading', 'Shifts of one day', '2'),
                change('mine_calendar', 'Mini Calendar', 'sn_record_mini_cal.NOW_RECORD_MINI_CALENDAR#VALUE_CHANGED', { label: words('Pick a day'), format: lit('YYYY-MM-DD'), value: state('mine_day') }, run('scores_mine')),
                press('all_days', 'Show all days', 'scores_mine', { variant: 'tertiary', isHidden: equal(state('mine_day'), lit('')) })], {}),
        ], { css: NARROW }),
        column('mine_main', [
            line('mine_tiles', [tile('count', 'Shifts', state('mine', 'shifts')), tile('best', 'Best score', state('mine', 'best')),
                tile('average', 'Average of the newest 100', state('mine', 'average'))], { align: 'stretch' }),
            smallList('mine_list', 'My shifts', SCORES, 'number,pace,score,end_reason,worst_service,sys_created_on', { query: state('mine_query'), fixed: lit(`player${ME}`), limit: 10, targets: [run('scores_open')] }),
            node('mine_cards', 'Data set', { title: words('My newest six, as cards'), titleHeadingLevel: lit('2'), data: data('score_cards', 'compositeDataViews'), defaultView: lit('grid'), maxCardsPerRow: lit('3'),
                hideFilter: lit(true), hidePaginationControls: lit(true), emptyMessage: words('No shifts yet.'), emptyMessageBody: words('Play one shift first.') }),
        ], { css: { ...WIDE, ...FRAME } }),
    ]),
]);

// ---- the shift of the day ----

const daily = tab('today', 'Shift of the day', 'calendar-outline', [
    dailyCard([line('daily_buttons', [button('daily_play', 'Go to the Lobby', { variant: 'secondary' }, go.send({ route: 'play' }))])], FRAME),
    dailyDays(run('scores_open'), FRAME),
]);

// ---- charts ----

const from = (query) => list(map({ allowRealTime: lit(true), dataCategories: lit(['trend', 'group', 'simple']), filterQuery: query, id: lit('ops_floor_scores'),
    isDatabaseView: lit(false), label: words('Shifts'), reportSourceSysId: lit(null), sourceType: lit('table'), tableOrViewName: lit(SCORES) }));
/** Without a format of its own, a best score or an average shows two decimals. */
const WHOLE = { customFormat: true, rounding: 'HALF_UP', decimalPrecision: 0, abbreviationEnabled: false, numberInTooltipsEnabled: true, thousandSeparatorEnabled: true };
const measure = (aggregateFunction, label) => list(map({ aggregateFunction: lit(aggregateFunction), ...(aggregateFunction === 'COUNT' ? {} : { aggregateField: lit('score') }),
    axisId: lit('primary'), dataSource: lit('ops_floor_scores'), id: lit('measure_1'), label: words(label), numberFormat: lit(WHOLE) }));
const by = (field) => ({ groupBy: lit([{ disableRanges: false, groupBy: [{ dataSource: 'ops_floor_scores', groupByField: field, isChoice: true, isPaBucket: false, isRange: false }], maxNumberOfGroups: 'ALL',
    numberOfGroupsBasedOn: 'NO_OF_GROUP_BASED_ON_PER_METRIC', showOthers: false }]) });
const each = (day) => ({ groupBy: lit(null), numberOfPeriods: lit(3), trendBy: lit({ trendByFields: [{ field: 'sys_created_on', metric: 'measure_1' }], trendByFrequency: day, trendByMinuteInterval: null }) });
/** A chart draws nothing while its part has no height, so each one gets a height of its own. */
const chart = (elementId, component, title, query, metrics, more_, { height = '320px', flex = '1 1 360px', isHidden = lit(null) } = {}) => column(`${elementId}_box`, [node(elementId, component, {
    dataSources: from(query), metrics, headerTitle: words(title), showHeader: lit(true), sortBy: lit('value'), sortByOrder: lit('desc'), colorConfig: lit({ type: 'default' }),
    followFilters: lit(false), enableDrilldown: lit(false), applyDateRange: lit(false), ...more_,
}, { styles: { default: { height, width: '100%' } }, eventMappings: [on(elementId, 'now_vis_extensions.NOW_VIS_WRAPPER#CLICKED', run('scores_chart'))] })],
{ css: { ...FRAME, flex, 'min-width': '0' }, isHidden });

const all = state('stats_queries', 'all');
/** One chart for each mode. The two modes count points in their own way, so no chart mixes their scores. */
const forModes = (make) => Object.entries(MODES).map(([mode, name]) => make(mode, name, { isHidden: equal(state('stats', 'mode'), lit(mode === 'runbook' ? 'live_queue' : 'runbook')) }));
/** A number: low, and in a row of its own, so that it does not stretch to the height of a chart. */
const score = (elementId, title, query, metrics, more_) => chart(elementId, 'Single score', title, query, metrics, { scoreSize: lit('md'), showMetricLabel: lit(false), wrapTitle: lit(true) },
    { height: '160px', flex: '1 1 200px', ...more_ });
const best = forModes((mode, name, hide) => score(`best_${mode}`, `Best ${name} score`, state('stats_queries', mode), measure('MAX', 'Best score'), hide));
const averages = forModes((mode, name, hide) => score(`average_${mode}`, `Average ${name} score`, state('stats_queries', mode), measure('AVG', 'Average score'), hide));
/** One line needs no legend, and a mark on each point shows a line that has only one day. */
const mineByDay = forModes((mode, name, hide) => chart(`my_${mode}`, 'Line', `My average ${name} score each day`, state('stats_queries', `my_${mode}`), measure('AVG', 'Average score'),
    { ...each('date'), extensionType: lit('line'), showMarkers: lit(true), showLegend: lit(false) }, hide));
const byPace = forModes((mode, name, hide) => chart(`pace_${mode}`, 'Horizontal bar', `Average ${name} score by pace`, state('stats_queries', mode), measure('AVG', 'Average score'),
    { ...by('pace'), extensionType: lit('bar') }, hide));
const stats = tab('stats', 'Stats', 'analytics-center-outline', [
    line('stats_filters', [
        group('stats_mode', 'Mode', MODE_ITEMS, state('stats', 'mode'), run('scores_stats')),
        node('stats_days', 'Date-Time-Interval', { labelStart: words('From'), labelEnd: words('To'), type: lit('date'), format: DAY, valueStart: state('stats', 'from'), valueEnd: state('stats', 'to'),
            enableSameDay: lit(true) }, { eventMappings: ['VALUE_START_SET', 'VALUE_END_SET'].map((e) => on('stats_days', `sn_date_time.NOW_DATE_TIME_INTERVAL#${e}`, run('scores_stats'))) }),
    ], { align: 'flex-end', css: { gap: '16px' } }),
    // A press changes the filters of the first tab. The drill-down of the platform would open a second list with other tools.
    note('stats_note', 'A press on a chart opens its shifts in the first tab. That tab holds this season only, and the charts that count shifts hold all of them. The two modes count points in their own way, so each mode has its own score charts.'),
    pair('stats_numbers', [...best, ...averages, column('week_chart_box', [weekChart(run('scores_chart'))], { css: { ...FRAME, flex: '1 1 200px', 'min-width': '0' } })]),
    pair('stats_shifts', [
        chart('shifts_by_day', 'Column', 'Shifts each day', all, measure('COUNT', 'Shifts'), { ...each('date'), extensionType: lit('bar'), showLegend: lit(false) }),
        chart('shifts_by_mode', 'Vertical bar', 'Shifts by mode', all, measure('COUNT', 'Shifts'), { ...by('mode'), extensionType: lit('bar') }),
        chart('shifts_by_pace', 'Donut', 'Standard and relaxed', all, measure('COUNT', 'Shifts'), by('pace')),
    ]),
    pair('stats_mine', mineByDay),
    pair('stats_pace', byPace),
]);

// ---- the cards of the player, in the rows that the platform calls EVAM ----

const CARD = { set: own(50), source: own(51), set_source: own(52), bundle: own(53), set_bundle: own(54), template: own(55), view: own(56) };
const cardRows = [
    row('sys_ux_composite_data', CARD.set, { name: 'Ops Floor my shifts', active: true, base_filter_label: 'Default', sort_order: 'descend' }),
    row('sys_ux_composite_datasource', CARD.source, { name: 'Ops Floor my shifts', table: SCORES, condition: `player${ME}^EQ`, sort_by: 'sys_created_on', active: true }),
    row('sys_ux_composite_data_m2m_datasource', CARD.set_source, { dataset: CARD.set, datasource: CARD.source }),
    row('sys_ux_composite_data_template_predicate_bundle', CARD.bundle, { name: 'Ops Floor shift cards', active: true }),
    row('sys_ux_composite_data_m2m_predicate_bundle', CARD.set_bundle, { dataset: CARD.set, predicate_bundle: CARD.bundle, order: 100 }),
    row('sys_ux_composite_data_template', CARD.template, { name: 'Ops Floor shift card', active: true, template: {
        component: 'now-card-evam-record',
        staticValues: { detailLabelOne: { translatable: true, key: 'Score' }, detailLabelTwo: { translatable: true, key: 'Saved' }, buttonLabel: { translatable: true, key: 'Open' } },
        mappings: { cardLabel: 'number', textHeaderLabel: 'mode', titleLabel: 'number', subtitle: 'pace', detailValueOne: 'score', detailValueTwo: 'sys_created_on' },
        actionMappings: {},
    } }),
    row('sys_ux_composite_data_template_predicate', CARD.view, { name: 'Ops Floor shift card', table: SCORES, field_list: 'number,mode,pace,score,sys_created_on', order: 100,
        predicate_bundle: CARD.bundle, ux_template: CARD.template, active: true }),
];

// ---- the page ----

const FIRST_QUERY = `mode=runbook^pace=standard${SEASON}`;
const links = relayed([go]);
const made = page(NAME, {
    collection: NAME, props: [input('mode'), input('pace'), input('tab'), SCREEN], dispatched: links.dispatched, screen: links.screen,
    scripts: [...scripts.rows, ...dayScript.rows, ...raceScripts],
    body: [column('scores_root', [
        line('scores_top', [heading('scores_title', 'High scores', '1', { styles: { default: { flex: '1 1 auto' } } }),
            button('play_button', 'Go to the Lobby', { variant: 'secondary' }, go.send({ route: 'play' }))]),
        // The search in the header of the platform refuses a player, so the page of the search has a field of its own here.
        line('find_line', [
            node('find_field', 'Input', { name: lit('find'), label: words('Find a shift or a plan'), placeholder: lit('OFS0001001, or the name of a plan'),
                value: state('find_word'), maxlength: lit(100) }, { eventMappings: [on('find_field', 'sn_input.NOW_INPUT#INPUT', setState('find_word', payload('fieldValue'))),
                on('find_field', 'sn_input.NOW_INPUT#ENTER_KEYDOWN', run('scores_search'))], styles: { default: { flex: '0 1 360px', 'min-width': '0' } } }),
            press('find_button', 'Find', 'scores_search', { variant: 'secondary' }),
        ], { align: 'flex-end' }),
        tabs('score_tabs', 'High scores', [everybody, daily, mine, stats], { selected: state('tab'), targets: [run('scores_tab')] }),
    ], { css: PAGE, props: { ariaRegionName: words('High scores') } })],
    first: {
        filters: { mode: 'runbook', pace: 'standard', place: 'all', quick: [], day: '', from: '', to: '', number: '' }, list_query: FIRST_QUERY, page_number: 0, offset: '0', total: 0,
        status: 'loading', rows: [], pills: [], view: 'cards', news: false, was_away: false, tab: 'scores',
        tile: 'count', mine_mode: 'runbook', mine_day: '', mine_query: 'mode=runbook^ORDERBYDESCsys_created_on',
        mine: { shifts: '0', best: '0', average: '0', least: 0, has_none: false, facts: [] },
        stats: { mode: 'all', from: '', to: '' }, stats_queries: { all: '', runbook: `mode=runbook${SEASON}`, live_queue: `mode=live_queue${SEASON}`,
            my_runbook: `player${ME}^mode=runbook${SEASON}`, my_live_queue: `player${ME}^mode=live_queue${SEASON}` },
        season: SEASON, find_word: '', daily: TODAY,
    },
    resources: [
        rows('high_scores', SCORES, state('list_query'), 'player,mode,pace,score,sys_created_on', { orderBy: 'score', limit: 10, offset: state('offset'),
            targets: { [READ]: [run('scores_rows')], [UNREAD]: [run('scores_unread')] } }),
        count('score_count', SCORES, state('list_query'), { [READ]: [run('scores_count')] }),
        rows('my_shifts', SCORES, `player${ME}`, 'mode,pace,score,engine_version', { limit: 100, targets: { [READ]: [run('scores_mine')] } }),
        myNumbers({ [READ]: [run('scores_mine')] }),
        cards('score_cards', CARD.set),
        watcher(SCORES, 'score>=0', [run('scores_news'), readAgain()]),
        ...dailyRead(dayScript.run),
    ],
    events: { MACROPONENT_READY: [run('scores_ready')], MACROPONENT_PROPERTY_CHANGED: [run('scores_ready')] },
    // The address keeps the filters, so that a player can send a list to somebody.
    page: { state_persistence_config: [{ name: 'filters', delegateToComponent: true, persistTo: lit('URL'), stateMapping: 'filters' }] },
});
for (const { table, fields } of made) if (table === 'sys_ux_client_script' && fields.type === 'default' && !fields.includes) fields.includes = INCLUDE;

export const records = [
    ...collection(NAME, [{ key: 'scores-next', optional: ['mode', 'pace', 'tab'] }]),
    ...go.rows,
    row('sys_ux_client_script_include', INCLUDE, { name: 'floor_scores', api_name: `${SCOPE}.floor_scores`, access: 'package_private', script_api_version: '2.0.0',
        required_translations: [], includes: '', script: source('scripts/page-scores/floor_scores.js') }),
    ...cardRows,
    ...made,
];
