// Emberfall Hollow — the hand-in program (Node 22, standard library
// only). It copies this repository's game/ and screenshots/ into the
// output directory and writes /output/dossier.json with the vendored
// make.fun library, so the judge can read the game.
//
// Grader safety, learned the hard way: the output directory itself is
// a root-owned mount in the grader and this program runs as uid 65534
// (nobody). So this program NEVER removes or changes the mode of the
// output directory itself. It only clears and writes the CONTENTS
// inside it: every file it writes gets mode 0644, every directory it
// creates inside gets mode 0755, and the output directory's own mode
// is left exactly as it was found.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps for a game entry: the dossier text cap, at most
// 4 screenshots of 256 KiB, at most 993 files and 48 MiB under game/,
// and no game path over 1000 bytes. buildDossier enforces them and
// refuses with a DossierError when one is over.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Remove every entry inside `dir`, leaving `dir` itself untouched. */
function clearContents(dir) {
  for (const name of readdirSync(dir)) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

/** Walk a tree and set every file to 0644 and every directory to 0755. */
function normaliseModes(root) {
  const stack = [root];
  while (stack.length > 0) {
    const dir = stack.pop();
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      const st = statSync(path);
      if (st.isDirectory()) {
        chmodSync(path, 0o755);
        stack.push(path);
      } else if (st.isFile()) {
        chmodSync(path, 0o644);
      }
    }
  }
}

function main() {
  // Create the output directory if it is missing; if it already exists
  // (the grader's mount) this is a no-op and its mode is untouched.
  mkdirSync(outDir, { recursive: true });

  // Fresh contents only: clear what a previous run left, then copy.
  clearContents(outDir);
  cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
  }

  let dossier;
  try {
    dossier = buildDossier(outDir, caps);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  normaliseModes(outDir);
  console.log(`main.ts: wrote ${outDir} (game/, screenshots/, dossier.json)`);
}

main();
