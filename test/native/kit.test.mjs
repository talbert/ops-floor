import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import * as kit from '../../src/native/kit.mjs';

const { ids } = kit;
const planned = Object.values(ids.records).flatMap(Object.values);
const spare = Object.values(ids.spare).flat();
const fixed = [...Object.values(ids.installed), ...Object.values(ids.platform)];
const folder = (path) => new URL(`../../${path}`, import.meta.url);

test('every id has 32 characters and is there once', () => {
    const all = [...planned, ...spare, ...fixed];
    for (const id of all) assert.match(id, /^[0-9a-f]{32}$/);
    assert.equal(new Set(all).size, all.length);
});

test('ids.installed holds rows that the present sources write', () => {
    const files = readdirSync(folder('src/fluent')).filter((f) => f.endsWith('.now.ts'));
    const code = files.map((f) => readFileSync(folder(`src/fluent/${f}`), 'utf8')).join('\n');
    for (const [name, id] of Object.entries(ids.installed)) assert.ok(code.includes(`Now.ID['${id}']`), name);
});

test('no two Fluent files write the same row, native or not', () => {
    const owner = new Map();
    for (const path of ['src/fluent/', 'src/fluent/native/']) {
        for (const f of readdirSync(folder(path)).filter((name) => name.endsWith('.now.ts'))) {
            for (const [, id] of readFileSync(folder(path + f), 'utf8').matchAll(/\$id: Now\.ID\['([^']+)'\]/g)) {
                assert.ok(!owner.has(id), `${id} is in ${path}${f} and in ${owner.get(id)}`);
                owner.set(id, path + f);
            }
        }
    }
    assert.ok(owner.size > 500);
});

test('an unknown name stops the build', () => {
    assert.throws(() => kit.id('sys_ux_macroponent', 'No such page'), /ids\.json has no/);
    assert.throws(() => kit.part('No such part'), /parts\.json has no/);
    assert.throws(() => kit.spare('C_shift', 9999), /no spare id/);
});

test('a page gives its page, script and screen rows, tied by their ids', () => {
    const script = 'shift_press, on Ops Floor Shift Runbook';
    const rows = [
        ...kit.collection('Ops Floor Shift', [{ key: 'shift', fields: ['mode'], optional: ['pace', 'plan'] }]),
        ...kit.page('Ops Floor Shift Runbook', {
            collection: 'Ops Floor Shift', props: [kit.input('mode'), kit.SCREEN], first: { game: { squares: [] }, open: false },
            events: { MACROPONENT_READY: kit.run(script) },
            scripts: [{ name: script, code: 'function handler() {}', includes: ['floor_control', 'floor_engine'] }],
            body: [kit.repeat('board', kit.state('game', 'squares'), [kit.node('square', 'Card Base Container', {}, {
                eventMappings: [kit.on('square', 'sn_card.NOW_CARD#CLICKED', kit.run(script))],
            })], { type: 'grid', layout: { gap: '8px' } }), kit.button('start_button', 'Start the shift', { variant: 'primary' })],
        }),
    ];
    const of = (table) => rows.filter((r) => r.table === table);
    const [page] = of('sys_ux_macroponent');
    const [code] = of('sys_ux_client_script');
    assert.equal(of('sys_ux_screen')[0].fields.macroponent, page.sys_id);
    assert.equal(of('sys_ux_app_route')[0].fields.fields, 'mode');
    assert.equal(code.fields.macroponent, page.sys_id);
    assert.equal(code.fields.name, 'shift_press');
    assert.equal(code.fields.includes.split(',').length, 2);
    assert.equal(page.fields.composition[0].overrides.composition[0].eventMappings[0].targets[0].clientScript.sysId, code.sys_id);
    assert.deepEqual(page.fields.required_translations, [{ message: 'Start the shift', comment: '' }]);
    assert.deepEqual(page.fields.state_properties.map((s) => s.valueType), ['json', 'boolean']);
    assert.equal(page.fields.internal_event_mappings.MACROPONENT_READY[0].targetId, 'page_macroponent_ready_1');
});

test('a word about the place of the children goes to the inner element of a Container, where it works', () => {
    const made = kit.box('a_box', [], { layout: { 'flex-direction': 'row', gap: '8px' }, css: { gap: '32px', 'flex-wrap': 'nowrap', padding: '4px' } });
    assert.deepEqual(made.styles, { default: { padding: '4px' } });
    assert.deepEqual(made.overrides.layout.default.styles, { 'flex-direction': 'row', gap: '32px', 'flex-wrap': 'nowrap' });
    assert.equal(kit.box('b_box', [], { layout: { gap: '8px' }, css: { gap: '4px' } }).styles, null);
});
