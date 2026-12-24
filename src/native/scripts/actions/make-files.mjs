// Writes the rows that now-sdk cannot write from Fluent as XML: node src/native/scripts/actions/make-files.mjs
// Run it after a change of a button or of the ribbon. now.config.json must name the folder: "metadataDir": "src/native/assets/metadata".
import { mkdirSync, writeFileSync } from 'node:fs';
import { xmlOf } from '../../assets/make-theme-files.mjs';
import { files as buttons } from '../../pages/actions.mjs';
import { files as ribbon } from '../../pages/ribbon.mjs';

const folder = new URL('../../assets/metadata/update/', import.meta.url);
mkdirSync(folder, { recursive: true });
for (const rows of [...buttons, ...ribbon]) writeFileSync(new URL(`${rows[0].table}_${rows[0].sys_id}.xml`, folder), xmlOf(rows));
