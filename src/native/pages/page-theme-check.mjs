// Theme check: our copy of the stock page Theme Preview, with samples of this game. A lead sees how the platform draws the
// colors and parts of the theme in use, and tries a color for a lit square. The page stores nothing.
import { readFileSync } from 'node:fs';
import { SCREEN, box, collection, concat, lit, node, on, page, run, source, spare, state, text, words } from '../kit.mjs';
import { FRAME, column, heading, line, paragraph, relay, relayed, type } from '../shift-page.js';

const NAME = 'Ops Floor Theme check';
const OWNER = 'F_leads_and_charts';
const [READY, COLOR, WINDOWS] = [28, 29, 30].map((i) => spare(OWNER, i));

// ---- the copy ----

// The parts of the stock page. The page header, the field for a password and the names of people are not in it.
const PREVIEW = JSON.parse(readFileSync(new URL('../scripts/page-theme-check/preview.json', import.meta.url), 'utf8'));
const windows = relay(NAME, {
    name: 'MODAL_SELECTED', apiName: 'sn_canvas_core.MODAL_SELECTED', sysId: '882eed4091382d3a41f1bb3f382ae089', label: 'Open or close modal dialog',
    keys: { bare: 'boolean', displayOptions: 'json', headerLabel: 'string', modalId: 'string', preserveState: 'boolean', showModal: 'boolean',
        viewportElementId: 'string', viewportFields: 'json', viewportParams: 'json', viewportRoute: 'string' },
}, WINDOWS);
/** Which button opens which window. */
const OPENS = { theme_button_bare_6: 'theme_alert_7', theme_button_bare_7: 'theme_confirm_1', theme_button_bare_8: 'theme_confirm_and_destroy_1' };
const wired = (nodes) => nodes.map((n) => {
    const opens = OPENS[n.elementId];
    return { ...n,
        ...(opens ? { eventMappings: [on(n.elementId, 'sn_button.NOW_BUTTON_BARE#CLICKED',
            windows.send({ modalId: `[component-id$='${opens}']`, showModal: true, bare: false }))] } : {}),
        ...(n.overrides ? { overrides: { ...n.overrides, composition: wired(n.overrides.composition) } } : {}) };
});
const parts = wired(PREVIEW);
const overlays = parts.filter((n) => Object.values(OPENS).includes(n.elementId));
const cards = parts.filter((n) => /^theme_card_/.test(n.elementId));

// ---- a color for a lit square ----

const FIRST = '#004C99';
const square = (color) => {
    const [before, after] = ['p { box-sizing: border-box; min-height: 112px; margin: 0; padding: 8px; white-space: pre-line; font-size: 16px; line-height: 1.25; font-weight: 700; '
        + 'color: #FFFFFF; background-color: ', '; } p::first-line { font-size: 28px; }'];
    return typeof color === 'string' ? before + color + after : concat(lit(before), color, lit(after));
};
/** The three dark looks of the Lobby, then the color of the picker. The look by column has black words, so it is no match for white ones. */
const SAFE = [['plain', 'Plain dark', '#000000'], ['blue', 'Blue', '#003F6A'], ['green', 'Green', '#183E05']];
const sample = (key, label, color) => column(`look_${key}`, [text(`look_${key}_square`, 'p', words('W\nDNS'), square(color)), paragraph(`look_${key}_name`, label, type(14))],
    { gap: '4px', css: { width: '160px' } });
const PALETTE = [...SAFE.map(([, , value]) => value), FIRST, '#5B2A86', '#7A2E0E', '#0B5A5A', '#4A4A4A'];
const event = (name) => `now-color-picker.NOW_COLOR_PICKER#${name}`;
const looks = column('looks', [
    heading('looks_heading', 'A lit square', '2'),
    paragraph('looks_text', 'Try a color and look at it beside the three dark looks of the Lobby. Players keep their looks: this page stores nothing.', type(16)),
    line('looks_row', [
        ...SAFE.map(([key, label, color]) => sample(key, label, color)), sample('tried', 'Your color', state('tried', 'color')),
        node('look_picker', 'Color picker', { includeTabs: lit(['swatches']), includeButtons: lit(['cancel', 'save']), palette: lit(PALETTE.map((value) => ({ value }))),
            selectedColor: lit(FIRST), showBorders: lit(true), showCustomColors: lit(true), customColors: lit([]), colorPickerTitle: words('Color of a lit square'), colorPickerHeadingLevel: lit('3') },
        { eventMappings: ['SELECTED_COLOR_SET', 'SAVE_CLICKED'].map((name) => on('look_picker', event(name), run(COLOR))) }),
    ], { align: 'flex-start', css: { gap: '16px' } }),
    paragraph('looks_words', state('tried', 'words'), type(16, 'min-height: 1.4em;')),
], { css: FRAME });

// ---- the page ----

const links = relayed([windows]);
export const records = [
    ...collection(NAME, [{ key: 'theme-check' }]),
    ...windows.rows,
    ...page(NAME, {
        collection: NAME, props: [SCREEN], overlays,
        body: [column('theme_root', [
            heading('theme_heading', 'Theme check', '1'),
            paragraph('theme_text', 'The colors and parts of the platform in the theme you use now. Change to the dark theme in your own preferences and look again.', type(16)),
            looks,
            ...cards.map((card, i) => box(`theme_part_${i + 1}`, [card])),
        ], { gap: '16px', css: { padding: '16px', 'max-width': '1280px' }, props: { ariaRegionName: words('Theme check') } })],
        first: { tried: { color: FIRST, words: 'White words have a contrast of 8.4 to 1. That is enough.' } },
        events: { MACROPONENT_READY: [run(READY)] },
        dispatched: links.dispatched,
        scripts: [
            { name: READY, label: 'theme_ready', code: source('scripts/page-theme-check/theme_ready.js') },
            { name: COLOR, label: 'theme_color', code: source('scripts/page-theme-check/theme_color.js'), texts: [
                'White words have a contrast of {0} to 1. That is enough.', 'White words have a contrast of {0} to 1. That is too little: 4.5 is the least.',
            ].map((message) => ({ message, comment: '' })) },
        ],
        page: { disable_auto_reflow: true }, screen: { ...links.screen, order: 1000 },
    }),
];
