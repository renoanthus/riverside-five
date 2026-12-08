// Riverside Five hand-in (Node 22, standard library only).
// Copies the playable game (game/) and its screenshots (screenshots/) into the output directory and
// writes dossier.json, the summary the judge reads, with the vendored make.fun library.
// Locally: MAKEFUN_OUTPUT_DIR=out node main.ts   (the grader uses /output)
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps for this bounty: 3-4 screenshots of at most 256 KiB, game/ within 993 entries and 48 MiB.
const limits: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn(): void {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(root, 'game'), join(outDir, 'game'), { recursive: true });
  const shots = join(root, 'screenshots');
  if (!existsSync(shots)) throw new Error('screenshots/ is missing: take 3 or 4 with ?shot=start|play|goal|end');
  const names = readdirSync(shots).filter((n) => !n.startsWith('.'));
  if (names.length < 3 || names.length > 4) throw new Error(`screenshots/ holds ${names.length} images, the gate wants 3 or 4`);
  cpSync(shots, join(outDir, 'screenshots'), { recursive: true });
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, limits));
  console.log(`riverside five: game/, ${names.length} screenshots and dossier.json written to ${outDir}`);
}

try {
  handIn();
} catch (err) {
  console.error(err instanceof DossierError ? `dossier refused: ${err.message}` : err);
  process.exitCode = 1;
}
