// Lullock's hand-in program (Node 22, standard library only): the game is
// this directory's game/ folder, plain static files a desktop browser loads
// offline (game/index.html and its ES modules, no library and no network
// request). It copies game/ and screenshots/ from beside this file to
// /output and writes /output/dossier.json, the summary the judge reads, with
// the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Fail fast with a plain message when the entry is missing its front door,
// instead of copying a broken game and failing later inside the dossier.
if (!existsSync(join(here, 'game', 'index.html'))) {
  console.error('main.ts: game/index.html is missing — nothing to hand in');
  process.exitCode = 1;
} else if (!existsSync(join(here, 'screenshots')) || readdirSync(join(here, 'screenshots')).filter((n) => !n.startsWith('.')).length === 0) {
  // A game with no screenshots is not an entry the judge can see: say so now.
  console.error('main.ts: screenshots/ holds no image — nothing to hand in');
  process.exitCode = 1;
} else {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

  // The scorer's own caps: only text_max_bytes shapes the bytes; the others
  // refuse an entry the scorer would refuse (more than 4 screenshots or one
  // over 256 KiB; more than 993 files in game/ or 48 MiB of game files, in all,
  // or a path under game/ over 1000 bytes).
  const caps: DossierCaps = {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };

  /** Every local reason buildDossier would refuse this entry, one line each. */
  function localRefusals(): string[] {
    const found: string[] = [];
    const n = (v: number): string => v.toLocaleString('en-US');
    const gameDir = join(out, 'game');
    const shotsDir = join(out, 'screenshots');
    let entries = 0;
    let totalBytes = 0;
    const walk = (dir: string, rel: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        entries += 1;
        if (Buffer.byteLength(path) > 1000) found.push(`dossier cap: game/${path} is a path over 1,000 bytes`);
        const full = join(dir, e.name);
        if (e.isDirectory()) walk(full, path);
        else if (e.isFile()) totalBytes += lstatSync(full).size;
        else found.push(`dossier: game/${path} is not a plain file`);
      }
    };
    if (!existsSync(gameDir)) found.push('dossier: game/ is missing');
    else walk(gameDir, '');
    if (entries > 993) found.push(`dossier cap: game/ has ${n(entries)} files and directories (max 993)`);
    if (totalBytes > 50331648) found.push(`dossier cap: game/ files come to ${n(totalBytes)} bytes (max 50,331,648)`);
    const index = join(gameDir, 'index.html');
    if (!existsSync(index)) found.push('dossier: game/index.html is missing');
    else if (lstatSync(index).size > INDEX_HTML_MAX_BYTES) found.push('dossier cap: game/index.html is over 1 MiB');
    if (!existsSync(shotsDir)) found.push('dossier: screenshots/ is missing');
    else {
      const shots = readdirSync(shotsDir, { withFileTypes: true })
        .filter((e) => e.isFile() && !e.name.startsWith('.'))
        .map((e) => e.name)
        .sort();
      if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
      if (shots.length > Math.min(4, DOSSIER_MAX_IMAGES)) found.push(`dossier cap: screenshots/${shots.length} files (max 4)`);
      for (const name of shots) {
        const full = join(shotsDir, name);
        if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name}: bad name`);
        if (lstatSync(full).size > Math.min(262144, DOSSIER_MAX_BYTES)) found.push(`dossier cap: screenshots/${name} is over 256 KiB`);
      }
    }
    return found;
  }

  try {
    const dossier = buildDossier(out, caps);
    writeFileSync(join(out, 'dossier.json'), dossier);
    console.log(`main.ts: wrote ${join(out, 'dossier.json')} (${dossier.length} bytes)`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    const found = localRefusals();
    if (found.length === 0) console.error(`main.ts: no dossier.json written: ${err.message}`);
    else {
      console.error(`main.ts: no dossier.json written: buildDossier refuses this entry (${found.length} reason${found.length === 1 ? '' : 's'}):`);
      for (const line of found) console.error(`  ${line}`);
      console.error(`(buildDossier stopped at the first it met: ${err.message})`);
    }
    process.exitCode = 1;
  }
}
