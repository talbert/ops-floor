// The source of the include floor_text: all words of the game, and the names of the twelve squares.
import { SQUARES } from '../../client/game/squares.js';
import {
    END_HEADING, RANK, STATE_WORD, TEXT, apiReason, count, endFacts, keepNote, lesson, liveStats, nextNote, nowStatus, num,
    runLabel, runbookStats, squareLabel, squareName, statusFor, stepText,
} from '../../client/game/text.js';

// In board order, so that square number 5 is DNS in each list.
const NAMES = SQUARES.map((square) => square.name);
const LETTERS = SQUARES.map((square) => square.keyLabel);
const CODES = SQUARES.map((square) => square.code);

export {
    CODES, END_HEADING, LETTERS, NAMES, RANK, STATE_WORD, TEXT, apiReason, count, endFacts, keepNote, lesson, liveStats, nextNote,
    nowStatus, num, runLabel, runbookStats, squareLabel, squareName, statusFor, stepText,
};
