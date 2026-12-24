// Compares the feature table of DESIGN-NATIVE.md with what the page files build: every number, and the stored form of each row
// that scripts/features.mjs knows. It proves that a form stands on a page, not that a person has seen it work.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { FORMS, ROWS, countOf, isCovered, linesOf, partOf, readTable } from '../../scripts/features.mjs';

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const files = (folder, end) => readdirSync(new URL(folder, root)).filter((f) => f.endsWith(end)).map((f) => `${folder}${f}`);
const rows = readTable();

/** A row as one line of JSON. Some fields are JSON inside JSON, so the extra marks go away. */
const plain = (value) => JSON.stringify(value).replace(/\\+(["n])/g, (_, c) => (c === 'n' ? ' ' : c)).replace(/\s+/g, ' ');

const built = [];
for (const file of files('src/native/pages/', '.mjs')) built.push(...(await import(new URL(file, root))).records);
const of = (table) => built.filter((r) => r.table === table);
/** The scripts that other scripts call by name. */
const includes = [...of('sys_ux_client_script_include').map((r) => [r.fields.name, plain(r.fields)]),
    ...files('src/native/includes/', '.js').map((f) => [f.split('/').at(-1).replace('.js', '').replaceAll('-', '_'), read(f).replace(/\s+/g, ' ')])];

/** Each page with its own scripts, and with every include that these call. */
const pages = of('sys_ux_macroponent').map((r) => {
    let text = [r, ...of('sys_ux_client_script').filter((s) => s.fields.macroponent === r.sys_id)].map((one) => plain(one.fields)).join(' ');
    const taken = new Set();
    for (let more = true; more;) {
        more = false;
        for (const [name, code] of includes) {
            if (taken.has(name) || !text.includes(`x_906694_opsfloor.${name}'`)) continue;
            taken.add(name);
            text += ` ${code}`;
            more = true;
        }
    }
    return { name: r.fields.name.replace('Ops Floor ', ''), text };
});
// The dashboard keeps its charts in rows of its own.
for (const page of pages.filter((p) => /^Ops review/.test(p.name))) page.text += built.filter((r) => /^par_/.test(r.table)).map((r) => plain(r.fields)).join(' ');

/** The word of the table for a place, and the pages that it means. */
const PLACES = { 'All pages': /./, Shift: /^Shift (Runbook|Live Queue|not found)$/, Record: /^(Score sheet|Shift plan)$/, 'How to play': /^(How to play|Guide|Help)/,
    Lobby: /^Lobby/, Wallboard: /^Wall/, Briefing: /^Briefing/, Handover: /^Handover/, Log: /^Log /, 'Ops review': /^Ops review/ };
const pagesOf = (place) => pages.filter((p) => (PLACES[place] ?? new RegExp(`^${place}$`)).test(p.name));

const source = [...files('src/fluent/', '.ts'), ...files('src/fluent/native/', '.ts'), ...files('src/native/assets/metadata/update/', '.xml')]
    .map(read).join('\n').replace(/\s+/g, ' ');

test('every number about the table is the count of its rows', () => {
    assert.equal(rows.length, 1336);
    assert.equal(new Set(rows.map((r) => r.id)).size, rows.length, 'an id stands there twice');
    const count = countOf(rows);
    assert.equal(count.maps.length, 4);
    for (const i of [1, 2, 3, 4]) assert.equal(count.maps.reduce((sum, map) => sum + map[i], 0), count.all[i - 1]);
    const lines = linesOf(count);
    for (const [path, list] of [['DESIGN-NATIVE.md', lines.design], ['LEFT-OUT.md', lines.leftOut]]) {
        const text = read(path).split('\n');
        for (const [, line] of list) assert.ok(text.includes(line), `${path}: run "node scripts/features.mjs". It must say: ${line}`);
    }
});

test('a used row says where, and a rejected row says why', () => {
    for (const { id, result, where, why } of rows) {
        assert.ok(why, `${id} has no reason`);
        assert.equal(Boolean(where), result !== 'rejected', `${id}: where`);
    }
});

test('each part that the table calls used stands on each page of its row, and a rejected part stands on none', () => {
    // A lead looks at the colors of these four on Theme check. DESIGN-NATIVE.md says so under "How to read it".
    const samples = ['F-EDT-210', 'F-EDT-211', 'F-EDT-223', 'F-EDT-436'];
    let checked = 0;
    for (const row of rows) {
        const key = partOf(row);
        if (!key) continue;
        checked += 1;
        const on = pages.filter((p) => p.text.includes(key));
        if (row.result === 'rejected') {
            const left = on.filter((p) => !(samples.includes(row.id) && p.name === 'Theme check'));
            assert.deepEqual(left.map((p) => p.name), [], `${row.id}, ${row.feature}: rejected`);
        } else {
            for (const place of row.where.split(', ')) assert.ok(pagesOf(place).some((p) => on.includes(p)), `${row.id}, ${row.feature}: not on ${place}`);
        }
    }
    assert.ok(checked > 160, `only ${checked} rows name a part`);
    for (const id of samples) assert.equal(rows.find((r) => r.id === id).result, 'rejected', `${id} is no sample any more`);
});

test('a row about a value, an event or a data resource has its stored form on each of its pages', () => {
    for (const [id, form] of Object.entries(FORMS)) {
        const row = rows.find((r) => r.id === id);
        assert.ok(row && !partOf(row), `${id} is no such row`);
        const on = pages.filter((p) => form.test(p.text));
        if (row.result === 'rejected') assert.deepEqual(on.map((p) => p.name), [], `${id}, ${row.feature}: rejected`);
        else for (const place of row.where.split(', ')) assert.ok(pagesOf(place).some((p) => on.includes(p)), `${id}, ${row.feature}: not on ${place}`);
    }
});

test('a row about a record has its record in the source, and a rejected one has none', () => {
    for (const [id, form] of Object.entries(ROWS)) {
        const row = rows.find((r) => r.id === id);
        assert.ok(row && !partOf(row) && !FORMS[id], `${id} is no such row`);
        assert.equal(form.test(source), row.result === 'used', `${id}, ${row.feature}: ${row.result}`);
    }
});

test('the test covers the rows that the document says', () => {
    assert.ok(rows.filter(isCovered).length >= 400);
    for (const place of new Set(rows.filter((r) => r.where && isCovered(r) && !ROWS[r.id]).flatMap((r) => r.where.split(', ')))) assert.ok(pagesOf(place).length, `no page is called ${place}`);
});
