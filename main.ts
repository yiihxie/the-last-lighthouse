// Entrypoint for The Last Lighthouse (Node 22, standard library only).
// Copies game/ and screenshots/ into MAKEFUN_OUTPUT_DIR (or /output)
// and generates dossier.json via the vendored makefun-game library.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryAssets(sourceRoot: string, destinationRoot: string): void {
  mkdirSync(destinationRoot, { recursive: true });
  const gameSource = join(sourceRoot, 'game');
  const shotsSource = join(sourceRoot, 'screenshots');

  if (existsSync(gameSource)) {
    cpSync(gameSource, join(destinationRoot, 'game'), { recursive: true, force: true });
  }
  mkdirSync(join(destinationRoot, 'screenshots'), { recursive: true });
  if (existsSync(shotsSource)) {
    cpSync(shotsSource, join(destinationRoot, 'screenshots'), { recursive: true, force: true });
  }
}

function main(): void {
  copyEntryAssets(repoRoot, outputDir);
  try {
    const dossierPayload = buildDossier(outputDir, caps);
    writeFileSync(join(outputDir, 'dossier.json'), dossierPayload);
  } catch (error) {
    if (error instanceof DossierError) {
      console.error(`The Last Lighthouse dossier check failed: ${error.message}`);
      process.exitCode = 1;
      return;
    }
    throw error;
  }
}

main();
