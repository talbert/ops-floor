// Writes play.html: the whole game in one file with a stand-in API. Open it from disk.
// Run it again after any change in src/client/game:
//   node test/client/harness/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { bundle } from './bundle.mjs';

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const inScript = (code) => code.replaceAll('</script', '<\\/script');

const html = `<!DOCTYPE html>
<!-- Made by build.mjs. Do not edit. -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ops Floor: local harness</title>
<style>
${readFileSync(at('../../../src/client/game/game.css'), 'utf8')}
.harness { max-width: 960px; margin: 0 auto; padding: 8px 4px; color: var(--ink); font: 14px/20px "Source Sans 3", "Segoe UI", sans-serif; }
</style>
</head>
<body>
<p class="harness"><label>Local harness. Scores stay in this tab. The server: <select id="answer"></select></label></p>
<div id="opsfloor"></div>
<script>
${inScript(bundle(at('./controls.mjs')))};
</script>
<script>
${inScript(bundle(at('../../../src/client/game/main.js')))};
</script>
</body>
</html>
`;
writeFileSync(at('./play.html'), html);
console.log(`play.html written, ${html.length} characters`);
