// The source of the include floor_text: all words of the game, the goals of a run, and the twelve squares.
import { SQUARES } from '../../client/game/squares.js';
import { GRADES, GRADE_AT, goalAt, goalsOf, gradeOf } from '../../client/game/goals.js';
import {
    CALLERS, END_HEADING, HOT, LAST, RANK, SPECIAL, STATE_WORD, TEXT, apiReason, choiceText, count, endFacts, endLine, goalName, goalText, lesson,
    liveStats, nowStatus, num, passedText, quipFor, runLabel, runbookStats, squareLabel, squareName, statusFor, stepText,
} from '../../client/game/text.js';

/** The drawing of a service as a picture for css. The css cuts it out of a flat color, so it follows the theme. */
function pictureOf(shapes) {
    const body = shapes.map(([tag, at]) => `<${tag} ${Object.entries(at).map(([name, value]) => `${name}='${value}'`).join(' ')}/>`).join('');
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32' fill='none' stroke='black' stroke-width='1.5'>${body}</svg>`;
    return `url("data:image/svg+xml,${svg.replace(/</g, '%3C').replace(/>/g, '%3E')}")`;
}

// In board order, so that square number 5 is DNS in each list.
const NAMES = SQUARES.map((square) => square.name);
const LETTERS = SQUARES.map((square) => square.keyLabel);
const CODES = SQUARES.map((square) => square.code);
const PICTURES = SQUARES.map((square) => pictureOf(square.shapes));

export {
    CALLERS, CODES, END_HEADING, GRADES, GRADE_AT, HOT, LAST, LETTERS, NAMES, PICTURES, RANK, SPECIAL, STATE_WORD, TEXT, apiReason, choiceText, count,
    endFacts, endLine, goalAt, goalName, goalText, goalsOf, gradeOf, lesson, liveStats, nowStatus, num, passedText, quipFor, runLabel, runbookStats,
    squareLabel, squareName, statusFor, stepText,
};
