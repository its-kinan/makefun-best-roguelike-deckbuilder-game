// Ember Atlas — entry program.
// Copies game/ and screenshots/ into the output directory and writes
// dossier.json with buildDossier from the kit's vendor library.
// Output dir: MAKEFUN_OUTPUT_DIR, else OUTPUT_DIR, else /output;
// empty or whitespace-only values fall through to the next candidate.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));

function pickOutputDir(): string {
  for (const candidate of [process.env.MAKEFUN_OUTPUT_DIR, process.env.OUTPUT_DIR]) {
    if (candidate !== undefined && candidate.trim() !== '') return candidate;
  }
  return '/output';
}

const outputDir = pickOutputDir();
mkdirSync(outputDir, { recursive: true });
cpSync(join(here, 'game'), join(outputDir, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
  console.log(`Ember Atlas: game/, screenshots/ and dossier.json written to ${outputDir}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
