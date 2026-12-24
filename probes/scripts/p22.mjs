// P22, part by part. Each group of parts is a page of its own, so one part that breaks stops only its group.
// All values are neutral samples about the services of the game.
import { box, inside, slotted, list, lit, map, node, on, part, report, row, text, title, words } from './kit2.mjs';

const ITEMS = 'x_906694_ofprobe_item';
// Events that fire by themselves or too often for the report.
const QUIET = /SCROLL|INPUT$|MOUSE|RESIZ|DRAG|HOVER|VISIBLE$|RENDERED|FOCUSED|SELECTION_CHANGED|METADATA|DATA_FETCH_REQUESTED|HIDDEN$/;

const CHOICES = [{ id: 'dns', label: 'DNS' }, { id: 'power', label: 'Power' }, { id: 'email', label: 'Email' }];
const FACTS = [{ label: 'Service', value: { type: 'string', value: 'DNS' } }, { label: 'Result', value: { type: 'highlighted-value', label: 'Kept', status: 'positive', showIcon: true } }];
const link = (label, route) => ({ label, value: { route, fields: {} }, type: 'route', startsWith: { icon: 'headset-outline', align: 'center' }, endsWith: {}, opensWindow: false, configAria: {}, download: false });
const linkHead = { type: 'link', hasIcon: true, icon: { name: 'bundle-outline', placement: 'inline', alignment: 'left' }, label: '', link: { label: 'Probe pages', type: 'route', value: { route: 'round-2', fields: {} }, opensWindow: false, configAria: {}, download: false } };
const DAY = Date.UTC(2026, 0, 5, 9);
const HOUR = 3600000;
const inner = (id, message, more = {}) => text(id, message, undefined, more);
const slotText = (id, message, slot = null) => box(id, [inner(`${id}_text`, message)], { slot, css: { padding: '8px' } });

const SOURCE = list(map({ allowRealTime: lit(true), filterQuery: lit(''), id: lit('probe_items'), isDatabaseView: lit(false), label: words('Probe Item'), reportSourceSysId: lit(null),
    sourceType: lit('table'), tableOrViewName: lit(ITEMS) }));
const METRIC = list(map({ aggregateFunction: lit('COUNT'), axisId: lit('primary'), dataSource: lit('probe_items'), id: lit('probe_count'), label: words('Items'),
    numberFormat: lit({ customFormat: false }) }));
const GROUP = lit([{ groupBy: [{ dataSource: 'probe_items', groupByField: 'state', isPaBucket: false, isRange: false }], maxNumberOfGroups: 'ALL', numberOfGroupsBasedOn: 'NO_OF_GROUP_BASED_ON_PER_METRIC', showOthers: false }]);
/** The settings of a chart over the probe items, in the form that UI Builder writes. */
export const chartOf = (message) => ({ dataSources: SOURCE, metrics: METRIC, groupBy: GROUP, headerTitle: words(message), showHeader: lit(true), followFilters: lit(false),
    enableDrilldown: lit(false), sortBy: lit('value'), colorConfig: lit({ type: 'default' }) });

// component: [settings] or [settings, children, more]. A child names the slot of its parent, when the slot has a name.
const GROUPS = [
    ['texts', 'Texts and values', {
        'Label value': [{ label: words('Service'), value: words('DNS') }],
        'Label value tabbed': [{ items: lit(FACTS) }],
        'Label value stacked': [{ items: lit(FACTS), align: lit('vertical') }],
        'Highlighted value': [{ label: words('Kept'), color: lit('positive'), variant: lit('tertiary'), icon: lit('circle-check-outline'), tooltipContent: words('The change was kept') }],
        'Display value block': [{ title: words('Score'), items: lit(FACTS), layoutType: lit('distributed'), hideLabels: lit(false), displayInline: lit(false), maxLinesPerValue: lit(1), rowsBeforeToggleShown: lit(1) }],
        Badge: [{ value: lit(5), status: lit('low'), variant: lit('primary') }],
        Pill: [{ label: words('DNS'), interaction: lit('select'), canDismiss: lit(true), icon: lit('circle-exclamation-outline') }],
        'Pill list': [{ title: words('Services'), pills: lit([{ id: 'dns', label: 'DNS', value: 'dns' }, { id: 'power', label: 'Power', value: 'power' }]), maxPillLimit: lit(5) }],
        'Text link': [{ label: words('Back to the first page'), href: lit('/now/ops-floor-probes/round-2'), opensWindow: lit(false) }],
        Message: [{ alignment: lit('adaptive') }, [slotText('message_words', 'Close the change or add a step.', 'message')]],
        'Confirmation message': [{ header: words('The score is saved'), caption: words('Place 3 of 10'), primaryActionLabel: words('Play again'), secondaryActionLabel: words('See the list'), icon: lit('circle-check-outline'), iconStatus: lit('positive') }],
        'Empty state': [{ heading: lit({ label: 'No shifts yet' }), content: words('Play one shift first.'), illustration: lit('no-data'), actions: lit([{ id: 'play', label: 'Play', variant: 'primary' }]) }],
        Alert: [{ status: lit('warning'), icon: lit('circle-info-outline'), header: words('Not saved'), content: words('The score is still on this page.'), action: lit({ type: 'acknowledge', label: 'Save again' }), textLinkProps: lit(null) }],
    }],
    ['pictures', 'Pictures, progress and loaders', {
        Image: [{ src: lit("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='60'%3E%3Crect width='120' height='60' fill='rgb(0,76,153)'/%3E%3C/svg%3E"), alt: words('A blue sign'), fit: lit('contain'), position: lit('center center'), width: lit(120), height: lit(60) }],
        Icon: [{ icon: lit('circle-question-outline') }],
        'Animated Icon': [{ icon: lit('ai-sparkle-fill') }],
        Illustration: [{ illustration: lit('completed-tasks'), alt: words('All work is done') }],
        Avatar: [{ userName: words('Player One'), presence: lit('available'), tooltipContent: words('Player One'), interaction: lit('none') }],
        'Progress bar': [{ label: words('Hour 3 of 8'), value: lit(3), max: lit(8) }],
        Stepper: [{ items: lit([{ id: 'watch', label: 'Watch', progress: 'done' }, { id: 'press', label: 'Press', progress: 'partial' }, { id: 'close', label: 'Close', progress: 'none' }]) }],
        'Star rating': [{ rating: lit(4), stars: lit(5), readOnly: lit(false), ariaLabel: words('Rate the shift') }],
        Loader: [{ label: words('Loading the shift'), action: words('Stop') }],
        'Loader Custom': [{ label: words('Counting the points'), announceLabel: lit(true) }],
        'Skeleton Loader': [{}],
        'Skeleton Loader Custom': [{ shape: lit('rectangle'), lines: lit(3) }],
        Spacer: [{}],
    }],
    ['buttons', 'Buttons and choices', {
        'Button iconic': [{ icon: lit('magnifying-glass-outline'), tooltipContent: words('Find a shift'), configAria: lit({ button: { 'aria-label': 'Find a shift' } }) }],
        'Button bare': [{ label: words('Show the rules') }],
        'Button stateful': [{ icon: lit('audio-outline'), tooltipContent: words('Sound'), configAria: lit({ button: { 'aria-label': 'Sound' } }) }],
        'Button circular': [{ icon: lit('chat-fill'), tooltipContent: words('Pause'), configAria: lit({ button: { 'aria-label': 'Pause' } }) }],
        Dropdown: [{ items: lit(CHOICES), placeholder: words('Service'), label: words('Service'), select: lit('single') }],
        'Split button': [{ label: words('Play again'), items: lit([{ id: 'mode', label: 'Change the mode' }, { id: 'pace', label: 'Change the pace' }]), tooltipContent: lit({ action: 'Play again', trigger: 'More' }) }],
        'Grouped button': [{ items: lit([{ id: 'standard', label: 'Standard' }, { id: 'relaxed', label: 'Relaxed' }]), select: lit('single'), label: words('Pace') }],
        'Flyout Menu': [{ items: lit([{ id: 'help', label: 'Help', flyoutItems: [{ id: 'keys', label: 'Keys' }] }, { id: 'leave', label: 'Leave' }]) }, [node('flyout_trigger', 'Button', { label: words('More') }, { slot: 'trigger' })]],
        Toggle: [{ label: words('Say each step'), checked: lit(false) }],
        Checkbox: [{ label: words('Remember my choice'), checked: lit(false) }],
        'Radio buttons': [{ name: lit('mode'), label: words('Mode'), options: lit([{ id: 'runbook', label: 'Runbook', checked: true }, { id: 'live', label: 'Live Queue' }]), value: lit('runbook') }],
        'Link set': [{ heading: lit(linkHead), links: lit([link('P8 page', 'p8-server'), link('P16 page', 'p16-data')]) }],
        'Link set group': [{ heading: words('Probe pages'), items: lit([{ heading: linkHead, links: [link('P8 page', 'p8-server')] }]) }],
        Feedback: [{ loadState: lit('NONE'), positiveFeedback: lit({ heading: 'What was good?', items: [{ type: 'checklist', value: [{ id: 'one', label: 'Clear', checked: false }] }] }),
            negativeFeedback: lit({ heading: 'What was bad?', items: [{ type: 'checklist', value: [{ id: 'one', label: 'Too fast', checked: false }] }] }) }],
    }],
    ['fields', 'Fields', {
        Textarea: [{ label: words('Note'), value: lit(''), rows: lit(3) }],
        Select: [{ label: words('Service'), items: lit(CHOICES), search: lit('none') }],
        Typeahead: [{ label: words('Find a service'), items: lit(CHOICES), search: lit('contains') }],
        'Typeahead multi': [{ label: words('Find services'), items: lit(CHOICES), search: lit('contains') }],
        'Date-Time': [{ label: words('Day of the shift'), type: lit('date'), format: lit('yyyy-MM-dd') }],
        'Date-Time-Interval': [{ labelStart: words('From'), labelEnd: words('To'), type: lit('date'), format: lit('yyyy-MM-dd') }],
        'Mini Calendar': [{ label: words('Calendar'), format: lit('yyyy-MM-dd'), value: lit('2026-01-05') }],
        'Color picker': [{ includeTabs: lit(['swatches']), includeButtons: lit(['cancel', 'save']), palette: lit([{ value: '#004C99' }, { value: '#B00020' }]) }],
        'Color selector': [{ triggerType: lit('button'), colorName: words('Ground'), colorGroups: lit([{ label: '', subGroups: [{ label: 'Colors', colors: [{ hex: '#004C99', id: 'blue', label: 'Blue' }] }] }]) }],
        'Digital signature': [{ agreementText: words('I kept the change.'), legalText: words('Sample text only.'), typedSignature: words('Player One'), drawnSignature: lit([]), hideSaveSignature: lit(true) }],
        'Now Code Editor': [{ language: lit('javascript'), content: lit('const service = "DNS";'), readOnly: lit(true), scope: lit('x_906694_ofprobe') }],
        'Record lookup': [{ table: lit(ITEMS), searchFields: lit('number,title'), selectedFields: lit('number,title,state'), heading: words('Find an item'), searchLabel: words('Item'), allowCreateNew: lit(false), allowEdit: lit(false) }],
    }],
    ['boxes', 'Cards and boxes', {
        'Stylized Container': [{ label: words('A folded box'), canCollapse: lit(true), collapsed: lit(false), border: lit(true) }, [slotText('stylized_in', 'Text in the box')]],
        'Card Base Container': [{ size: lit('sm'), interaction: lit('none') }, [
            node('card_header', 'Card Base Header', { heading: lit({ label: 'Shift 12', size: 'md' }), tagline: lit({ label: 'Runbook', icon: 'document-outline' }), caption: lit({ label: 'Score 850' }), dropdowns: lit([{ id: 'more', label: 'More', icon: 'ellipsis-v-outline', items: [{ id: 'open', label: 'Open' }] }]) }),
            node('card_divider', 'Card Base Divider', {}), node('card_actions', 'Card Base Actions', { items: lit([{ label: 'Drop', variant: 'secondary-negative' }, { label: 'Keep', variant: 'secondary-positive' }]) })]],
        'Template card': [{ heading: lit({ label: 'Shift 13', level: 3 }), tagline: lit({ label: 'Live Queue', icon: 'tree-view-long-outline' }), actions: lit([{ id: 'open', label: 'Open' }]), content: lit([{ label: 'Score', value: { type: 'string', value: '640' } }]), footerContent: lit({ label: 'Place', value: '4', reversed: false }) }],
        Accordion: [{ headingLevel: lit(3), expandSingle: lit(true) }, ['One', 'Two'].map((name) => node(`accordion_${name.toLowerCase()}`, 'Accordion Item',
            { header: lit({ label: `Rule ${name}`, variant: 'primary', weight: 'normal', size: 'md' }), caption: lit(null) }, { ...slotted([slotText(`accordion_in_${name.toLowerCase()}`, `Text of rule ${name}`, 'content')]) }))],
        Collapse: [{ expanded: lit(true) }, [slotText('collapse_in', 'Text that can fold')]],
        'Resizable panes': [{ panesPosition: lit('left-right'), defaultDividerPosition: lit(40), displayDividerButton: lit(true) }, [slotText('pane_left', 'Left pane', 'left'), slotText('pane_right', 'Right pane', 'right')]],
        Carousel: [{ carouselTitle: words('Three facts'), linkText: words('See all'), enableAutoScroll: lit(false) }, [1, 2, 3].map((i) => slotText(`slide_${i}`, `Fact ${i}`, 'content'))],
        'Stackable Side By Side Panel': [{ initialMode: lit('stacked'), mode: lit('side-by-side'), sideBySideMinWidthPx: lit(500) }, [slotText('side_left', 'Left or top', 'sbs-left-top'), slotText('side_right', 'Right or bottom', 'sbs-right-bottom')]],
        'Contact card': [{ avatarSrc: lit(''), headingName: words('Player One'), headingBadges: lit([{ label: 'On shift', color: 'positive' }]), subHeadingTitles: lit([{ label: 'Change manager' }]), subHeadingBadges: lit([]), content: lit([{ label: 'Best score', value: '850', clickable: true, id: 'best' }]), ariaLabel: words('Player One') }],
        'Related content': [{ heading: lit({ label: 'Read more' }), items: lit([{ title: { label: 'How a change works', variant: 'primary', href: '/now/ops-floor-probes/round-2', opensWindow: 'false' }, text: 'Sample text.', icon: 'document-outline', fields: [{ text: '4', type: 'rating' }] }]) }],
        'Nested comments': [{ comments: lit([{ sys_id: 'c1', id: 'c1', parentId: null, content: 'The DNS change failed.', user: { name: 'Player One' }, userName: 'Player One', createdOn: '2026-01-05 09:00:00', children: [] }]), userInformation: lit({ userName: 'Player One' }), actions: lit([]) }],
    }],
    ['lists', 'Lists, trees and filters', {
        'List - Simple': [{ table: lit(ITEMS), listTitle: words('Items'), columns: lit('number,title,state,points'), query: lit(''), fixedQuery: lit(''), highlightedValueConfigId: lit(''), limit: lit(5) }],
        'Presentational List': [{ layout: lit('list'), columnDefinitions: lit({ service: { id: 'service', label: 'Service', type: 'string' }, state: { id: 'state', label: 'State', type: 'string' } }),
            rowDefinitions: lit({ r1: { id: 'r1', cells: { service: { value: 'dns', displayValue: 'DNS' }, state: { value: 'up', displayValue: 'Up' } } } }) }],
        'Pagination control': [{ total: lit(45), pageSizes: lit([10, 20]), selectedPage: lit(0), selectedPageSize: lit(10) }],
        'Content tree': [{ items: lit([{ id: 'network', label: 'Network', children: [{ id: 'dns', label: 'DNS' }, { id: 'power', label: 'Power' }] }]), expandedItems: lit([['network']]), configAria: lit({ tree: { 'aria-label': 'Services' } }) }],
        'List selector': [{ mode: lit('manual'), viewType: lit('dotWalk'), tableName: lit(ITEMS), itemsRoot: lit(ITEMS), items: lit({ [ITEMS]: { number: { label: 'Number' }, title: { label: 'Title' }, state: { label: 'State' } } }), selectedItems: lit([[{ id: 'number', label: 'Number' }]]) }],
        'Condition Builder': [{ componentVersion: lit('1'), tableName: lit(ITEMS), encodedQuery: lit('state=ready') }],
        'Predicate Builder': [{ builderType: lit('CONDITION_BUILDER'), predicateComposition: lit({}), decodedQuery: lit({}) }],
        'Quick Filter': [{ filters: lit({ state: { displayValue: 'State', values: [{ value: 'draft', displayValue: 'Draft' }, { value: 'ready', displayValue: 'Ready' }] } }), selectedFilters: lit([]) }],
        'Tab filter': [{ searchFilters: lit([{ id: 'all', label: 'All', value: 'all', count: 3 }, { id: 'ready', label: 'Ready', value: 'ready', count: 1 }]), sortFilters: lit([]), selectedFilters: lit(['all']) }],
        'Search facets': [{ facets: lit([{ id: 'state', label: 'State', items: [{ id: 'ready', label: 'Ready', count: 1 }] }]), selectedOptions: lit([]), searchTerm: lit(''), isLoading: lit(false), label: words('Filters') }],
        'Kanban Board': [{ lanes: lit(['Open', 'Closed'].map((name) => ({ id: name.toLowerCase(), title: name, name, options: { board_type: 'FREEFORM', is2DBoard: false, lane_count: 1, total_lane_count: 1 } }))),
            cards: lit([{ id: 'c1', laneId: 'open', title: 'DNS change', position: 0 }]), swimlanes: lit([]), laneDraggable: lit(false) }],
        Comparator: [{ mode: lit('diff'), comparisonData: lit([{ name: 'plan', contentType: 'string', heading: 'Plan', originalContent: 'Close DNS first.', changedContent: 'Close Power first.' }]) }],
        'Data row': [{ title: words('Data row, no data'), layout: lit('horizontal'), data: lit({}), noDataMessage: words('No shifts.') }],
        'Data set': [{ title: words('Data set, no data'), data: lit({}), emptyMessage: words('No shifts.'), emptyMessageBody: words('Play one shift first.') }],
    }],
    ['charts', 'Charts and maps', {
        'Vertical bar': [chartOf('Items by state, vertical bar')], Column: [chartOf('Items by state, columns')], 'Horizontal bar': [chartOf('Items by state, horizontal bar')], Line: [chartOf('Items by state, line')],
        Donut: [chartOf('Items by state, ring')], 'Pivot Table': [chartOf('Items by state, table')],
        'Node map': [{ nodes: lit([['n1', 'Network'], ['n2', 'DNS'], ['n3', 'Email']].map(([id, name]) => ({ id, viewData: { primaryLabel: name, secondaryLabel: 'Up' } }))),
            edges: lit([{ id: 'e1', sourceId: 'n1', targetId: 'n2' }, { id: 'e2', sourceId: 'n2', targetId: 'n3' }]), nodeMacroponent: lit('b6e01a3f88f6f797ce96442b4776bc5e'),
            clusterMacroponent: lit('9d0731b824d3492d84b0279a186fe78a'), nodeShape: lit('rectangle'), layout: lit('hierarchical-topdown'), nodeSpacing: lit(250) }],
        Timeline: [{ formattedStartDate: lit('2026-01-05 08:00:00'), formattedEndDate: lit('2026-01-05 18:00:00'), formattedDisplayStartDate: lit('2026-01-05 08:00:00'), formattedDisplayEndDate: lit('2026-01-05 18:00:00'),
            eventData: lit([{ name: 'Ticket', icon: 'headsetOutline', iconHref: '', color: '', label: 'Ticket', labelPlural: 'Tickets', events: [{ timestamp: DAY + HOUR, description: 'Ticket for DNS', data: {} }] }]),
            rangeData: lit([{ name: 'Change', color: '#004C99', label: 'Change', ranges: [{ start: DAY, end: DAY + 3 * HOUR, description: 'Change on Power', data: {} }] }]) }],
    }],
];

/** The labels of all parts, for the tests. */
export const PARTS = GROUPS.flatMap(([, , group]) => Object.keys(group));

export function partPages({ page, tools_, game }) {
    return GROUPS.map(([key, name, group]) => {
        const t = tools_(`p22_${key}`);
        const boxes = Object.entries(group).map(([label, [settings, children, more = {}]]) => {
            const elementId = `part_${label.toLowerCase().replace(/[^a-z]+/g, '_')}`;
            const heard = part(label).events.filter((e) => !QUIET.test(e)).map((e) => on(elementId, e, t.note));
            const tall = ['Now Code Editor', 'Node map', 'Timeline', 'Kanban Board', 'Resizable panes'].includes(label) || key === 'charts';
            return box(`box_${elementId}`, [title(`name_${elementId}`, label, '2'), box(`frame_${elementId}`, [node(elementId, label, settings, { eventMappings: heard,
                ...(children ? (children.some((c) => c.slot) ? slotted : inside)(children) : {}), ...more })], { css: tall ? { height: '320px', overflow: 'auto' } : {} })],
            { css: { border: '1px solid', padding: '12px' } });
        });
        const route = `p22-${key}`;
        page({ key: `p22_${key}`, route, title: `P22 ${name}`,
            note: 'For each part: is it drawn with our words, can you use it with Tab, Enter, Space and the arrow keys, and does the screen reader say its name? Then do it again in dark mode.',
            states: { game: game(`P22 ${name}`, []) }, body: [row('controls', [t.press('mark', 'Mark this moment in the report', [], 'primary'), t.reset()]), ...boxes, report()] });
        return [route, `P22 ${name}`];
    });
}
