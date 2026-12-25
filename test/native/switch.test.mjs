// The switch from the framed game to the native game, both ways, on the texts of the sources.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ids } from '../../src/native/kit.mjs';
import { FILES, sources, stateOf, toolbar, turn } from '../../scripts/switch.mjs';

const now = sources();
/** The rows of a Fluent file, by id. */
function rowsOf(text) {
    const rows = {};
    new Function('Record', 'Now', text.replace(/^import .*$/gm, ''))((r) => { rows[r.$id] = r.data; }, { ID: new Proxy({}, { get: (_, key) => key }) });
    return rows;
}
const all = (files) => Object.assign({}, ...FILES.map((f) => rowsOf(files[f])));

test('the sources are in one clear state', () => assert.notEqual(stateOf(now), 'mixed'));

test('the switch can go there and back, and a second turn changes nothing', () => {
    const native = turn(now, 'native');
    assert.equal(stateOf(native), 'native');
    assert.deepEqual(turn(native, 'native'), native);
    const framed = turn(native, 'framed');
    assert.equal(stateOf(framed), 'framed');
    assert.deepEqual(turn(turn(framed, 'native'), 'framed'), framed);
});

test('it adds and deletes no row, and changes four rows only', () => {
    const [before, after] = [all(turn(now, 'framed')), all(turn(now, 'native'))];
    assert.deepEqual(Object.keys(after), Object.keys(before));
    const changed = Object.keys(before).filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]));
    const { installed } = ids;
    assert.deepEqual(changed.sort(), [installed['property chrome_toolbar'], installed['route play'], installed['route scores'],
        installed['route how-to-play']].sort());
    assert.equal(before[installed.app_config].landing_path, 'play');
    assert.equal(before[installed['route play']].screen_type, installed['screen type play']);
    assert.equal(after[installed.app_config].landing_path, 'play', 'the address that people type is also the one of the icon, so the game opens it in one tab');
    assert.equal(after[installed['route play']].screen_type, ids.records.sys_ux_screen_type['Ops Floor Lobby']);
});

test('each new address takes the same parameters as its trial address', () => {
    const after = all(turn(now, 'native'));
    const trial = rowsOf(['page-scores', 'page-guide'].map((f) => readFileSync(new URL(`../../src/fluent/native/${f}.now.ts`, import.meta.url), 'utf8')).join('\n'));
    for (const [route, next] of [['scores', 'scores-next'], ['how-to-play', 'guide-next']]) {
        const [real, test] = [after[ids.installed[`route ${route}`]], trial[ids.records.sys_ux_app_route[next]]];
        for (const field of ['app_config', 'optional_parameters', 'parent_macroponent', 'screen_type']) assert.equal(real[field], test[field], `${route}: ${field}`);
    }
});

test('every icon and every entry of the plus menu opens a route that exists', () => {
    const routes = new Set([...Object.keys(ids.records.sys_ux_app_route), 'play', 'scores', 'how-to-play']);
    const id = ids.installed['property chrome_toolbar'];
    for (const state of ['framed', 'native']) {
        const icons = JSON.parse(all(turn(now, state))[id].value);
        assert.deepEqual(icons, toolbar(state));
        assert.equal(new Set(icons.map((i) => i.id)).size, icons.length);
        assert.equal(new Set(icons.map((i) => i.label.message)).size, icons.length);
        for (const i of icons) assert.ok(routes.has(i.routeInfo.route), i.id);
    }
    for (const state of ['framed', 'native']) assert.deepEqual(toolbar(state).filter((i) => i.show === false).map((i) => i.id), ['shiftDesk', 'runbook', 'liveQueue']);
    assert.equal(toolbar('framed')[0].routeInfo.route, 'play');
    assert.equal(toolbar('native')[0].routeInfo.route, 'play');
    assert.equal(toolbar('framed')[1].routeInfo.route, 'floor');
});
