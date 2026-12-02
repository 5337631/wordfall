// WORDFALL: letters rain from the sky; link adjacent tiles into words to clear
// the pile before it touches the ceiling. Fixed 1280x480 stage, one job per file.
export const STAGE_W = 1280;
export const STAGE_H = 480;

// The letter pile: 7 columns, 8 rows. The top row is the ceiling line.
export const COLS = 7;
export const ROWS = 8;
export const TILE = 46;
export const GAP = 4;
export const GRID_X = 392;
export const GRID_Y = 62;
export const GRID_W = COLS * TILE + (COLS - 1) * GAP;
export const GRID_H = ROWS * TILE + (ROWS - 1) * GAP;

// Left HUD panel and right rules panel.
export const HUD_X = 24;
export const HUD_W = 336;
export const PANEL_X = 788;
export const PANEL_W = 468;

// Fixed-step world.
export const STEP = 1 / 60;
export const LIVES = 0; // no lives: the pile itself is the timer.

// Rain: a new letter drops every `interval` seconds; faster each level.
export const DROP_START = 3.0;
export const DROP_STEP = 0.18;
export const DROP_MIN = 1.1;
// How often the rain drops a letter that extends a pair already on the board.
export const HELPFUL_RAIN = 0.35;
export const WORDS_PER_LEVEL = 6;
export const FALL_SPEED = 520; // px per second a falling letter travels

// Words: at least 3 letters. A word clears its tiles; longer words pay more.
export const MIN_WORD = 3;
export const MAX_WORD = 8;
export const LONG_WORD = 5; // 5+ letters earn the long-word bonus
export const LONG_BONUS = 12;
export const GOLD_CHANCE = 0.09; // gold tiles pay double letter value
export const COMBO_WINDOW = 8; // seconds between words to keep the combo going
export const COMBO_STEP = 0.2; // +20% points per combo step, capped at x2
export const HINT_COOLDOWN = 6; // seconds between hints

export const BEST_KEY = 'wordfall.best.v1';

// Scrabble-style letter values.
export const LETTER_VALUE = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1,
  M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8,
  Y: 4, Z: 10,
};

// How often each letter rains down (weights, roughly English frequency, with
// rare letters kept rare so the pile stays spellable).
export const LETTER_BAG = [
  ['E', 12], ['A', 9], ['I', 9], ['O', 8], ['N', 6], ['R', 6], ['T', 6],
  ['L', 4], ['S', 4], ['U', 4], ['D', 4], ['G', 3], ['B', 2], ['C', 2],
  ['M', 2], ['P', 2], ['H', 2], ['F', 2], ['Y', 2], ['W', 2], ['K', 1],
  ['V', 1], ['J', 1], ['X', 1], ['Q', 1], ['Z', 1],
];

export function dropInterval(level) {
  return Math.max(DROP_MIN, DROP_START - DROP_STEP * (level - 1));
}
