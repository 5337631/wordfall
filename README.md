# Wordfall

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/5337631/wordfall/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/5337631/wordfall/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

Letters rain from the sky into a pile. Link adjacent tiles into real words to
clear the pile before it touches the red ceiling line. Long words pay a bonus,
quick words in a row build a combo, gold tiles pay double — and every few
seconds the rain drops the exact letter an adjacent pair on the board is
waiting for.

The twist: Boggle's chain-spelling meets Tetris gravity. Spelling is your
shovel — the sky keeps digging against you.

An original word game: procedural canvas art, synthesized WebAudio sound, a
hand-written word list, no libraries, no network requests, no downloaded assets.

## How to play

- **Click tiles** — build a word; each next tile must touch the last one
- **Enter / SPELL button** — clear the word (3+ letters, real words only)
- **Arrow keys + Space** — move the cursor, pick a tile
- **Backspace** — undo the last tile · **H** — hint (finds a word for you)
- **P / Esc** — pause · **M** — mute

The rain never stops. Every 6 words is a new level and the rain falls faster.
If a falling letter has nowhere to land, the pile has touched the ceiling and
the game is over.

## How to run it

Serve `game/` with any static server and open `index.html`:

```sh
node serve.ts
# then open http://localhost:8080
```

Or: `python3 -m http.server --directory game 8080`.

## Files

- `game/index.html` — the page; `game/src/` — one module per job
  (`config`, `random`, `words`, `world`, `input`, `audio`, `render`, `shots`, `main`)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored make.fun
  library (`vendor/makefun-game.ts`)
- `screenshots/` — four staged renders of the game's own code
  (`?shot=start|play|peak|end`, seed 11)

---

<sub>Entered on [make.fun](https://make.fun/?ref=jp8xc64w&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
