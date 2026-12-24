// Joins plain ES modules into one classic script, so that a page can run from disk.
// Browsers refuse module files over file://. It knows only the import and export forms this project uses,
// and stops with an error on any other.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

/** @param {string} entry Path of the first module. @returns {string} */
export function bundle(entry) {
  /** @type {Map<string, string>} */
  const names = new Map();
  /** @type {string[]} */
  const parts = [];

  /** @param {string} file @returns {string} the variable that holds the exports of the file */
  function add(file) {
    const known = names.get(file);
    if (known) return known;
    const name = `module${names.size}`;
    names.set(file, name);
    /** @type {string[]} */
    const exported = [];
    const from = (/** @type {string} */ path) => add(resolve(dirname(file), path));

    let code = readFileSync(file, 'utf8')
      .replace(/^import\s+(['"])[^'"]+\.css\1;$/gm, '')
      .replace(/^import\s+\*\s+as\s+(\w+)\s+from\s+['"]([^'"]+)['"];$/gm,
        (_, local, path) => `const ${local} = ${from(path)};`)
      .replace(/^import\s+\{([^}]*)\}\s+from\s+['"]([^'"]+)['"];$/gm,
        (_, list, path) => `const {${list.replace(/\s+as\s+/g, ': ')}} = ${from(path)};`)
      .replace(/^export\s+((?:async\s+)?function|const|class)\s+(\w+)/gm, (_, kind, local) => {
        exported.push(local);
        return `${kind} ${local}`;
      })
      .replace(/^export\s+\{([^}]*)\};$/gm, (_, list) => {
        for (const item of list.split(',').map((/** @type {string} */ x) => x.trim()).filter(Boolean)) {
          const [local, , outer] = item.split(/\s+/);
          exported.push(outer ? `${outer}: ${local}` : local);
        }
        return '';
      });
    const left = /^(import|export)\b.*$/m.exec(code);
    if (left) throw new Error(`${file}: cannot bundle this line: ${left[0]}`);
    parts.push(`const ${name} = (() => {\n${code}\nreturn { ${exported.join(', ')} };\n})();`);
    return name;
  }

  const last = add(resolve(entry));
  return `(() => {\n'use strict';\n${parts.join('\n')}\nreturn ${last};\n})()`;
}
