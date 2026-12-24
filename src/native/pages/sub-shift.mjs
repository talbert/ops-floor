// The pages that load beside the board: Briefing before a run, Handover after it, and the Log inside Handover.
import { button, collection, concat, equal, id, input, item, lit, node, page, prop, repeat, row, run, source, spare, state, viewport } from '../kit.mjs';
import { FRAME, column, heading, line, not, paragraph, relayed, toParent, type } from '../shift-page.js';

const MODES = [
    {
        mode: 'runbook', name: 'Runbook', order: 100, start: 8, handover: 10,
        steps: [
            '1. Watch the squares light up, one after the other.',
            '2. Repeat them in the same order.',
            '3. Close the change to keep your points, or add a step to earn more.',
            '4. A wrong press fails the change. Then leave out the newest step and press the others, last one first, to save half.',
        ],
        scoring: 'You have 6 changes. Three failed changes end the shift.',
    },
    {
        mode: 'live_queue', name: 'Live Queue', order: 200, start: 9, handover: 14,
        steps: [
            '1. Press each ticket once for each press that it needs, before its time runs out.',
            '2. INCIDENT needs 1 press. MAJOR needs 3. PROBLEM is the cause of other tickets, so fix it first.',
            '3. HOLD is planned maintenance. Do not press it.',
            '4. You have 5 marks of error budget. At zero, the shift ends.',
        ],
        scoring: 'A shift has 8 hours. They take 2 minutes, or 3 in a relaxed shift. A row of closed tickets with no miss is worth more.',
    },
];
const SHIFT = (name) => `Ops Floor Shift ${name}`;
const routes = (kind, extra) => MODES.map(({ name }) => ({ key: `${kind}, on ${SHIFT(name)}`, route: kind, fields: ['mode'], parent: SHIFT(name),
    parentElement: 'side', ...extra }));
const part = (elementId, children) => column(elementId, children, { css: FRAME });
const small = type(14);
/** The variant for a mode that no board has. */
const other = (kind, text, optional) => page(`Ops Floor ${kind}`, {
    collection: `Ops Floor ${kind}`, props: [input('mode'), ...optional], parent: SHIFT('Runbook'),
    body: [part(`${kind.toLowerCase()}_root`, [heading(`${kind.toLowerCase()}_heading`, kind, '2'), paragraph(`${kind.toLowerCase()}_text`, text)])],
});

// ---- Briefing ----

const RUNNING = input('running');
const briefing = ({ mode, name, order, steps, scoring, start }) => {
    const pageName = `Ops Floor Briefing ${name}`;
    const ask = toParent(pageName, 'OPSFLOOR_BRIEFING#START_REQUESTED', spare('C_shift', start));
    const links = relayed([ask]);
    return [...ask.rows, ...page(pageName, {
        collection: 'Ops Floor Briefing', props: [input('mode', { mandatory: true }), RUNNING], parent: SHIFT(name), dispatched: links.dispatched,
        screen: { ...links.screen, order, screen_condition: `mode=${mode}` },
        body: [part('briefing_root', [
            heading('briefing_heading', `How to play ${name}`, '2'),
            ...steps.map((text, i) => paragraph(`briefing_step_${i + 1}`, text)),
            paragraph('briefing_scoring', scoring),
            paragraph('briefing_keys', 'Use the mouse, or type the letter that you see on the square.', small),
            button('briefing_start', 'Start the shift', { variant: 'secondary', isHidden: equal(prop('running'), lit('yes')) }, ask.send()),
        ])],
    })];
};

// ---- Handover ----

const FACTS = input('facts', { fieldType: 'json' });
const FIRST_SHEET = { heading: '', numbers: [], save: '', failed: false, lesson: '', facts: [], rows: [] };
const sheet = (...address) => state('sheet', ...address);
const handover = ({ mode, name, order, handover: from }) => {
    const pageName = `Ops Floor Handover ${name}`;
    const [again, saveAgain, change] = ['PLAY_AGAIN', 'SAVE_AGAIN', 'CHANGE_MODE']
        .map((what, i) => toParent(pageName, `OPSFLOOR_HANDOVER#${what}_REQUESTED`, spare('C_shift', from + i)));
    const relays = [again, saveAgain, change];
    const links = relayed(relays);
    const ready = spare('C_shift', from + 3);
    return [...relays.flatMap((r) => r.rows), ...page(pageName, {
        collection: 'Ops Floor Handover', props: [input('mode', { mandatory: true }), FACTS], parent: SHIFT(name), dispatched: links.dispatched,
        first: { sheet: FIRST_SHEET },
        events: { MACROPONENT_READY: [run(ready)], MACROPONENT_PROPERTY_CHANGED: [run(ready)] },
        scripts: [{ name: ready, label: 'handover_ready', code: source('scripts/sub-shift/handover_ready.js'), includes: ['floor_text'] }],
        screen: { ...links.screen, order, screen_condition: `mode=${mode}` },
        // The order is fixed: result, save, next action, lesson, and the long part last.
        body: [part('handover_root', [
            heading('handover_heading', sheet('heading'), '2'),
            node('handover_numbers', 'Label value tabbed', { items: sheet('numbers'), size: lit('md') }),
            paragraph('handover_save', sheet('save'), type(16, 'font-weight: 700;')),
            line('handover_actions', [
                button('handover_save_again', 'Save again', { variant: 'primary', isHidden: not(sheet('failed')) }, saveAgain.send()),
                button('handover_play_again', 'Play again', { variant: 'secondary' }, again.send()),
                button('handover_change_mode', 'Change mode', { variant: 'secondary' }, change.send()),
            ]),
            paragraph('handover_lesson', sheet('lesson')),
            node('handover_facts', 'Label value tabbed', { items: sheet('facts'), size: lit('sm') }),
            heading('handover_more', 'More about this shift', '3'),
            viewport('log_area'),
        ])],
    })];
};

// ---- Log ----

const LOG = 'Ops Floor Log';
const log = page(LOG, {
    collection: LOG, props: [input('rows', { fieldType: 'json' })], parent: 'Ops Floor Handover Runbook',
    body: [repeat('log_rows', prop('rows'), [column('log_row', [
        paragraph('log_title', concat(item('title'), lit(', '), item('points')), type(14, 'font-weight: 700;')),
        paragraph('log_text', item('text'), small),
    ], { gap: '4px' })], { layout: { 'flex-direction': 'column', gap: '12px' } })],
});
const logScreen = log.find((r) => r.table === 'sys_ux_screen');

export const records = [
    ...collection('Ops Floor Briefing', routes('briefing', { optional: ['running'] })),
    ...MODES.flatMap(briefing),
    ...other('Briefing', 'Pick a mode in the lobby.', [RUNNING]),
    ...collection('Ops Floor Handover', routes('handover', { optional: ['facts'] })),
    ...MODES.flatMap(handover),
    ...other('Handover', 'This run has no result.', [FACTS]),
    ...collection(LOG, MODES.map(({ name }) => ({ key: `log, on Ops Floor Handover ${name}`, route: 'log', optional: ['rows'],
        parent: `Ops Floor Handover ${name}`, parentElement: 'log_area' }))),
    ...log,
    // The same page under the second Handover.
    row('sys_ux_screen', `${LOG}, on Ops Floor Handover Live Queue`, { ...logScreen.fields, name: `${LOG}, on Live Queue`,
        parent_macroponent: id('sys_ux_macroponent', 'Ops Floor Handover Live Queue') }),
];
