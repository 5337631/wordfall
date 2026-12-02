// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and game over.
//
// ?seed=N fixes the rain. ?shot=start|play|peak|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DROP, EVENT_INVALID, EVENT_LEVEL, EVENT_OVER, EVENT_WORD } from './world.js';
import { ACTION_BACK, ACTION_CONFIRM, ACTION_HINT, ACTION_MUTE, ACTION_PAUSE, ACTION_PICK, createInput } from './input.js';
import { createAudio } from './audio.js';
import { BUTTONS, createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas, BUTTONS);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  world.state.best = scene.best;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { row: 7, col: 3 }, 1.5, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Test handle: the live world and screen, so an automated playtest can
  // click real tiles and read the score. It changes nothing about the game.
  window.__wordfall = { world, getScreen: () => screen };

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Spell words to clear the pile before it touches the ceiling.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    world.state.best = best;
    audio.over();
    announce(`Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) {
        audio.unlock();
        startGame();
      }
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & ACTION_CONFIRM) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    // SCREEN_PLAY.
    if (actions & ACTION_HINT) {
      if (world.useHint()) audio.hint();
    }
    if (actions & ACTION_BACK) {
      world.state.selection.pop();
    }
    if (actions & ACTION_PICK) {
      const cursor = input.cursor();
      if (world.selectTile(cursor.row, cursor.col)) audio.pick();
    }
    if (actions & ACTION_CONFIRM) {
      const events = world.submitSelection();
      if (events & EVENT_WORD) audio.word(world.state.messageKind === 'big');
      else if (events & EVENT_INVALID) audio.invalid();
    }
    const cursor = input.cursor();
    if (cursor.moved) input.clearCursorMoved();
  }

  function handleClick() {
    const click = input.takeClick();
    if (!click) return;
    audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      return;
    }
    if (click.button === 'spell') {
      const events = world.submitSelection();
      if (events & EVENT_WORD) audio.word(false);
      else if (events & EVENT_INVALID) audio.invalid();
      return;
    }
    if (click.button === 'hint') {
      if (world.useHint()) audio.hint();
      return;
    }
    if (click.button === 'pause') {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (click.button === 'mute') {
      audio.toggleMute();
      return;
    }
    if (click.tile) {
      const { row, col } = click.tile;
      if (world.selectTile(row, col)) audio.pick();
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, 0, true);
      return;
    }
    const events = world.step(STEP, 0, false);
    if (events & EVENT_DROP) audio.drop();
    if (events & EVENT_LEVEL) audio.level();
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleClick();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const cursor = input.cursor();
    world.state.best = best;
    renderer.draw(world.state, screen, best, cursor, now / 1000, audio.isMuted());
  }

  // Leaving the tab pauses a running game rather than letting letters rain unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
