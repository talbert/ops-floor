// The shell of the game: audiences, page properties and the notice on the bell.
// The installed page properties (toolbar, tabs, header, footer) stay in src/fluent/experience.now.ts.
// Their new values stand in ../assets/shell-properties.json.
import { SCOPE, id, ids, row, source, spare } from '../kit.mjs';

const OWNER = 'G_shell';
const REGISTRY = ids.installed.registry;
const SCORE = `${SCOPE}_score`;
const PLAYERS = id('sys_ux_applicability', 'Ops Floor players');

// ---- audiences ----

const audience = (name, description, role) => row('sys_ux_applicability', name, {
    name, description, active: true, role_names: `${SCOPE}.${role}`, api_name: `${SCOPE}.${name}`, sys_domain: 'global' });

// ---- page properties ----

/** One setting of an experience. The install runs no rule, so unique_name and required_translations are written here. */
export const property = (key, page, name, type, value, texts = []) => row('sys_ux_page_property', key, {
    page, name, type, order: 1000, sys_domain: 'global', sys_domain_path: '/', unique_name: `${SCOPE}.${page}.root.global.${name}`,
    required_translations: JSON.stringify(texts.map((message) => ({ message, code: '', comment: '' }))),
    value: type === 'json' ? JSON.stringify(value, null, 4) : String(value) });
const setting = (key, name, type, value) => property(key, REGISTRY, name, type, value);

const from = (...names) => names.map((name) => ({ name, mapping: { address: name } }));
/** Links to a record or a list stay inside the game, also from the bell. */
const ROUTES = {
    record: { _default: { routeInfo: { route: 'record', fields: from('table', 'sysId'), params: from('query') } } },
    list: { _default: { routeInfo: { route: 'list', fields: [], params: from('listId', 'tinyId') } } },
};
const stay = { enabled: false, timeout: 5 };
const leave = { enabled: true, timeout: 5 };
/** A message that needs an action stays on the page. */
const ALERTS = { alertTypes: { critical: stay, high: stay, moderate: stay, warning: stay, info: leave, positive: leave, low: leave }, showTimer: false };
/** The stock view of the header search. We only point to it. */
const SEARCH_VIEW = '97a574ea53c0130084acddeeff7b12a6';

const settings = [
    setting('listConfigId', 'listConfigId', 'string', id('sys_ux_list_menu_config', 'Ops Floor logbook')),
    setting('actionConfigId', 'actionConfigId', 'string', id('sys_ux_action_config', 'Ops Floor actions')),
    setting('ribbonConfigId', 'ribbonConfigId', 'string', id('sys_ux_ribbon_config', 'Ops Floor score sheet')),
    setting('ribbonLocation', 'ribbonLocation', 'string', 'header'),
    setting('view', 'view', 'string', 'ops_floor'),
    setting('wbApplicabilityConfigId', 'wbApplicabilityConfigId', 'string', PLAYERS),
    // A paused shift must stay alive while the player reads another page.
    setting('chrome_main', 'chrome_main', 'json', { maxCachedPageCount: 10, maxActivePageCount: 5, timeLeftWarning: 15 }),
    setting(spare(OWNER, 35), 'featureRoutes', 'string', JSON.stringify(ROUTES)),
    setting(spare(OWNER, 36), 'alert_auto_dismiss_config', 'string', JSON.stringify(ALERTS)),
    setting(spare(OWNER, 37), 'auto_expand_now_alert_message', 'boolean', true),
    setting(spare(OWNER, 38), 'globalSearchDataConfigId', 'string', id('sys_search_context_config', 'Ops Floor')),
    setting(spare(OWNER, 39), 'global_search_configurations', 'json', { globalSearchViewConfigId: SEARCH_VIEW, globalSearchRoute: 'search' }),
];

// ---- the notice: someone beat your top score ----

const EVENT = `${SCOPE}.score_beaten`;
const CATEGORY = spare(OWNER, 2);
const NOTICE = spare(OWNER, 3);
const TO_WORKSPACE = 'bccd1214533201107cd3ddeeff7b1289'; // the stock route of a notice on the bell

const notice = [
    row('sysevent_register', 'score_beaten', { event_name: EVENT, suffix: 'score_beaten', table: SCORE, fired_by: 'Business Rule',
        description: 'A shift beat the top score of another player. Parameter 1 is that player.' }),
    row('sys_script', spare(OWNER, 5), { name: 'Ops Floor: tell a player that the top score is beaten', collection: SCORE, when: 'async', order: 200,
        active: true, advanced: true, action_insert: true, action_update: false, action_delete: false, action_query: false,
        description: 'Sends one event when a new shift beats the best score of another player in the same mode and pace.',
        script: source('scripts/shell/top_score_beaten.js') }),
    row('sys_notification_category', CATEGORY, { name: 'Ops Floor', short_description: 'Messages from the Ops Floor game' }),
    row('sys_notification', NOTICE, { name: 'Ops Floor: top score beaten', active: true, category: CATEGORY, triggered_by: 'event',
        event: id('sysevent_register', 'score_beaten'), table: SCORE, event_parm_1: true, event_parm_1_table: 'sys_user', event_parm_2: false,
        include_originator: false, mandatory: false, subscribable: false, order: 100, action_insert: true, action_update: true, action_delete: false,
        advanced_event_condition: false, sys_domain: 'global', sys_domain_path: '/' }),
    row('sys_notification_next_experience_content', spare(OWNER, 4), { name: 'Ops Floor: top score beaten', notification: NOTICE,
        message_heading: 'Someone beat your top score', message: '${player.name} now leads ${mode}, ${pace}, with ${score} points.',
        route: TO_WORKSPACE, active: true, is_default: false }),
];

export const records = [
    audience('Ops Floor players', 'All who may play Ops Floor.', 'player'),
    audience('Ops Floor leads', 'Leads of Ops Floor: the Shift desk and the lead pages.', 'lead'),
    ...settings,
    ...notice,
];
