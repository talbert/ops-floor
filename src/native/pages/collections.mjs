// The two page collections: "Ops Floor guide" gives the tabs of How to play, and "Ops Floor help" the short help beside other pages.
// A third, small one holds the three best scores, because one page cannot stand under two parent pages.
import { SCREEN, id, input, inside, item, page, payload, prop, row, spare } from '../kit.mjs';
import {
    EMBEDDED, FRAME, MODES, READ, SCORES, SEASON, SERVICES, column, equal, heading, line, lit, node, note, on, pair, panel, paragraph, picture, repeat, rows,
    scriptsOf, send, setState, slotted, state, strong, when, words,
} from '../player-parts.js';
import { ACCESS, BEFORE, EXAMPLE, KEYS, KEY_HELP, NOT_TRUE, ONE_CHANGE, PACE, RULES, TICKETS, TRUE, WORDS } from '../rules-text.js';
import { not } from '../shift-page.js';

const own = (i) => spare('D_player_pages', i);
const SHELL = '76a83a645b122010b913030a1d81c780'; // the shell of page collections
export const GUIDE = { id: id('sys_ux_extension_point', 'Ops Floor guide'), name: 'Ops Floor guide' };
export const HELP = { id: id('sys_ux_extension_point', 'Ops Floor help'), name: 'Ops Floor help' };
const area = ({ id: key, name }) => row('sys_ux_extension_point', key, { name, type: 'viewport', app_shell: SHELL, controller_dependencies: '[]' });

/**
 * One page of a collection. Its route has no app configuration, so any page with a place for the collection can show it.
 * @param {string} name @param {{ key: string, of: { id: string }, tab: string, order: number, icon?: string, optional?: string[], active?: boolean, [more: string]: any }} settings
 */
function part(name, { key, of, tab, order, icon, optional, active = true, body, ...more }) {
    return [
        row('sys_ux_screen_type', name, { name }),
        row('sys_ux_app_route', key, { app_config: '', interoperable: false, name: tab, order, route_type: key.replace('/', '-'), screen_type: id('sys_ux_screen_type', name),
            parent_macroponent: SHELL, extension_point: of.id, ...(icon ? { icon } : {}), ...(optional ? { optional_parameters: optional.join(',') } : {}) }),
        ...page(name, { collection: name, app: '', ...more, body: [column('part_root', body, { css: { 'max-width': '960px' }, gap: '16px' })],
            page: { category: 'sub_page', extension_point: of.id }, screen: { parent_macroponent: SHELL, active, order: 0 } }),
    ];
}

const lines = (prefix, texts) => texts.map((text, i) => paragraph(`${prefix}_${i + 1}`, text));
const steps = (prefix, texts) => lines(prefix, texts.map((text, i) => `${i + 1}. ${text}`));

// ---- the guide ----

const PICTURES = [['network', 'dns', 'email'], ['network', 'dns', 'email'], [], ['email', 'dns', 'network']];
const service = (code) => SERVICES.find((one) => one.id === code);
const STEPS = [['watch', 'Watch', 'The squares light up in order. You cannot press yet.'], ['repeat', 'Repeat', 'Press the same squares in the same order. Each press restarts the clock.'],
    ['choose', 'Choose', 'Close the change and keep the points, or add a step. There is no clock here.']];

/** The player said that the rule was not clear. */
const UNCLEAR = equal(state('clear'), lit('THUMBS_DOWN'));

const runbook = part('Ops Floor Guide Runbook', {
    key: 'guide/runbook', of: GUIDE, tab: 'Runbook', order: 100, icon: 'change-outline', first: { step: 'watch', clear: 'NONE' },
    body: [
        heading('runbook_heading', 'Runbook trains your memory', '2'),
        ...steps('runbook_rule', RULES.runbook),
        panel('runbook_steps', [heading('steps_heading', 'The three parts of a change', '3'),
            node('change_steps', 'Stepper', { items: lit(STEPS.map(([key, label]) => ({ id: key, label, progress: 'none' }))), selectedItem: state('step') },
                { eventMappings: [on('change_steps', 'sn_stepper.NOW_STEPPER#SELECTED_ITEM_SET', setState('step', payload('value')))] }),
            ...STEPS.map(([key, , text]) => paragraph(`step_${key}`, text, undefined, { isHidden: not(equal(state('step'), lit(key))) }))], {}),
        node('one_change', 'Carousel', { carouselTitle: words('One change, from start to end'), titleLevel: lit('3'), hideLink: lit(true), enableAutoScroll: lit(false), itemsInView: lit('single-content-item') },
            slotted(ONE_CHANGE.map(({ title, text }, i) => column(`change_${i + 1}`, [strong(`change_${i + 1}_title`, title), paragraph(`change_${i + 1}_text`, text),
                line(`change_${i + 1}_pictures`, PICTURES[i].map((code) => picture(`change_${i + 1}_${code}`, lit(service(code).picture), words(service(code).name))))],
            { slot: 'content', css: { ...FRAME, 'min-height': '160px' } })))),
        node('before', 'Checklist', { checklistData: lit(BEFORE.map((label, i) => ({ checked: false, order: (i + 1) * 10, itemId: `before_${i + 1}`, label }))), allowEditing: lit(false), disableAddLink: lit(true) }),
        line('clear_line', [strong('clear_text', 'Was the rule about backing out clear?'),
            node('clear_answer', 'Feedback', { loadState: lit('NONE'), positiveFeedback: lit({ heading: 'What helped?', items: [{ type: 'checklist', value: [{ id: 'words', label: 'The words', checked: false }, { id: 'pictures', label: 'The pictures', checked: false }] }] }),
                negativeFeedback: lit({ heading: 'What was hard?', items: [{ type: 'checklist', value: [{ id: 'order', label: 'The order of the presses', checked: false }, { id: 'points', label: 'The points', checked: false }] }] }) },
            { eventMappings: [on('clear_answer', 'sn_feedback.SN_FEEDBACK#FEEDBACK_CLICKED', setState('clear', payload('button')))] }),
            note('clear_note', 'Nothing is stored. No opens an example.')]),
        // It opens under the question with a short movement, so the player sees where the answer came from.
        node('example', 'Collapse', { expanded: UNCLEAR, ariaHidden: when(UNCLEAR, lit('false'), lit('true')) },
            inside([panel('example_part', [heading('example_heading', 'An example', '3'), paragraph('example_text', EXAMPLE)], {})])),
    ],
});

const POPOVER = ['sn_uxf.MACROPONENT_POPOVER_OPEN_REQUESTED', 'f8988b50c3602110ebed34897940dd57'];
const liveQueue = part('Ops Floor Guide Live Queue', {
    key: 'guide/live-queue', of: GUIDE, tab: 'Live Queue', order: 200, icon: 'headset-outline',
    body: [
        heading('queue_heading', 'Live Queue tests your speed', '2'),
        ...steps('queue_rule', RULES.live_queue),
        node('budget_help', 'Button bare', { label: words('What is an error budget?'), iconStart: lit('circle-question-outline') },
            { eventMappings: [on('budget_help', 'sn_button.NOW_BUTTON_BARE#CLICKED', send(...POPOVER, lit({ popoverElementId: "[component-id$='budget_word']", popoverTargetElementId: null, popoverTriggerElement: null })))] }),
        heading('tickets_heading', 'The four kinds of tickets', '3'),
        pair('tickets', TICKETS.map(({ id: key, name, presses, color, icon, text }) => panel(`ticket_${key}`, [
            node(`ticket_${key}_name`, 'Highlighted value', { label: words(name), color: lit(color), variant: lit('tertiary'), icon: lit(icon), tooltipContent: words(presses) }),
            strong(`ticket_${key}_presses`, presses), paragraph(`ticket_${key}_text`, text)], { flex: '1 1 200px', 'min-width': '0' }))),
    ],
    overlays: [node('budget_word', 'Custom popover', { positioningToTrigger: lit('auto'), hideTail: lit(false), focusPanel: lit(true), opened: lit(false) },
        slotted([column('budget_text', [paragraph('budget_line', WORDS.error_budget)], { slot: 'content', css: { padding: '16px', 'max-width': '320px' } })]))],
});

/** The board as a map: each square has its picture, its name and its letter. */
const keyMap = repeat('key_map', lit(SERVICES), [column('key_square', [picture('key_picture', item('picture'), item('name'), 48), strong('key_letter', item('key')), note('key_name', item('name'))],
    { css: { ...FRAME, padding: '8px', 'text-align': 'center' }, gap: '4px' })], { type: 'grid', layout: { 'grid-template-columns': 'repeat(4, minmax(0, 1fr))', gap: '8px' } });
const keyLines = (more = () => ({})) => KEYS.map(({ keys, job, modes }, i) => node(`key_line_${i + 1}`, 'Label value', { label: words(keys), value: words(job) }, more(modes)));
const keys = part('Ops Floor Guide Keys', {
    key: 'guide/keys', of: GUIDE, tab: 'Keys', order: 300, icon: 'grid-outline',
    body: [heading('keys_heading', 'Twelve squares, twelve letters', '2'), paragraph('keys_help', KEY_HELP), keyMap, ...keyLines()],
});

const pace = part('Ops Floor Guide Pace', {
    key: 'guide/pace', of: GUIDE, tab: 'Pace', order: 400, icon: 'clock-outline',
    body: [heading('pace_heading', 'Two paces', '2'), pair('paces', PACE.map(({ name, text }) => panel(`pace_${name.toLowerCase()}`,
        [heading(`pace_${name.toLowerCase()}_heading`, name, '3'), paragraph(`pace_${name.toLowerCase()}_text`, text)]))),
    paragraph('pace_choice', 'You choose the pace in the Lobby. Points count the same in both.')],
});

const access = part('Ops Floor Guide Access', {
    key: 'guide/access', of: GUIDE, tab: 'Access', order: 500, icon: 'accessibility-outline',
    body: [heading('access_heading', 'Play in your own way', '2'),
        node('questions', 'Accordion', { headingLevel: lit(3), expandSingle: lit(true) }, slotted(ACCESS.map(([question, answer], i) => node(`question_${i + 1}`, 'Accordion Item',
            { header: lit({ label: question, variant: 'primary', weight: 'normal', size: 'md' }), caption: lit(null) },
            slotted([column(`answer_${i + 1}`, [paragraph(`answer_${i + 1}_text`, answer)], { slot: 'content', css: { padding: '8px' } })])))))],
});

const isTrue = part('Ops Floor Guide What is true', {
    key: 'guide/true', of: GUIDE, tab: 'What is true', order: 600, icon: 'circle-check-outline',
    body: [heading('true_heading', 'What is true, and what is not', '2'),
        pair('true_pair', [panel('true_part', [heading('true_yes', 'True at work too', '3'), ...lines('true_line', TRUE)]),
            panel('not_part', [heading('true_no', 'Only true in the game', '3'), ...lines('not_line', NOT_TRUE)])]),
        paragraph('true_fun', 'The game is for fun. Your browser works out the score.')],
});

const season = part('Ops Floor Guide Next season', {
    key: 'guide/season', of: GUIDE, tab: 'Next season', order: 700, icon: 'flag-outline', active: false,
    body: [heading('season_heading', 'Next season', '2'), paragraph('season_text', 'A new season starts with empty lists. The old scores stay in the Logbook.')],
});

// ---- the help ----

const isRunbook = equal(prop('mode'), lit('runbook'));
const isQueue = equal(prop('mode'), lit('live_queue'));
/** Without a mode, the help shows both. */
const only = (mode) => ({ isHidden: mode === 'runbook' ? isQueue : isRunbook });
const HELP_PAGE = { of: HELP, optional: ['mode'], props: [input('mode'), SCREEN] };
const helpRules = part('Ops Floor Help Rules', {
    key: 'help/rules', tab: 'Rules', order: 100, icon: 'book-open-outline', ...HELP_PAGE,
    body: Object.keys(MODES).map((mode) => column(`help_${mode}`, [heading(`help_${mode}_heading`, `Rules of ${MODES[mode]}`, '3'), ...steps(`help_${mode}`, RULES[mode])], { ...only(mode), gap: '8px' })),
});
const helpKeys = part('Ops Floor Help Keys', {
    key: 'help/keys', tab: 'Keys', order: 200, icon: 'grid-outline', ...HELP_PAGE,
    body: [heading('help_keys_heading', 'Keys', '3'), note('help_keys_text', KEY_HELP), ...keyLines((modes) => (modes.length > 1 ? {} : only(modes[0])))],
});

// ---- three best scores ----

const top = scriptsOf('page-top-three', { top_ready: own(45), top_rows: own(46) });
const topThree = part('Ops Floor Top three', {
    key: 'top-three', of: EMBEDDED, tab: 'Top three', order: 100, optional: ['mode', 'pace', 'seen'], props: [input('mode'), input('pace'), input('seen'), SCREEN],
    first: { list_query: `mode=runbook^pace=standard${SEASON}`, season: SEASON, rows: [], is_empty: false, is_queue: false, is_relaxed: false }, scripts: top.rows,
    resources: [rows('high_scores', SCORES, state('list_query'), 'player,score', { orderBy: 'score', limit: 3, targets: { [READ]: [top.run('top_rows')] } })],
    events: { MACROPONENT_READY: [top.run('top_ready')], MACROPONENT_PROPERTY_CHANGED: [top.run('top_ready')] },
    body: [
        heading('top_heading', 'Top three', '2'),
        line('top_what', [note('top_mode', when(state('is_queue'), words(MODES.live_queue), words(MODES.runbook))), note('top_pace', when(state('is_relaxed'), words('Relaxed'), words('Standard')))]),
        repeat('top_rows_area', state('rows'), [line('top_row', [strong('top_place', item('place')),
            // The name stands beside it in words, so the picture needs no tooltip.
            node('top_face', 'Avatar', { userName: item('player'), size: lit('sm'), presence: lit(null), interaction: lit('none'), hideTooltip: lit(true) }),
            paragraph('top_player', item('player')), strong('top_score', item('score'))], { css: { gap: '12px' } })],
            { layout: { 'flex-direction': 'column', gap: '4px' } }),
        paragraph('top_empty', 'New season. Be the first.', undefined, { isHidden: not(state('is_empty')) }),
    ],
});

export const records = [
    row('sys_ux_extension_point', GUIDE.id, { name: GUIDE.name, app_shell: SHELL, component: 'b324da974cef96f2db1d484cfeda4e3e', controller_dependencies: '[]' }),
    area(HELP), area(EMBEDDED),
    ...runbook, ...liveQueue, ...keys, ...pace, ...access, ...isTrue, ...season, ...helpRules, ...helpKeys, ...topThree,
];
