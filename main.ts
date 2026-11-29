// Lullock — the entry's hand-in program (Node 22, standard library only).
// The game is the plain static files in this directory's game/ folder: a
// desktop browser opens game/index.html offline, its ES modules, no library
// and no network request. This program copies game/ and screenshots/ from
// beside this file into the output directory and writes dossier.json there,
// the summary the judge reads, using the vendored make.fun library.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Start from a clean output directory so a stale game/, screenshots/ or
// dossier.json from an earlier run can never leak into this entry.
rmSync(join(outputDir, 'game'), { recursive: true, force: true });
rmSync(join(outputDir, 'screenshots'), { recursive: true, force: true });
rmSync(join(outputDir, 'dossier.json'), { force: true });
mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the
// bytes; the rest refuse an entry the scorer would refuse — more than 4
// screenshots or one over 256 KiB, more than 993 files in game/ or 48 MiB of
// game files in all, or a path under game/ over 1000 bytes. game/ counts
// beside /output's own 1000-entry cap, its screenshots/ and dossier.json.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`main.ts: wrote ${join(outputDir, 'dossier.json')} (${dossier.length.toLocaleString('en-US')} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; list every refusal instead, each
  // path with the cap it is over, and exit 1. The grader keeps a run's output,
  // so a local run (above) is where this is read before submitting.
  console.error(explainRefusals(outputDir, caps, err));
  process.exitCode = 1;
}

// ---- refusal report: every reason buildDossier would refuse, in one place ----

type RootName = 'game' | 'app';

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function readDir(path: string, shown: string, notes: string[]): import('node:fs').Dirent[] {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    notes.push(`dossier: ${shown} cannot be read`);
    return [];
  }
}

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

/**
 * Walk `root` under `dir` the way buildDossier walks it and note every cap
 * or rule a file breaks: a path too long, too many entries, too many bytes,
 * a missing or oversized index.html, a link or special file where plain files
 * belong. Returns one line per problem found.
 */
function checkGameTree(dir: string, root: RootName, caps: DossierCaps): string[] {
  const notes: string[] = [];
  const treeRoot = join(dir, root);
  const maxEntries = (caps as unknown as Record<string, number | undefined>)[`${root}_max_files`] ?? Infinity;
  const maxBytes = (caps as unknown as Record<string, number | undefined>)[`${root}_max_bytes`] ?? Infinity;
  const maxPath = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
  if (!isDir(treeRoot)) {
    notes.push(`dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`);
    return notes;
  }
  const files: { path: string; bytes: number }[] = [];
  const dirs: string[] = [];
  const overlong: string[] = [];
  const perTop = new Map<string, number>();
  let entries = 0;
  const stack = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    const shown = rel === '' ? `${root}/` : `${root}/${rel}/`;
    for (const entry of readDir(rel === '' ? treeRoot : join(treeRoot, rel), shown, notes)) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (Buffer.byteLength(path) > maxPath) {
        overlong.push(`dossier cap: ${root}/${path} is a path of ${fmt(Buffer.byteLength(path))} bytes (max ${fmt(maxPath)})`);
      }
      entries += 1;
      const top = path.split('/')[0]!;
      if (rel !== '') perTop.set(top, (perTop.get(top) ?? 0) + 1);
      const info = lstatSync(join(treeRoot, path));
      if (info.isDirectory()) {
        dirs.push(path);
        stack.push(path);
      } else if (info.isFile()) {
        files.push({ path, bytes: info.size });
      } else {
        notes.push(`dossier: ${root}/${path} is a symbolic link or special file (${root}/ holds plain files and directories only)`);
      }
    }
  }
  notes.push(...overlong.slice(0, 5));
  if (overlong.length > 5) notes.push(`dossier cap: ... and ${fmt(overlong.length - 5)} more paths under ${root}/ over ${fmt(maxPath)} bytes`);
  if (entries > maxEntries) {
    const biggest = [...perTop].sort((a, b) => b[1] - a[1]).slice(0, 3)
      .map(([top, count]) => `${root}/${top}/ (${fmt(count)})`);
    notes.push(`dossier cap: ${root}/ has ${fmt(entries)} files and directories (max ${fmt(maxEntries)})${biggest.length > 0 ? `; the most in ${biggest.join(', ')}` : ''}`);
  }
  const totalBytes = files.reduce((sum, file) => sum + file.bytes, 0);
  if (totalBytes > maxBytes) {
    const largest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 3)
      .map((file) => `${root}/${file.path} (${fmt(file.bytes)} bytes)`);
    notes.push(`dossier cap: ${root}/'s files come to ${fmt(totalBytes)} bytes (max ${fmt(maxBytes)}); the largest: ${largest.join(', ')}`);
  }
  const index = files.find((file) => file.path === 'index.html');
  if (dirs.includes('index.html')) notes.push(`dossier: ${root}/index.html is a directory, not the page`);
  else if (index === undefined) notes.push(`dossier: ${root}/index.html is missing (the page a browser opens, at ${root}/'s root)`);
  else if (index.bytes > INDEX_HTML_MAX_BYTES) notes.push(`dossier cap: ${root}/index.html is ${fmt(index.bytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  return notes;
}

/**
 * Check screenshots/ the way buildDossier reads it: its plain files whose
 * names do not start with '.', in name order — too many, too big, a bad name,
 * or a file that is neither a PNG nor a JPEG.
 */
function checkScreenshots(dir: string, caps: DossierCaps): string[] {
  const notes: string[] = [];
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    notes.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
    return notes;
  }
  const shots = readDir(shotsDir, 'screenshots/', notes)
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort();
  if (shots.length === 0) notes.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > maxShots) notes.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max ${fmt(maxShots)}): ${shots.join(', ')}`);
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      notes.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const bytes = lstatSync(path).size;
    if (bytes > maxShotBytes) notes.push(`dossier cap: screenshots/${name} is ${fmt(bytes)} bytes (max ${fmt(maxShotBytes)})`);
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      notes.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
    }
  }
  return notes;
}

/** What main.ts prints on stderr when buildDossier refuses: every refusal found, then buildDossier's own words. */
function explainRefusals(dir: string, caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = [...checkGameTree(dir, 'game', caps), ...checkScreenshots(dir, caps)];
  } catch {
    // A file that went away mid-walk: buildDossier's own words below still name what it refused.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
