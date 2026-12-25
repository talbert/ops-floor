// The shell, the search, the Wallboard and the rule that tells a player about a beaten top score.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { id, ids, SCOPE } from '../../src/native/kit.mjs';
import { records as search } from '../../src/native/pages/search.mjs';
import { records as shell } from '../../src/native/pages/shell.mjs';
import { xmlOf } from '../../src/native/assets/make-theme-files.mjs';
import { FOOTER, HEADER, THEME, themeFiles, records as wallboard } from '../../src/native/pages/wallboard.mjs';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const all = [...shell, ...search, ...wallboard, ...themeFiles().flat()];
const of = (table, rows = all) => rows.filter((r) => r.table === table);
const one = (table, key) => all.find((r) => r.table === table && r.sys_id === key).fields;
const PORTAL = '1e3d29d9ff9c321033b2ffffffffffa2';

test('each id stands on one row, and no page property stands twice', () => {
    assert.equal(new Set(all.map((r) => r.sys_id)).size, all.length);
    const names = of('sys_ux_page_property').map((r) => r.fields.unique_name);
    assert.equal(new Set(names).size, names.length);
    // These four stand in experience.now.ts. A second row of the same name would fight with them.
    for (const name of ['chrome_header', 'chrome_footer', 'chrome_toolbar', 'chrome_tab']) assert.ok(!names.includes(`${SCOPE}.${ids.installed.registry}.root.global.${name}`));
});

test('every property holds the text that its type asks for', () => {
    for (const { fields } of of('sys_ux_page_property')) {
        assert.equal(typeof fields.value, 'string', fields.name);
        if (fields.type === 'json') JSON.parse(fields.value);
        JSON.parse(fields.required_translations);
    }
    const byName = Object.fromEntries(of('sys_ux_page_property', shell).map((r) => [r.fields.name, r.fields]));
    assert.equal(byName.globalSearchDataConfigId.value, id('sys_search_context_config', 'Ops Floor'));
    assert.equal(JSON.parse(byName.global_search_configurations.value).globalSearchRoute, 'search');
    assert.deepEqual(Object.keys(JSON.parse(byName.featureRoutes.value)), ['record', 'list']);
    assert.ok(Object.values(JSON.parse(byName.alert_auto_dismiss_config.value).alertTypes).every((a) => typeof a.enabled === 'boolean'));
});

test('the new toolbar has nine entries, two of them for the tab of a game, each with a word and a known route, and no icon that refuses the player', () => {
    const { chrome_toolbar: bar, chrome_tab: tab, chrome_header: head } = JSON.parse(read('src/native/assets/shell-properties.json'));
    assert.equal(bar.value.length, 9);
    const routes = new Set([...Object.keys(ids.records.sys_ux_app_route), 'play', 'scores', 'how-to-play']);
    for (const icon of bar.value) assert.ok(icon.label.message && icon.icon && routes.has(icon.routeInfo.route), icon.id);
    for (const entry of tab.value.newTabMenu) assert.ok(routes.has(entry.routeInfo.route), entry.label.message);
    // The Shift desk is for leads. The shell drew its icon for everybody, also with a role in `availability`, so the icon is away.
    // The entry stays, because the tab of the page takes its word and its icon from it. Leads have a button in their Lobby.
    // The shell opens a page of the toolbar in the first tab, and each other page in a new one. So the two games stand here too, with no icon.
    assert.deepEqual(bar.value.filter((i) => i.show === false).map((i) => [i.id, i.availability.roles]), [['shiftDesk', [`${SCOPE}.lead`]], ['runbook', undefined], ['liveQueue', undefined]]);
    assert.deepEqual(bar.value.filter((i) => i.availability.roles).map((i) => i.id), ['shiftDesk']);
    assert.ok(head.value.privatePage.searchEnabled && head.value.privatePage.notificationsEnabled);
});

test('the Wallboard stands on the Portal shell and takes no part of the game shell', () => {
    const registry = one('sys_ux_page_registry', id('sys_ux_page_registry', 'ops-floor-wallboard'));
    assert.equal(registry.root_macroponent, PORTAL);
    assert.equal(registry.parent_app, '');
    assert.match(read('src/fluent/native/wallboard.now.ts'), /parent_app: ''/);
    const routes = of('sys_ux_app_route', wallboard);
    assert.deepEqual(Object.values(JSON.parse(registry.auth_routes)).sort(), routes.map((r) => r.fields.route_type).filter((r) => r !== 'wall').sort());
    for (const r of [...routes, ...of('sys_ux_screen', wallboard)]) {
        assert.equal(r.fields.parent_macroponent, PORTAL);
        assert.equal(r.fields.app_config, id('sys_ux_app_config', 'Ops Floor Wallboard'));
    }
    assert.doesNotMatch(JSON.stringify([HEADER, wallboard.filter((r) => r.table === 'sys_ux_macroponent')]), /ops-floor\/(floor|shift|play)\b/);
});

test('the header draws its links: the item at collapsingMenuId is the user menu', () => {
    const { collapsingMenuId, primaryItems } = HEADER.privatePage.globalTools;
    const sorted = [...primaryItems].sort((a, b) => a.position - b.position);
    assert.equal(sorted[collapsingMenuId].type, 'menu');
    for (const link of sorted.filter((_, i) => i !== collapsingMenuId)) {
        assert.equal(link.type, 'navigation');
        assert.ok(['both', 'icon', 'label'].includes(link.primaryDisplay));
        assert.match(link.value.value.href, /^\/x\/906694\/ops-floor\//);
    }
    assert.equal(FOOTER.public_page.footer_bar_options.copyright_text, 'For fun only');
});

test('the text of the Wallboard is easy to read, and everybody gets one look', () => {
    const light = (rgb) => rgb.split(',').map((v) => Number(v) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
    for (const [name, look] of [['light', THEME]]) {
        for (const back of ['--now-color_background--primary', '--now-color_background--secondary', '--now-canvas-header-container--background-color']) {
            for (const front of ['--now-color_text--primary', '--now-color_text--secondary', '--now-color_text--tertiary', '--now-color_focus-ring',
                '--now-canvas-nav-item--simple-nav--color', '--now-text-link--primary--color', '--now-text-link--primary--color--hover']) {
                assert.ok(contrast(look[front], look[back]) >= 4.5, `${name}: ${front} on ${back}`);
            }
        }
        for (const [key, value] of Object.entries(look)) if (/color/.test(key)) assert.match(value, /^\d{1,3}, \d{1,3}, \d{1,3}$/, key);
    }
    const uses = of('m2m_app_config_theme');
    assert.equal(uses.length, 1);
    assert.equal(uses[0].fields.applicability, undefined);
});

test('each file of the theme comes out of its rows byte for byte', () => {
    const files = of('sys_attachment');
    assert.equal(files.length, of('sys_ux_theme_asset').length);
    for (const { sys_id, fields } of files) {
        const parts = of('sys_attachment_doc').filter((d) => d.fields.sys_attachment === sys_id).sort((a, b) => a.fields.position - b.fields.position);
        assert.equal(Buffer.from(parts[0].fields.data, 'base64').length, 10);
        for (const p of parts) assert.equal(p.fields.length, p.fields.data.length);
        const bytes = gunzipSync(Buffer.concat(parts.map((p) => Buffer.from(p.fields.data, 'base64'))));
        assert.equal(bytes.length, fields.size_bytes);
        assert.equal(createHash('sha256').update(bytes).digest('hex'), fields.hash);
        if (fields.content_type === 'image/svg+xml') assert.doesNotMatch(String(bytes), /<script|href|onload/);
    }
    // The XML files are up to date, and no attachment row stands in Fluent, where the build tool would drop it.
    for (const rows of themeFiles()) assert.equal(read(`src/native/assets/metadata/update/sys_ux_theme_asset_${rows[0].sys_id}.xml`), xmlOf(rows));
    assert.doesNotMatch(read('src/fluent/native/wallboard.now.ts'), /table: 'sys_(attachment|ux_theme_asset)/);
    assert.match(read('src/native/assets/fonts/LICENSE.md'), /SIL OPEN FONT LICENSE Version 1\.1/);
});

test('the error pages are open to every signed-in user, and the privileges are the known ones', () => {
    const code = read('src/fluent/privileges.now.ts');
    const made = { acl: [], privilege: [] };
    new Function('Acl', 'CrossScopePrivilege', 'Now', code.replace(/^import .*$/gm, ''))((a) => made.acl.push(a), (p) => made.privilege.push(p),
        { ID: new Proxy({}, { get: (_, key) => key }) });
    assert.deepEqual(made.acl.map((a) => a.name).sort(), ['x.906694.ops-floor-wallboard.no-access', 'x.906694.ops-floor-wallboard.not-found']);
    for (const a of made.acl) assert.equal(a.securityAttribute, 'user_is_authenticated');
    assert.equal(made.privilege.length, 15);
    assert.equal(new Set(made.privilege.map((p) => p.$id)).size, 15);
    // One table, and only to read the names of players. All others are calls of the platform.
    const tables = made.privilege.filter((p) => p.targetType !== 'scriptable');
    assert.deepEqual(tables.map((p) => [p.targetName, p.operation, p.targetType]), [['sys_user', 'read', 'sys_db_object']]);
    for (const p of made.privilege) {
        assert.deepEqual([p.status, p.targetScope], ['allowed', 'global']);
        if (p.targetType === 'scriptable') assert.equal(p.operation, 'execute');
    }
});

test('all words are plain: no long dash, no emoji', () => {
    const texts = [JSON.stringify(all.filter((r) => r.table !== 'sys_attachment_doc')), read('src/native/assets/shell-properties.json'), read('src/fluent/privileges.now.ts')];
    for (const t of texts) assert.doesNotMatch(t, /[\u2013\u2014]|\p{Extended_Pictographic}/u);
});

// ---- the rule on the score table ----

/** Runs the rule for the last row of `scores`, with just enough of the server objects. Gives the events that it sent. */
function save(scores) {
    const sent = [];
    const get = (row, field) => (row[field] === undefined || row[field] === '' ? null : String(row[field]));
    class GlideRecord {
        constructor(table) { assert.equal(table, `${SCOPE}_score`); this.tests = []; this.sorts = []; this.at = -1; }
        addQuery(field, operator, value) {
            const [op, wanted] = value === undefined ? ['=', operator] : [operator, value];
            this.tests.push((r) => ({ '=': String(r[field]) === wanted, '!=': r[field] !== wanted, '<=': r[field] <= wanted })[op]);
        }
        orderByDesc(field) { this.sorts.push([field, -1]); }
        orderBy(field) { this.sorts.push([field, 1]); }
        setLimit(n) { this.max = n; }
        query() {
            this.found = scores.filter((r) => this.tests.every((t) => t(r)))
                .sort((a, b) => this.sorts.reduce((d, [f, way]) => d || (a[f] < b[f] ? -way : a[f] > b[f] ? way : 0), 0)).slice(0, this.max);
        }
        next() { this.at += 1; return this.at < this.found.length; }
        getValue(field) { return get(this.found[this.at], field); }
        getUniqueValue() { return this.getValue('sys_id'); }
    }
    const row = scores.at(-1);
    const current = { getValue: (field) => get(row, field), getUniqueValue: () => row.sys_id };
    new Function('GlideRecord', 'gs', 'current', read('src/native/scripts/shell/top_score_beaten.js'))(GlideRecord,
        { eventQueue: (name, r, first, second) => sent.push([name, r.getUniqueValue(), first, second]) }, current);
    return sent;
}
const shift = (n, player, score, more = {}) => ({ sys_id: `s${n}`, player, score, mode: 'runbook', pace: 'standard', engine_version: '2', sys_created_on: `2026-01-01 00:00:0${n}`, ...more });

test('the holder of the top score hears of it once, and nobody else', () => {
    assert.deepEqual(save([shift(1, 'ann', 500), shift(2, 'bo', 900), shift(3, 'cy', 1000)]), [[`${SCOPE}.score_beaten`, 's3', 'bo', 's2']]);
    assert.equal(one('sysevent_register', id('sysevent_register', 'score_beaten')).event_name, `${SCOPE}.score_beaten`);
});
test('no notice for a first shift, a lower or an equal score, or an own record', () => {
    assert.deepEqual(save([shift(1, 'ann', 500)]), []);
    assert.deepEqual(save([shift(1, 'ann', 500), shift(2, 'bo', 400)]), []);
    assert.deepEqual(save([shift(1, 'ann', 500), shift(2, 'bo', 500)]), []);
    assert.deepEqual(save([shift(1, 'ann', 500), shift(2, 'ann', 900)]), []);
});
test('modes, paces and seasons do not mix, and equal tops go to the first one', () => {
    assert.deepEqual(save([shift(1, 'ann', 500, { mode: 'live_queue' }), shift(2, 'bo', 900)]), []);
    assert.deepEqual(save([shift(1, 'ann', 500, { pace: 'relaxed' }), shift(2, 'bo', 900)]), []);
    assert.deepEqual(save([shift(1, 'ann', 500, { engine_version: '1' }), shift(2, 'bo', 900)]), [], 'a score of the old season is not beaten');
    assert.equal(save([shift(1, 'ann', 9500, { engine_version: '1' }), shift(2, 'bo', 500), shift(3, 'cy', 900)])[0][2], 'bo', 'and it does not stand in the way');
    assert.equal(save([shift(1, 'ann', 500), shift(2, 'bo', 500), shift(3, 'cy', 900)])[0][2], 'ann');
});
test('a later, higher score that is already saved does not hide the notice', () => {
    const later = shift(3, 'cy', 1200);
    assert.equal(save([shift(1, 'ann', 500), later, shift(2, 'bo', 900)])[0][2], 'ann');
});

test('the Wallboard shows the shift of the day, with a script of its own, and reads it again after each score', () => {
    const page = wallboard.find((r) => r.table === 'sys_ux_macroponent' && r.sys_id === id('sys_ux_macroponent', 'Ops Floor Wall')).fields;
    const [script, ...more] = wallboard.filter((r) => r.table === 'sys_ux_client_script');
    assert.equal(more.length, 0);
    assert.equal(script.fields.name, 'daily_show');
    const [daily] = page.data.filter((d) => d.elementId === 'daily');
    assert.equal(daily.eventMappings[0].targets[0].clientScript.sysId, script.sys_id);
    const watcher = page.data.find((d) => d.elementId === 'score_watcher');
    assert.equal(watcher.eventMappings[0].targets.at(-1).operation.parentResourceId, 'daily');
    assert.match(JSON.stringify(page.composition), /"daily_standard_rows"/);
    assert.doesNotMatch(JSON.stringify(page.composition), /Nobody has played/, 'the server tells nobody about a try without a score');
});
