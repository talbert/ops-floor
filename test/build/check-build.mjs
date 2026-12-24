// Checks the output of `now-sdk build`: the UI Page loads the game script, and that script plays.
//   node test/build/check-build.mjs
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const folder = join(root, 'dist/app/update')
const records = readdirSync(folder).map((file) => ({ file, xml: readFileSync(join(folder, file), 'utf8') }))
const ofTable = (table) => records.filter(({ file }) => new RegExp(`^${table}_[0-9a-f]{32}\\.xml$`).test(file))

/** The text of a field, as the instance will store it. */
function field(xml, name) {
    const raw = new RegExp(`<${name}>([\\s\\S]*?)</${name}>\\s*<`).exec(xml)?.[1] ?? ''
    // A CDATA section cannot hold its own end mark. A writer splits it, so join the parts again.
    return raw.startsWith('<![CDATA[') ? raw.slice(9, -3).replaceAll(']]]]><![CDATA[>', ']]>') : raw
}

const pages = ofTable('sys_ui_page')
assert.equal(pages.length, 2, 'the game and its public page')
const own = pages.find(({ xml }) => field(xml, 'endpoint') === 'x_906694_opsfloor_game.do')
const page = own.xml.slice(0, own.xml.indexOf('</sys_ui_page>'))
const endpoint = field(page, 'endpoint')
const html = page.slice(page.indexOf('<html><![CDATA[') + 15, page.lastIndexOf(']]>'))
assert.match(html, /<div id="opsfloor"><\/div>/, 'the page has the element of the game')
assert.match(html, /window\.g_ck = "\$\[/, 'the page sets the session token')
assert.doesNotMatch(html, /<script[^>]*\/>/, 'no script tag closes itself, or a browser would skip the rest')
assert.doesNotMatch(html, /&(?!(amp|lt|gt|quot|apos|#\d+);)/, 'no bare ampersand for Jelly')

const src = /<script src="\/uxasset\/externals\/([^"?]+)\.jsdbx\?[^"]*" type="module"><\/script>/.exec(html)
assert.ok(src, 'the page loads the game as a module')
const asset = ofTable('sys_ux_lib_asset').find(({ xml }) => field(xml, 'name') === src[1])
assert.ok(asset, `the package holds the script ${src[1]}`)
const script = field(asset.xml, 'content')
for (const text of ['/api/x_906694_opsfloor/game/runs', 'It was DNS.', '#opsfloor .of-square', 'budget_spent']) {
    assert.ok(script.includes(text), `the script holds "${text}"`)
}
assert.ok(
    ofTable('sys_ux_macroponent').some(({ xml }) => xml.includes(`"value": "/${endpoint}"`)),
    'the Play page frames the UI Page'
)
const routes = ofTable('sys_ws_operation').map(({ xml }) => field(xml, 'operation_uri')).sort()
// The native game adds routes of its own: the numbers of the player, the shift of the day, and the celebration pictures.
assert.deepEqual(
    routes.filter((uri) => !['numbers', 'daily', 'animations/{name}'].some((own) => uri === `/api/x_906694_opsfloor/game/${own}`)),
    ['/api/x_906694_opsfloor/game/runs', '/api/x_906694_opsfloor/game/runs/{run_id}/score']
)

// Play whole runs with the script exactly as it is in the package.
const temp = mkdtempSync(join(tmpdir(), 'opsfloor-'))
try {
    const file = join(temp, 'main.js')
    writeFileSync(file, script)
    const run = spawnSync(
        process.execPath,
        [
            '--disable-warning=MODULE_TYPELESS_PACKAGE_JSON',
            '--test',
            join(root, 'test/client/game.test.mjs'),
            join(root, 'test/integration/play-and-save.test.mjs'),
        ],
        { env: { ...process.env, OPSFLOOR_BUILT_SCRIPT: file }, stdio: 'inherit' }
    )
    assert.equal(run.status, 0, 'the built script passes the game tests')
} finally {
    rmSync(temp, { recursive: true })
}
console.log(`Build is good: /${endpoint} loads ${src[1]} (${script.length} characters), and it plays.`)
