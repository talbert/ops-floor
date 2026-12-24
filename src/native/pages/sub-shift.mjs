// The pages that load beside the board: Briefing before a run, Handover after it, and the Log inside Handover.
import {
    box, button, collection, concat, equal, input, inside, item, lit, node, on, page, payload, prop, repeat, row, run, setState, source, spare, state,
    text, viewport, words,
} from '../kit.mjs';
import { cheerPart } from '../cheer.js';
import { FRAME, column, heading, line, not, paragraph, relayed, toParent, type, when } from '../shift-page.js';

const MODES = [
    {
        mode: 'runbook', name: 'Runbook', order: 100, start: 8, handover: 10, parts: ['Watch', 'Repeat', 'Choose', 'Back out'],
        steps: [
            '1. Watch the squares light up, one after the other.',
            '2. Repeat them in the same order.',
            '3. Close the change to keep your points, or add a step to earn more. Longer runbooks pay more.',
            '4. A wrong press fails the change. Then leave out the newest step and press the others, last one first, to save half.',
        ],
        scoring: 'You have 6 changes. They start with 3, 3, 4, 4, 5 and 5 steps. Two of them have a rule of their own, and the board says how. The last one counts double. Three failed changes end the shift.',
    },
    {
        mode: 'live_queue', name: 'Live Queue', order: 200, start: 9, handover: 14, parts: ['Press', 'Kinds', 'HOLD', 'Budget'],
        steps: [
            '1. Press a ticket before its bar of time runs out.',
            '2. INCIDENT needs 1 press. MAJOR needs 3. PROBLEM is the cause of other tickets, so fix it first.',
            '3. HOLD is planned maintenance. Do not press it.',
            '4. You have 5 marks of error budget. At zero, the shift ends.',
        ],
        scoring: 'A shift has 8 hours in 2 minutes, or 3 in a relaxed shift. A row of closed tickets pays up to 5 times. A miss costs one level. Hours 4, 6 and 7 are special, and the board says how. In hour 2 or 3 one service can pay double. Hour 8 pays double.',
    },
];
const SHIFT = (name) => `Ops Floor Shift ${name}`;
const routes = (kind, extra) => MODES.map(({ name }) => ({ key: `${kind}, on ${SHIFT(name)}`, route: kind, fields: ['mode'], parent: SHIFT(name),
    parentElement: 'side', ...extra }));
const part = (elementId, children, more) => column(elementId, children, { css: FRAME, ...more });
const small = type(14);
/** The variant for a mode that no board has. */
const other = (kind, text, optional) => page(`Ops Floor ${kind}`, {
    collection: `Ops Floor ${kind}`, props: [input('mode'), ...optional], parent: SHIFT('Runbook'),
    body: [part(`${kind.toLowerCase()}_root`, [heading(`${kind.toLowerCase()}_heading`, kind, '2'), paragraph(`${kind.toLowerCase()}_text`, text)])],
});

// ---- Briefing ----

/** `no`: before a run. `first`: a run is on, and the player has not finished one before. `yes`: a run is on, and the chase needs the place. */
const RUNNING = input('running');
const briefing = ({ mode, name, order, steps, parts, scoring, start }) => {
    const pageName = `Ops Floor Briefing ${name}`;
    const ask = toParent(pageName, 'OPSFLOOR_BRIEFING#START_REQUESTED', spare('C_shift', start));
    const links = relayed([ask]);
    return [...ask.rows, ...page(pageName, {
        collection: 'Ops Floor Briefing', props: [input('mode', { mandatory: true }), RUNNING], parent: SHIFT(name), dispatched: links.dispatched,
        first: { step: '1' }, screen: { ...links.screen, order, screen_condition: `mode=${mode}` },
        body: [part('briefing_root', [
            heading('briefing_heading', `How to play ${name}`, '2'),
            // A press on a part makes its line bold. All lines stay, so nobody has to press.
            node('briefing_steps', 'Stepper', { items: lit(parts.map((label, i) => ({ id: String(i + 1), label, progress: 'none' }))), selectedItem: state('step'),
                size: lit('sm'), labelPosition: lit('bottom') },
            { eventMappings: [on('briefing_steps', 'sn_stepper.NOW_STEPPER#SELECTED_ITEM_SET', setState('step', payload('value')))] }),
            ...steps.map((text, i) => paragraph(`briefing_step_${i + 1}`, text,
                when(equal(state('step'), lit(String(i + 1))), lit(type(16, 'font-weight: 700;')), lit(type(16))))),
            paragraph('briefing_scoring', scoring),
            paragraph('briefing_keys', 'Use the mouse, or type the letter that you see on the square.', small),
            button('briefing_start', 'Start the shift', { variant: 'secondary', isHidden: equal(prop('running'), lit('first')) }, ask.send()),
        ], { isHidden: equal(prop('running'), lit('yes')) })],
    })];
};

// ---- Handover ----

const FACTS = input('facts', { fieldType: 'json' });
const FIRST_SHEET = {
    heading: '', result: { label: '', color: 'low', icon: '', about: '' }, is_best: false, calm: false, stars: { rating: 0, about: '' }, grade: '', caller: '', save: '', box: '', failed: false, boxed: false,
    look: { icon: 'circle-info-outline', status: 'info' }, lesson: '', facts: [], rows: [],
};
const sheet = (...address) => state('sheet', ...address);
/** One pop, only for a new best score. A player who wants less motion sees the stamp stand still. */
const STAMP = 'p { margin: 0; padding: 4px 12px; font-size: 20px; font-weight: 700; line-height: 1.4; border: 3px solid currentcolor; rotate: -3deg; }';
const POP = `${STAMP} p { animation: pop 400ms ease-out; } @keyframes pop { 0% { opacity: 0; scale: 1.6; } 60% { opacity: 1; scale: .95; } 100% { scale: 1; } }`
    + ' @media (prefers-reduced-motion: reduce) { p { animation: none; } }';
const handover = ({ mode, name, order, handover: from }) => {
    const pageName = `Ops Floor Handover ${name}`;
    const [again, saveAgain, change] = ['PLAY_AGAIN', 'SAVE_AGAIN', 'CHANGE_MODE']
        .map((what, i) => toParent(pageName, `OPSFLOOR_HANDOVER#${what}_REQUESTED`, spare('C_shift', from + i)));
    const relays = [again, saveAgain, change];
    const links = relayed(relays);
    const ready = spare('C_shift', from + 3);
    return [...relays.flatMap((r) => r.rows), ...page(pageName, {
        collection: 'Ops Floor Handover', props: [input('mode', { mandatory: true }), FACTS], parent: SHIFT(name), dispatched: links.dispatched,
        first: { sheet: FIRST_SHEET, score: [{ label: '0' }], round: 0, cheer: [], cheered: '' },
        events: { MACROPONENT_READY: [run(ready)], MACROPONENT_PROPERTY_CHANGED: [run(ready)] },
        scripts: [{ name: ready, label: 'handover_ready', code: source('scripts/sub-shift/handover_ready.js'), includes: ['floor_text'] }],
        screen: { ...links.screen, order, screen_condition: `mode=${mode}` },
        // The order is fixed: score, grade, save, next action, lesson, and the long part last.
        body: [part('handover_root', [
            heading('handover_heading', sheet('heading'), '2'),
            // The picture stands beside the words. Its place is there from the start, also when no picture comes, and the row has the
            // height of a run with NEW BEST. So the buttons do not move away from a player who is about to press one.
            line('handover_top', [
                column('handover_words', [
                    line('handover_score_line', [
                        node('handover_score', 'Carousel text', { items: state('score'), announceLabel: lit('none'), css: lit('* { font-size: 40px; font-weight: 700; line-height: 1.2; font-variant-numeric: tabular-nums; }') }),
                        text('handover_stamp', 'p', words('NEW BEST'), when(sheet('calm'), lit(STAMP), lit(POP)), { isHidden: not(sheet('is_best')) }),
                    ], { css: { gap: '4px 16px' } }),
                    line('handover_result_line', [
                        node('handover_result', 'Highlighted value', { label: sheet('result', 'label'), color: sheet('result', 'color'), icon: sheet('result', 'icon'), variant: lit('tertiary'),
                            tooltipContent: sheet('result', 'about') }),
                        node('handover_stars', 'Star rating', { rating: sheet('stars', 'rating'), stars: lit(5), size: lit('sm'), readOnly: lit(true), ariaLabel: sheet('stars', 'about') }),
                    ]),
                    paragraph('handover_grade', sheet('grade')),
                ], { css: { flex: '1 0 160px', 'min-width': '0' } }),
                box('handover_picture', [cheerPart('handover_cheer', 160)], { css: { flex: '0 1 160px', 'min-width': '0' }, isHidden: sheet('calm') }),
            ], { align: 'flex-start', css: { 'flex-wrap': 'nowrap', gap: '16px', 'min-height': '192px' } }),
            // One quiet line while all is well. The box is for news that needs the eye: not saved, or a practice run.
            paragraph('handover_saved', sheet('save'), type(14, 'min-height: 1.4em;'), { isHidden: sheet('boxed') }),
            // The header of this part is one line and cuts a long text, so the sentence stands below it.
            node('handover_save', 'Confirmation message', { header: sheet('box'), headerLevel: lit('3'), headerStyle: lit('header-tertiary'), icon: sheet('look', 'icon'),
                iconStatus: sheet('look', 'status'), caption: sheet('save'), moreInfo: lit(''), primaryActionLabel: lit(''), secondaryActionLabel: lit('') }, { isHidden: not(sheet('boxed')) }),
            line('handover_actions', [
                button('handover_save_again', 'Save again', { variant: 'secondary', isHidden: not(sheet('failed')) }, saveAgain.send()),
                // Play again is the main button under the board. Here it is only in the menu.
                node('handover_change_mode', 'Split button', { label: words('Change mode'), variant: lit('secondary'), items: lit([{ id: 'again', label: 'Play again' }]),
                    tooltipContent: lit({ action: 'Choose another game', trigger: 'More choices' }), configAria: lit({ trigger: { 'aria-label': 'More choices: Play again' } }) },
                { eventMappings: [on('handover_change_mode', 'sn_split_button.NOW_SPLIT_BUTTON#ACTION_CLICKED', change.send()),
                    on('handover_change_mode', 'sn_split_button.NOW_SPLIT_BUTTON#ITEM_CLICKED', again.send())] }),
            ]),
            paragraph('handover_lesson', sheet('lesson')),
            paragraph('handover_caller', sheet('caller'), small, { isHidden: not(sheet('caller')) }),
            node('handover_facts', 'Label value tabbed', { items: sheet('facts'), size: lit('sm') }),
            node('handover_more', 'Stylized Container', { label: words('More about this shift'), canCollapse: lit(true), collapsed: lit(true), border: lit(true),
                ariaRegionName: words('More about this shift'), expandButtonTooltipContent: words('Show each part of the shift'),
                collapseButtonTooltipContent: words('Hide each part of the shift') }, inside([box('log_box', [viewport('log_area')], { css: { padding: '12px' } })])),
        ])],
    })];
};

// ---- Log ----

const LOG = 'Ops Floor Log';
/** One Log page under each Handover. A page under two parents showed nothing under the second one. */
const log = ({ mode, name, order }) => {
    const parent = `Ops Floor Handover ${name}`;
    const rows = page(LOG, {
        collection: LOG, props: [input('mode', { mandatory: true }), input('rows', { fieldType: 'json' }), input('times', { fieldType: 'json' })], parent,
        screen: { name: `${LOG} ${name}`, order, screen_condition: `mode=${mode}` }, page: { name: `${LOG} ${name}` },
        body: [box('log_times', [node('log_timeline', 'Timeline', {
            formattedStartDate: prop('times', 'start'), formattedEndDate: prop('times', 'end'), formattedDisplayStartDate: prop('times', 'start'), formattedDisplayEndDate: prop('times', 'end'),
            eventData: prop('times', 'events'), rangeData: prop('times', 'ranges'), isEmpty: prop('times', 'empty'), emptyMessage: words('Nothing happened in this shift.'),
            label: words(mode === 'runbook' ? 'The changes in order' : 'The hours in order'), labelHeadingLevel: lit('3'), hidePanZoom: lit(true), minZoomSpread: lit('H'), inUiBuilder: lit(false),
        // A Timeline draws nothing while its part has no height.
        })], { css: { height: '320px', overflow: 'auto', 'margin-bottom': '12px' } }), repeat('log_rows', prop('rows'), [column('log_row', [
            paragraph('log_title', concat(item('title'), lit(', '), item('points')), type(14, 'font-weight: 700;')),
            paragraph('log_text', item('text'), small),
        ], { gap: '4px' })], { layout: { 'flex-direction': 'column', gap: '12px' } })],
    });
    if (mode === 'runbook') return rows;
    // The kit takes the ids of a page by its name, so the second page gets its own ids here.
    const macroponent = spare('C_shift', 23);
    return rows.map((r) => (r.table === 'sys_ux_macroponent' ? { ...r, sys_id: macroponent }
        : row('sys_ux_screen', `${LOG}, on ${parent}`, { ...r.fields, macroponent })));
};

export const records = [
    ...collection('Ops Floor Briefing', routes('briefing', { optional: ['running'] })),
    ...MODES.flatMap(briefing),
    ...other('Briefing', 'Pick a mode in the lobby.', [RUNNING]),
    ...collection('Ops Floor Handover', routes('handover', { optional: ['facts'] })),
    ...MODES.flatMap(handover),
    ...other('Handover', 'This run has no result.', [FACTS]),
    ...collection(LOG, MODES.map(({ name }) => ({ key: `log, on Ops Floor Handover ${name}`, route: 'log', fields: ['mode'], optional: ['rows', 'times'],
        parent: `Ops Floor Handover ${name}`, parentElement: 'log_area' }))),
    ...MODES.flatMap(log),
];
