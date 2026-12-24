// The Wallboard: a second experience for a wall screen, on the Portal App Shell. Only there do our own theme, logo and
// error pages work, and only with an empty parent_app. It shows scores. It has no way to play.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { SCOPE, call, collection, concat, data, id, item, lit, node, page, repeat, row, spare, words } from '../kit.mjs';
import { DAY, dailyBoard, dailyRead, dailyScript, day, readAgain } from '../daily-parts.js';
import { SEASON } from '../player-parts.js';
import { column, either, heading, line, not, paragraph, resource, type } from '../shift-page.js';
import { property } from './shell.mjs';

const OWNER = 'G_shell';
const NAME = 'Ops Floor Wall';
const PORTAL_SHELL = '1e3d29d9ff9c321033b2ffffffffffa2';
const PORTAL_CATEGORY = 'e1015c1e737a2010f0ca1e666bf6a78c';
const DEFAULT_THEME = 'a309795273230010fd843c78caf6a724';
const APP = id('sys_ux_app_config', 'Ops Floor Wallboard');
const REGISTRY = id('sys_ux_page_registry', 'ops-floor-wallboard');
const SCORE = `${SCOPE}_score`;
const GAME = '/x/906694/ops-floor';
const WALL = '/x/906694/ops-floor-wallboard/wall';

// ---- the experience ----

const route = (name) => ({ type: 'route', value: { route: name, fields: {} } });
const topLink = (message, icon, position, href) => ({ label: { translatable: true, message }, icon, type: 'navigation', primaryDisplay: 'both', position,
    value: { type: 'external', opensWindow: false, value: { href } } });
/** The header does not draw the item at collapsingMenuId. Its children go to the user menu. So the first item is that menu. */
export const HEADER = {
    privatePage: {
        userPrefsEnabled: true, searchEnabled: false, notificationsEnabled: false, currentScreenLinkConfiguration: {},
        globalTools: { collapsingMenuId: 0, secondaryItems: [], primaryItems: [
            { label: { translatable: true, message: 'User menu' }, icon: 'user-group-outline', type: 'menu', primaryDisplay: 'both', position: 0, value: {
                children: [topLink('Log out', 'open-link-outline', 0, '/logout.do')] } },
            topLink('Runbook scores', 'list-outline', 10, `${GAME}/scores/params/mode/runbook`),
            topLink('Live Queue scores', 'list-outline', 20, `${GAME}/scores/params/mode/live_queue`),
            topLink('How to play', 'document-outline', 30, `${GAME}/how-to-play`),
        ] },
    },
    publicPage: { menuEnabled: false, searchEnabled: false, logoRoute: route('wall'), actionButtons: [] },
};
export const FOOTER = { public_page: { enable_footer_topbar: false, footer_topbar_options: {}, enable_footer_bar: true, footer_bar_options: {
    enable_links: false, max_links_count: 0, enable_social_links: false, max_social_links_count: 0, social_links: [], enable_copyright_text: true,
    copyright_text: 'For fun only' } } };

const experience = [
    row('sys_ux_app_config', 'Ops Floor Wallboard', { name: 'Ops Floor Wallboard', active: true, description: 'The best shifts of Ops Floor, for a wall screen',
        landing_path: 'wall', disable_auto_reflow: false, encode_query_string: false }),
    row('sys_ux_page_registry', 'ops-floor-wallboard', { title: 'Ops Floor Wallboard', active: true, path: 'ops-floor-wallboard', root_macroponent: PORTAL_SHELL,
        parent_app: '', admin_panel: APP, admin_panel_table: 'sys_ux_app_config', auth_routes: JSON.stringify({ custom404: 'not-found', custom403: 'no-access' }) }),
    row('sys_ux_registry_m2m_category', 'ops-floor-wallboard', { page_registry: REGISTRY, experience_category: PORTAL_CATEGORY, order: 1000 }),
    property('wallboard/chrome_header', REGISTRY, 'chrome_header', 'json', HEADER, ['User menu', 'Log out', 'Runbook scores', 'Live Queue scores', 'How to play']),
    property('wallboard/chrome_footer', REGISTRY, 'chrome_footer', 'json', FOOTER, ['For fun only']),
];

// ---- the theme: paper and ink, square corners, one accent ----

const LIGHT = { paper: 255, ink: 0, surface: 237, muted: 92, faint: 176, accent: [[222, 228, 247], [29, 68, 184], [23, 54, 147], [16, 38, 104]],
    ramp: [255, 247, 237, 212, 196, 178, 161, 143, 126, 110, 92, 84, 76, 67, 59, 51, 43, 34, 0, 0, 0, 0] };

/** All values are numbers for red, green and blue. The rest of the shell takes its colors from the two ramps. */
export function theme(look) {
    const gray = (value) => `${value}, ${value}, ${value}`;
    const [paper, ink, surface, muted, faint] = [look.paper, look.ink, look.surface, look.muted, look.faint].map(gray);
    const accent = look.accent.map((color) => color.join(', '));
    const each = (value, ...names) => Object.fromEntries(names.map((name) => [name, value]));
    const steps = (name) => Object.fromEntries(accent.map((value, i) => [`--now-color--${name}-${i}`, value]));
    const NAV = '--now-canvas-nav-item--simple-nav--';
    const LINK = '--now-canvas-nav-item--simple-link-nav--';
    const BAR = '--now-canvas-header-container';
    return {
        '--now-font-family': '"Source Sans 3", "Segoe UI", sans-serif',
        ...Object.fromEntries(look.ramp.map((value, i) => [`--now-color--neutral-${i}`, gray(value)])),
        ...steps('primary'), ...steps('secondary'),
        ...each(paper, '--now-color_background--primary', `${BAR}--background-color`, '--now-canvas-footer--background-color', '--now-color_focus-ring_shadow'),
        ...each(surface, '--now-color_background--secondary', '--now-color_background--tertiary', `${NAV}background-color--hover`),
        ...each(ink, '--now-color_text--primary', '--now-color_text--secondary', '--now-color_border--primary', '--now-color_divider--primary',
            `${BAR}-border--color`, '--now-canvas-header-text--primary--color', `${NAV}color`, `${NAV}color--hover`, `${NAV}color--active`,
            `${LINK}color`, `${LINK}color--hover`, `${LINK}color--active`, '--now-canvas-footer--border-top-color',
            '--now-text-link--primary--color', '--now-text-link--secondary--color'),
        ...each(muted, '--now-color_text--tertiary', '--now-canvas-footer--content-text--color', '--now-canvas-footer-text--color'),
        ...each(faint, '--now-color_border--secondary', '--now-color_border--tertiary', '--now-color_divider--secondary', '--now-color_divider--tertiary'),
        ...each(accent[1], '--now-color_focus-ring', '--now-text-link--primary--color--hover', '--now-text-link--secondary--color--hover'),
        ...each('0', ...['actionable', 'container', 'button', 'messaging', 'window', 'form-field', 'indicator', 'menu', 'form-control_handle', 'form-control_track']
            .map((name) => `--now-${name}--border-radius`)),
    };
}
export const THEME = theme(LIGHT);
const THEME_ROW = id('sys_ux_theme', 'Ops Floor Wallboard');
const themeRow = (key, name, look) => row('sys_ux_theme', key, { name, active: true, parent: DEFAULT_THEME, sys_domain: 'global', theme: JSON.stringify(look, null, 4) });

// ---- files of the theme: logos, tab icon and font ----

const CHUNK = 933336; // the size that the build tool uses for its own files
/**
 * A theme asset has no field for its file. The file is an attachment, in two parts at least: the head of the zip, then the rest.
 * The build tool drops attachments that Record() makes, with no message. So these rows ship as XML, one file for each asset:
 * `node src/native/assets/make-theme-files.mjs` writes them to src/native/assets/metadata/update.
 */
function asset(key, name, category, file, mime, first) {
    const bytes = readFileSync(new URL(`../assets/${file}`, import.meta.url));
    const zip = gzipSync(bytes, { level: 9 });
    zip.fill(0, 4, 8); // no time, so that each build gives the same bytes
    zip[9] = 255; // no name of a computer kind
    const owner = row('sys_ux_theme_asset', key, { name, category });
    const attachment = spare(OWNER, first);
    const rest = zip.subarray(10).toString('base64');
    if (rest.length > CHUNK) throw new Error(`${file} is too large for one part.`);
    return [owner,
        row('sys_attachment', attachment, { table_name: 'sys_ux_theme_asset', table_sys_id: owner.sys_id, file_name: file.split('/').pop(), content_type: mime,
            compressed: true, chunk_size_bytes: 700000, size_bytes: bytes.length, size_compressed: zip.length, state: 'pending',
            hash: createHash('sha256').update(bytes).digest('hex') }),
        ...[zip.subarray(0, 10).toString('base64'), rest].map((text, position) => row('sys_attachment_doc', spare(OWNER, first + 1 + position), {
            sys_attachment: attachment, position, length: text.length, data: text })),
    ];
}
const useAsset = (key, themeId, assetId, properties) => row('sys_ux_theme_m2m_asset', key, { theme: themeId, asset: assetId, properties: JSON.stringify(properties) });
const [ICON, REGULAR, BOLD] = [10, 22, 23].map((n) => spare(OWNER, n));
const weight = (value) => ({ 'font-style': 'normal', 'font-weight': value });
const SVG = 'image/svg+xml';

/** The rows of each file: the asset first, then its attachment and the parts. */
export const themeFiles = () => [
    asset('logo', 'Ops Floor logo', 'image', 'logo.svg', SVG, 13),
    asset(ICON, 'Ops Floor tab icon', 'image', 'favicon.svg', SVG, 19),
    asset(REGULAR, 'Source Sans 3', 'font', 'fonts/SourceSans3-Regular.woff2', 'font/woff2', 28),
    asset(BOLD, 'Source Sans 3', 'font', 'fonts/SourceSans3-Bold.woff2', 'font/woff2', 31),
];

const looks = [
    themeRow('Ops Floor Wallboard', 'Ops Floor Wallboard', THEME),
    // One look for everybody. A theme goes to an audience and not to a dark mode, and a wall has no mode of its own.
    row('m2m_app_config_theme', spare(OWNER, 7), { ux_app_configuration: APP, theme: THEME_ROW, order: 100, sys_domain: 'global' }),
    useAsset('logo', THEME_ROW, id('sys_ux_theme_asset', 'logo'), { position: 'header_logo' }),
    useAsset(spare(OWNER, 11), THEME_ROW, ICON, { position: 'favicon' }),
    useAsset(spare(OWNER, 24), THEME_ROW, REGULAR, weight('400')),
    useAsset(spare(OWNER, 25), THEME_ROW, BOLD, weight('700')),
];

// ---- the wall page ----

const LOOK_UP = 'b997a84053021010cbc2ddeeff7b1228';
const COUNT = '546cccd25310101024e5ddeeff7b123b';
const WATCHER = 'bba46ec077223010f5025df90f5a9920';
const WEEK = 'sys_created_onONThis week@javascript:gs.beginningOfThisWeek()@javascript:gs.endOfThisWeek()';
const RULE = 'rgb(var(--now-color_divider--primary, 0, 0, 0))';

const read = (name, encodedQuery, orderBy, limit) => resource(name, LOOK_UP, 'COMPOSITE', { table: lit(SCORE), encodedQuery: lit(encodedQuery),
    returnFields: lit('player,mode,pace,score,sys_created_on'), orderBy: lit(orderBy), sortType: lit('desc'), limit: lit(limit), offset: lit(null),
    queryCategory: lit(''), returnFieldMetadata: lit(false) }, { eager: true });
const READS = [
    read('runbook_top', `mode=runbook${SEASON}`, 'score', '3'),
    read('live_queue_top', `mode=live_queue${SEASON}`, 'score', '3'),
    read('latest', '', 'sys_created_on', '1'),
    resource('week', COUNT, 'GRAPHQL', { table: lit(SCORE), encodedQuery: lit(WEEK), groupBy: lit(''), orderBy: lit(''), having: lit(null), sumField: lit(null),
        maxField: lit(null), minField: lit(null), avgField: lit(null), queryCategory: lit(null), returnRowCount: lit(true) }, { eager: true }),
];
/** Hears each new shift, and then reads the four lists again. */
const watcher = resource('score_watcher', WATCHER, 'CLIENT_STATE', { table: lit(SCORE), filterConditions: lit('scoreISNOTEMPTY'), subscribe: lit(true) }, {
    eager: true, targets: { 'sn_record_watcher.RECORD_WATCHER#MESSAGE_RECEIVED': [...READS.map((r) => call(r.elementId, r.definition.id, 'REFRESH')), readAgain()] } });

const link = (elementId, label, href, more) => node(elementId, 'Text link', { label, href, opensWindow: lit(false), underlined: lit(true), variant: lit('primary') }, more);
const sheet = (sysId) => concat(lit(`${GAME}/record/${SCORE}/`), sysId);
const latest = (field, key = 'displayValue') => data('latest', 'results', '0', field, key);
const big = (elementId, value, more) => paragraph(elementId, value, type(28, 'font-weight: 700;'), more);

/** Hides the words "No shifts yet" while a list loads, and when it has a row. */
const unlessEmpty = (name) => either(not(data(name, 'results')), not(not(data(name, 'results', '0', '_row_data', 'uniqueValue'))));

/** The three best shifts of a mode, best first. A press on the points opens the score sheet in the game. */
const board = (key, name) => column(`${key}_board`, [
    heading(`${key}_heading`, name, '2'),
    repeat(`${key}_rows`, data(`${key}_top`, 'results'), [
        line(`${key}_row`, [
            column(`${key}_who`, [
                big(`${key}_player`, item('player', 'displayValue')),
                paragraph(`${key}_when`, concat(item('pace', 'displayValue'), lit(', '), item('sys_created_on', 'displayValue')), type(16)),
            ], { gap: '4px', css: { flex: '1 1 auto', 'min-width': '0' } }),
            link(`${key}_points`, concat(item('score', 'displayValue'), lit(' '), words('points')), sheet(item('_row_data', 'uniqueValue')),
                { styles: { default: { 'font-size': '28px', 'white-space': 'nowrap' } } }),
        ], { align: 'baseline', css: { padding: '12px 0', 'border-top': `1px solid ${RULE}` } }),
    ], { layout: { 'flex-direction': 'column' } }),
    paragraph(`${key}_none`, 'No shifts yet.', type(16), { isHidden: unlessEmpty(`${key}_top`) }),
], { css: { flex: '1 1 320px', 'min-width': '0' } });

/** The shift of the day. Its script has the only state of this page. */
const dayScript = dailyScript(spare(OWNER, 44));
const LARGE = type(28, 'font-weight: 700;');
const today = column('daily_part', [
    heading('daily_heading', 'Shift of the day', '2'),
    big('daily_name', day('name')), paragraph('daily_line', day('line'), type(16)), paragraph('daily_game', day('game'), type(16)),
    line('daily_boards', [dailyBoard('standard', 'Standard', { css: LARGE }), dailyBoard('relaxed', 'Relaxed', { css: LARGE })],
        { align: 'flex-start', css: { gap: '32px' } }),
    paragraph('daily_none', 'Nobody has played it yet.', type(16), { isHidden: either(not(not(day('standard', 0))), not(not(day('relaxed', 0)))) }),
], { isHidden: not(day('is_known')), css: { 'border-top': `1px solid ${RULE}`, padding: '24px 0 0' } });

const noLatest = not(latest('_row_data', 'uniqueValue'));
const wall = page(NAME, {
    collection: NAME, app: APP, screen: { parent_macroponent: PORTAL_SHELL }, resources: [...READS, watcher, ...dailyRead(dayScript.run)], scripts: dayScript.rows, first: { daily: DAY },
    body: [column('wall_root', [
        heading('wall_heading', 'Best shifts', '1'),
        line('wall_boards', [board('runbook', 'Runbook'), board('live_queue', 'Live Queue')], { align: 'flex-start', css: { gap: '32px' } }),
        today,
        line('wall_facts', [
            column('week_fact', [
                heading('week_heading', 'Shifts this week', '2'),
                link('week_count', concat(data('week', 'output', 'data', 'GlideAggregate_Query', '0', 'count'), lit(' '), words('shifts')),
                    lit(`${GAME}/simplelist/${SCORE}/params/list-title/${encodeURIComponent('Shifts this week')}/query/${encodeURIComponent(WEEK)}`),
                    { styles: { default: { 'font-size': '28px' } }, isHidden: not(data('week', 'output')) }),
            ], { css: { flex: '1 1 320px', 'min-width': '0' } }),
            column('latest_fact', [
                heading('latest_heading', 'Latest shift', '2'),
                big('latest_player', latest('player'), { isHidden: noLatest }),
                paragraph('latest_line', concat(latest('mode'), lit(', '), latest('pace'), lit(', '), latest('sys_created_on')), type(16), { isHidden: noLatest }),
                link('latest_points', concat(latest('score'), lit(' '), words('points')), sheet(latest('_row_data', 'uniqueValue')), { isHidden: noLatest }),
                paragraph('latest_none', 'No shifts yet.', type(16), { isHidden: unlessEmpty('latest') }),
            ], { css: { flex: '1 1 320px', 'min-width': '0' } }),
        ], { align: 'flex-start', css: { gap: '32px', 'border-top': `1px solid ${RULE}`, padding: '24px 0 0' } }),
    ], { gap: '24px', css: { padding: '24px' } })],
});

// ---- the error pages ----

const plain = (key, name, title, lines, links = []) => page(name, { collection: name, app: APP, screen: { parent_macroponent: PORTAL_SHELL }, body: [
    column(`${key}_root`, [heading(`${key}_heading`, title, '1'), ...lines.map((words_, i) => paragraph(`${key}_line_${i + 1}`, words_)), ...links],
        { gap: '16px', css: { padding: '24px', 'max-width': '640px' } })] });
const onPortal = (rows) => rows.map((r) => (r.table === 'sys_ux_app_route' ? { ...r, fields: { ...r.fields, parent_macroponent: PORTAL_SHELL } } : r));

export const records = [
    ...experience,
    ...looks,
    ...onPortal([
        ...collection(NAME, [{ key: 'wallboard/wall', route: 'wall' }], APP),
        ...collection('Ops Floor Wall not found', [{ key: 'wallboard/not-found', route: 'not-found' }], APP),
        ...collection('Ops Floor Wall no access', [{ key: 'wallboard/no-access', route: 'no-access' }], APP),
    ]),
    ...wall,
    ...plain('lost', 'Ops Floor Wall not found', 'No such page', ['The Wallboard has no page at this address.'], [link('lost_link', words('See the best shifts'), lit(WALL))]),
    ...plain('closed', 'Ops Floor Wall no access', 'You cannot see the Wallboard yet', ['Only players of Ops Floor can see the scores.',
        'Ask an admin to give you the player role of Ops Floor. Then open the Wallboard again.']),
];
