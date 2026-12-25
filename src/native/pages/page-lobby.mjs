// The Lobby: choose a mode and a pace, then go to the floor. Three variants stand on one route.
import { SCREEN, collection, data, id, inside, item, page, row, session, spare } from '../kit.mjs';
import {
    DONE, EMBEDDED, FAILED, FRAME, ME, MODES, NARROW, PACES, MODE_STEPS, PAGE, PLANS, READ, SCORES, SERVICES, UNREAD, WIDE, areaFor, button, change, choices,
    column, concat, count, equal, fold, heading, line, lit, map, myNumbers, node, note, numbersAgain, on, pair, panel, paragraph, picture, planCards, preferences, repeat, rows,
    scriptsOf, slotted, smallList, state, strong, weekChart, when, windowsOf, window_, words, writer,
} from '../player-parts.js';
import { cheerPart } from '../cheer.js';
import { DAY, dailyCard, dailyNote, dailyRead, dailyScript, day, keepDay } from '../daily-parts.js';
import { RULES } from '../rules-text.js';
import { either, lessonRead, motion, navigation, not, relayed } from '../shift-page.js';

const ROUTE = 'Ops Floor Lobby';
const OPEN_PLANS = `stateINready,draft^state=ready^ORowner${ME}^ORDERBYDESCsys_created_on`;
const TODAY = 'sys_created_onONToday@javascript:gs.beginningOfToday()@javascript:gs.endOfToday()';
/** The safe looks of a lit square: the names of LIT in floor-view.js. */
const LOOKS = [{ id: 'column', label: 'One color for each column', hex: '#5EABDF' }, { id: 'plain', label: 'Plain dark', hex: '#000000' }, { id: 'blue', label: 'Blue', hex: '#003F6A' }, { id: 'green', label: 'Green', hex: '#183E05' }];
/** What a mode is in three words. The own best takes this place when there is one. */
const SHORT = { runbook: 'Memory. 6 changes.', live_queue: 'Speed. 8 hours in 2 minutes.' };
const NAMED = ['lobby_ready', 'lobby_go', 'lobby_settings', 'lobby_plan'];
const MORE = ['lobby_pick', 'lobby_numbers', 'lobby_loaded', 'lobby_plans', 'lobby_done', 'lobby_failed', 'lobby_open', 'lobby_focus'];

function lobby(name, { lead, from, daily, screen }) {
    const go = navigation(name);
    const windows = windowsOf(name);
    const scripts = scriptsOf('page-lobby', { ...Object.fromEntries(NAMED.map((s) => [s, `${s}, on ${name}`])),
        ...Object.fromEntries(MORE.map((s, i) => [s, spare('D_player_pages', from + i)])) }, { includes: ['floor_text'] });
    const { run } = scripts;
    const dayScript = dailyScript(daily);
    const press = (elementId, label, script, more, ...also) => button(elementId, label, more, run(script), ...also);
    const setting = (elementId, component, event, props) => change(elementId, component, event, props, run('lobby_settings'));
    const at = (key) => state('settings', key);
    const paceName = when(equal(state('pace'), lit('relaxed')), words(PACES.relaxed), words(PACES.standard));
    const chosen = concat(when(equal(state('mode'), lit('runbook')), words(MODES.runbook), words(MODES.live_queue)), lit(', '), paceName);

    // One loud button on the page, and it is the only one that starts a game. A player who has not finished a game gets the lesson
    // and nothing else. All others choose a game, and one Play starts the chosen one. The shift of the day is folded under it.
    const both = (one, other) => not(either(not(one), not(other)));
    // `played` knows it best. With no settings, the number of saved shifts decides. A finished lesson, Skip and a late page end it.
    const isFirst = either(equal(state('played'), lit('no')), both(equal(state('played'), lit('unknown')), state('numbers', 'is_new')));
    const isNew = both(isFirst, not(either(data('lesson_read', 'result', 'preferences', 0, 'value'), either(state('skips'), state('is_late')))));
    // Which of the two pages it is depends on two answers. Until then only the title stands there, or the page would jump.
    const isReady = either(state('is_late'), both(state('numbers', 'is_settled'), not(equal(state('settings_read'), lit('waiting')))));
    const isAway = either(isNew, not(isReady));
    const ranked = day('is_ranked');

    const mode = (key, icon) => column(`${key}_part`, [node(`${key}_card`, 'Template card', {
        heading: lit({ label: MODES[key], level: 2 }), tagline: map({ label: state('taglines', key), icon: lit(icon) }), actions: lit([]), disableContentTruncation: lit(true),
        content: lit(MODE_STEPS[key].map(([label, value]) => ({ label, value: { type: 'string', value } }))), contentItemMinWidth: lit('150px'),
        manageSelected: lit(true), selected: equal(state('mode'), lit(key)),
    }, { eventMappings: [on(`${key}_card`, 'sn_template_card.NOW_TEMPLATE_CARD_ASSIST#SELECTED_SET', run('lobby_pick'))] }),
    ], { css: { flex: '1 1 320px', 'min-width': '0' }, gap: '8px' });

    const number = (elementId, label, value) => column(elementId, [note(`${elementId}_label`, label), strong(`${elementId}_value`, value)], { gap: '0' });
    const counted = (resource) => data(resource, 'output', 'data', 'GlideAggregate_Query', 0, 'count');
    const today = !lead ? [] : [panel('today_part', [heading('today_heading', 'Today on the floor', '2'), line('today_numbers', [
        number('today_shifts', 'Shifts saved today', counted('today_count')), number('today_plans', 'Plans ready to play', counted('ready_count')),
        button('desk_button', 'Open the Shift desk', { variant: 'secondary' }, go.send({ route: 'shift-desk' })),
    ], { css: { gap: '24px' } })], {}, { isHidden: isAway })];

    /** One ranked try for each day. While it is open, the card has a button to end it in the place of Play. */
    const daily_ = dailyCard([
        line('daily_buttons', [
            press('go_on_daily', 'Go on with my ranked try', 'lobby_go', { props: { variant: when(isNew, lit('secondary'), lit('primary')) }, isHidden: not(day('is_open')) }),
            press('play_daily', '', 'lobby_go', { props: { label: day('button'), variant: lit('secondary') }, isHidden: day('is_open') }),
            button('ask_end_daily', 'End my ranked try', { variant: 'secondary', isHidden: not(day('is_open')) }, keepDay(), windows.open('end_daily', 'End your ranked try?')),
        ]),
        strong('daily_once', concat(words('This is your one ranked try of today, at the pace '), paceName, lit('.')), { isHidden: not(ranked) }),
    ], {}, [cheerPart('daily_cheer', 96)]);
    // It opens by itself for an open ranked try, because the ways to go on and to end it are inside. A new player needs them too. It
    // stays open after the end, or the words about it and the practice would go away at that moment.
    const dailyFold = fold('daily_fold', 'Shift of the day: one board for everybody, one ranked try a day', [daily_],
        { isHidden: either(either(not(day('is_known')), not(isReady)), both(isNew, not(day('was_open')))) }, not(day('was_open')));

    const welcome = node('welcome_part', 'Message', { alignment: lit('horizontal') }, { isHidden: not(both(isNew, isReady)), ...slotted([
        column('welcome_words', [heading('welcome_heading', 'New here? Start with the lesson', '2'),
            paragraph('welcome_text', 'Ops Floor is a game with twelve squares. You watch them, and you press the right ones. The lesson shows you how, in about a minute, with no clock and no score.'),
            line('welcome_actions', [button('start_lesson', 'Start here', { variant: 'primary', props: { size: lit('lg') } }, go.send({ route: 'how-to-play' })),
                press('skip_lesson', 'Skip the lesson', 'lobby_pick', { variant: 'tertiary' })]),
            note('welcome_next', 'After it, you pick a game and a pace, or play the shift of the day.')],
        { slot: 'message', css: { padding: '8px' } })]) });

    /** Each card has the same buttons, so the spoken name of a button holds the name of its plan. */
    const said = (key) => ({ configAria: item('aria', key) });
    const plans = fold('plans_part', 'Shift plans: games that somebody saved', [
        line('plans_top', [
            // This button stays, so it takes the focus when the button of a plan goes away.
            press('plans_again', 'Read the plans again', 'lobby_plans', { variant: 'tertiary' })]),
        note('plans_none', 'No plan is ready. To make one, open Save as a plan.', { isHidden: not(state('no_plans')) }),
        repeat('plan_rows', state('plans'), [node('plan_card', 'Card Base Container', { size: lit('sm'), interaction: lit('none'), hideShadow: lit(true) }, inside([
            node('plan_header', 'Card Base Header', { heading: item('heading'), tagline: item('tagline'), caption: item('caption'), dropdowns: lit([]), actions: lit([]) }),
            node('plan_divider', 'Card Base Divider'),
            line('plan_actions', [
                press('play_plan', 'Open this plan', 'lobby_go', { variant: 'secondary', props: said('play') }),
                button('why_practice', 'Why practice?', { variant: 'tertiary', props: said('why'), isHidden: not(item('is_practice')) }, windows.open('practice_window', 'A practice plan')),
                press('mark_ready', 'Mark ready', 'lobby_plan', { variant: 'tertiary', props: said('ready'), isHidden: not(item('is_draft')) }),
                press('delete_plan', 'Delete', 'lobby_plan', { variant: 'tertiary', props: said('delete'), isHidden: not(item('is_draft')) }, windows.open('delete_window', 'Delete this plan?')),
            ]),
        ]))], { layout: { 'flex-direction': 'column', gap: '8px' } }),
    ]);

    const settings = fold('settings_part', 'Settings', [
        setting('sound_toggle', 'Toggle', 'sn_toggle.NOW_TOGGLE#CHECKED_SET', { label: words('Sound'), checked: not(at('muted')), labelPosition: lit('end') }),
        setting('steps_toggle', 'Toggle', 'sn_toggle.NOW_TOGGLE#CHECKED_SET', { label: words('Show each step in words'), checked: at('say_steps'), labelPosition: lit('end') }),
        setting('notice_box', 'Checkbox', 'sn_checkbox.NOW_CHECKBOX#CHECKED_SET', { name: lit('skip_notice'), label: words('Skip the practice notice next time'), checked: at('skip_notice') }),
        setting('lit_color', 'Color selector', 'sn_color_selector.NOW_COLOR_SELECTOR#FOOTER_ACTION_CLICKED', { triggerType: lit('select'), showLabel: lit(true),
            colorName: words('Look of a lit square'), selectors: lit([{ type: 'palette', label: 'Safe looks' }]), initialColor: state('lit_now'),
            colorGroups: lit([{ label: '', subGroups: [{ label: 'Safe looks', colors: LOOKS }] }]) }),
        note('settings_note', 'Your settings are saved with your user, not on this computer.'),
    ]);
    const planField = (elementId, component, event, props) => change(elementId, component, event, props, run('lobby_plan'));
    const save = fold('save_plan_part', 'Save as a plan', [
        paragraph('plan_what', concat(words('A plan keeps a mode and a pace under a name. This one is for: '), chosen)),
        planField('plan_name', 'Input', 'sn_input.NOW_INPUT#VALUE_SET', { name: lit('name'), label: words('Name of the plan'), value: state('plan_name'), maxlength: lit(100), required: lit(true), manageInvalid: lit(true), invalid: lit(false) }),
        planField('plan_note', 'Textarea', 'sn_textarea.NOW_TEXTAREA#VALUE_SET', { name: lit('note'), label: words('Note for the next team'), value: state('plan_note'), rows: lit(3), maxlength: lit(1000), optional: lit(true) }),
        line('plan_buttons', [press('save_plan', 'Save the plan', 'lobby_plan', { variant: 'secondary' })]),
    ]);

    const body = [column('lobby_root', [
        line('lobby_top', [
            heading('lobby_title', 'Ops Floor', '1', { styles: { default: { flex: '1 1 auto' } } }),
            node('lobby_rules', 'Button bare', { label: words('Show the rules'), iconStart: lit('book-open-outline') },
                { eventMappings: [on('lobby_rules', 'sn_button.NOW_BUTTON_BARE#CLICKED', windows.open('rules_window', 'Rules'))] }),
            node('lobby_scores', 'Button iconic', { icon: lit('list-outline'), tooltipContent: words('Open High scores'), configAria: lit({ button: { 'aria-label': 'Open High scores' } }) },
                { eventMappings: [on('lobby_scores', 'sn_button.NOW_BUTTON_ICONIC#CLICKED', go.send({ route: 'scores' }))] }),
        ]),
        welcome,
        line('games_top', [
            column('games_words', [heading('games_heading', 'Pick a game, then press Play', '2'),
                paragraph('games_text', 'You look after twelve services, one on each square. Runbook tests your memory. Live Queue tests your speed.')], { css: { flex: '1 1 420px', 'min-width': '0' }, gap: '4px' }),
            // For everybody who does not see the welcome: another person at the same computer, or a player who was away for long.
            button('learn_again', 'Show me how to play', { variant: 'tertiary' }, go.send({ route: 'how-to-play' })),
        ], { isHidden: isAway }),
        pair('lobby_modes', [mode('runbook', 'change-outline'), mode('live_queue', 'headset-outline')], { isHidden: isAway }),
        line('lobby_choice', [
            press('play_now', '', 'lobby_go', { props: { variant: when(day('is_open'), lit('secondary'), lit('primary')), size: lit('lg'), label: when(equal(state('mode'), lit('runbook')), words(`Play ${MODES.runbook}`), words(`Play ${MODES.live_queue}`)) } }),
            change('pace_choice', 'Radio buttons', 'sn_radio_buttons.NOW_RADIO_BUTTONS#VALUE_SET',
                { name: lit('pace'), label: words('Pace'), layout: lit('horizontal'), options: lit(choices(PACES)), value: state('pace') }, run('lobby_pick')),
        ], { css: { gap: '24px' }, isHidden: isAway }),
        dailyFold,
        line('lobby_name', [
            note('name_line', concat(words('Your score will carry your name. You are signed in as '), session('user', 'fullName'), lit('.'))),
            node('shift_badge', 'Badge', { value: state('numbers', 'shifts'), status: lit('low'), variant: lit('secondary') }, { isHidden: not(state('numbers', 'is_known')) }),
            note('shift_badge_word', words('shifts saved'), { isHidden: not(state('numbers', 'is_known')) }),
        ], { isHidden: isAway }),
        pair('lobby_lists', [
            column('latest_part', [smallList('latest_list', 'Your latest shifts', SCORES, 'number,mode,pace,score,sys_created_on',
                { query: lit('ORDERBYDESCsys_created_on'), fixed: lit(`player${ME}`), targets: [run('lobby_open')], refresh: state('seen') })], { css: { ...FRAME, ...WIDE } }),
            panel('top_part', [areaFor('top_area', EMBEDDED), weekChart(run('lobby_open'))]),
        ], { isHidden: isAway }),
        column('lobby_more', [plans, save, settings], { isHidden: isAway }),
        ...today,
        column('services_part', [
            heading('services_heading', 'The twelve services you look after', '2'),
            // The name stands under the picture, so the picture needs no words of its own.
            repeat('lobby_services', lit(SERVICES), [column('service_card', [picture('service_picture', item('picture'), lit(''), 32), note('service_name', item('name'))],
                { gap: '4px', css: { 'align-items': 'center', 'text-align': 'center' } })],
            { type: 'grid', layout: { 'grid-template-columns': 'repeat(auto-fit, minmax(88px, 1fr))', gap: '8px' } }),
        ], { isHidden: isAway }),
    ], { css: PAGE, gap: '16px', props: { ariaRegionName: words('Lobby') } })];

    const rules = (key) => column(`rules_${key}`, [heading(`rules_${key}_heading`, MODES[key], '3'),
        ...RULES[key].map((text, i) => paragraph(`rules_${key}_${i + 1}`, text))], { css: { flex: '1 1 320px', 'min-width': '0' }, gap: '8px' });
    const overlays = [
        window_('rules_window', [pair('rules_pair', [rules('runbook'), rules('live_queue')], { css: { gap: '24px' } }),
            line('rules_actions', [button('rules_close', 'Close', { variant: 'primary' }, windows.close('rules_window'))])], { closed: [run('lobby_focus')] }),
        node('delete_window', 'Confirm modal', { headerLabel: words('Delete this plan?'), content: concat(words('This draft goes away for good: '), state('plan_gone'), words('. Scores stay.')), size: lit('sm'),
            primaryButtonLabel: words('Delete the plan'), secondaryButtonLabel: words('Keep the plan') },
        { eventMappings: [on('delete_window', 'sn_canvas_chrome.NOW_CONFIRM_MODAL#POSITIVE_BUTTON_CLICKED', run('lobby_plan'))] }),
        node('end_daily', 'Confirm and destroy', { headerLabel: words('End your ranked try?'), size: lit('sm'),
            content: words('Your place of today stays empty. The day still counts for your streak, and practice opens.'),
            primaryButtonLabel: words('End it'), secondaryButtonLabel: words('Keep it') },
        { eventMappings: [on('end_daily', 'sn_canvas_chrome.NOW_CONFIRM_DESTROY_MODAL#CONFIRM_CLICKED', dayScript.run('daily_show'))] }),
        node('practice_window', 'Alert window', { headerLabel: words('A practice plan'), buttonLabel: words('Close'), size: lit('sm'),
            content: words('This plan has a fixed seed, so each run is the same. It is for practice, and its score is not saved.') }),
    ];

    const links = relayed([go, windows]);
    return [
        ...go.rows, ...windows.rows,
        ...page(name, {
            collection: ROUTE, props: [SCREEN], body, overlays, scripts: [...scripts.rows, ...dayScript.rows], dispatched: links.dispatched,
            first: {
                mode: 'runbook', pace: 'standard', settings: { muted: false, say_steps: false, skip_notice: false, lit: 'column', knows_runbook: false, knows_live_queue: false }, lit_now: { type: 'id', value: 'column' },
                // `settings_read`: waiting, here or failed. `settings_early`: what the player changed since the last read began.
                settings_read: 'waiting', settings_early: {},
                numbers: { is_known: false, is_settled: false, is_new: false, shifts: 0 }, bests: {}, short_lines: SHORT, taglines: SHORT, plans: [], no_plans: false, plan_name: '', plan_note: '', plan_id: '', plan_gone: '',
                played: 'unknown', skips: false, is_late: false, seen: 0, was_away: false, plans_again: false, daily: DAY, ending: '', cheer: [],
            },
            resources: [
                myNumbers({ [READ]: [run('lobby_numbers')], [UNREAD]: [run('lobby_numbers')] }), preferences({ [READ]: [run('lobby_loaded')], [UNREAD]: [run('lobby_loaded')] }), lessonRead({}),
                // A draft in this answer always belongs to the player. The look-up steps in when our own broker gives no list.
                planCards(OPEN_PLANS, state('mode'), state('pace'), { [READ]: [run('lobby_plans')], [UNREAD]: [run('lobby_plans')] }),
                rows('ready_plans', PLANS, OPEN_PLANS, 'name,number,mode,pace,seed,state', { eager: false, targets: { [READ]: [run('lobby_plans')] } }),
                // The first saved shift ends the welcome. Only a player with no shift needs the number again, so for all others a score costs one read.
                ...dailyRead(dayScript.run, { hears: true, also: [numbersAgain({ conditional: state('numbers', 'is_new') })] }), dailyNote(), motion({ [READ]: [dayScript.run('daily_show')] }),
                writer('save_settings', 'save_preference', { [FAILED]: [run('lobby_failed')] }),
                ...['create_plan', 'update_plan', 'remove_plan'].map((key) => writer(key, key.split('_')[0],
                    { [DONE]: [run('lobby_done')], [FAILED]: [run('lobby_failed')] })),
                ...(lead ? [count('today_count', SCORES, TODAY), count('ready_count', PLANS, 'state=ready')] : []),
            ],
            events: { MACROPONENT_READY: [run('lobby_ready')], MACROPONENT_PROPERTY_CHANGED: [run('lobby_ready')] },
            screen: { ...links.screen, ...screen },
        }),
    ];
}

const LEAD = 'Ops Floor Lobby lead';
const CLOSED = 'Ops Floor Lobby closed';
export const records = [
    ...collection(ROUTE, [{ key: 'floor' }]),
    ...lobby(ROUTE, { lead: false, from: 2, daily: spare('D_player_pages', 18), screen: { order: 1000 } }),
    ...lobby(LEAD, { lead: true, from: 10, daily: spare('D_player_pages', 19), screen: { order: 100 } }),
    // The audience row belongs to the owner of the shell. Until it is there, no player gets this variant.
    row('sys_ux_applicability_m2m_screen', 'Ops Floor Lobby lead: leads', { active: true, order: 100, screen: id('sys_ux_screen', LEAD),
        applicability: id('sys_ux_applicability', 'Ops Floor leads') }),
    // An admin can switch this one on. It wins over the other two, because its order is the lowest.
    ...page(CLOSED, {
        collection: ROUTE, screen: { order: 10, active: false },
        body: [column('closed_root', [heading('closed_title', 'Floor closed for maintenance', '1'),
            paragraph('closed_text', 'This is planned maintenance, so please do not press anything. Your scores are safe. Come back later.')],
        { css: PAGE, props: { ariaRegionName: words('Lobby') } })],
    }),
];
