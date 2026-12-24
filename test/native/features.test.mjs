// Compares the feature table of DESIGN-NATIVE.md with what the page files build: totals, and each component that the
// table calls "used". It proves that a part stands on a page, not that a person has seen it work.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const parts = JSON.parse(read('src/native/parts.json'));
const known = new Map(Object.entries(parts).map(([name, key]) => [name.toLowerCase(), key]));
/** Stock pages build these parts through another id. */
const OTHER_IDS = { 'contextual sidebar': 'Tabs', 'record tabs': 'Tabs', 'search results': 'Workspace global search tab' };

const design = read('DESIGN-NATIVE.md').split('## Appendix. Feature table')[1];
const rows = [...design.matchAll(/^\| ([\w.-]+) \| (.*?) \| (used|next|rejected) \| (.*?) \| (.*) \| (.*?) \|$/gm)]
    .map(([, id, feature, result, where, why]) => ({ id, feature, result, where, why }));

test('the totals of the feature table are the count of its rows', () => {
    const count = (result) => rows.filter((r) => r.result === result).length;
    const [, used, next, rejected, all] = /^\| All \| ([\d,]+) \| ([\d,]+) \| ([\d,]+) \| ([\d,]+) \|$/m.exec(design).map((v) => Number(v.replaceAll(',', '')));
    assert.deepEqual([used, next, rejected, all], [count('used'), count('next'), count('rejected'), rows.length]);
    assert.equal(rows.length, 1336);
});

test('a used row says where, and a rejected row says why', () => {
    for (const { id, result, where, why } of rows) {
        assert.ok(why, `${id} has no reason`);
        assert.equal(Boolean(where), result !== 'rejected', `${id}: where`);
    }
});

test('each component that the table calls used stands on a page, and no component of a rejected row does', async () => {
    const files = readdirSync(new URL('src/native/pages/', root)).filter((f) => f.endsWith('.mjs'));
    const built = [];
    for (const file of files) built.push(...(await import(new URL(`src/native/pages/${file}`, root))).records);
    const pages = built.filter((r) => r.table === 'sys_ux_macroponent').map((r) => JSON.stringify(r.fields));
    const widgets = built.filter((r) => /^par_/.test(r.table)).map((r) => JSON.stringify(r.fields));
    const shown = (key) => [...pages, ...widgets].some((text) => text.includes(key));
    let checked = 0;
    for (const { id, feature, result } of rows) {
        if (!/^(F-EDT|M4)-/.test(id)) continue;
        const name = feature.replace(/^Chart type: /, '').toLowerCase();
        const key = OTHER_IDS[name] ? parts[OTHER_IDS[name]] : known.get(name);
        if (!key) continue;
        checked += 1;
        if (result === 'used') assert.ok(shown(key), `${id}, ${feature}: used, but on no page`);
        // Theme check shows samples of parts that no other page uses.
        else assert.ok(!pages.some((text) => text.includes(key) && !text.includes('Theme check')), `${id}, ${feature}: ${result}, but it is on a page`);
    }
    assert.ok(checked > 80, `only ${checked} rows name a component`);
});
