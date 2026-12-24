// The search page of the game. It finds shifts and shift plans, and all of its rows stay in our scope.
// Players come here from the field on High scores: search/<id of the search view>/params/search-term/<word>. The header of the
// platform shows its results on its own page, which refuses players, unless the platform is set to use the page of the workspace.
// The title of a result comes from the list view text_search of the table, in tables.now.ts.
import { SCOPE, SCREEN, collection, id, input, lit, map, node, on, page, payload, prop, row, run, send, source, spare } from '../kit.mjs';
import { navigation, relayed } from '../shift-page.js';

const NAME = 'Ops Floor Search';
const OWNER = 'G_shell';
const READY = spare(OWNER, 41);
const PLANS = spare(OWNER, 42);
const go = navigation(NAME, spare(OWNER, 40));
const TAB = 'sn_ui_globalsearch.SN_COMPONENT_WORKSPACE_GLOBAL_SEARCH_TAB';
const app = (...address) => ({ type: 'CONTEXT_BINDING', binding: { address, category: 'app' } });

/** A press on a result opens the score sheet or the shift plan in the game. */
const { apiName, id: relayId } = go.mapping.sourceEventDefinition;
const open = send(apiName, relayId, map({ route: lit('record'), fields: map({ table: payload('table'), sysId: payload('sysId') }),
    params: lit({}), external: lit(null), multiInstField: lit(''), navigationOptions: lit(null), passiveNavigation: lit(false),
    redirect: lit(false), targetRoute: lit(''), title: lit('') }));

export const records = [
    row('sys_search_context_config', 'Ops Floor', { name: 'Ops Floor', search_engine: 'zing', search_results_limit: 10, suggestions_to_show_limit: 10,
        enable_exact_match: true, hit_highlighting: false, show_tab_counts: true, collapse_attachment: true, spell_check: false,
        show_disabled_facets: false, log_signals_server_side: false, filter_genius_results_by_search_source: false }),
    row('sys_search_source', 'Ops Floor scores', { name: 'Shifts', source_table: `${SCOPE}_score`, active: true }),
    row('m2m_search_context_config_search_source', 'Ops Floor scores', { search_context_config: id('sys_search_context_config', 'Ops Floor'),
        source: id('sys_search_source', 'Ops Floor scores'), order: 100 }),
    // The access rules of the table decide which plans a player finds.
    row('sys_search_source', PLANS, { name: 'Shift plans', source_table: `${SCOPE}_plan`, active: true }),
    row('m2m_search_context_config_search_source', spare(OWNER, 43), { search_context_config: id('sys_search_context_config', 'Ops Floor'), source: PLANS, order: 200 }),
    ...collection(NAME, [{ key: 'search', fields: ['globalSearchViewConfigId'], optional: ['searchTerm'] }]),
    ...go.rows,
    ...page(NAME, {
        collection: NAME,
        props: [input('searchTerm'), input('globalSearchViewConfigId', { mandatory: true }), SCREEN],
        body: [node('search_results', 'Workspace global search tab', {
            term: prop('searchTerm'), globalSearchViewConfigId: prop('globalSearchViewConfigId'),
            globalSearchDataConfigId: app('globalSearchDataConfigId'), hideSearchResultsCount: lit(false),
        }, { eventMappings: [on('search_results', `${TAB}#RECORD_CLICKED`, open), on('search_results', `${TAB}#SEARCH_SUCCEEDED`, run(READY))] })],
        scripts: [{ name: READY, label: 'search_ready', code: source('scripts/search/search_ready.js') }],
        ...relayed([go]),
    }),
];
