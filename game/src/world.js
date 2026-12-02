// The pile: letters rain into columns, the player links adjacent tiles into words,
// spelled words pop and the pile settles. The pile touching the ceiling ends the game.
import {
  COLS, ROWS, STEP, TILE, GAP, FALL_SPEED, LETTER_BAG, LETTER_VALUE, MIN_WORD, MAX_WORD, LONG_WORD, LONG_BONUS,
  GOLD_CHANCE, COMBO_WINDOW, COMBO_STEP, HINT_COOLDOWN, HELPFUL_RAIN, dropInterval,
} from './config.js';
import { pickWeighted } from './random.js';
import { WORD_SET, PREFIX_FOLLOW, buildTrie, findWordPath } from './words.js';

export const EVENT_WORD = 1;
export const EVENT_INVALID = 2;
export const EVENT_LEVEL = 4;
export const EVENT_OVER = 8;
export const EVENT_DROP = 16;

let nextTileId = 1;

export function createWorld(rng) {
  const trie = buildTrie();
  const state = {
    grid: [], // rows x cols of tile-or-null; row 0 is the ceiling row
    falling: null, // {col, row, y, letter, gold, id} animating down to its row
    dropTimer: dropInterval(1),
    nextLetter: null, // preview of the next letter to rain
    nextGold: false,
    selection: [], // [{row, col}] in the order picked
    score: 0,
    best: 0,
    level: 1,
    words: 0,
    combo: 0,
    comboTimer: 0,
    hintCooldown: 0,
    hintPath: null, // [{row, col}] highlighted by a hint, or null
    hintTimer: 0,
    message: '',
    messageTimer: 0,
    messageKind: '',
    foundWords: [], // [{word, points}] most recent first in play order
    popups: [], // {x, y, text, timer, kind} floating score text
    over: false,
    overReason: '',
    totalDropped: 0,
    totalCleared: 0,
    shake: 0,
  };

  function freshGrid() {
    state.grid = Array.from({ length: ROWS }, () => new Array(COLS).fill(null));
  }

  function drawLetter() {
    return pickWeighted(rng, LETTER_BAG);
  }

  /**
   * A letter the board is waiting for: pick an adjacent pair of tiles that
   * starts a real word and return a letter that continues it. Null when no
   * such pair is on the board.
   */
  function helpfulLetter() {
    const pairs = [];
    const dirs = [[0, 1], [1, 0]];
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        const tile = state.grid[row][col];
        if (!tile) continue;
        for (const [dr, dc] of dirs) {
          const other = state.grid[row + dr]?.[col + dc];
          if (!other) continue;
          const follow = PREFIX_FOLLOW.get(tile.letter + other.letter);
          if (follow) pairs.push(follow);
        }
      }
    }
    if (pairs.length === 0) return null;
    const follow = pairs[Math.floor(rng() * pairs.length)];
    return follow[Math.floor(rng() * follow.length)];
  }

  function makeTile(letter, gold) {
    const tile = { letter, gold, id: nextTileId, value: LETTER_VALUE[letter] ?? 1 };
    nextTileId += 1;
    return tile;
  }

  function lowestEmptyRow(col) {
    for (let row = ROWS - 1; row >= 0; row -= 1) {
      if (!state.grid[row][col]) return row;
    }
    return -1;
  }

  /** Start a letter falling into `col`; returns false when the column is full. */
  function spawnLetter(col) {
    const row = lowestEmptyRow(col);
    if (row < 0) return false;
    const letter = state.nextLetter ?? drawLetter();
    const gold = state.nextGold;
    // The next letter is drawn now: usually random, sometimes the exact letter
    // an adjacent pair on the board is waiting for.
    let next = drawLetter();
    if (rng() < HELPFUL_RAIN) {
      const help = helpfulLetter();
      if (help) next = help;
    }
    state.nextLetter = next;
    state.nextGold = rng() < GOLD_CHANCE;
    state.falling = { col, row, y: -1, letter, gold, id: nextTileId };
    nextTileId += 1;
    state.totalDropped += 1;
    return true;
  }

  function landFalling() {
    const f = state.falling;
    if (!f) return;
    state.grid[f.row][f.col] = { letter: f.letter, gold: f.gold, id: f.id, value: LETTER_VALUE[f.letter] ?? 1 };
    state.falling = null;
  }

  function setMessage(text, kind) {
    state.message = text;
    state.messageKind = kind;
    state.messageTimer = 1.6;
  }

  function addPopup(text, x, y, kind) {
    state.popups.push({ text, x, y, timer: 1.1, kind });
  }

  function settleColumns() {
    for (let col = 0; col < COLS; col += 1) {
      const stack = [];
      for (let row = ROWS - 1; row >= 0; row -= 1) {
        if (state.grid[row][col]) stack.push(state.grid[row][col]);
      }
      for (let row = ROWS - 1; row >= 0; row -= 1) {
        state.grid[row][col] = stack[ROWS - 1 - row] ?? null;
      }
    }
  }

  function chainWord() {
    return state.selection.map(({ row, col }) => state.grid[row][col].letter).join('');
  }

  function scoreWord(word, tiles) {
    let base = 0;
    for (const tile of tiles) base += tile.value * (tile.gold ? 2 : 1);
    let points = base + (word.length - 2) * 5;
    if (word.length >= LONG_WORD) points += LONG_BONUS;
    const multiplier = 1 + Math.min(1, COMBO_STEP * state.combo);
    return Math.round(points * multiplier);
  }

  function submitSelection() {
    if (state.selection.length === 0) return 0;
    const word = chainWord();
    const tiles = state.selection.map(({ row, col }) => state.grid[row][col]);
    if (state.selection.length < MIN_WORD) {
      setMessage(`TOO SHORT — words need ${MIN_WORD}+ letters`, 'bad');
      state.shake = 0.35;
      state.selection = [];
      return EVENT_INVALID;
    }
    if (!WORD_SET.has(word)) {
      setMessage(`${word} — NOT A WORD`, 'bad');
      state.shake = 0.35;
      state.selection = [];
      return EVENT_INVALID;
    }
    const points = scoreWord(word, tiles);
    state.score += points;
    state.words += 1;
    state.totalCleared += tiles.length;
    state.foundWords.push({ word, points });
    if (state.foundWords.length > 12) state.foundWords.shift();
    const wasCombo = state.comboTimer > 0;
    state.combo = wasCombo ? state.combo + 1 : 0;
    state.comboTimer = COMBO_WINDOW;
    for (const { row, col } of state.selection) state.grid[row][col] = null;
    const mid = state.selection[Math.floor(state.selection.length / 2)];
    addPopup(`+${points}`, mid.col, mid.row, word.length >= LONG_WORD ? 'big' : 'good');
    if (word.length >= LONG_WORD) setMessage(`${word}! LONG WORD +${points}`, 'big');
    else if (state.combo > 0) setMessage(`${word} +${points} — COMBO x${state.combo + 1}`, 'good');
    else setMessage(`${word} +${points}`, 'good');
    state.selection = [];
    settleColumns();
    const level = 1 + Math.floor(state.words / 6);
    if (level > state.level) {
      state.level = level;
      setMessage(`LEVEL ${level} — THE RAIN FALLS FASTER`, 'big');
      return EVENT_WORD | EVENT_LEVEL;
    }
    return EVENT_WORD;
  }

  /** Toggle a tile into / out of the chain. Only the chain's tail can be removed. */
  function selectTile(row, col) {
    if (state.over || state.falling) return false;
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return false;
    const tile = state.grid[row][col];
    if (!tile) return false;
    const at = state.selection.findIndex((s) => s.row === row && s.col === col);
    if (at >= 0) {
      // Tapping a selected tile again trims the chain back to it.
      if (at === state.selection.length - 1) state.selection.pop();
      else state.selection = state.selection.slice(0, at + 1);
      return true;
    }
    if (state.selection.length >= MAX_WORD) return false;
    if (state.selection.length > 0) {
      const last = state.selection[state.selection.length - 1];
      if (Math.abs(last.row - row) + Math.abs(last.col - col) !== 1) return false;
    }
    state.selection.push({ row, col });
    return true;
  }

  function useHint() {
    if (state.over || state.hintCooldown > 0) return false;
    const path = findWordPath(state.grid, trie);
    if (!path) {
      setMessage('NO WORD ON THE BOARD — WAIT FOR RAIN', 'bad');
      state.hintCooldown = HINT_COOLDOWN;
      return false;
    }
    state.hintPath = path;
    state.hintTimer = 2.2;
    state.hintCooldown = HINT_COOLDOWN;
    setMessage(`HINT: ${path.map(({ row, col }) => state.grid[row][col].letter).join('')}`, 'good');
    return true;
  }

  function reset() {
    freshGrid();
    state.falling = null;
    state.dropTimer = dropInterval(1);
    state.nextLetter = drawLetter();
    state.nextGold = rng() < GOLD_CHANCE;
    state.selection = [];
    state.score = 0;
    state.level = 1;
    state.words = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.hintCooldown = 0;
    state.hintPath = null;
    state.hintTimer = 0;
    state.message = '';
    state.messageTimer = 0;
    state.messageKind = '';
    state.foundWords = [];
    state.popups = [];
    state.over = false;
    state.overReason = '';
    state.totalDropped = 0;
    state.totalCleared = 0;
    state.shake = 0;
    // A starter pile so the first screen is already playable: flat, three
    // tiles per column, so no column starts close to the ceiling.
    for (let col = 0; col < COLS; col += 1) {
      for (let i = 0; i < 3; i += 1) {
        const row = lowestEmptyRow(col);
        if (row >= 0) state.grid[row][col] = makeTile(drawLetter(), rng() < GOLD_CHANCE);
      }
    }
  }

  /**
   * Advance the world one fixed step. `direction` is unused (kept for the shared
   * shot-driver shape); `demo` rains letters without ending the game, for the
   * title screen's living backdrop. Returns an event bitmask.
   */
  function step(dt, _direction, demo) {
    let events = 0;
    if (state.messageTimer > 0) state.messageTimer -= dt;
    if (state.shake > 0) state.shake -= dt;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
    if (state.hintCooldown > 0) state.hintCooldown -= dt;
    if (state.hintTimer > 0) {
      state.hintTimer -= dt;
      if (state.hintTimer <= 0) state.hintPath = null;
    }
    for (const popup of state.popups) popup.timer -= dt;
    state.popups = state.popups.filter((p) => p.timer > 0);
    if (state.over) return 0;

    // A falling letter drops until it lands on its row (y is in row units).
    if (state.falling) {
      const f = state.falling;
      f.y += (FALL_SPEED / (TILE + GAP)) * dt;
      if (f.y >= f.row) {
        f.y = f.row;
        landFalling();
      }
      return events;
    }

    state.dropTimer -= dt;
    if (state.dropTimer <= 0) {
      state.dropTimer = dropInterval(state.level);
      const col = Math.floor(rng() * COLS);
      if (!spawnLetter(col)) {
        if (demo) {
          // Title backdrop: clear the fullest column and keep raining.
          let fullest = 0;
          let count = -1;
          for (let c = 0; c < COLS; c += 1) {
            let n = 0;
            for (let r = 0; r < ROWS; r += 1) if (state.grid[r][c]) n += 1;
            if (n > count) { count = n; fullest = c; }
          }
          for (let r = 0; r < ROWS; r += 1) state.grid[r][fullest] = null;
          settleColumns();
        } else {
          state.over = true;
          state.overReason = 'THE PILE TOUCHED THE CEILING';
          events |= EVENT_OVER;
        }
      } else {
        events |= EVENT_DROP;
      }
    }
    return events;
  }

  reset();
  return {
    state,
    reset,
    step,
    selectTile,
    submitSelection,
    useHint,
    chainWord,
    findWordPath: () => findWordPath(state.grid, trie),
  };
}
