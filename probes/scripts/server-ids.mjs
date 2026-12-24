// Prints the ids that src/fluent/server.now.ts uses, and makes the missing ones. The file names them by hand.
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const url = new URL('ids.json', import.meta.url);
const ids = JSON.parse(readFileSync(url, 'utf8'));
const NAMES = ['r2_api', 'r2_api_save', 'r2_api_items', 'r2_api_acl', 'r2_server_include',
    ...['save', 'item'].flatMap((t) => ['read', 'create', 'write', 'delete'].map((o) => `r2_${t}_${o}_acl`))];
for (const name of NAMES) ids[name] ??= randomBytes(16).toString('hex');
writeFileSync(url, `${JSON.stringify(ids, null, 4)}\n`);
for (const name of NAMES) console.log(name, ids[name]);
