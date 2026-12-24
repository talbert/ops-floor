// The first Lobby: one button for each mode and pace. Owner D builds the full page on this file.
import { button, collection, page } from '../kit.mjs';
import { FRAME, column, heading, line, navigation, paragraph, relayed, shiftOf, type } from '../shift-page.js';

const NAME = 'Ops Floor Lobby';
const go = navigation(NAME);

/** The words of a mode are those of text.js. */
const mode = (key, name, note, rules) => column(`${key}_card`, [
    heading(`${key}_heading`, name, '2'),
    paragraph(`${key}_note`, note, type(16, 'font-weight: 700;')),
    paragraph(`${key}_rules`, rules),
    line(`${key}_actions`, [
        button(`${key}_standard`, `Play ${name}`, { variant: 'primary' }, go.send(shiftOf(key, 'standard'))),
        button(`${key}_relaxed`, `Play ${name}, relaxed`, { variant: 'secondary' }, go.send(shiftOf(key, 'relaxed'))),
    ]),
], { css: { ...FRAME, flex: '1 1 320px', 'min-width': '0' } });

export const records = [
    ...collection(NAME, [{ key: 'floor' }]),
    ...go.rows,
    ...page(NAME, {
        collection: NAME,
        body: [column('lobby_root', [
            heading('lobby_title', 'Ops Floor', '1'),
            paragraph('lobby_text', 'Choose a mode. In a relaxed shift, all times are half as long again.'),
            line('lobby_modes', [
                mode('runbook', 'Runbook', 'Memory. 6 changes.', 'Watch the steps. Repeat them in order. Then close the change to keep your points, or add a step to earn more.'),
                mode('live_queue', 'Live Queue', 'Speed. 8 hours in 2 minutes.', 'Press each ticket as often as it needs, before its time runs out. Leave HOLD squares alone.'),
            ], { align: 'stretch' }),
        ], { css: { padding: '16px', 'max-width': '1200px' } })],
        ...relayed([go]),
    }),
];
