// The shift of the day on three pages: a card in the Lobby, a tab in High scores and a block on the Wallboard. All three read
// one broker, and one script turns its answer into the state `daily`.
import { call, item, setState, state } from './kit.mjs';
import { SCORES, button, column, heading, line, lit, note, paragraph, repeat, scriptsOf, strong } from './player-parts.js';
import { DAILY_NOTE, not, resource } from './shift-page.js';

const DAILY = '7538e761a56c1f13a067f6a1193368b8';
const WATCHER = 'bba46ec077223010f5025df90f5a9920';
export const day = (...path) => state('daily', ...path);
/** The first value of the state `daily`. */
export const DAY = { timer: null, is_known: false, plan: '', mode: 'runbook', open_pace: 'standard', is_open: false, was_open: false, is_ranked: false, name: '', line: '', game: '', own: '', streak: '', button: '', standard: [],
    relaxed: [], played: '', next: '', days: [] };
/** The script of a page. Each page needs a row of its own for it. */
export const dailyScript = (id) => scriptsOf('daily', { daily_show: id }, { includes: ['floor_text'] });
export const readAgain = () => call('daily', DAILY, 'REFRESH');

/** The answer, which comes when the page opens. The script reads it again when a new day begins, and `hears` when anybody saves a score. `also` are more targets for that moment. */
export const dailyRead = (run, { hears = false, also = [] } = {}) => [
    resource('daily', DAILY, 'REST', {}, { eager: true, targets: { 'sn_uxf.DATA_FETCH_SUCCEEDED': [run('daily_show')] } }),
    ...(hears ? [resource('daily_watcher', WATCHER, 'CLIENT_STATE', { table: lit(SCORES), filterConditions: lit('score>=0'), subscribe: lit(true) },
        { eager: true, targets: { 'sn_record_watcher.RECORD_WATCHER#MESSAGE_RECEIVED': [readAgain(), ...also] } })] : []),
];
/** Keeps the day of the card for the question "End your ranked try?", because the card can change while the question is open. */
export const keepDay = () => setState('ending', day('plan'));
/** Ends the ranked try, then reads the card again. A try that did not end still shows its button. */
export const dailyNote = () => resource('daily_note', DAILY_NOTE, 'TRANSFORM', { run_id: lit(''), note: lit('left'), round: lit(0) },
    { targets: { 'sn_uxf.DATA_OP_SUCCEEDED': [readAgain()], 'sn_uxf.DATA_OP_FAILED': [readAgain()] } });

/** The three best of one pace. The Wallboard gives its own larger type. */
export const dailyBoard = (pace, name, { css } = {}) => column(`daily_${pace}`, [
    heading(`daily_${pace}_heading`, name, '3'),
    repeat(`daily_${pace}_rows`, day(pace), [line(`daily_${pace}_row`, [
        paragraph(`daily_${pace}_who`, item('who'), css, { styles: { default: { flex: '1 1 auto', 'min-width': '0' } } }),
        paragraph(`daily_${pace}_points`, item('points'), css),
    ])], { layout: { 'flex-direction': 'column', gap: '4px' } }),
], { css: { flex: '1 1 200px', 'min-width': '0' }, gap: '4px', isHidden: not(day(pace, 0)) });
const boards = () => line('daily_boards', [dailyBoard('standard', 'Standard'), dailyBoard('relaxed', 'Relaxed')], { align: 'flex-start', css: { gap: '16px' } });

/** The words on the left and the board on the right. `buttons` stand under the words, and `pictures` before them. `isHidden` is for a page that has a quieter form too. */
export const dailyCard = (buttons, frame, pictures = [], isHidden = not(day('is_known'))) => column('daily_part', [line('daily_split', [
    ...pictures,
    column('daily_words', [
        note('daily_eyebrow', 'Shift of the day'), heading('daily_name', day('name'), '2'), paragraph('daily_line', day('line')), strong('daily_game', day('game')),
        paragraph('daily_own', day('own')), ...buttons, note('daily_streak', day('streak'), { isHidden: not(day('streak')) }),
    ], { css: { flex: '2 1 360px', 'min-width': '0' }, gap: '8px' }),
    column('daily_side', [boards(), note('daily_played', day('played')), note('daily_next', day('next'))], { css: { flex: '1 1 280px', 'min-width': '0' } }),
], { align: 'flex-start', css: { gap: '24px' } })], { css: frame, isHidden });

/** The own days, newest first. `open` is the target that opens a score sheet. */
export const dailyDays = (open, frame) => column('days_part', [
    heading('days_heading', 'My shifts of the day', '2'),
    note('days_none', 'Your first one is waiting in the Lobby, in the part Shift of the day.', { isHidden: not(not(day('days', 0))) }),
    repeat('days_rows', day('days'), [line('days_row', [
        column('days_words', [strong('days_what', item('what')), note('days_how', item('how'))], { css: { flex: '1 1 200px', 'min-width': '0' }, gap: '0' }),
        paragraph('days_points', item('points')),
        button('days_open', 'Open', { variant: 'tertiary', isHidden: not(item('sys_id')) }, open),
    ])], { layout: { 'flex-direction': 'column', gap: '8px' } }),
], { css: frame, isHidden: not(day('is_known')) });
