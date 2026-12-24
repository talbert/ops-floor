// How to play: the tabs of the guide collection, a guide to the twelve services, and a sound check.
import { SCREEN, collection, input, onPhone, page, spare, viewport } from '../kit.mjs';
import {
    FRAME, NARROW, PAGE, SERVICES, WIDE, button, change, column, heading, lit, line, node, note, on, pair, panel, paragraph, point, scriptsOf, state, words,
} from '../player-parts.js';
import { ICONS, JOB, NEEDS } from '../rules-text.js';
import { navigation, not, relayed } from '../shift-page.js';
import { GUIDE } from './collections.mjs';

const NAME = 'Ops Floor How to play';
const go = navigation(NAME);
const scripts = scriptsOf('page-guide', { guide_word: `guide_word, on ${NAME}`, guide_sound: `guide_sound, on ${NAME}`, guide_ready: spare('D_player_pages', 40), guide_heard: spare('D_player_pages', 41) },
    { includes: ['floor_sound', 'floor_text'] });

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
    link: { label: 'Go to the Lobby', type: 'route', value: { route: 'floor', fields: {} }, opensWindow: false, configAria: {}, download: false } }),
links: lit([link('High scores', 'scores-next', 'star-outline')]) });

const links = relayed([go]);
export const records = [
    ...collection(NAME, [{ key: 'guide-next', optional: ['tab'] }]),
    ...go.rows,
    ...page(NAME, {
        collection: NAME, props: [input('tab'), SCREEN], dispatched: links.dispatched, screen: links.screen, scripts: scripts.rows,
        first: { tab_index: 0, word: '', has_word: false, about: { name: '', picture: '', job: '', key: '', needs: '', used: '' }, guide: ABOUT, tone: [], sound_square: -1, sound_note: '' },
        events: { MACROPONENT_READY: [scripts.run('guide_ready')], MACROPONENT_PROPERTY_CHANGED: [scripts.run('guide_ready')] },
        body: [column('guide_root', [
            line('guide_top', [heading('guide_title', 'How to play', '1', { styles: { default: { flex: '1 1 auto' } } }),
                button('guide_play', 'Play a shift', { variant: 'primary' }, go.send({ route: 'floor' }))]),
            paragraph('guide_intro', 'Twelve services, one shift. You keep them running.'),
            guide, services, sound, next,
        ], { css: PAGE, gap: '16px', props: { ariaRegionName: words('How to play') } })],
    }),
];
