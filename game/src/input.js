// Mouse + keyboard: click tiles to build a chain, Enter to spell it, H for a hint.
// Buttons are drawn on the canvas; input maps clicks to them by rectangle.
import { GRID_X, GRID_Y, TILE, GAP, COLS, ROWS } from './config.js';

export const ACTION_CONFIRM = 1; // start / restart / spell (Enter)
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_HINT = 8;
export const ACTION_BACK = 16;
export const ACTION_PICK = 32; // pick the tile under the keyboard cursor (Space)

export function createInput(canvas, buttons) {
  let actions = 0;
  let click = null; // {x, y} in canvas pixels, consumed by main
  let cursor = { row: ROWS - 1, col: 3 };
  let cursorMoved = false;

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    click = toCanvas(event);
    event.preventDefault();
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key;
    if (key === 'Enter') { actions |= ACTION_CONFIRM; event.preventDefault(); }
    else if (key === ' ') { actions |= ACTION_PICK; event.preventDefault(); }
    else if (key === 'p' || key === 'P' || key === 'Escape') actions |= ACTION_PAUSE;
    else if (key === 'm' || key === 'M') actions |= ACTION_MUTE;
    else if (key === 'h' || key === 'H') actions |= ACTION_HINT;
    else if (key === 'Backspace') { actions |= ACTION_BACK; event.preventDefault(); }
    else if (key === 'ArrowLeft') { cursor.col = Math.max(0, cursor.col - 1); cursorMoved = true; event.preventDefault(); }
    else if (key === 'ArrowRight') { cursor.col = Math.min(COLS - 1, cursor.col + 1); cursorMoved = true; event.preventDefault(); }
    else if (key === 'ArrowUp') { cursor.row = Math.max(0, cursor.row - 1); cursorMoved = true; event.preventDefault(); }
    else if (key === 'ArrowDown') { cursor.row = Math.min(ROWS - 1, cursor.row + 1); cursorMoved = true; event.preventDefault(); }
  });

  function tileAt(x, y) {
    const col = Math.floor((x - GRID_X) / (TILE + GAP));
    const row = Math.floor((y - GRID_Y) / (TILE + GAP));
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
    const withinX = x - GRID_X - col * (TILE + GAP);
    const withinY = y - GRID_Y - row * (TILE + GAP);
    if (withinX > TILE || withinY > TILE) return null;
    return { row, col };
  }

  function buttonAt(x, y) {
    for (const [name, rect] of Object.entries(buttons)) {
      if (x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h) return name;
    }
    return null;
  }

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A click since the last call, as {tile, button} (either may be null). */
    takeClick() {
      if (!click) return null;
      const point = click;
      click = null;
      return { tile: tileAt(point.x, point.y), button: buttonAt(point.x, point.y) };
    },
    cursor() {
      return { ...cursor, moved: cursorMoved };
    },
    clearCursorMoved() {
      cursorMoved = false;
    },
  };
}
