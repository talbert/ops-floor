// Writes docs/index.html: the whole game in one file, for GitHub Pages or any web server.
//   npm run web
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { bundle } from '../test/client/harness/bundle.mjs';

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const inScript = (code) => code.replaceAll('</script', '<\\/script');

export const html = `<!DOCTYPE html>
<!-- Made by scripts/build-web.mjs. Do not edit. -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ops Floor</title>
<meta name="description" content="A small browser game about IT service management: repeat the runbook, then clear the live queue.">
<style>
${readFileSync(at('../src/client/game/game.css'), 'utf8')}
.about { max-width: 960px; margin: 0 auto; padding: 16px 8px; color: var(--ink); font: 14px/20px "Source Sans 3", "Segoe UI", system-ui, sans-serif; }
.about p { max-width: 68ch; margin: 0 0 8px; }
</style>
</head>
<body>
<div id="opsfloor"></div>
<div class="about">
<p><b>Keys.</b> Q W E R, A S D F and Z X C V match the squares. Or use the arrow keys and Space, a mouse, or touch. In Runbook, 1 closes the change and 2 adds a step. Esc pauses. M turns the sound on or off.</p>
<p>Scores stay in this browser. With a screen reader, play Runbook in Relaxed pace: Live Queue needs quick sight and hands.</p>
</div>
<script>
${inScript(bundle(at('../src/client/public/setup.js')))};
</script>
<script>
${inScript(bundle(at('../src/client/game/main.js')))};
</script>
</body>
</html>
`;
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(at('../docs'), { recursive: true });
  writeFileSync(at('../docs/index.html'), html);
  writeFileSync(at('../docs/.nojekyll'), '');
  console.log(`docs/index.html written, ${html.length} characters`);
}
