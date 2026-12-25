// The switch between the framed game and the native game. It changes source files only and talks to no instance.
//   node scripts/switch.mjs            says which game the sources open first
//   node scripts/switch.mjs native     the native pages take over: first page, side icons, and the addresses play, scores, how-to-play
//   node scripts/switch.mjs framed     puts it all back
// Build and install after it. No row is added or deleted, only fields of installed rows change, so both ways are safe.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const { installed, records } = JSON.parse(read('src/native/ids.json'));
const shell = JSON.parse(read('src/native/assets/shell-properties.json'));

/** The three addresses that people know. `page` is the page collection that opens after the switch. */
const ROUTES = [
    { file: 'src/fluent/page-play.now.ts', route: 'play', page: 'Ops Floor Lobby' },
    { file: 'src/fluent/page-scores.now.ts', route: 'scores', page: 'Ops Floor High scores', optional: 'mode,pace,tab' },
    { file: 'src/fluent/page-how-to-play.now.ts', route: 'how-to-play', page: 'Ops Floor How to play', optional: 'tab' },
];
const EXPERIENCE = 'src/fluent/experience.now.ts';
export const FILES = [EXPERIENCE, ...ROUTES.map((r) => r.file)];

/** The side icons. Before the switch, the new pages stand on addresses of their own, and the framed game has its icon. */
export function toolbar(state) {
    const icons = shell.chrome_toolbar.value;
    if (state === 'native') return icons;
    const now = { scores: 'scores-next', 'how-to-play': 'guide-next' };
    const [play, ...others] = icons.map((i) => ({ ...i, routeInfo: { ...i.routeInfo, route: now[i.routeInfo.route] ?? i.routeInfo.route } }));
    const name = (message) => ({ translatable: true, message });
    return [{ ...play, id: 'play', label: name('Play'), icon: 'home-outline', routeInfo: { route: 'play' }, order: 50 },
        { ...play, label: name('Play (new)'), routeInfo: { route: 'floor' } }, ...others];
}

/** Changes fields of one Record() of a Fluent file. A value of null takes the field away. */
function edit(text, key, fields) {
    const start = text.indexOf(`$id: Now.ID['${key}']`);
    const end = text.indexOf('\n})', start);
    if (start < 0 || end < 0) throw new Error(`No row ${key} in the file.`);
    let part = text.slice(start, end);
    for (const [name, value] of Object.entries(fields)) {
        const line = new RegExp(`^ {8}${name}: (?:'[^']*'|\`[^\`]*\`),\\n`, 'm');
        const wanted = value === null ? '' : `        ${name}: ${typeof value === 'string' ? `'${value}'` : `\`${JSON.stringify(value, null, 4)}\``},\n`;
        if (line.test(part)) part = part.replace(line, () => wanted);
        else if (value !== null) part = part.replace(/^ {8}order: /m, (order) => `${wanted}${order}`);
        if (value !== null && !part.includes(wanted)) throw new Error(`Row ${key} has no place for ${name}.`);
    }
    return text.slice(0, start) + part + text.slice(end);
}

/** `files` holds the text of each of FILES by path. Gives the texts for the wanted state. */
export function turn(files, state) {
    const native = state === 'native';
    const icons = toolbar(state);
    let experience = edit(files[EXPERIENCE], installed.app_config, { landing_path: 'play' });
    experience = edit(experience, installed['property chrome_toolbar'], { value: icons,
        required_translations: icons.map((i) => ({ message: i.label.message, code: '', comment: '' })) });
    // The plus menu, the search and the bell are the same in both states.
    for (const name of ['chrome_tab', 'chrome_header']) experience = edit(experience, installed[`property ${name}`], shell[name]);
    const done = { [EXPERIENCE]: experience };
    for (const { file, route, page, optional } of ROUTES) {
        done[file] = edit(files[file], installed[`route ${route}`], {
            screen_type: native ? records.sys_ux_screen_type[page] : installed[`screen type ${route}`],
            optional_parameters: native && optional ? optional : null,
        });
    }
    return done;
}

export const sources = () => Object.fromEntries(FILES.map((path) => [path, read(path)]));
/** The state of the sources: native, framed, or mixed when a file was changed by hand. */
export function stateOf(files) {
    return ['framed', 'native'].find((s) => Object.entries(turn(files, s)).every(([path, text]) => files[path] === text)) ?? 'mixed';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const wanted = process.argv[2];
    if (wanted && !['native', 'framed'].includes(wanted)) {
        console.error('Use: node scripts/switch.mjs [native | framed]');
        process.exit(1);
    }
    if (wanted) for (const [path, text] of Object.entries(turn(sources(), wanted))) writeFileSync(new URL(`../${path}`, import.meta.url), text);
    console.log(`The sources open the game: ${stateOf(sources())}.`);
}
