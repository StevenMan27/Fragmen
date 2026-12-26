// Commits one finished game plus ONLY its own registry loader line.
// Usage: node scripts/commit-game.mjs <slug> "<Nama game>"
//
// Gate before committing:
//   1. tsc --noEmit: zero errors in this game's folder, the registry and all
//      shared code. Another game folder may still be mid-write with semantic
//      errors, but NOT with syntax errors: a TS1xxx parse error makes tsc skip
//      semantic checks program-wide, so any TS1xxx outside this folder blocks.
//   2. check-slop on the game folder and the registry.
//   3. Production build succeeds.
//   4. Unit tests pass.
// Uncommitted changes outside this game folder are allowed only inside other
// unfinished game folders (untracked or modified under src/games/<other>/).
// If the gate fails the wiring is reverted and nothing is committed.
import { execSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { fromRoot } from './lib/assets.mjs';

const slug = process.argv[2];
const name = process.argv[3] ?? slug;
if (!slug) {
  console.error('pemakaian: node scripts/commit-game.mjs <slug> "<Nama game>"');
  process.exit(1);
}
const root = fromRoot('.');
const dir = fromRoot('src/games', slug);
if (!existsSync(dir)) {
  console.error(`commit-game: folder src/games/${slug} tidak ada`);
  process.exit(1);
}

const run = (cmd) => execSync(cmd, { cwd: root, stdio: 'pipe' }).toString().trim();
const output = (cmd) => {
  try {
    return { ok: true, text: execSync(cmd, { cwd: root, stdio: 'pipe' }).toString() };
  } catch (error) {
    return { ok: false, text: String(error.stdout ?? '') + String(error.stderr ?? '') };
  }
};
const fail = (message) => {
  console.error(`commit-game: ${message}`);
  process.exit(1);
};

// Registry edits are allowed only on this game's own entry line(s), so a
// game-specific metadata fix (for example turning audio on) ships with the game.
const registryDiff = output('git diff --unified=0 -- src/registry/gamesRegistry.ts');
if (registryDiff.ok) {
  const changedLines = registryDiff.text
    .split(/\r?\n/)
    .filter((line) => /^[+-]/.test(line) && !/^(\+\+\+|---)/.test(line));
  const foreign = changedLines.filter((line) => !line.includes(`entry('${slug}'`));
  if (foreign.length > 0) {
    console.error('commit-game: gamesRegistry.ts punya perubahan di luar entri game ini; commit dulu:');
    for (const line of foreign) console.error(`  ${line}`);
    process.exit(1);
  }
}

// Uncommitted paths outside this game's folder: only unfinished game folders are allowed.
const wired = new Set(
  run('git grep -h -o "games/[a-z0-9-]*/index" -- src/registry/gamesRegistry.ts')
    .split(/\r?\n/)
    .map((line) => line.replace(/^games\//, '').replace(/\/index$/, '')),
);
const changed = [
  ...run('git diff --name-only HEAD').split(/\r?\n/),
  ...run('git ls-files --others --exclude-standard').split(/\r?\n/),
]
  .filter(Boolean)
  .map((path) => path.replace(/\\/g, '/'));
const blockers = changed.filter((path) => {
  if (path === 'src/registry/gamesRegistry.ts') return false; // checked above, entry-scoped
  if (path === `src/games/${slug}` || path.startsWith(`src/games/${slug}/`)) return false;
  const match = path.match(/^src\/games\/([a-z0-9-]+)(?:\/|$)/);
  const other = match ? match[1] : null;
  return !other || wired.has(other);
});
if (blockers.length > 0) {
  console.error('commit-game: ada perubahan di luar folder game ini; commit dulu supaya gate menguji isi commit:');
  for (const path of blockers) console.error(`  ${path}`);
  process.exit(1);
}

run(`node scripts/wire-game.mjs ${slug}`);
const steps = [
  ['slop game', `node scripts/check-slop.mjs src/games/${slug}`],
  ['slop registry', 'node scripts/check-slop.mjs src/registry'],
  ['classes game', `node scripts/check-classes.mjs src/games/${slug}`],
  ['build', 'npm run build'],
  ['unit', 'npx vitest run'],
];
let failure = null;
for (const [label, cmd] of steps) {
  const result = output(cmd);
  if (!result.ok) {
    failure = `${label}:\n${result.text.trim()}`;
    break;
  }
  console.log(`gate ${label}: lulus`);
}

if (!failure) {
  const tsc = output('npx tsc --noEmit');
  if (!tsc.ok) {
    const lines = tsc.text.split(/\r?\n/).filter((line) => /error TS\d+/.test(line));
    const bad = [];
    for (const line of lines) {
      const at = line.indexOf('error TS');
      const code = line.slice(at + 'error TS'.length, at + 'error TS'.length + 4);
      const file = line.slice(0, line.indexOf('(')).replace(/\\/g, '/');
      const isSyntax = code.startsWith('1');
      const inThisGame = file.startsWith(`src/games/${slug}/`);
      const inRegistry = file.startsWith('src/registry/');
      const inOtherGame = /^src\/games\/[a-z0-9-]+\//.test(file);
      if (inThisGame || inRegistry || !inOtherGame || isSyntax) bad.push(line);
    }
    if (bad.length > 0) failure = `typecheck:\n${bad.slice(0, 20).join('\n')}`;
    else console.log(`gate typecheck: lulus (${lines.length} error semantik di folder game lain yang belum selesai)`);
  } else {
    console.log('gate typecheck: lulus');
  }
}

if (failure) {
  console.error('commit-game: gate gagal, membatalkan wiring');
  run('git checkout -- src/registry/gamesRegistry.ts');
  console.error(failure.slice(0, 2400));
  process.exit(1);
}

run(`git add -- src/games/${slug} src/registry/gamesRegistry.ts`);
const msg = `feat(${slug}): rewrite ${name} v2`;
run(`git -c user.name=StevenMan27 -c user.email=stevenman27@users.noreply.github.com commit -q -m "${msg}"`);
const pushed = output('git push -q origin HEAD');
if (!pushed.ok) console.error('commit-game: push gagal, cek HEAD vs origin');
const head = run('git rev-parse HEAD');
const origin = run('git rev-parse origin/phase-0-foundation');
console.log(`${msg} -> ${head.slice(0, 7)} ${head === origin ? 'sinkron' : 'BELUM SINKRON'}`);
if (head !== origin) process.exit(1);
