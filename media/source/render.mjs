// Draws the frames with a headless Chrome of its own: node render.mjs WORK [workers] [frame,frame,... | from-to]
// WORK holds take.json and gets page/, frames/. Chrome gets a new profile in WORK and is stopped at the end.
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { REPO } from './play.mjs';

const [work, workers = '3', which = 'all'] = process.argv.slice(2);
export const FPS = 30;
const HERE = import.meta.dirname;
const page = join(resolve(work), 'page');
const frames = join(resolve(work), which === 'all' ? 'frames' : 'look');
const take = JSON.parse(readFileSync(join(work, 'take.json'), 'utf8'));
const total = Math.round((take.PLAN.over * take.BEAT * FPS) / 1000);

rmSync(frames, { recursive: true, force: true });
for (const folder of [page, frames]) mkdirSync(folder, { recursive: true });
const font = (name, weight) => `@font-face { font-family: 'Source Sans 3'; font-weight: ${weight}; src: url(data:font/woff2;base64,${readFileSync(join(REPO, `src/native/assets/fonts/${name}.woff2`)).toString('base64')}); }`;
writeFileSync(join(page, 'index.html'), readFileSync(join(HERE, 'page.html'), 'utf8').replace('<style>', `<style>\n${font('SourceSans3-Regular', 400)}\n${font('SourceSans3-Bold', 700)}`));
writeFileSync(join(page, 'take.js'), `window.TAKE = ${JSON.stringify(take)};`);
cpSync(join(HERE, 'draw.js'), join(page, 'draw.js'));

let list = Array.from({ length: total }, (_, i) => i);
if (/^\d+-\d+$/.test(which)) { const [a, b] = which.split('-').map(Number); list = list.slice(a, b + 1); } else if (which !== 'all') list = which.split(',').map(Number);

const PORT = 9333 + Math.floor(Math.random() * 500);
const profile = join(resolve(work), `profile-${PORT}`);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', '--disable-background-networking', '--disable-component-update', '--hide-scrollbars',
    '--force-color-profile=srgb', '--window-size=1920,1080', '--proxy-server=127.0.0.1:9', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((done) => { setTimeout(done, ms); });

function connect(url) {
    const socket = new WebSocket(url);
    const waits = new Map();
    let id = 0;
    socket.onmessage = ({ data }) => {
        const { id: of, result, error } = JSON.parse(data);
        if (!waits.has(of)) return;
        const [good, bad] = waits.get(of);
        waits.delete(of);
        if (error) bad(new Error(error.message)); else good(result);
    };
    const send = (method, params = {}) => new Promise((good, bad) => { id += 1; waits.set(id, [good, bad]); socket.send(JSON.stringify({ id, method, params })); });
    return new Promise((done, bad) => { socket.onopen = () => done(send); socket.onerror = bad; });
}

async function worker(mine) {
    const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
    const send = await connect(target.webSocketDebuggerUrl);
    const run = async (expression) => {
        const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
        return result.value;
    };
    await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: `file://${page}/index.html` });
    for (let i = 0; !(await run('window.READY === true && typeof seek === "function"').catch(() => false)); i += 1) { if (i > 100) throw new Error('the page is not ready'); await sleep(100); }
    for (const frame of mine) {
        await run(`seek(${(frame * 1000) / FPS})`);
        const { data } = await send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true });
        writeFileSync(join(frames, `${String(frame).padStart(4, '0')}.png`), Buffer.from(data, 'base64'));
    }
}

try {
    for (let i = 0; ; i += 1) { try { await fetch(`http://127.0.0.1:${PORT}/json/version`); break; } catch (e) { if (i > 100) throw e; await sleep(100); } }
    const n = Number(workers);
    const size = Math.ceil(list.length / n);
    await Promise.all(Array.from({ length: n }, (_, i) => worker(list.slice(i * size, (i + 1) * size))));
    console.log(`${list.length} of ${total} frames in ${frames}`);
} finally {
    chrome.kill();
    await sleep(500);
    if (existsSync(profile)) rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
