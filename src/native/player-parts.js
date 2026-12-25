// The builders that the player pages share: Lobby, High scores, How to play and the pages of the two collections.
import { ENGINE_VERSION } from '../client/game/engine/config.js';
import { SQUARES } from '../client/game/squares.js';
import { TEXT } from '../client/game/text.js';
import {
    SCOPE, box, button, call, concat, equal, id, inside, list, lit, map, node, on, repeat, run, send, setState, source, spare, state, text, viewport, words,
} from './kit.mjs';
import { FRAME, PREFERENCE, SAVE_PREFERENCE, column, heading, line, paragraph, preferences, relay, resource, type, when } from './shift-page.js';

export const SCORES = `${SCOPE}_score`;
export const PLANS = `${SCOPE}_plan`;
/** Season 2 counts points in another way, so a best score is only compared with scores of the same engine. The scripts get it from a state. */
export const SEASON = `^engine_version=${ENGINE_VERSION}`;
export const ME = 'DYNAMIC90d1921e5f510100a9ad2572f2b477fe'; // the filter "is (dynamic) Me"
export const MODES = { runbook: TEXT.modes.runbook.name, live_queue: TEXT.modes.live_queue.name };
export const PACES = { standard: TEXT.paces.standard.name, relaxed: TEXT.paces.relaxed.name };
export const choices = (names) => Object.entries(names).map(([id, label]) => ({ id, label }));
/** What a player does in a mode, in three steps: [name, words]. */
export const MODE_STEPS = {
    runbook: [['First', 'Watch the squares light up.'], ['Then', 'Press them in the same order.'], ['After that', 'Keep your points, or add a step to win more.']],
    live_queue: [['First', 'Tickets land on the squares.'], ['Then', 'Press each one before its bar of time runs out.'], ['But', 'Never press HOLD.']],
};

// ---- data ----

export const READ = 'sn_uxf.DATA_FETCH_SUCCEEDED';
export const UNREAD = 'sn_uxf.DATA_FETCH_FAILED';
export const DONE = 'sn_uxf.DATA_OP_SUCCEEDED';
export const FAILED = 'sn_uxf.DATA_OP_FAILED';
const BROKER = {
    look_up: 'b997a84053021010cbc2ddeeff7b1228', count: '546cccd25310101024e5ddeeff7b123b', save_preference: SAVE_PREFERENCE, create: 'beda4252770300108d070d74c810618f', update: '9b4b978353211010cbc2ddeeff7b1245',
    remove: '00cd9b8353211010cbc2ddeeff7b1205', watcher: 'bba46ec077223010f5025df90f5a9920', cards: 'e6af35d9dbb810106b3982c9689619e5',
    my_numbers: 'b6d2b624841c7268e2b1095a856cb4b9', plan_cards: id('sys_ux_data_broker_composite', 'plan_cards'),
};
/**
 * Reads rows. It runs when the page opens, and again when `query` changes.
 * `query` must be one text or one state: a joined text with a state in it does not run again.
 */
export const rows = (elementId, table, query, fields, { orderBy = 'sys_created_on', sortType = 'desc', limit = 10, offset = lit(null), targets, eager = true } = {}) =>
    resource(elementId, BROKER.look_up, 'COMPOSITE', { table: lit(table), encodedQuery: typeof query === 'string' ? lit(query) : query,
        returnFields: lit(fields), orderBy: lit(orderBy), sortType: lit(sortType), limit: lit(String(limit)), offset, queryCategory: lit(''),
        returnFieldMetadata: lit(false) }, { eager, targets });
/** The true number of rows. The look-up gives only the rows of one page. */
export const count = (elementId, table, query, targets) => resource(elementId, BROKER.count, 'GRAPHQL', { table: lit(table),
    encodedQuery: typeof query === 'string' ? lit(query) : query, groupBy: lit(''), returnRowCount: lit(true) }, { eager: true, targets });
export const myNumbers = (targets) => resource('my_numbers', BROKER.my_numbers, 'REST', {}, { eager: true, targets });
/** Reads the own numbers again. `more` can hold a `conditional`. */
export const numbersAgain = (more) => call('my_numbers', BROKER.my_numbers, 'REFRESH', lit({}), more);
/** A stock writer uses only what the script sends with EXECUTE. */
export const writer = (elementId, kind, targets) => resource(elementId, BROKER[kind], 'GRAPHQL', kind === 'save_preference'
    ? { name: lit(PREFERENCE), value: lit('') } : { table: lit(PLANS) }, { targets });
/** Our own Composite broker: the plans that fit the chosen mode and pace come first. A changed input runs it again. */
export const planCards = (query, mode, pace, targets) => resource('plan_cards', BROKER.plan_cards, 'COMPOSITE', { query: lit(query), mode, pace }, { eager: true, targets });
export const watcher = (table, conditions, targets) => resource('score_watcher', BROKER.watcher, 'CLIENT_STATE',
    { table: lit(table), filterConditions: lit(conditions), subscribe: lit(true) },
    { eager: true, targets: { 'sn_record_watcher.RECORD_WATCHER#MESSAGE_RECEIVED': targets } });
export const cards = (elementId, definition) => resource(elementId, BROKER.cards, 'COMPOSITE', { evamDefinitionId: lit(definition),
    filterPreference: lit(''), pageCursor: lit(''), pageNumber: lit('0'), pageSize: lit('6') }, { eager: true });

// ---- windows ----

const WINDOW = {
    name: 'MODAL_SELECTED', apiName: 'sn_canvas_core.MODAL_SELECTED', sysId: '882eed4091382d3a41f1bb3f382ae089', label: 'Open or close modal dialog',
    keys: { bare: 'boolean', displayOptions: 'json', headerLabel: 'string', modalId: 'string', preserveState: 'boolean', showModal: 'boolean',
        viewportElementId: 'string', viewportFields: 'json', viewportParams: 'json', viewportRoute: 'string' },
};
/** Opens and closes the windows of a page: windows.open('rules_window', 'Rules'). */
export function windowsOf(pageName) {
    const link = relay(pageName, WINDOW, `MODAL_SELECTED_RELAY, on ${pageName}`);
    const show = (elementId, showModal, headerLabel = '') => link.send({ modalId: `[component-id$='${elementId}']`, showModal, headerLabel, bare: false,
        preserveState: false });
    return { ...link, open: (elementId, title) => show(elementId, true, title), close: (elementId) => show(elementId, false) };
}
/** A window with its own content. It loads when it opens. */
export const window_ = (elementId, children, { size = 'lg', closed = [] } = {}) => node(elementId, 'Custom modal',
    { size: lit(size), defer: lit(true), enableResizable: lit(true) },
    { eventMappings: closed.length ? [on(elementId, 'sn_uxf_page.CANVAS_MODAL#CLOSED', ...closed)] : [],
        ...inside([column(`${elementId}_content`, children, { css: { padding: '16px' } })]) });

// ---- parts ----

/** Children that go into named slots of their parent have no layout of their own. */
export const slotted = (children) => ({ overrides: { composition: children } });
/** A part that the player can fold. */
export const fold = (elementId, label, children, more, collapsed = lit(true)) => node(elementId, 'Stylized Container', { label: words(label), canCollapse: lit(true), collapsed,
    border: lit(true), ariaRegionName: words(label), expandButtonTooltipContent: words(`Show: ${label}`), collapseButtonTooltipContent: words(`Hide: ${label}`) },
{ ...more, ...inside([column(`${elementId}_content`, children, { css: { padding: '16px' } })]) });
export const note = (elementId, value, more) => paragraph(elementId, value, type(14), more);
export const strong = (elementId, value, more) => paragraph(elementId, value, type(16, 'font-weight: 700;'), more);
export const change = (elementId, component, event, props, ...targets) => node(elementId, component, props, { eventMappings: [on(elementId, event, ...targets)] });
export const select = (elementId, label, names, selected, ...targets) => change(elementId, 'Select', 'sn_select.NOW_SELECT#SELECTED_ITEM_SET',
    { label: words(label), items: lit(choices(names)), selectedItem: selected, search: lit('none') }, ...targets);
/** The buttons stand in a grid that fills the width of the part. With no width of its own, the grid has one column. */
export const group = (elementId, label, items, selected, ...targets) => node(elementId, 'Grouped button',
    { label: words(label), items: lit(items), select: lit('single'), selectedItems: list(selected), variant: lit('secondary-selection') },
    { eventMappings: [on(elementId, 'sn_grouped_button.NOW_GROUPED_BUTTON#SELECTED_ITEMS_SET', ...targets)],
        styles: { default: { flex: '0 1 auto', width: `${items.length * 124}px`, 'max-width': '100%' } } });
/** A page uses the width of the window. Only a very wide window leaves space at the side. */
export const PAGE = { padding: '16px', 'max-width': '1680px' };
/** Two parts side by side. They stand under each other when the page is narrow. */
export const pair = (elementId, children, more) => line(elementId, children, { align: 'stretch', ...more });
export const WIDE = { flex: '2 1 480px', 'min-width': '0' };
export const NARROW = { flex: '1 1 280px', 'min-width': '0' };
export const panel = (elementId, children, css = NARROW, more) => column(elementId, children, { css: { ...FRAME, ...css }, ...more });
/** The list of a table without the tools that a player does not need. */
export const smallList = (elementId, title, table, columns, { query = lit(''), fixed = lit(''), limit = 5, targets = [], refresh, ...more } = {}) => node(elementId, 'List - Simple', {
    table: lit(table), listTitle: words(title), columns: lit(columns), query, fixedQuery: fixed, limit: lit(limit), maxColumns: lit(6), highlightedValueConfigId: lit(''),
    followFilters: lit(false), hideViewAll: lit(true), hidePersonalization: lit(true), hideInlineEditing: lit(true), hideRowSelector: lit(true), hideColumnGrouping: lit(true),
    hideHighlightContent: lit(true), hideEmptyStateImage: lit(true), wordWrap: lit(true), ...(refresh ? { refreshRequested: refresh } : {}),
}, { eventMappings: targets.length ? [on(elementId, 'sn_record_list_con.NOW_RECORD_LIST_CONNECTED#ROW_CLICKED', ...targets)] : [], ...more });

/**
 * The chart "Shifts this week". The page names only the saved row, and the platform gives its settings.
 * A chart draws nothing while its part has no height.
 */
export const weekChart = (...targets) => node('week_chart', 'Saved data visualization', { sysId: lit(spare('F_leads_and_charts', 14)), filterConfigurations: lit(null) }, {
    styles: { default: { height: '160px', width: '100%' } },
    eventMappings: [on('week_chart', 'sn_par_saved_data.SN_PAR_SAVED_DATA_VISUALIZATION#ITEM_CLICKED', ...targets)],
});

/** Tabs that stand on this page: tab(id, label, icon, children). Only the open tab is on the page. */
export const tab = (id, label, icon, children) => ({ id, label, icon, children });
/** The platform draws the body of a tab as inline, so without `block` its padding takes no space and the first label touches the line. */
export const tabs = (elementId, label, entries, { selected, targets = [] } = {}) => node(elementId, 'Tabs',
    { items: lit([]), ariaLabel: words(label), ...(selected ? { selectedTab: selected } : {}) }, {
        items: entries.map(({ id, label: name, icon }, i) => ({ icon, id, label: words(name), order: (i + 1) * 100, type: 'local' })),
        eventMappings: targets.length ? [on(elementId, 'now_uxf_tab_set.UXF_TAB_SET#TAB_SELECTED', ...targets)] : [],
        overrides: { composition: entries.map(({ id, children }) => column(id, children, { slot: id, name: id, css: { display: 'block', padding: '16px 0' }, gap: '16px' })), layout: null },
    });

// ---- pictures ----

const attributes = (shape) => Object.entries(shape).map(([name, value]) => ` ${name}='${value}'`).join('');
/** Our own drawing of a service. It has a white ground, because the ink of a picture does not follow the theme. */
const drawing = ({ shapes }) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32' width='64' height='64'><rect width='32' height='32' fill='#fff'/><g fill='none' stroke='#000'>${
    shapes.map(([tag, shape]) => `<${tag}${attributes(shape)}/>`).join('')}</g></svg>`)}`;
/** The image part takes a full line of its parent, so each picture gets a width of its own. */
export const picture = (elementId, src, alt, size = 64) => node(elementId, 'Image',
    { src, alt, fit: lit('contain'), position: lit('center center'), width: lit(size), height: lit(size) },
    { styles: { default: { flex: '0 0 auto', width: `${size}px` } } });
/** The twelve services with their key, picture and place in the order from the foundation to the front door. */
export const SERVICES = SQUARES.map((square) => ({ id: square.code, name: square.name, key: square.keyLabel, picture: drawing(square) }));

/** A group of three best scores: a page of a collection, so that more than one page can show it. */
export const EMBEDDED = { id: spare('D_player_pages', 0), name: 'Ops Floor embedded pages' };
export const point = ({ id, name }) => ({ controllerDependencyMap: {}, name, sysId: id });
/** A place for a page of a collection. It stays empty until a handler loads a route. */
export const areaFor = (elementId, collection) => viewport(elementId, { propertyValues: { pageCollectionMode: lit(true) }, extensionPoints: [point(collection)] });

// ---- scripts ----

/** The scripts of a page: { name: { id, texts } } in the folder of the page. `ids` gives the row of each script. */
export const scriptsOf = (folder, ids, { includes = [] } = {}) => ({
    rows: Object.entries(ids).map(([label, name]) => ({ name, label, code: source(`scripts/${folder}/${label}.js`), includes })),
    run: (label) => { if (!ids[label]) throw new Error(`no script ${label}`); return run(ids[label]); },
});
export const NOTICE = { apiName: 'sn_uxf_page.NOW_UXF_PAGE#ADD_NOTIFICATIONS', sysId: '49fe7d575f983bb3f8eea3fa8d40694c' };
export { FRAME, PREFERENCE, button, box, column, concat, equal, heading, line, list, lit, map, node, on, paragraph, preferences, repeat, resource, send, setState, state, text, type, when, words };
