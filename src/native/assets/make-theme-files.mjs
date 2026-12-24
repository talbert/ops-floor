// Writes the logos, the tab icon and the font of the Wallboard as XML: node src/native/assets/make-theme-files.mjs
// Run it after a change of a file in this folder. now.config.json must name this place: "metadataDir": "src/native/assets/metadata".
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { themeFiles } from '../pages/wallboard.mjs';

const { scope, scopeId } = JSON.parse(readFileSync(new URL('../../../now.config.json', import.meta.url), 'utf8'));
const safe = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** One file: an asset with its attachment and the parts, as the platform exports them. */
export function xmlOf(rows) {
    const [{ table, sys_id }] = rows;
    const element = (r) => {
        const own = r === rows[0] ? { sys_update_name: `${table}_${sys_id}` } : {};
        return [`  <${r.table} action="INSERT_OR_UPDATE">`, `    <sys_id>${r.sys_id}</sys_id>`,
            ...(r === rows[0] ? [`    <sys_scope display_value="${scope}">${scopeId}</sys_scope>`] : []),
            ...Object.entries({ ...own, ...r.fields }).map(([name, value]) => `    <${name}>${safe(value)}</${name}>`), `  </${r.table}>`];
    };
    return ['<?xml version="1.0" encoding="UTF-8"?>', `<record_update table="${table}">`, ...rows.flatMap(element), '</record_update>', ''].join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const folder = new URL('metadata/update/', import.meta.url);
    mkdirSync(folder, { recursive: true });
    for (const rows of themeFiles()) writeFileSync(new URL(`${rows[0].table}_${rows[0].sys_id}.xml`, folder), xmlOf(rows));
}
