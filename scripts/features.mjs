/**
 * The feature table of DESIGN-NATIVE.md: reads it, compares it with the rows that the page files make, and writes its numbers.
 *
 *   node scripts/features.mjs     writes each total into DESIGN-NATIVE.md and LEFT-OUT.md
 *
 * Run it after a change of the table. test/native/features.test.mjs fails when a number, a place or a form does not fit.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const HEAD = '## Appendix. Feature table';

/** Each row of the table, with the map that it stands in. */
export function readTable(text = read('DESIGN-NATIVE.md')) {
    let map = '';
    return text.split(HEAD)[1].split('\n').flatMap((line) => {
        if (line.startsWith('### ')) map = line.slice(4);
        const found = /^\| ([\w.-]+) \| (.*?) \| (used|next|rejected) \| (.*?) \| (.*) \| (.*?) \|$/.exec(line);
        if (!found) return [];
        const [, id, feature, result, where, why, probe] = found;
        return [{ id, map, feature, result, where: where.trim(), why, probe: probe.trim() }];
    });
}

// ---- the stored form of a row ----

const parts = JSON.parse(read('src/native/parts.json'));
const known = new Map(Object.entries(parts).map(([name, key]) => [name.toLowerCase(), key]));
/** Stock pages build these parts through another id, and two parts have a type in place of an id. */
const OTHER = { 'contextual sidebar': parts.Tabs, 'record tabs': parts.Tabs, 'search results': parts['Workspace global search tab'],
    repeater: '"type":"REPEATER"', 'conditional renderer': '"type":"CONDITIONAL"' };

/** The id of the part that a row names, or nothing when the row names no part. */
export function partOf({ id, feature }) {
    if (!/^(F-EDT|M2|M4)-/.test(id)) return undefined;
    const name = feature.replace(/^Chart type: /, '').replace(/ component$/, '').toLowerCase();
    return OTHER[name] ?? known.get(name);
}

const value = (type) => new RegExp(`"type":"${type}"`);
const data = (key) => new RegExp(`"definition":\\{"id":"${key}"`);
const event = (name) => new RegExp(`(apiName":"[\\w.-]+\\.|emit\\(')${name}`);

/**
 * What must stand on the page of a row that names no part. The text is the page row with its scripts, as JSON.
 * A row that is used must have its form on each of its pages. A row that is rejected must have it on no page.
 */
export const FORMS = {
    'F-EDT-013': /"form_factors":\{"custom_ff_1":\{"max-width":640/,
    'F-EDT-070': /grid-template-areas/,
    'F-EDT-072': /"version":"3\.1\.0"/,
    'F-EDT-079': /var\(--now-color/,
    'F-EDT-082': /"className":\{"type":"JSON_LITERAL","value":"[^"]/,
    'F-EDT-087': /"isHidden":\{"type":"JSON_LITERAL","value":true/,
    'F-EDT-088': /"isHidden":\{"type":"(STATE_BINDING|UNARY)"/,
    'F-EDT-089': /"isHidden":\{"type":"(BINARY|UNARY)"/,
    'F-EDT-090': /"isHidden":\{"type":"CLIENT_TRANSFORM_SCRIPT"/,
    'F-EDT-092': /"isHidden":\{"type":"CLIENT_RESPONSIVE_QUERY"/,
    'F-EDT-097': value('TRANSLATION_LITERAL'),
    'F-EDT-101': /"type":"CONTEXT_BINDING","binding":\{"address":\[[^\]]*\],"category":"props"/,
    'F-EDT-103': /"type":"CONTEXT_BINDING","binding":\{"address":\[[^\]]*\],"category":"session"/,
    'F-EDT-104': value('DATA_OUTPUT_BINDING'),
    'F-EDT-105': value('STATE_BINDING'),
    'F-EDT-106': value('ELEMENT_BINDING'),
    'F-EDT-107': value('EVENT_PAYLOAD_BINDING'),
    'F-EDT-108': value('REPEATER_ITEM_BINDING'),
    'F-EDT-109': value('REPEATER_ITEM_BINDING'),
    'F-EDT-112': /"operator":"CONCAT"/,
    'F-EDT-113': /"operator":"IF"/,
    'F-EDT-114': /"operator":"(LEN|EMPTY)"/,
    'F-EDT-117': value('BINARY'),
    'F-EDT-118': /"operator":"NOT"/,
    'F-EDT-120': /"[a-z]\w+":\{"type":"CLIENT_TRANSFORM_SCRIPT","script":\{"apiVersion":"2/,
    'F-EDT-121': /function evaluateProperty\(\{ api, helpers \}\)/,
    'F-EDT-418': /"text":\{"type":"CLIENT_RESPONSIVE_QUERY"/,
    'F-EDT-141': value('REPEATER'),
    'F-EDT-150': value('MACROPONENT_VIEWPORT(_HEADLESS)?'),
    'F-EDT-157': value('MACROPONENT_VIEWPORT_HEADLESS'),
    'F-EDT-161': /"conditional":\{/,
    'F-EDT-168': event('UXF_TAB_SET#TAB_SELECTED'),
    'F-EDT-183': event('CANVAS_MODAL#CLOSED'),
    'F-EDT-260': /"data":\[\{/,
    'F-EDT-268': event('DATA_FETCH_(SUCCEEDED|FAILED)'),
    'F-EDT-288': event('RECORD_WATCHER#MESSAGE_RECEIVED'),
    'F-EDT-299': value('REST'),
    'F-EDT-300c': value('CONTROLLER'),
    'F-EDT-308': /"initialValue":\{"type":"(?!JSON_LITERAL|TRANSLATION_LITERAL)/,
    'F-EDT-314': value('CLIENT_SCRIPT'),
    'F-EDT-318': /api\.context/,
    'F-EDT-319': /api\.emit\(/,
    'F-EDT-320': /helpers\.(timing|screen|focus|modal)/,
    'F-EDT-331': /"targetId":"\w+_1","type":"\w+"\},\{(?:(?!"targetId").)*"targetId":"\w+_2"/,
    'F-EDT-336': /"payload":\{"type":"CLIENT_TRANSFORM_SCRIPT"/,
    'F-EDT-341': event('MACROPONENT_STATE_UPDATE_REQUESTED'),
    'F-EDT-342': /MACROPONENT_STATE_UPDATE_REQUESTED"[^{}]*\},"payload":\{"type":"CLIENT_TRANSFORM_SCRIPT"/,
    'F-EDT-343': value('CLIENT_SCRIPT'),
    'F-EDT-344': value('DATABROKER_OP'),
    'F-EDT-345': event('NAV_ITEM_SELECTED'),
    'F-EDT-347': /"payload":\{"type":"CLIENT_TRANSFORM_SCRIPT".{1,900}?route: 'shift'/,
    'F-EDT-349': event('(MODAL_SELECTED|OPSFLOOR_SHIFT#WINDOW)'),
    'F-EDT-350': event('NOW_UXF_PAGE#ADD_NOTIFICATIONS'),
    'F-EDT-351': event('NOW_UXF_PAGE#CLEAR_NOTIFICATIONS'),
    'F-EDT-353': event('MACROPONENT_POPOVER_OPEN_REQUESTED'),
    'F-EDT-354': event('MACROPONENT_VIEWPORT_LOAD_REQUESTED'),
    'F-EDT-356': /helpers\.screen\.updateStatus\(|SCREEN_STATUS_CHANGED/,
    'F-EDT-357': /helpers\.focus|FOCUS/,
    'F-EDT-362': event('OPSFLOOR_HANDOVER#CHANGE_MODE_REQUESTED'),
    'F-EDT-376': event('OPSFLOOR_HANDOVER#PLAY_AGAIN_REQUESTED'),
    'F-EDT-366': /MACROPONENT_READY/,
    'F-EDT-367': /MACROPONENT_PROPERTY_CHANGED/,
    'F-EDT-368': /VIEWPORT_ROUTE_INITIALIZATION_COMPLETED/,
    'F-EDT-369': /RECORD_LINK_CLICKED/,
    'F-EDT-481c': /ACTION_CLICKED/,
    'F-EDT-481f': /VIEWPORT_LOAD_COMPLETED/,
    'F-EDT-476': /UXF#(OPEN|UPDATE|MINIMIZE|CLOSE)_DIALOG/,
    'F-EDT-479': /TITLE_UPDATE_REQUESTED/,
    'HANDLER-1': /SEISMIC_ARIA_LIVE_REGION_UPDATE_REQUESTED/,
    'HANDLER-4': event('CONTENT_ITEMS_SELECTED'),
    'F-EDT-383': /"root_component_config":\{"bare":true/,
    'F-EDT-384': /"required_sys_props":"?\[?"?[a-z]/,
    'F-EDT-385': value('CONTROLLER'),
    'F-EDT-399': value('CONTROLLER'),
    'F-EDT-400': value('TRANSLATION_LITERAL'),
    'F-EDT-403': /helpers\.translate\(/,
    'F-EDT-410': /"keyboard_shortcuts":\{"/,
    'F-EDT-434': event('NOW_CARD#CLICKED'),
    'F-EDT-144': /function evaluateProperty\(.{1,900}?api\.item/,
    'F-EDT-145': /REPEATER_ITEM_BINDING.{1,400}?"targetId"|event\.context\.item|event\.context && event\.context\.item/,
    'F-EDT-146': /"type":"REPEATER"(?:(?!"type":"REPEATER").)*?"repeatWith":\{"type":"REPEATER_ITEM_BINDING"/,
    'F-EDT-152': /"controllerDependencyMap":\{\},"name":"Ops Floor help"/,
    'F-EDT-162': /"controllerDependencyMap":\{\},"name":"Ops Floor guide"/,
    'F-EDT-178': /"size":\{"type":"JSON_LITERAL","value":"(sm|md|lg|fullscreen)"/,
    'F-EDT-179': /"defer":\{"type":"JSON_LITERAL","value":true/,
    'F-EDT-180': /"enableResizable":\{"type":"JSON_LITERAL","value":true/,
    'F-EDT-181': /"preventDefaultPrimaryAction":\{"type":"JSON_LITERAL","value":true/,
    'F-EDT-182': /"(disableDismiss|bare|hideCloseButton)":\{"type":"JSON_LITERAL","value":true/,
    'F-EDT-237': /"refreshRequested":\{"type":"STATE_BINDING"/,
    'F-EDT-244': data('dc6e87a5232200100e4bc50947bf654b'),
    'F-EDT-264': /"inputValues":\{"[a-z]/,
    'F-EDT-265': /"readEvaluationMode":"EAGER"/,
    'F-EDT-266': /"readEvaluationMode":"EXPLICIT"/,
    'F-EDT-270': /"operationName":"REFRESH"/,
    'F-EDT-271': /"operationName":"EXECUTE"/,
    'F-EDT-272': /\.(execute|refresh)\(/,
    'F-EDT-275': /"dependencies":\{"/,
    'F-EDT-277': data('9664d48053461010cbc2ddeeff7b128e'),
    'F-EDT-278': data('b997a84053021010cbc2ddeeff7b1228'),
    'F-EDT-279': data('beda4252770300108d070d74c810618f'),
    'F-EDT-280': data('9b4b978353211010cbc2ddeeff7b1245'),
    'F-EDT-281': data('00cd9b8353211010cbc2ddeeff7b1205'),
    'F-EDT-282': data('43f97dd2770300108d070d74c81061c2'),
    'F-EDT-283': data('546cccd25310101024e5ddeeff7b123b'),
    'F-EDT-284': data('54e9c8d25310101024e5ddeeff7b12db'),
    'F-EDT-285': data('21f155c65310101024e5ddeeff7b1210'),
    'F-EDT-286': data('dc6e87a5232200100e4bc50947bf654b'),
    'F-EDT-287': /"operationName":"(SAVE|SET_MANDATORY|SET_VALUE|ADD_WARNING_MESSAGE)"/,
    'F-EDT-289': data('e6af35d9dbb810106b3982c9689619e5'),
    'F-EDT-291': data('9d736b7b776031104b5497228a1061e8'),
    'F-EDT-467': data('83114bc453231010c495ddeeff7b12d9'),
    'F-EDT-471': data('0cac8b3073ad101052c7d5fdbdf6a78a'),
    'F-EDT-313': /"state_persistence_config":"?\[\{"name"/,
    'F-EDT-316': /async (function handler)?\(|\.then\(/,
    'F-EDT-321': /helpers\.translate(Sync)?\(/,
    'F-EDT-322': /imports\['x_906694_opsfloor\./,
    'F-EDT-334': /"event":\{[^{}]*"payload":\{"type":"JSON_LITERAL","value":\{"/,
    'F-EDT-335': /MACROPONENT_STATE_UPDATE_REQUESTED"(?:(?!"targetId").)*EVENT_PAYLOAD_BINDING/,
    'F-EDT-337': /"broker":(?:(?!"targetId").)*"conditional":\{"type"/,
    'F-EDT-346': /NAV_ITEM_SELECTED(?:(?!"targetId").)*"(fields|params)":\{"/,
    'F-EDT-348': /"external":\{"(url|target)"/,
    'F-EDT-363': /"operationName":"\w+#/,
    'F-EDT-371': /"[^"]*OPSFLOOR_SHIFT#\w+":\[(?:(?!\]).)*?"conditional":\{"type"/,
    'F-EDT-379': /"props":\[(?:(?!\]).)*"name":"facts"/,
    'F-EDT-386': /"inputTable":\{/,
    'F-EDT-387': /"actionConfigId":\{"type":"CONTEXT_BINDING","binding":\{"address":\["actionConfigId"\],"category":"app"/,
    'F-EDT-388': /"preset":\{[^{}]*"id":"c22a5b134fb2351043475c11b1ce0ba8"/,
    'F-EDT-389': /"isMappedToAppShell":\{"type":"JSON_LITERAL","value":true/,
    'F-EDT-390': /"inputActionLayoutId":\{"type":"(?!JSON_LITERAL","value":null)/,
    'F-EDT-391': /"should(SuppressGlobalEvents|DisplayFormErrorsAsPageAlerts)":\{/,
    'F-EDT-393': value('DATA_OUTPUT_BINDING'),
    'F-EDT-394': data('5865e308432021105571609dc7b8f23b'),
    'F-EDT-402': /"operator":"TRANSLATE"/,
    'F-EDT-419': event('(NOW_VIS_WRAPPER#CLICKED|DASHBOARD_DESIGNER#WIDGET_CLICKED)'),
    'F-EDT-422': event('NOW_INPUT#VALUE_SET'),
    'F-EDT-423': event('NOW_PAGINATION_CONTROL#SELECTED_PAGE_SET'),
    'F-EDT-477': /DIALOG_(REQUEST|HEADING)|UXF#(CLOSE|DIRTY|SET)/,
    'M4-003': /"keyboard_shortcuts":\{"/,
    'M4-005': value('SHORTCUT'),
    'M4-014': event('SN_AUDIO_PLAYER#PLAYED'),
    'M4-018': /helpers\.timing/,
};

const table = (name, more = '') => new RegExp(`table: '${name}'${more && `(?:(?!Record\\(\\{).)*?${more}`}`);

/** What the installed rows must hold for a row that is about a record and not about a page. The text is every Fluent file and XML file. */
export const ROWS = {
    'F-HOME-017': table('sys_ux_controller'),
    'F-HOME-018': table('sys_ux_component_preset'),
    'F-EXP-009': table('sys_ux_page_registry'),
    'F-EXP-024': /auth_routes/,
    'F-SET-016': /landing_path: 'play'/,
    'F-SET-029': /chrome_main/,
    'F-PAR-010': table('sys_ux_screen', 'mode=runbook'),
    'F-VAR-006': table('sys_ux_screen', 'closed'),
    'F-VAR-014': table('sys_ux_applicability_m2m_screen'),
    'F-VAR-016': table('sys_ux_applicability', 'leads'),
    'F-PC-001': table('sys_ux_extension_point'),
    'F-PC-003': table('sys_ux_extension_point', '["\']?controller["\']?: ["\'][0-9a-f]{32}'),
    'F-PC-004': table('sys_ux_extension_point', 'controller_dependencies["\']?: ["\']\\[\\{'),
    'F-EDT-398': table('sys_ux_extension_point', 'controller_dependencies["\']?: ["\']\\[\\{'),
    'F-EDT-296': table('sys_ux_data_broker_transform'),
    'F-EDT-297': /type: 'ux_data_broker'/,
    'F-EDT-298': table('sys_ux_data_broker_graphql'),
    'F-EDT-300': table('sys_ux_data_broker_composite'),
    'F-EDT-300b': table('sys_ux_data_broker_scriptlet'),
    'F-EDT-301': /mutates_server_data: true/,
    'F-EDT-323': table('sys_ux_client_script_include'),
    'F-EDT-372': table('sys_ux_event'),
    'F-WSP-048': /featureRoutes/,
    'F-WSP-053': table('sys_ux_applicability_m2m_screen'),
    'F-WSP-055': table('par_dashboard_tab'),
    'F-WSP-083': /highlightContentPattern: 'DNS'/,
    'F-WSP-085': table('sys_highlighted_value'),
    'F-WSP-113': table('sys_ux_ribbon_config'),
    'F-WSP-122': table('sys_template'),
    'F-WSP-127': table('sys_playbook_experience'),
    'F-WSP-145': table('sys_search_context_config'),
    'F-WSP-148': table('sys_search_source'),
    'F-WSP-154': table('sys_notification_next_experience_content'),
    'F-WSP-165': table('sys_declarative_action_assignment'),
    'F-WSP-190': table('sys_ui_interaction'),
    'F-WSP-192': table('sys_declarative_action_payload_definition'),
    'F-WSP-193': table('sys_declarative_action_payload_field'),
    'F-WSP-194': table('sys_declarative_action_payload_mapping'),
    'F-WSP-204': table('sys_ux_action_config'),
    'F-WSP-222': table('sys_ux_form_action'),
    'F-WSP-223': table('sys_ux_form_action_layout'),
    'F-WSP-224': table('sys_ux_form_action_layout_item'),
    'F-WSP-227': table('sys_ux_form_action_layout_group'),
    'F-WSP-235': table('sys_ui_action'),
    'F-WSP-242': table('sys_ux_addon_event_mapping'),
    'F-WSP-252': table('sys_ux_view_rules_configuration'),
    'F-WSP-253': table('sysrule_view_workspace'),
    'F-WSP-268': table('sys_app_module'),
    'F-WSP-313': table('sys_ux_theme'),
    'F-WSP-327': table('m2m_app_config_theme'),
    'F-WSP-329': table('sys_ux_theme_m2m_asset'),
    'F-WSP-380': /UxListMenuConfig\(/,
    'F-WSP-385': table('sys_ux_applicability'),
    'F-WSP-386': table('par_dashboard'),
    'F-WSP-387': table('par_dashboard_tab'),
    'F-WSP-388': table('par_dashboard_widget'),
    'F-WSP-391': table('par_dashboard_visibility'),
    'F-WSP-392': table('par_dashboard_permission'),
    'F-WSP-400': table('sys_ui_view'),
    'F-PAGE-027': table('sys_ux_screen_attrs'),
    'F-SAVE-003': table('sys_ux_screen', 'event_mappings: ["\'`]?\\[ ?\\{'),
    'F-WSP-028': /maxMainTabLimit/,
    'F-WSP-036': /chrome_preferences/,
    'F-WSP-072': /groupByColumn: '\w/,
    'F-WSP-074': /hideRowSelector: true/,
    'F-WSP-075': /hideListActions: true/,
    'F-WSP-076': /hideInlineEditing: true/,
    'F-WSP-077': /enableInfiniteScroll: true/,
    'F-WSP-082': /wordWrap: true/,
    'F-WSP-086': /hideHighlightedValues: true/,
    'F-WSP-093': /hideOptionToSaveAs: true/,
    'F-WSP-108': /tabs_order/,
    'F-WSP-109': table('sys_aw_form_header'),
    'F-WSP-110': table('sys_aw_form_header_secondary_values'),
    'F-WSP-138': /show_live_presence: true/,
    'F-WSP-147': table('sys_aw_global_search_config'),
    'F-WSP-197': /record_selection_required: true/,
    'F-WSP-198': /confirmation_required: true/,
    'F-WSP-201': /model_conditions: '\w/,
    'F-WSP-203': /experience_restricted: true/,
    'F-WSP-226': /display_type: '1'|overflow: true/,
    'F-WSP-228': table('sys_ux_form_action_layout_group', "type: '1'"),
    'F-WSP-230': /use_layout_items_only: true/,
    'F-WSP-232': /inputActionLayoutId/,
    'F-WSP-236': /form_menu_button_v2: true/,
    'F-WSP-237': /format_for_configurable_workspace: true/,
    'F-WSP-243': /source_element_id: '\w/,
    'F-WSP-246': table('sys_ux_addon_event_mapping', "controller: '\\w"),
    'F-WSP-249': /source_da: 'd46f400473211010c342d5fdbdf6a7cf'/,
    'F-WSP-255': /hide_section_menu: true/,
    'F-WSP-257': table('sys_aw_form_default_section'),
    'F-WSP-260': /fields@view/,
    'F-WSP-330': /<category>font/,
    'F-WSP-434': /"position":"header_logo"/,
    'M3-446': table('sys_ux_keyboard_shortcut'),
    'M4-002': table('sys_ux_keyboard_shortcut', 'page_level'),
    'M4-004': table('sys_ux_keyboard_shortcut_definition'),
    'M4-006': table('sys_ux_keyboard_shortcut_applicability'),
    'M4-016': /db_audio/,
};

/** The rows whose stored form the test knows. The others are about the editor, the shell or the look, or no test can see them. */
export const isCovered = (row) => Boolean(partOf(row) || FORMS[row.id] || ROWS[row.id]);

// ---- the numbers ----

const say = (n) => n.toLocaleString('en-US');

/** Every number that the two documents give about the table. */
export function countOf(rows) {
    const of = (list, result) => list.filter((r) => r.result === result).length;
    const line = (list) => [of(list, 'used'), of(list, 'next'), of(list, 'rejected'), list.length];
    const used = rows.filter((r) => r.result === 'used');
    const probed = used.filter((r) => r.probe);
    return {
        maps: [...new Set(rows.map((r) => r.map))].map((map) => [map, ...line(rows.filter((r) => r.map === map))]), all: line(rows),
        probed: probed.length, firstRound: probed.filter((r) => /\bP[1-6]\b/.test(r.probe)).length, unprobed: used.length - probed.length,
        covered: rows.filter(isCovered).length, coveredUsed: used.filter(isCovered).length,
    };
}

/** The sentences and table lines with a number in them. Each is written here once, and the test looks for them. */
export function linesOf(count) {
    const [used, next, rejected, all] = count.all;
    return {
        design: [
            [/^Every row of the four feature maps.*$/m, `Every row of the four feature maps, in map order: ${say(all)} rows, **${say(used)} used**, **${say(next)} for the next round** and **${say(rejected)} rejected**.`],
            ...count.maps.map(([map, ...n]) => [new RegExp(`^\\| ${map.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\| [\\d,]+ \\|.*$`, 'm'), `| ${[map, ...n.map(say)].join(' | ')} |`]),
            [/^\| All \|.*$/m, `| ${['All', ...count.all.map(say)].join(' | ')} |`],
            [/^- \*\*Probe\*\* names.*$/m, `- **Probe** names the experiment of section 17 for a row. ${say(count.probed)} used rows have one, and ${say(count.firstRound)} of these name P1 to P6. For the other ${say(count.unprobed)}, the map names a test or a tested pattern. The results are in \`research/probe-results.md\`.`],
            [/^- \*\*The test\*\*.*$/m, `- **The test** \`test/native/features.test.mjs\` knows the stored form of ${say(count.covered)} of the ${say(all)} rows, and ${say(count.coveredUsed)} of these are used. A used one must have its form on each page that the row names. A rejected one must have it nowhere. No test checks the other rows.`],
        ],
        leftOut: [[/^The feature map has.*$/m, `The feature map has ${say(all)} rows. The game uses ${say(used)}. ${next ? say(next) : 'None'} ${next ? 'wait' : 'waits'} for a next round. ${say(rejected)} are left out. Many rows of the ${say(rejected)} are not real features: they are editor buttons, limits and known defects. Every row with its reason is in section "Feature table" of DESIGN-NATIVE.md.`]],
    };
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
    const lines = linesOf(countOf(readTable()));
    for (const [path, list] of [['DESIGN-NATIVE.md', lines.design], ['LEFT-OUT.md', lines.leftOut]]) {
        let text = read(path);
        for (const [place, line] of list) {
            if (!place.test(text)) throw new Error(`${path} has no line for: ${line}`);
            text = text.replace(place, () => line);
        }
        writeFileSync(new URL(path, root), text);
        console.log(`wrote the numbers of ${path}`);
    }
}
