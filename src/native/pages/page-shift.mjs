// The Shift page: one board for each mode, and a page for a mode that does not exist.
import { SCREEN, button, collection, input, page, row, spare } from '../kit.mjs';
import { SHIFT_EVENTS, column, commands, floorShift, heading, line, navigation, paragraph, relayed, shiftOf, shiftPage } from '../shift-page.js';

const NOT_FOUND = 'Ops Floor Shift not found';
const go = navigation(NOT_FOUND, spare('C_shift', 7));

// The page events of design section 9: the fields of each. The two boards share them.
const EVENTS = {
    'OPSFLOOR_SHIFT#SAY': { text: 'string', urgent: 'boolean' },
    'OPSFLOOR_SHIFT#PAUSED': { round: 'number' },
    'OPSFLOOR_SHIFT#RUN_OVER': { round: 'number' },
    'OPSFLOOR_SHIFT#FAULT': { round: 'number' },
    'OPSFLOOR_SHIFT#WINDOW': { isOpen: 'boolean' },
    'OPSFLOOR_SHIFT#SETTING': { name: 'string' },
    'OPSFLOOR_SHIFT#CHOICE': { choice: 'string' },
    'OPSFLOOR_BRIEFING#START_REQUESTED': {},
    'OPSFLOOR_HANDOVER#PLAY_AGAIN_REQUESTED': {},
    'OPSFLOOR_HANDOVER#SAVE_AGAIN_REQUESTED': {},
    'OPSFLOOR_HANDOVER#CHANGE_MODE_REQUESTED': {},
};
const events = Object.entries(EVENTS).map(([name, fields]) => row('sys_ux_event', SHIFT_EVENTS[name] ?? name, {
    event_name: name, label: name, required_translations: [], schema_version: '1.0.0', props: Object.entries(fields).map(([field, fieldType]) => ({
        fieldType, interfaceApiName: null, label: field, mandatory: false, name: field, readOnly: false, typeMetadata: null })),
}));

export const records = [
    ...events,
    ...commands,
    ...collection('Ops Floor Shift', [{ key: 'shift', fields: ['mode'], optional: ['pace', 'plan', 'go'] }]),
    floorShift,
    ...shiftPage({ mode: 'runbook', name: 'Runbook', order: 100, spares: [1, 2, 3, 19, 20, 24, 25, 39] }),
    ...shiftPage({ mode: 'live_queue', name: 'Live Queue', order: 200, spares: [4, 5, 6, 21, 22, 26, 27, 38] }),
    ...go.rows,
    ...page(NOT_FOUND, {
        collection: 'Ops Floor Shift', props: [input('mode'), input('pace'), input('plan'), input('go'), SCREEN],
        body: [column('missing_root', [
            heading('missing_title', 'No such shift', '1'),
            paragraph('missing_text', 'Pick one of these, or go to the lobby.'),
            line('missing_actions', [
                button('missing_runbook', 'Play Runbook', { variant: 'primary' }, go.send(shiftOf('runbook', 'standard'))),
                button('missing_live_queue', 'Play Live Queue', { variant: 'secondary' }, go.send(shiftOf('live_queue', 'standard'))),
                button('missing_lobby', 'Go to the lobby', { variant: 'secondary' }, go.send({ route: 'floor' })),
            ]),
        ], { css: { padding: '16px' } })],
        ...relayed([go]),
    }),
];
