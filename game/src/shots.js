// The screenshot scenes behind ?shot=start|play|peak|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (find a word on the board, pick its tiles, spell it), so the frame is
// what a short game really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_OVER, EVENT_WORD } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 45;
const PEAK_SECONDS = 120;
const PEAK_IDLE_SECONDS = 12;
const END_PLAY_SECONDS = 60;
const END_LIMIT_SECONDS = 900;
const SAMPLE = STEP;
/** How often, in seconds, the autopilot tries to spell a word. */
const PILOT_EVERY = 0.35;

/**
 * One autopilot beat: if a word is on the board, pick its tiles in order and
 * spell it. Returns the events from the submit.
 */
function pilotBeat(world) {
  const path = world.findWordPath();
  if (!path) return 0;
  for (const { row, col } of path) world.selectTile(row, col);
  return world.submitSelection();
}

/** Step the world for `seconds` of game time, spelling when `spell` is true. */
function runFor(world, seconds, spell) {
  let sincePilot = 0;
  for (let index = 0; index < seconds / SAMPLE; index += 1) {
    const events = world.step(SAMPLE, 0, false);
    if (events & EVENT_OVER) return true;
    if (!spell) continue;
    sincePilot += SAMPLE;
    if (sincePilot >= PILOT_EVERY) {
      sincePilot = 0;
      pilotBeat(world);
      if (world.state.over) return true;
    }
  }
  return world.state.over;
}

/**
 * Set `world` to the named scene (start, play, peak or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'peak' && name !== 'end') {
    // Title: let the rain fall for a few seconds behind the rules panel.
    for (let index = 0; index < START_SECONDS / SAMPLE; index += 1) {
      world.step(SAMPLE, 0, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    // A real game that was played well and then lost: spell for a minute,
    // then stop spelling and let the rain win.
    runFor(world, END_PLAY_SECONDS, true);
    runFor(world, END_LIMIT_SECONDS, false);
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  runFor(world, name === 'peak' ? PEAK_SECONDS : PLAY_SECONDS, true);
  if (name === 'peak') {
    // Then hesitate: let the rain fall unanswered for a while, so the pile
    // climbs toward the ceiling and the frame shows real pressure — but stop
    // before any column gets tall enough to end the game.
    for (let s = 0; s < PEAK_IDLE_SECONDS && !world.state.over; s += 1) {
      runFor(world, 1, false);
      let tallest = 0;
      for (let c = 0; c < 7; c += 1) {
        let n = 0;
        for (let r = 0; r < 8; r += 1) if (world.state.grid[r][c]) n += 1;
        tallest = Math.max(tallest, n);
      }
      if (tallest >= 7) break;
    }
    // Leave a long word half-picked on the board, so the frame shows a chain
    // in progress at a high level with the pile near the ceiling. If no word
    // is on the board yet, let the rain fall until one appears.
    let path = null;
    for (let tries = 0; tries < 40 && !path && !world.state.over; tries += 1) {
      path = world.findWordPath();
      if (path && path.length < 4) path = null;
      if (!path) runFor(world, 1, false);
    }
    if (path) {
      for (let i = 0; i < path.length - 1; i += 1) {
        world.selectTile(path[i].row, path[i].col);
      }
    }
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
