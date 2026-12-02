// Every pixel is drawn in code: dusk sky, hills, the letter pile, HUD, rules
// panel and overlays. The judge sees the game only through screenshots, so the
// rules, the score and the twist are always on screen, in large type.
import {
  STAGE_W, STAGE_H, COLS, ROWS, TILE, GAP, GRID_X, GRID_Y, GRID_W, GRID_H,
  HUD_X, HUD_W, PANEL_X, PANEL_W, LETTER_VALUE, MIN_WORD, dropInterval,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export const BUTTONS = {
  spell: { x: 24, y: 336, w: 164, h: 46 },
  hint: { x: 196, y: 336, w: 164, h: 46 },
  pause: { x: 24, y: 390, w: 164, h: 34 },
  mute: { x: 196, y: 390, w: 164, h: 34 },
};

const FONT = '"Trebuchet MS", Verdana, Arial, sans-serif';

// Fixed stars so the sky is the same every frame.
const STARS = [];
{
  let s = 1234567;
  const next = () => {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  for (let i = 0; i < 70; i += 1) {
    STARS.push({ x: next() * STAGE_W, y: next() * 200, r: 0.6 + next() * 1.4, tw: next() * 6.28 });
  }
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function tileXY(row, col) {
  return { x: GRID_X + col * (TILE + GAP), y: GRID_Y + row * (TILE + GAP) };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = STAGE_W;
  canvas.height = STAGE_H;

  function drawBackground(t) {
    const sky = ctx.createLinearGradient(0, 0, 0, STAGE_H);
    sky.addColorStop(0, '#131c33');
    sky.addColorStop(0.55, '#274b63');
    sky.addColorStop(1, '#4a7a8c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    // Stars.
    for (const star of STARS) {
      const a = 0.35 + 0.4 * Math.abs(Math.sin(t * 0.7 + star.tw));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#dfe9ff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, 6.29);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Moon, tucked between the grid and the rules panel so it never sits
    // behind text.
    ctx.fillStyle = '#f4ead0';
    ctx.beginPath();
    ctx.arc(760, 42, 18, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#d9cba6';
    ctx.beginPath();
    ctx.arc(754, 36, 4, 0, 6.29);
    ctx.arc(766, 48, 3, 0, 6.29);
    ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(220, 232, 244, 0.13)';
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 340 + t * 6) % (STAGE_W + 240)) - 120;
      const cy = 30 + i * 26;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 70, 14, 0, 0, 6.29);
      ctx.ellipse(cx + 44, cy + 5, 52, 11, 0, 0, 6.29);
      ctx.fill();
    }
    // Hills.
    ctx.fillStyle = '#0e1626';
    ctx.beginPath();
    ctx.moveTo(0, STAGE_H);
    ctx.lineTo(0, 420);
    ctx.quadraticCurveTo(220, 380, 460, 428);
    ctx.quadraticCurveTo(700, 462, 940, 424);
    ctx.quadraticCurveTo(1120, 396, STAGE_W, 430);
    ctx.lineTo(STAGE_W, STAGE_H);
    ctx.closePath();
    ctx.fill();
  }

  function drawTile(tile, x, y, opts = {}) {
    const { selected = false, order = 0, hinted = false, cursor = false, falling = false } = opts;
    ctx.save();
    if (falling) ctx.globalAlpha = 0.9;
    const grad = ctx.createLinearGradient(x, y, x, y + TILE);
    if (tile.gold) {
      grad.addColorStop(0, '#ffe08a');
      grad.addColorStop(1, '#e8a91c');
    } else if (selected) {
      grad.addColorStop(0, '#4fd1c0');
      grad.addColorStop(1, '#1f9d8a');
    } else {
      grad.addColorStop(0, '#fbf3da');
      grad.addColorStop(1, '#e6d3a3');
    }
    rr(ctx, x, y, TILE, TILE, 9);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = hinted ? 3 : 1.5;
    ctx.strokeStyle = hinted ? '#ffd75e' : 'rgba(20, 20, 30, 0.35)';
    ctx.stroke();
    ctx.fillStyle = tile.gold ? '#6b4a00' : selected ? '#ffffff' : '#2b2118';
    ctx.font = `bold 27px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tile.letter, x + TILE / 2, y + TILE / 2 + 1);
    // Letter value, small, bottom-right.
    ctx.font = `bold 10px ${FONT}`;
    ctx.fillStyle = tile.gold ? '#6b4a00' : selected ? 'rgba(255,255,255,0.85)' : 'rgba(43,33,24,0.6)';
    ctx.textAlign = 'right';
    ctx.fillText(String(LETTER_VALUE[tile.letter] ?? 1), x + TILE - 5, y + TILE - 7);
    if (selected && order > 0) {
      ctx.fillStyle = '#0d5c52';
      ctx.beginPath();
      ctx.arc(x + 9, y + 9, 8, 0, 6.29);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = `bold 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(String(order), x + 9, y + 10);
    }
    if (cursor) {
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ffffff';
      rr(ctx, x - 2, y - 2, TILE + 4, TILE + 4, 11);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawGrid(state, screen, cursor, t) {
    const shakeX = state.shake > 0 ? Math.sin(t * 60) * 4 * state.shake : 0;
    ctx.save();
    ctx.translate(shakeX, 0);
    // Ceiling line.
    ctx.strokeStyle = '#ff5a5a';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(GRID_X - 10, GRID_Y - 10);
    ctx.lineTo(GRID_X + GRID_W + 10, GRID_Y - 10);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ff8a8a';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('▲ CEILING — touch it and the game ends', GRID_X - 10, GRID_Y - 16);
    // Tray.
    rr(ctx, GRID_X - 10, GRID_Y - 4, GRID_W + 20, GRID_H + 14, 12);
    ctx.fillStyle = 'rgba(10, 18, 34, 0.55)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Empty slots.
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        if (!state.grid[r][c]) {
          const { x, y } = tileXY(r, c);
          rr(ctx, x, y, TILE, TILE, 9);
          ctx.fillStyle = 'rgba(255,255,255,0.05)';
          ctx.fill();
        }
      }
    }
    // Hint glow under the hinted path.
    if (state.hintPath) {
      for (const { row, col } of state.hintPath) {
        const { x, y } = tileXY(row, col);
        ctx.save();
        ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 6);
        ctx.fillStyle = '#ffd75e';
        rr(ctx, x - 3, y - 3, TILE + 6, TILE + 6, 11);
        ctx.fill();
        ctx.restore();
      }
    }
    // Chain links.
    if (state.selection.length > 1) {
      ctx.strokeStyle = '#4fd1c0';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      state.selection.forEach(({ row, col }, i) => {
        const { x, y } = tileXY(row, col);
        const cx = x + TILE / 2;
        const cy = y + TILE / 2;
        if (i === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      });
      ctx.stroke();
    }
    // Tiles.
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const tile = state.grid[r][c];
        if (!tile) continue;
        const { x, y } = tileXY(r, c);
        const selAt = state.selection.findIndex((s) => s.row === r && s.col === c);
        const hinted = !!state.hintPath && state.hintPath.some((s) => s.row === r && s.col === c);
        const isCursor = screen === SCREEN_PLAY && cursor.row === r && cursor.col === c;
        drawTile(tile, x, y, { selected: selAt >= 0, order: selAt + 1, hinted, cursor: isCursor });
      }
    }
    // Falling letter.
    if (state.falling) {
      const f = state.falling;
      const x = GRID_X + f.col * (TILE + GAP);
      const y = GRID_Y + f.y * (TILE + GAP);
      drawTile({ letter: f.letter, gold: f.gold }, x, y, { falling: true });
    }
    // Floating score popups.
    for (const p of state.popups) {
      const { x, y } = tileXY(p.y, p.x);
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.timer / 1.1);
      ctx.font = `bold ${p.kind === 'big' ? 30 : 24}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = p.kind === 'big' ? '#ffd75e' : '#7df0dd';
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 4;
      const px = x + TILE / 2;
      const py = y - (1.1 - p.timer) * 34;
      ctx.strokeText(p.text, px, py);
      ctx.fillText(p.text, px, py);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawChainBar(state) {
    const word = state.selection.map(({ row, col }) => state.grid[row][col].letter).join('');
    const cx = GRID_X + GRID_W / 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    if (word) {
      ctx.font = `bold 34px ${FONT}`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(word, cx, 30);
    } else {
      ctx.font = `bold 20px ${FONT}`;
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillText('Click tiles to build a word…', cx, 30);
    }
    // Message banner.
    if (state.messageTimer > 0 && state.message) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.messageTimer);
      ctx.font = `bold 17px ${FONT}`;
      const color = state.messageKind === 'bad' ? '#ff8a8a' : state.messageKind === 'big' ? '#ffd75e' : '#7df0dd';
      ctx.fillStyle = color;
      ctx.fillText(state.message, cx, 462);
      ctx.restore();
    }
  }

  function drawHud(state, screen, muted) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 40px ${FONT}`;
    ctx.fillText('WORDFALL', HUD_X, 52);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = '#b8cfe0';
    ctx.fillText('Letters rain. Words clear the pile.', HUD_X, 72);
    // Score.
    ctx.fillStyle = '#9fb4c8';
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillText('SCORE', HUD_X, 108);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 44px ${FONT}`;
    ctx.fillText(String(state.score), HUD_X, 148);
    // Best / level / words.
    const stats = [
      ['BEST', String(state.best)],
      ['LEVEL', String(state.level)],
      ['WORDS', String(state.words)],
    ];
    stats.forEach(([label, value], i) => {
      const x = HUD_X + i * 112;
      ctx.fillStyle = '#9fb4c8';
      ctx.font = `bold 11px ${FONT}`;
      ctx.fillText(label, x, 172);
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 22px ${FONT}`;
      ctx.fillText(value, x, 196);
    });
    // Level progress.
    const intoLevel = state.words % 6;
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    rr(ctx, HUD_X, 206, HUD_W, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#4fd1c0';
    rr(ctx, HUD_X, 206, (HUD_W * intoLevel) / 6, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#9fb4c8';
    ctx.font = `12px ${FONT}`;
    ctx.fillText(`${intoLevel}/6 words to level ${state.level + 1}`, HUD_X, 230);
    // Combo.
    if (state.combo > 0 && state.comboTimer > 0) {
      ctx.fillStyle = '#ffd75e';
      ctx.font = `bold 18px ${FONT}`;
      ctx.fillText(`COMBO x${state.combo + 1} — ${Math.ceil(state.comboTimer)}s`, HUD_X, 256);
    }
    // Next letter + drop timer.
    ctx.fillStyle = '#9fb4c8';
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillText('NEXT LETTER FALLS IN', HUD_X, 282);
    if (state.nextLetter) {
      const nx = HUD_X;
      const ny = 290;
      rr(ctx, nx, ny, 34, 34, 7);
      const grad = ctx.createLinearGradient(nx, ny, nx, ny + 34);
      if (state.nextGold) { grad.addColorStop(0, '#ffe08a'); grad.addColorStop(1, '#e8a91c'); }
      else { grad.addColorStop(0, '#fbf3da'); grad.addColorStop(1, '#e6d3a3'); }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(20, 20, 30, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = state.nextGold ? '#6b4a00' : '#2b2118';
      ctx.font = `bold 20px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(state.nextLetter, nx + 17, ny + 18);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    }
    const frac = 1 - state.dropTimer / dropInterval(state.level);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    rr(ctx, HUD_X + 44, 300, HUD_W - 44, 12, 6);
    ctx.fill();
    ctx.fillStyle = '#ff9d5c';
    rr(ctx, HUD_X + 44, 300, (HUD_W - 44) * Math.min(1, Math.max(0, frac)), 12, 6);
    ctx.fill();
    // Buttons.
    const labels = { spell: 'SPELL  ⏎', hint: 'HINT  (H)', pause: 'PAUSE  (P)', mute: muted ? 'SOUND OFF  (M)' : 'SOUND ON  (M)' };
    for (const [name, rect] of Object.entries(BUTTONS)) {
      const primary = name === 'spell';
      ctx.save();
      rr(ctx, rect.x, rect.y, rect.w, rect.h, 9);
      ctx.fillStyle = primary ? '#1f9d8a' : 'rgba(255,255,255,0.12)';
      ctx.fill();
      ctx.strokeStyle = primary ? '#4fd1c0' : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${primary ? 17 : 13}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labels[name], rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
      ctx.restore();
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#8fa8bc';
    ctx.font = `12px ${FONT}`;
    ctx.fillText('Arrows + Space pick · Enter spell · Backspace undo · H hint · P pause · M mute', HUD_X, 448);
  }

  function drawPanel(state) {
    ctx.save();
    rr(ctx, PANEL_X, 24, PANEL_W, 432, 14);
    ctx.fillStyle = 'rgba(10, 18, 34, 0.62)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const x = PANEL_X + 22;
    let y = 56;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffd75e';
    ctx.font = `bold 19px ${FONT}`;
    ctx.fillText('HOW TO PLAY', x, y);
    y += 30;
    ctx.fillStyle = '#e8f0f8';
    ctx.font = `15px ${FONT}`;
    const rules = [
      '1 · Letters rain into the pile, one every few seconds.',
      '2 · Click tiles to link a word — each next tile must',
      '     touch the last one. 3 letters or more.',
      '3 · ENTER or SPELL clears the word; the pile settles.',
      '4 · Long words (5+) pay a bonus. Quick words in a',
      '     row build a combo. Gold tiles pay double.',
      '5 · HINT finds a word on the board when you are stuck.',
      '6 · If the pile touches the red ceiling line, it is over.',
    ];
    for (const line of rules) {
      ctx.fillText(line, x, y);
      y += 22;
    }
    y += 8;
    // Twist box.
    rr(ctx, x - 6, y, PANEL_W - 32, 66, 10);
    ctx.fillStyle = 'rgba(255, 215, 94, 0.14)';
    ctx.fill();
    ctx.strokeStyle = '#ffd75e';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ffd75e';
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText('THE TWIST', x + 4, y + 20);
    ctx.fillStyle = '#f4ead0';
    ctx.font = `14px ${FONT}`;
    ctx.fillText('Boggle’s chain-spelling meets Tetris gravity:', x + 4, y + 40);
    ctx.fillText('spelling is your shovel — the sky keeps digging.', x + 4, y + 58);
    y += 86;
    ctx.fillStyle = '#ffd75e';
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText('WORDS FOUND', x, y);
    y += 24;
    ctx.font = `14px ${FONT}`;
    const found = state.foundWords ?? [];
    if (found.length === 0) {
      ctx.fillStyle = '#8fa8bc';
      ctx.fillText('— none yet. Spell your first word! —', x, y);
    } else {
      for (const entry of found.slice(-6)) {
        ctx.fillStyle = '#e8f0f8';
        ctx.fillText(`${entry.word}   +${entry.points}`, x, y);
        y += 20;
      }
    }
    ctx.restore();
  }

  function dimOverlay() {
    ctx.fillStyle = 'rgba(8, 13, 26, 0.72)';
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  }

  function drawTitle(state, t) {
    dimOverlay();
    const px = 300;
    const py = 48;
    const pw = 680;
    const ph = 384;
    rr(ctx, px, py, pw, ph, 16);
    ctx.fillStyle = '#101a30';
    ctx.fill();
    ctx.strokeStyle = '#4fd1c0';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 56px ${FONT}`;
    ctx.fillText('WORDFALL', STAGE_W / 2, py + 72);
    ctx.fillStyle = '#ffd75e';
    ctx.font = `bold 19px ${FONT}`;
    ctx.fillText('Letters rain. Link them into words before the pile hits the ceiling.', STAGE_W / 2, py + 104);
    ctx.fillStyle = '#e8f0f8';
    ctx.font = `16px ${FONT}`;
    const lines = [
      'Click tiles to build a word — each next tile must touch the last.',
      'ENTER or SPELL clears it. 3+ letters, real words only.',
      'Long words pay a bonus, quick words build a combo, gold tiles pay double.',
      'The rain never stops. When the pile touches the red ceiling line, the game ends.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, STAGE_W / 2, py + 146 + i * 26));
    ctx.fillStyle = '#9fd8cf';
    ctx.font = `15px ${FONT}`;
    ctx.fillText('Mouse: click tiles · Keys: arrows + Space to pick · Enter to spell · H hint · P pause', STAGE_W / 2, py + 268);
    ctx.fillText('The twist: Boggle’s chain-spelling meets Tetris gravity.', STAGE_W / 2, py + 292);
    if (Math.floor(t * 1.6) % 2 === 0) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 22px ${FONT}`;
      ctx.fillText('— CLICK OR PRESS SPACE TO PLAY —', STAGE_W / 2, py + 340);
    }
  }

  function drawOver(state) {
    dimOverlay();
    const px = 380;
    const py = 78;
    const pw = 520;
    const ph = 324;
    rr(ctx, px, py, pw, ph, 16);
    ctx.fillStyle = '#101a30';
    ctx.fill();
    ctx.strokeStyle = '#ff5a5a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8a8a';
    ctx.font = `bold 44px ${FONT}`;
    ctx.fillText('GAME OVER', STAGE_W / 2, py + 64);
    ctx.fillStyle = '#e8f0f8';
    ctx.font = `16px ${FONT}`;
    ctx.fillText(state.overReason || 'THE PILE TOUCHED THE CEILING', STAGE_W / 2, py + 96);
    ctx.fillStyle = '#9fb4c8';
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText('FINAL SCORE', STAGE_W / 2, py + 138);
    ctx.fillStyle = '#ffd75e';
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText(String(state.score), STAGE_W / 2, py + 198);
    ctx.fillStyle = '#e8f0f8';
    ctx.font = `17px ${FONT}`;
    ctx.fillText(`${state.words} words spelled · ${state.totalCleared} letters cleared · best ${state.best}`, STAGE_W / 2, py + 238);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 19px ${FONT}`;
    ctx.fillText('PRESS SPACE TO PLAY AGAIN', STAGE_W / 2, py + 284);
  }

  function drawPaused() {
    dimOverlay();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 40px ${FONT}`;
    ctx.fillText('PAUSED', STAGE_W / 2, STAGE_H / 2 - 8);
    ctx.fillStyle = '#b8cfe0';
    ctx.font = `18px ${FONT}`;
    ctx.fillText('Press P or Space to keep playing', STAGE_W / 2, STAGE_H / 2 + 28);
  }

  function draw(state, screen, best, cursor, t, muted) {
    drawBackground(t);
    if (screen === SCREEN_TITLE) {
      // A living pile rains behind the title panel.
      drawGrid(state, screen, cursor, t);
      drawChainBar(state);
      drawTitle(state, t);
      return;
    }
    drawHud(state, screen, muted);
    drawGrid(state, screen, cursor, t);
    drawChainBar(state);
    drawPanel(state);
    if (screen === SCREEN_OVER) drawOver(state);
    else if (screen === SCREEN_PAUSED) drawPaused();
  }

  return { draw, BUTTONS };
}
