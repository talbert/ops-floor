// How to play: a lesson on the real board, the tabs of the guide collection, a guide to the twelve services, and a sound check.
import { firstGame } from '../../../scripts/build-includes.mjs';
import { SCREEN, collection, inside, input, item, map, onPhone, page, repeat, spare, text, viewport } from '../kit.mjs';
import {
    FRAME, MODES, NARROW, PAGE, READ, SERVICES, WIDE, button, change, choices, column, equal, group, heading, lit, line, node, note, on, pair, panel, paragraph, point, preferences, scriptsOf, state, type, when, words, writer,
} from '../player-parts.js';
import { ICONS, JOB, NEEDS } from '../rules-text.js';
import { motion, navigation, not, relayed } from '../shift-page.js';
import { GUIDE } from './collections.mjs';

const NAME = 'Ops Floor How to play';
const go = navigation(NAME);
const scripts = scriptsOf('page-guide', { guide_word: `guide_word, on ${NAME}`, guide_sound: `guide_sound, on ${NAME}`, guide_ready: spare('D_player_pages', 40), guide_heard: spare('D_player_pages', 41) },
    { includes: ['floor_sound', 'floor_text'] });
const lessonScript = scriptsOf('page-guide', { lesson: spare('D_player_pages', 30) }, { includes: ['floor_engine', 'floor_sound', 'floor_text', 'floor_view'] });

// ---- the lesson ----

// The board stands on the page from the first moment, and the words over it keep their height, so nothing moves while the player learns.
const learn = lessonScript.run('lesson');
const FIRST_WORDS = { title: 'Runbook: a memory game', text: 'Some squares light up, one after the other. Then you press them in the same order.' }; // as START in lesson.js
// It is the one line that a new player must read, so it is as large as the name of the page.
const instruction = node('lesson_heading', 'Heading', { label: state('lesson', 'title'), level: lit('2'), variant: lit('header-primary'), hasNoMargin: lit(true) });
const lesson = panel('lesson_part', [
    line('lesson_top', [
        column('lesson_words', [instruction, paragraph('lesson_text', state('lesson', 'text'), type(18))],
            { css: { flex: '1 1 420px', 'min-width': '0', 'min-height': '96px' }, gap: '8px' }),
        group('lesson_mode', 'Learn', choices(MODES), state('lesson', 'mode'), learn),
    ], { align: 'flex-start', css: { gap: '16px' } }),
    line('lesson_actions', [
        button('lesson_go', '', { variant: 'primary', props: { label: state('lesson', 'go'), size: lit('lg') }, isHidden: not(state('lesson', 'go')) }, learn),
        button('lesson_other', '', { variant: 'secondary', props: { label: state('lesson', 'other'), size: when(state('lesson', 'go'), lit('lg'), lit('md')) }, isHidden: not(state('lesson', 'other')) }, learn),
        // At the end the loud button starts a real game, and that one has a clock.
        note('lesson_note', 'This is only practice, with no clock. No score is saved.', { isHidden: equal(state('lesson', 'at'), lit('over')) }),
    ], { css: { 'min-height': '48px' } }),
    repeat('lesson_board', state('lesson', 'squares'), [node('lesson_square', 'Card Base Container', {
        size: lit('sm'), interaction: lit('click'), hideShadow: lit(true), configAria: map({ button: map({ 'aria-label': item('name') }) }),
    }, { eventMappings: [on('lesson_square', 'sn_card.NOW_CARD#CLICKED', learn)], ...inside([text('lesson_square_text', 'p', item('text'), item('css'))]) })],
    { type: 'grid', layout: { 'grid-template-columns': 'repeat(4, minmax(0, 1fr))', gap: '8px' } }),
    column('lesson_sound', [node('lesson_player', 'Audio player', { sources: state('lesson', 'tone'), muted: state('look', 'muted'), autoplay: lit(true), loop: lit(false) })],
        { css: { visibility: 'hidden', overflow: 'hidden', width: '1px', height: '1px' } }),
], { 'max-width': '1040px' });

const TABS = [{ id: 'guide_pages', type: 'extension_point', extensionPoint: GUIDE.id, order: 100, icon: null, label: words(GUIDE.name) }];
const guide = node('guide_tabs', 'Tabs', { items: lit([]), ariaLabel: words('How to play'), selectedTabIndex: state('tab_index') }, {
    items: TABS, extensionPoints: [point(GUIDE)],
    overrides: { composition: [viewport('guide_pages', { name: 'guide_pages', slot: 'guide_pages', propertyValues: { pageCollectionMode: lit(true) } })], layout: null },
});

const names = Object.fromEntries(SERVICES.map(({ id, name }) => [id, name]));
const listOf = (codes) => codes.map((code) => names[code]).join(', ');
/** All that the page says about a service, by its code. */
export const ABOUT = Object.fromEntries(SERVICES.map(({ id, name, key, picture }) => [id, { name, picture, job: JOB[id], key: `Key ${key}`,
    needs: NEEDS[id].length ? `It needs: ${listOf(NEEDS[id])}.` : 'It needs nothing else. Everything starts here.',
    used: Object.keys(NEEDS).some((code) => NEEDS[code].includes(id)) ? `These need it: ${listOf(Object.keys(NEEDS).filter((code) => NEEDS[code].includes(id)))}.` : 'People use it directly.' }]));
const LAYERS = [['front', 'What people use', 0], ['middle', 'What makes it work', 4], ['base', 'What everything stands on', 8]];
const TREE = LAYERS.map(([id, label, from]) => ({ id, label, children: SERVICES.slice(from, from + 4).map((one) => ({ id: one.id, label: one.name, icon: ICONS[one.id] })) }));

const heard = scripts.run('guide_word');
const services = column('services_part', [
    heading('services_heading', 'The twelve services', '2'),
    pair('services_pair', [
        column('services_find', [
            change('service_find', 'Typeahead', 'sn_typeahead.NOW_TYPEAHEAD#SELECTED_ITEM_SET', { label: words('Find a service'), name: lit('service'), search: lit('contains'),
                items: lit(SERVICES.map(({ id, name }) => ({ id, label: name }))) }, heard),
            change('service_tree', 'Content tree', 'sn_content_tree.NOW_CONTENT_TREE#ITEM_CLICKED', { items: lit(TREE), expandedItems: lit(LAYERS.map(([id]) => [id])),
                configAria: lit({ tree: { 'aria-label': 'Services by layer' } }) }, heard),
        ], { css: NARROW }),
        column('services_map_part', [
            node('service_map', 'Node map', { nodes: lit(SERVICES.map(({ id, name, key }) => ({ id, viewData: { primaryLabel: name, secondaryLabel: `Key ${key}`, icon: ICONS[id] } }))),
                edges: lit(Object.entries(NEEDS).flatMap(([to, all]) => all.map((from) => ({ id: `${from}_${to}`, sourceId: from, targetId: to })))),
                nodeMacroponent: lit('b6e01a3f88f6f797ce96442b4776bc5e'), clusterMacroponent: lit('9d0731b824d3492d84b0279a186fe78a'), nodeShape: lit('rectangle'), layout: lit('hierarchical-topdown'),
                nodeSpacing: lit(120), fitToScreen: lit(true), reduceMotion: lit(true), disableMinimap: lit(true), disableNodesContextMenu: lit(true) },
            { styles: { default: { height: '440px', width: '100%' } }, eventMappings: [on('service_map', 'sn_node_map.SN_NODE_MAP#ELEMENT_SELECTED', heard)] }),
        ], { css: { ...WIDE, ...FRAME }, isHidden: onPhone(lit(null), lit(true)) }),
    ]),
    panel('service_card', [
        paragraph('service_none', onPhone(words('Pick a service in the list, the tree or the map.'), words('Pick a service in the list or the tree.')), undefined, { isHidden: state('has_word') }),
        line('service_about', [
            node('service_picture', 'Image', { src: state('about', 'picture'), alt: state('about', 'name'), fit: lit('contain'), position: lit('center center'), width: lit(64), height: lit(64) }),
            column('service_words', [heading('service_name', state('about', 'name'), '3'), paragraph('service_job', state('about', 'job')), note('service_key', state('about', 'key')),
                note('service_needs', state('about', 'needs')), note('service_used', state('about', 'used'))], { gap: '4px' }),
        ], { align: 'flex-start', css: { gap: '16px' }, isHidden: not(state('has_word')) }),
    ], {}),
]);

const sound = panel('sound_check', [
    heading('sound_heading', 'Sound check', '2'),
    paragraph('sound_text', 'Each service has its own tone. Press the button. Each press plays the next one.'),
    line('sound_line', [button('sound_play', 'Play a tone', { variant: 'secondary' }, scripts.run('guide_sound')), paragraph('sound_note', state('sound_note'))]),
    // The player draws no controls. It starts with no source, because it plays its first one at once.
    column('sound_box', [node('tone_player', 'Audio player', { sources: state('tone'), muted: lit(false), autoplay: lit(true), loop: lit(false) },
        { eventMappings: [on('tone_player', 'sn_audio_player.SN_AUDIO_PLAYER#PLAYED', scripts.run('guide_heard'))] })],
    { css: { visibility: 'hidden', overflow: 'hidden', width: '1px', height: '1px' } }),
], {});

const link = (label, route, icon) => ({ label, value: { route, fields: {} }, type: 'route', startsWith: { icon, align: 'center' }, endsWith: {}, opensWindow: false, configAria: {}, download: false });
const next = node('next_links', 'Link set', { heading: lit({ type: 'link', hasIcon: true, icon: { name: 'flag-outline', placement: 'inline', alignment: 'left' }, label: '',
    link: { label: 'Go to the Lobby', type: 'route', value: { route: 'play', fields: {} }, opensWindow: false, configAria: {}, download: false } }),
links: lit([link('High scores', 'scores', 'star-outline')]) });

const links = relayed([go]);
export const records = [
    ...collection(NAME, [{ key: 'guide-next', optional: ['tab'] }]),
    ...go.rows,
    ...page(NAME, {
        collection: NAME, props: [input('tab'), SCREEN], dispatched: links.dispatched, screen: links.screen, scripts: [...scripts.rows, ...lessonScript.rows],
        first: { was_here: true, lesson: { turn: 0, since: 0, mode: 'runbook', at: 'start', count: 0, done: 0, left: 0, ...FIRST_WORDS, go: 'Show me', other: '', squares: firstGame('runbook').view.squares, tone: [] },
            look: { muted: false, lit: 'column', calm: false },
            tab_index: 0, word: '', has_word: false, about: { name: '', picture: '', job: '', key: '', needs: '', used: '' }, guide: ABOUT, tone: [], sound_square: -1, sound_note: '' },
        resources: [preferences({ [READ]: [learn] }), motion({ [READ]: [learn] }), writer('save_lesson', 'save_preference', {})],
        events: { MACROPONENT_READY: [scripts.run('guide_ready')], MACROPONENT_PROPERTY_CHANGED: [scripts.run('guide_ready'), learn] },
        body: [column('guide_root', [
            line('guide_top', [heading('guide_title', 'How to play', '1', { styles: { default: { flex: '1 1 auto' } } }),
                button('guide_play', 'Go to the Lobby', { variant: 'secondary' }, go.send({ route: 'play' }))]),
            paragraph('guide_intro', 'Learn it by doing it. It takes about a minute.'),
            lesson, heading('guide_rules', 'All the rules', '2'), guide, services, sound, next,
        ], { css: PAGE, gap: '16px', props: { ariaRegionName: words('How to play') } })],
    }),
];
