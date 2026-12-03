// Wordfall hand-in: stage game/ and screenshots/ into the output folder,
// then describe the staged entry with the vendored make.fun dossier writer.
//
//   MAKEFUN_OUTPUT_DIR=/some/dir node main.ts
//
// With the variable unset the entry lands in /output. The run only touches
// the entry directory and the destination: it reads this folder's game/ and
// screenshots/, mirrors them, and writes dossier.json beside them. Nothing
// here reaches the network and nothing is built, so two runs over the same
// entry produce the same bytes.

import { chmodSync, cpSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier } from './vendor/makefun-game.ts';

// Where this file lives, so the entry is found no matter where node is run from.
const entryRoot = dirname(fileURLToPath(import.meta.url));

// The scorer's gate for this bounty: the text budget, the screenshot count
// and size, and the game tree limits buildDossier enforces on the output.
const dossierLimits = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
};

// The destination, from the environment, defaulting to the platform's /output.
const destination = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// A stale tree copied out of the read-only repository is itself read-only
// (directories 0555, files 0444), so it must be made writable before it can
// be removed: unlinking a file needs write permission on its parent
// directory. Symlinks are left alone, since removing one needs no write
// permission on the link itself, only on its parent.
function makeRemovable(path: string): void {
  const stat = lstatSync(path);
  if (stat.isSymbolicLink()) return;
  if (stat.isDirectory()) {
    for (const entry of readdirSync(path)) makeRemovable(join(path, entry));
  }
  chmodSync(path, stat.isDirectory() ? 0o755 : 0o644);
}

// Start from an empty folder so a stale file from an earlier run can never
// survive into this one and make two runs differ. The destination itself is
// never removed, renamed or recreated: in the scorer's sandbox /output is a
// mount point owned by root, and removing it fails with EACCES. It starts
// empty there, so clearing means removing only the entries inside it.
mkdirSync(destination, { recursive: true });
for (const entry of readdirSync(destination)) {
  const path = join(destination, entry);
  makeRemovable(path);
  rmSync(path, { recursive: true, force: true });
}

// Mirror the two handed-in trees. cpSync copies in readdir order, which is
// stable for a fixed tree, and file contents are what the dossier hashes,
// so the result does not depend on run order or timestamps.
for (const tree of ['game', 'screenshots']) {
  cpSync(join(entryRoot, tree), join(destination, tree), { recursive: true });
}

// Describe the staged entry. buildDossier reads the copies just made, so
// dossier.json always matches exactly what is handed in.
const dossierBytes = buildDossier(destination, dossierLimits);
writeFileSync(join(destination, 'dossier.json'), dossierBytes);

console.log(`wordfall staged in ${destination}`);
