// Guards against the "campur / dark-patterns-museum" bug class: a CSS class used
// in a game's TSX that has no matching rule in that game's CSS (so buttons render
// as bare text, slots collapse, etc).
//
// Rule: for each src/games/<slug>/ folder, every className token that looks like a
// game-local class (starts with the game's prefix, e.g. "mg-" or "campur-") must be
// matched by a `.token` selector (or `.token-...`, `[class*="..."]`, etc) in the
// folder's CSS. Global classes (btn, card, sr-only, ...) and Tailwind-free helpers
// are ignored. Dynamic tokens built as `${prefix}-${name}` are checked at the
// template-literal level by the prefixes they can produce: any fully static token
// is checked; template tokens are reduced to their static prefix and must have at
// least one selector starting with that prefix.
//
// Usage: node scripts/check-classes.mjs [targetDir]
import { readdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const target = path.resolve(root, process.argv[2] ?? 'src/games');

async function collect(dir, exts) {
  const out = [];
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await collect(full, exts)));
    else if (exts.some((ext) => entry.name.endsWith(ext))) out.push(full);
  }
  return out;
}

// Pull every className string literal / template from a TSX file.
function classNameSources(text) {
  const sources = [];
  for (const match of text.matchAll(/className=(?:"([^"]*)"|\{'([^']*)'\}|\{`([^`]*)`\})/g)) {
    sources.push({ raw: match[1] ?? match[2] ?? match[3] ?? '', dynamic: match[3] !== undefined && match[3].includes('${') });
  }
  // Also handle clsx-like arrays joined: className={[...].join(' ')} etc: catch quoted class tokens
  // inside any className={...} expression with simple literals.
  for (const match of text.matchAll(/className=\{([^}]*)\}/g)) {
    const expr = match[1];
    if (expr.includes('`')) continue;
    for (const lit of expr.matchAll(/'([a-z][a-z0-9-]*)'/g)) sources.push({ raw: lit[1], dynamic: false });
    for (const lit of expr.matchAll(/"([a-z][a-z0-9-]*)"/g)) sources.push({ raw: lit[1], dynamic: false });
  }
  return sources;
}

// Selectors defined in a CSS text: `.foo`, `[class*="foo"]`, `[class^="foo"]`.
function definedTokens(css) {
  const set = new Set();
  for (const match of css.matchAll(/\.(-?[a-zA-Z_][a-zA-Z0-9_-]*)/g)) set.add(match[1]);
  // attribute selectors: class*="campur-item"
  for (const match of css.matchAll(/\[class[*^$|~]?=["']([^"']+)["']\]/g)) set.add(match[1]);
  return set;
}

// A game folder passed directly is checked as a single unit; a parent dir (src/games)
// is expanded to each game subfolder.
const directFiles = existsSync(target) ? await readdir(target, { withFileTypes: true }) : [];
const isGameFolder = directFiles.some((d) => d.isFile() && d.name.endsWith('.tsx'));
const gameDirs = isGameFolder
  ? [target]
  : directFiles.filter((d) => d.isDirectory()).map((d) => path.join(target, d.name));
const problems = [];
let checked = 0;

for (const dir of gameDirs) {
  const slug = path.basename(dir);
  const tsxFiles = await collect(dir, ['.tsx', '.ts']);
  const cssFiles = await collect(dir, ['.css']);
  if (tsxFiles.length === 0) continue;

  const css = (await Promise.all(cssFiles.map((f) => readFile(f, 'utf8')))).join('\n');
  const defined = definedTokens(css);

  // Infer the game-local prefix: the most common leading token before the first hyphen.
  const tokens = new Map(); // token -> dynamic flag
  const prefixes = new Map();
  for (const file of tsxFiles) {
    const text = await readFile(file, 'utf8');
    for (const { raw, dynamic } of classNameSources(text)) {
      if (dynamic) {
        // static prefix up to ${...}
        const head = raw.split('${')[0].trim();
        const lastSpace = head.lastIndexOf(' ');
        const frag = lastSpace >= 0 ? head.slice(lastSpace + 1) : head;
        if (frag.includes('-')) prefixes.set(frag, true);
        continue;
      }
      for (const tok of raw.split(/\s+/)) {
        if (!tok) continue;
        // only classes with a hyphen are considered game-local candidates
        if (!/^[a-z][a-z0-9]*-[a-z0-9-]+$/.test(tok)) continue;
        if (!tokens.has(tok)) tokens.set(tok, false);
        const pre = tok.slice(0, tok.indexOf('-') + 1);
        prefixes.set(pre, true);
      }
    }
  }

  // Candidate game-local prefixes: those that appear in CSS at least once, or the
  // longest prefix shared by most tokens (slug-derived).
  const known = [...prefixes.keys()].filter((p) => [...defined].some((d) => d.startsWith(p)));
  const slugHead = slug.split('-')[0];
  for (const p of prefixes.keys()) {
    if (p.startsWith(slugHead) || p.startsWith(slugHead.slice(0, 3))) known.push(p);
  }
  const localPrefixes = [...new Set(known)].filter((p) => p.length >= 3);

  for (const [tok, isDynamic] of tokens) {
    if (isDynamic) continue;
    const isLocal = localPrefixes.some((p) => tok.startsWith(p));
    if (!isLocal) continue;
    checked += 1;
    if (!defined.has(tok)) problems.push(`${slug}: .${tok} dipakai di TSX tetapi tidak ada di CSS`);
  }

  // Template-literal classes: static prefix (e.g. "campur-") should have selectors.
  for (const prefix of localPrefixes) {
    const hasAny = [...defined].some((d) => d.startsWith(prefix));
    if (!hasAny) problems.push(`${slug}: prefix kelas "${prefix}*" dinamis tidak punya selector CSS`);
  }
}

if (problems.length > 0) {
  console.error(`check-classes: ${problems.length} masalah`);
  for (const line of problems.slice(0, 60)) console.error(`  ${line}`);
  if (problems.length > 60) console.error(`  ... dan ${problems.length - 60} lagi`);
  process.exit(1);
}
console.log(`check-classes: bersih (${checked} kelas lokal diperiksa di ${gameDirs.length} folder game)`);
