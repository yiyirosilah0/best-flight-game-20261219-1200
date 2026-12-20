// Arus Langit hand-in, written for the make.fun flight bounty.
// Copies the playable game and its screenshots into the output
// folder, then builds dossier.json with the vendored kit library.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const here = new URL('.', import.meta.url).pathname;
const destination = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(destination, { recursive: true });

for (const part of ['game', 'screenshots']) {
  const from = join(here, part);
  const to = join(destination, part);
  if (!existsSync(from)) throw new Error(`missing ${part}/ beside main.ts`);
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
  console.log(`copied ${part}/ -> ${to}`);
}

const dossier = buildDossier(destination, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});

const dossierPath = join(destination, 'dossier.json');
writeFileSync(dossierPath, dossier);
console.log(`dossier.json: ${dossier.length} bytes at ${dossierPath}`);
console.log('Arus Langit ready for judging.');
