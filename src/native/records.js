// What the pages of the Records part share: ids that have no name in ids.json, the Form and Record list bundles of
// UI Builder, and the lesson of a score. Owner E.
import { readFileSync } from 'node:fs';
import { SCOPE, data, equal, id, list, lit, map, node, on, send, spare, words } from './kit.mjs';
import { either, not, type } from './shift-page.js';

export const SCORE = `${SCOPE}_score`;
export const PLAN = `${SCOPE}_plan`;
/** "Is the current user", as the condition builder writes it. */
export const MINE = 'DYNAMIC90d1921e5f510100a9ad2572f2b477fe';

/** The spare ids of owner E. One name, one record. Never give a number to another record. */
const NAMES = [
    'header config', 'header score', 'header plan', 'header config: score', 'header config: plan',
    'colour config', 'colour end reason', 'colour plan state', 'colour config: end reason', 'colour config: plan state',
    'end all_changes_used', 'end three_failed', 'end shift_complete', 'end budget_spent',
    'state draft', 'state ready', 'state played', 'state retired',
    'view rules config', 'view rules: ops_floor', 'view rules: queue', 'view rule plan', 'view rules: plan',
    'map play', 'map relaxed', 'map mode', 'map logbook compare', 'map logbook debrief', 'map debrief compare', 'map debrief debrief',
    'field play table', 'field play sys_id', 'field play pace', 'field relaxed table', 'field relaxed sys_id', 'field relaxed pace',
    'field mode table', 'field mode sys_id', 'field mode pace', 'field compare', 'field debrief',
    'payload play', 'payload relaxed', 'payload mode', 'payload compare', 'payload debrief',
    'lesson body', 'preset lesson heading', 'preset lesson text', 'preset lesson facts',
    'script logbook compare', 'script score best',
    'script row', 'ribbon player', 'ribbon table', 'ribbon fields', 'related lists', 'related list shifts',
    // playbook.now.ts, forms.now.ts and lists.now.ts are written by hand, and hold these ids as they are.
    'playbook trigger', 'playbook lane', 'playbook step look', 'playbook step note', 'playbook step ready',
];
export const extra = (name) => {
    const i = NAMES.indexOf(name);
    if (i < 0) throw new Error(`records.js has no spare id for "${name}".`);
    return spare('E_records', i);
};

/** The settings that bind our rows to a page. The shell can give the same ids to all other pages. */
export const CONFIG = {
    lists: id('sys_ux_list_menu_config', 'Ops Floor logbook'), actions: id('sys_ux_action_config', 'Ops Floor actions'),
    ribbon: id('sys_ux_ribbon_config', 'Ops Floor score sheet'), headers: extra('header config'), colours: extra('colour config'),
    viewRules: extra('view rules config'),
};
export const LOOK_UP = 'b997a84053021010cbc2ddeeff7b1228'; // Look up multiple records
export const FETCHED = 'sn_uxf.DATA_FETCH_SUCCEEDED';

/** A look-up of scores. It runs by itself, and again when its query changes. */
export const scores = (elementId, encodedQuery, returnFields, { limit = '1', orderBy = 'score', targets = [] } = {}) => ({
    definition: { id: LOOK_UP, type: 'COMPOSITE' }, elementId, elementLabel: elementId, readEvaluationMode: 'EAGER',
    eventMappings: targets.length ? [on(elementId, FETCHED, ...targets)] : [],
    inputValues: { table: lit(SCORE), encodedQuery, returnFields: lit(returnFields), limit: lit(limit), orderBy: lit(orderBy), sortType: lit('desc') },
});

// ---- the Form and Record list bundles ----

const bundles = JSON.parse(readFileSync(new URL('scripts/page-debrief/bundles.json', import.meta.url), 'utf8'));
/** New names for elements. The bundle itself still knows them by the old name, in originalElementId. */
const renamed = (value, names) => JSON.parse(JSON.stringify(value),
    (key, v) => (typeof v === 'string' && names[v] && key !== 'originalElementId' ? names[v] : v));

const LIST_EVENTS = { picked: 'sn_now_list_common.LIST_CTRL#SELECTED_RECORD_COUNT_UPDATED', row: 'now_list.NOW_LIST#ROW_CLICKED' };

/** The Record list bundle and the List menu, on one controller. Nobody writes a score, so rows have no pencil. */
export function recordList(controller, { listName, inputs = {}, onPicked = [], onRow = [] }) {
    const names = { list_controller: controller, ...(listName ? { presentational_list_1: listName } : {}) };
    const [resource] = renamed(bundles.list.data, names);
    const nodes = renamed(bundles.list.nodes, names);
    resource.inputValues = { ...resource.inputValues, table: lit(SCORE), listMenuConfigurationId: lit(CONFIG.lists), actionConfigId: lit(CONFIG.actions),
        highlightedValueConfigId: lit(CONFIG.colours), fetchHighlightedValues: lit(true), enableQuickEdit: lit(false),
        enableQuickFormNavigation: lit(false), rowLimit: lit(20), ...inputs };
    if (onPicked.length) resource.eventMappings.push(on(controller, LIST_EVENTS.picked, ...onPicked));
    const rows = nodes.find((n) => n.elementId === 'list_bundle').overrides.composition.find((n) => n.elementId === 'resizable_panes_1')
        .overrides.composition.find((n) => n.slot === 'left');
    if (onRow.length) rows.eventMappings = [on(rows.elementId, LIST_EVENTS.row, ...onRow)];
    return {
        bundle: { ...bundles.list.bundle, instanceId: '_2' }, resource,
        // The stock list page has this component with this preset. The part "List menu" of the toolbox is another component.
        menu: { ...node('list_menu', 'List menu'), preset: { controllerElementId: controller, disabledEventTargetIds: [], id: '259c0fea9323ce154fa0d7f25995808e' } },
        rows: nodes.find((n) => n.elementId === 'list_bundle'), overlay: nodes.find((n) => n.elementId === 'list_viewport_modal'),
    };
}

/** The inputs that bind our own headers, buttons, colours and view rules to a Form controller. */
export const formConfig = {
    overrideAppContextConfigIds: lit(true), actionConfigId: lit(CONFIG.actions), headerConfigId: lit(CONFIG.headers),
    highlightedValueConfigId: lit(CONFIG.colours), ribbonConfigId: lit(CONFIG.ribbon), viewRuleConfigId: lit(CONFIG.viewRules),
};
/** The Form bundle for one row, on a controller with the name `controller`. */
export function form(controller, table, sysId) {
    const names = { record: controller };
    const [resource] = renamed(bundles.form.data, names);
    const nodes = renamed(bundles.form.nodes, names);
    resource.inputValues = { ...resource.inputValues, inputTable: table, inputSysId: sysId, ...formConfig };
    const pick = (...wanted) => nodes.filter((n) => wanted.includes(n.elementId));
    return { bundle: { ...bundles.form.bundle, instanceId: '_1' }, resource, body: pick('form_default', 'domain_form_layout'),
        overlays: pick('modalcontainerviewport', 'reference_info_popover') };
}

// ---- the lesson of a score, from our own controller ----

const LESSON = 'lesson_ctrl';
const lessonPreset = (name) => ({ controllerElementId: LESSON, disabledEventTargetIds: [], id: name.length === 32 ? name : extra(name) });
/** The data entry. `fields` is the `form.fields` of a Form controller. */
export const lessonController = (fields) => ({ definition: { id: id('sys_ux_controller', 'Lesson'), type: 'CONTROLLER' }, dependencies: {},
    elementId: LESSON, elementLabel: 'Lesson', eventMappings: [], readEvaluationMode: 'EAGER', inputValues: { fields } });
export const lessonNodes = (prefix) => [
    node(`${prefix}_heading`, 'Heading', { hasNoMargin: lit(true) }, { preset: lessonPreset('preset lesson heading') }),
    node(`${prefix}_text`, 'Stylized text', { css: lit(type(16)) }, { preset: lessonPreset('preset lesson text') }),
    node(`${prefix}_facts`, 'Label value stacked', {}, { preset: lessonPreset('preset lesson facts') }),
];

// ---- small parts ----

/** True while a value of a data resource is not there. */
export const missing = (...address) => either(equal(data(...address), lit(null)), not(data(...address)));
export const notice = (idText, message, status = 'info') => send('sn_uxf_page.NOW_UXF_PAGE#ADD_NOTIFICATIONS', '49fe7d575f983bb3f8eea3fa8d40694c',
    map({ items: list(map({ id: lit(idText), status: lit(status), icon: lit('circle-info-outline'), content: words(message),
        action: map({ type: lit('dismiss') }) })) }));
