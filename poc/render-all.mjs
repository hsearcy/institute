import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(new URL(import.meta.url).pathname);
const cli = path.join(__dirname, 'node_modules/@shapeshift-labs/ink-studio/cli/ink-studio.js');
const scenesDir = path.join(__dirname, 'scenes');
const rendersDir = path.join(__dirname, 'renders');
const manifest = require('./manifest.js');

fs.mkdirSync(rendersDir, { recursive: true });

const args = process.argv.slice(2);
const wantSheet = args.includes('--sheet');
const wantTurn = args.includes('--turn');
const filter = args.filter(a => !a.startsWith('--'));

const targets = filter.length
  ? manifest.filter(m => filter.some(f => m.id.includes(f) || m.file.includes(f)))
  : manifest;

if (!targets.length) {
  console.error('No matching scenes found for:', filter);
  process.exit(1);
}

for (const entry of targets) {
  const scenePath = path.join(scenesDir, entry.file);
  if (!fs.existsSync(scenePath)) {
    console.log(`[skip] ${entry.id} — ${scenePath} not found yet`);
    continue;
  }
  const heroOut = path.join(rendersDir, `${entry.id}-hero.png`);
  console.log(`[render] ${entry.id} -> ${path.relative(__dirname, heroOut)}`);
  const renderArgs = [cli, 'render', scenePath, '--t', '0.8', ...(entry.cliFlags || []), '--out', heroOut];
  execFileSync(process.execPath, renderArgs, { stdio: 'inherit', cwd: __dirname });

  if (wantSheet) {
    const sheetOut = path.join(rendersDir, `${entry.id}-sheet.png`);
    console.log(`[sheet]  ${entry.id} -> ${path.relative(__dirname, sheetOut)}`);
    execFileSync(
      process.execPath,
      [cli, 'sheet', scenePath, '--from', '0', '--to', '2.4', '--n', '4', '--w', '320', '--h', '200', '--out', sheetOut],
      { stdio: 'inherit', cwd: __dirname }
    );
  }
  if (wantTurn) {
    const turnOut = path.join(rendersDir, `${entry.id}-turn.png`);
    console.log(`[turn]   ${entry.id} -> ${path.relative(__dirname, turnOut)}`);
    execFileSync(
      process.execPath,
      [cli, 'turn', scenePath, '--n', '4', '--w', '320', '--h', '200', '--out', turnOut],
      { stdio: 'inherit', cwd: __dirname }
    );
  }
}
