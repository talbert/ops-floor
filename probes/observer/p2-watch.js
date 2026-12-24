// For the two P2 pages. A tester runs this in the page before Start (developer tools or a browser tool).
// It is not part of the app. When the report says "done", run: p2Result()
//
// It finds the squares by the css comment that the probe writes, such as /*w123 lit*/, notes when the new css
// reaches the page and when it has been drawn, and compares both with the time of the setState call.
// Start and Reset draw write 0 again, and that clears the notes of the run before.
(() => {
    const MARK = /\/\*w(\d+) (\w+)\*\//;
    const markOf = (root) => [...root.querySelectorAll('style')].map((s) => s.textContent.match(MARK)).find(Boolean);
    let first = {}; // write number: { square, state, dom, frame }, times in Date.now() ms
    const roots = [];
    const walk = (node) => {
        for (const child of node.querySelectorAll('*')) {
            if (!child.shadowRoot) continue;
            if (markOf(child.shadowRoot)) roots.push(child.shadowRoot);
            walk(child.shadowRoot);
        }
    };
    walk(document);

    // One frame loop. Its callback runs before the ones of the page, and its message comes just after the drawing.
    // The page changes the css inside a frame, so that change is on screen at the message of the same frame.
    // Asking for a new frame at that moment would measure one frame too much.
    let waiting = [];
    let inFrame = false;
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
        if (!inFrame) return;
        inFrame = false;
        const now = Date.now();
        waiting.forEach((row) => { row.frame = now; });
        waiting = [];
    };
    const frame = () => {
        inFrame = true;
        channel.port2.postMessage(0);
        requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);

    const look = (root, square) => {
        const found = markOf(root);
        if (!found) return;
        const n = Number(found[1]);
        if (n === 0) { first = {}; waiting = []; return; }
        if (first[n]) return;
        first[n] = { square, state: found[2], dom: Date.now(), frame: null };
        waiting.push(first[n]);
    };
    roots.forEach((root, square) => {
        new MutationObserver(() => look(root, square)).observe(root, { childList: true, characterData: true, subtree: true });
    });

    const stats = (list) => {
        const a = list.slice().sort((x, y) => x - y);
        return a.length ? { n: a.length, min: a[0], p95: a[Math.ceil(a.length * 0.95) - 1], max: a[a.length - 1] } : { n: 0 };
    };
    const readTimes = () => {
        let out = null;
        const seek = (node) => node.querySelectorAll('*').forEach((el) => {
            if (el.tagName === 'PRE' && el.textContent.startsWith('{"t0":')) out = JSON.parse(el.textContent);
            if (el.shadowRoot) seek(el.shadowRoot);
        });
        seek(document);
        return out;
    };

    globalThis.p2Result = () => {
        const times = readTimes();
        if (!times) return 'No times on the page yet. Wait for "done".';
        const lag = (n) => (first[n] && first[n].frame ? first[n].frame - (times.t0 + times.at[n - 1]) : null);
        const partA = Array.from({ length: 600 }, (_, i) => lag(i + 1));
        const lights = Array.from({ length: 60 }, (_, i) => [first[601 + 2 * i], first[602 + 2 * i]])
            .map(([on, off]) => (on && off && on.frame && off.frame ? off.frame - on.frame : null));
        const drawn = partA.filter((x) => x !== null);
        const out = {
            squares: roots.length,
            notDrawnA: 600 - drawn.length,
            drawnWithin50: drawn.filter((x) => x >= 0 && x <= 50).length,
            beforeItsWrite: drawn.filter((x) => x < 0).length, // must be 0, or the notes are not from this run
            writeToScreenMsA: stats(drawn),
            lightsNotDrawn: lights.filter((x) => x === null).length,
            lightOnScreenMs: stats(lights.filter((x) => x !== null)),
            lightsUnder200: lights.filter((x) => x === null || x < 200).length, // a light that was never drawn counts
        };
        return JSON.stringify({ pass: out.squares === 12 && out.beforeItsWrite === 0 && out.drawnWithin50 >= 570
            && out.lightsUnder200 === 0, ...out });
    };
    return `Watching ${roots.length} squares. It must be 12. Now press Start.`;
})();
