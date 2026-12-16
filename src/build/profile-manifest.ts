/**
 * profile-manifest.ts — relative-path SHA-256 manifests and the stage's success marker
 * (RTL PR 6 plan, §3.2 item 9 and §3.7).
 *
 * One manifest format for every comparison the plan names: a stage's `dist/` against an
 * ordinary build (equivalence), the root before and after staged runs, and the marker a
 * browser run checks before serving. It is `shasum -a 256`'s own line format, so a
 * manifest written here can be diffed or re-checked with standard tools.
 *
 * WHY A MARKER AND NOT "dist/ EXISTS". A build interrupted after Vite wrote `dist/` but
 * before the prerender finished leaves a plausible folder behind. `BUILD-OK` is written
 * only after every build step succeeded, names the run it belongs to, and lists every
 * output file's hash, so a browser step refuses another run's output or one edited
 * since (`verifyBuilt`).
 *
 * WHY A SECOND RECORD TO REUSE OUTPUT (Codex CP1 corrective, C3 and C7). `BUILD-OK` lets
 * the run that owns the variant check its own build before its browser step. It is not
 * enough to reuse that output later: a run can fail after writing it and then fail to
 * withdraw it (a step that made the folder read-only), or be killed outright during its
 * browser step. So reuse (`verifyServable`) also needs `RUN-COMPLETE`, written only by a
 * run that finished every step and wrote its report while still holding its lock, and
 * naming the exact marker it completed; and no lock for the variant may exist at all.
 * A failure that cannot remove anything still cannot make output servable, because the
 * positive record was never written.
 *
 * Symbolic links are recorded by their target and never followed, so a manifest of a
 * folder can never read through a link into somewhere else. Anything that is neither a
 * regular file, a folder nor a link (a FIFO, socket or device) is recorded by its kind
 * and never opened, and is no build output.
 */
import { createHash, randomBytes } from 'node:crypto';
import {
  type Stats,
  existsSync,
  lstatSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  realpathSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';

/** Relative POSIX path (folders end in `/`) → SHA-256 hex, `symlink:<target>` or `dir`. */
export type Manifest = Map<string, string>;

export const MARKER_FILE = 'BUILD-OK';
const MARKER_HEADER = 'BUILD-OK';
/** The positive record that a run completed and released its lock cleanly (C3). */
export const COMPLETION_FILE = 'RUN-COMPLETE';
/**
 * The run's own lock, moved into its own run folder (`<variant>/<run>/RELEASED`) by the
 * release that ended a completed run (D1, E1). In the run's folder, not the variant's:
 * no other run writes there, and a next run's invalidation removes it with the rest.
 */
export const RELEASE_FILE = 'RELEASED';
const COMPLETION_HEADER = 'RUN-COMPLETE';

export interface HashTreeOptions {
  /** Also record each folder as `<path>/` → `dir`. */
  withDirs?: boolean;
}

function sortedEntries(manifest: Manifest): [string, string][] {
  return [...manifest].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
}

function walk(absolute: string, relative: string, out: Manifest, withDirs: boolean): void {
  const stat = lstatSync(absolute);
  if (stat.isSymbolicLink()) {
    out.set(relative, `symlink:${readlinkSync(absolute)}`);
  } else if (stat.isDirectory()) {
    if (withDirs && relative !== '') out.set(`${relative}/`, 'dir');
    for (const name of readdirSync(absolute)) {
      walk(path.join(absolute, name), relative ? `${relative}/${name}` : name, out, withDirs);
    }
  } else if (stat.isFile()) {
    out.set(relative, createHash('sha256').update(readFileSync(absolute)).digest('hex'));
  } else {
    // A FIFO, socket or device is never opened: reading one can block or fail (F6 note).
    out.set(relative, `special:${specialKind(stat)}`);
  }
}

function specialKind(stat: Stats): string {
  if (stat.isFIFO()) return 'fifo';
  if (stat.isSocket()) return 'socket';
  if (stat.isCharacterDevice()) return 'character-device';
  if (stat.isBlockDevice()) return 'block-device';
  return 'unknown';
}

/** Every file below `root`, by relative path. Empty when `root` does not exist. */
export function hashTree(root: string, { withDirs = false }: HashTreeOptions = {}): Manifest {
  const out: Manifest = new Map();
  if (existsSync(root)) walk(root, '', out, withDirs);
  return new Map(sortedEntries(out));
}

/**
 * The manifest of a build's `dist/`: files AND folders, so an empty folder present in one
 * build and not the other counts as a difference (CP1 review, finding 11).
 */
export function distManifest(distDir: string): Manifest {
  return hashTree(distDir, { withDirs: true });
}

const SHA256_HEX = /^[0-9a-f]{64}$/;

/**
 * Why a dist manifest is not a build: empty (a step that exits 0 and writes nothing),
 * without a regular `index.html`, or holding any symbolic link. A marker is never
 * written for one, nor is it served (CP1 review, finding 6).
 *
 * WHY NO LINKS AT ALL (Codex CP1, F6). A manifest records a link by its target text, so
 * a linked file's served bytes could change with the manifest unchanged, and a link can
 * point out of the stage. A Vite build writes no links, so the build output must hold
 * regular files and folders only; then the manifest's hashes are the bytes served.
 * Generic manifests (`treeManifest`, the root's state) keep recording links by target.
 */
export function buildOutputProblems(manifest: Manifest): string[] {
  if (manifest.size === 0) return ['dist/ is empty or missing'];
  const problems = [
    ...[...manifest]
      .filter(([, digest]) => digest.startsWith('symlink:'))
      .map(([file]) => `dist/ holds a symbolic link: ${file}`),
    ...[...manifest]
      .filter(([, digest]) => digest.startsWith('special:'))
      .map(([file]) => `dist/ holds something that is not a regular file or folder: ${file}`),
  ];
  const index = manifest.get('index.html');
  if (index === undefined && !manifest.has('index.html/')) {
    problems.push('dist/ has no index.html');
  } else if (index === undefined || !SHA256_HEX.test(index)) {
    problems.push('dist/index.html is not a regular file');
  }
  return problems;
}

/** One manifest of several files or folders below `root`, each under its own path. */
export function treeManifest(root: string, entries: readonly string[]): Manifest {
  const out: Manifest = new Map();
  for (const entry of entries) {
    const absolute = path.join(root, entry);
    if (!existsSync(absolute) && !isLink(absolute)) continue;
    const stat = lstatSync(absolute);
    if (stat.isDirectory()) out.set(`${entry}/`, 'dir');
    for (const [relative, digest] of hashTree(absolute, { withDirs: true })) {
      out.set(relative === '' ? entry : `${entry}/${relative}`, digest);
    }
  }
  return new Map(sortedEntries(out));
}

function isLink(absolute: string): boolean {
  try {
    return lstatSync(absolute).isSymbolicLink();
  } catch {
    return false;
  }
}

export function formatManifest(manifest: Manifest): string {
  return sortedEntries(manifest)
    .map(([file, digest]) => `${digest}  ${file}\n`)
    .join('');
}

export function parseManifest(text: string): Manifest {
  const out: Manifest = new Map();
  text.split('\n').forEach((line, index) => {
    if (line === '') return;
    const match = /^(\S+) {2}(.+)$/.exec(line);
    if (!match) throw new Error(`Malformed manifest line ${index + 1}: "${line}"`);
    out.set(match[2], match[1]);
  });
  return out;
}

export interface ManifestDiff {
  missing: string[];
  added: string[];
  changed: string[];
  identical: boolean;
}

export function diffManifests(before: Manifest, after: Manifest): ManifestDiff {
  const missing = [...before.keys()].filter((file) => !after.has(file));
  const added = [...after.keys()].filter((file) => !before.has(file));
  const changed = [...before.keys()].filter(
    (file) => after.has(file) && after.get(file) !== before.get(file),
  );
  return {
    missing,
    added,
    changed,
    identical: missing.length + added.length + changed.length === 0,
  };
}

/**
 * Writes `<variantDir>/BUILD-OK`: the header, the run id, then the dist manifest. Written
 * to a temporary file and renamed into place, so no reader sees half a marker.
 */
export function writeMarker(variantDir: string, runId: string, manifest: Manifest): void {
  const target = path.join(variantDir, MARKER_FILE);
  // A random name, created exclusively: a link at a predictable one is never followed (R9).
  const temporary = `${target}.${randomBytes(8).toString('hex')}.tmp`;
  writeFileSync(temporary, `${MARKER_HEADER}\nrun ${runId}\n${formatManifest(manifest)}`, {
    flag: 'wx',
  });
  renameSync(temporary, target);
}

/**
 * Removes the variant's marker if it is `runId`'s, so a run that fails after writing it
 * (a browser step that fails or is interrupted) leaves nothing servable (Codex CP1, F3).
 * Another run's marker is never touched. Returns why it could not be removed, else null.
 */
export function withdrawMarker(variantDir: string, runId: string): string | null {
  const target = path.join(variantDir, MARKER_FILE);
  try {
    if (readMarker(variantDir)?.runId !== runId) return null;
    unlinkSync(target);
    return null;
  } catch (error) {
    return `could not withdraw ${target}: ${(error as Error).message}`;
  }
}

export interface Marker {
  runId: string;
  manifest: Manifest;
}

/** The variant's marker, or null when there is none. Throws on a corrupt one. */
export function readMarker(variantDir: string): Marker | null {
  const file = path.join(variantDir, MARKER_FILE);
  if (!existsSync(file)) return null;
  const [header, runLine = '', ...rest] = readFileSync(file, 'utf8').split('\n');
  const run = /^run (\S+)$/.exec(runLine);
  if (header !== MARKER_HEADER || !run) throw new Error(`Not a BUILD-OK marker: ${file}`);
  return { runId: run[1], manifest: parseManifest(rest.join('\n')) };
}

/**
 * Why the owner of `runId` may not use its build, or [] when it may: the marker exists,
 * names this run, and `distDir` still matches its manifest byte for byte. Used by the
 * run itself, holding its lock, before each step after the build.
 */
export function verifyBuilt(variantDir: string, runId: string, distDir: string): string[] {
  const marker = readMarker(variantDir);
  if (!marker) return [`no ${MARKER_FILE} marker: the build did not finish`];
  if (marker.runId !== runId) return [`${MARKER_FILE} marker is for ${marker.runId}, not ${runId}`];
  const notBuild = buildOutputProblems(marker.manifest);
  if (notBuild.length > 0)
    return notBuild.map((problem) => `${MARKER_FILE} manifest is not a build: ${problem}`);
  const diff = diffManifests(marker.manifest, distManifest(distDir));
  if (diff.identical) return [];
  const parts = [
    ...diff.changed.map((file) => `changed ${file}`),
    ...diff.missing.map((file) => `missing ${file}`),
    ...diff.added.map((file) => `added ${file}`),
  ];
  return [`dist/ no longer matches its ${MARKER_FILE} manifest: ${parts.join('; ')}`];
}

function markerDigest(variantDir: string): string {
  return createHash('sha256')
    .update(readFileSync(path.join(variantDir, MARKER_FILE)))
    .digest('hex');
}

function completionText(runId: string, token: string, digest: string): string {
  return `${COMPLETION_HEADER}\nrun ${runId}\ntoken ${token}\nmarker ${digest}\n`;
}

/** The `runId` and `token` named by the run's `RELEASED`, or null if there is none. */
function readRelease(
  variantDir: string,
  runId: string,
): { runId?: unknown; token?: unknown } | null {
  const file = path.join(variantDir, runId, RELEASE_FILE);
  if (!existsSync(file) || lstatSync(file).isSymbolicLink() || !lstatSync(file).isFile()) {
    return null;
  }
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as { runId?: unknown; token?: unknown };
  } catch {
    return {};
  }
}

/**
 * Writes `<variantDir>/RUN-COMPLETE` for `runId`, naming the exact `BUILD-OK` it
 * completed; exclusive temporary file, then a rename. Only `finalise` calls it.
 */
export function writeCompletion(variantDir: string, runId: string, token: string): void {
  const target = path.join(variantDir, COMPLETION_FILE);
  const temporary = `${target}.${randomBytes(8).toString('hex')}.tmp`;
  const text = completionText(runId, token, markerDigest(variantDir));
  writeFileSync(temporary, text, { flag: 'wx' });
  renameSync(temporary, target);
}

/** Removes `RUN-COMPLETE` if it is `runId`'s; returns why it could not, else null. */
export function withdrawCompletion(variantDir: string, runId: string): string | null {
  const target = path.join(variantDir, COMPLETION_FILE);
  try {
    if (!existsSync(target)) return null;
    if (!readFileSync(target, 'utf8').startsWith(`${COMPLETION_HEADER}\nrun ${runId}\n`)) {
      return null;
    }
    unlinkSync(target);
    return null;
  } catch (error) {
    return `could not withdraw ${target}: ${(error as Error).message}`;
  }
}

/**
 * Why the output of `runId` may not be reused, or [] when it may (C3): everything
 * `verifyBuilt` requires, plus a `RUN-COMPLETE` for this run naming this very marker,
 * no lock of the variant (`<variantDir>.lock`) at all, live or stale, and `RELEASED`:
 * this run's own lock, which only a release that succeeded moves there (D1). So a run
 * whose lock went missing, or whose release failed, is never reused, even when nothing
 * could be withdrawn. Reads only the disk, so any process judges it alike.
 */
export function verifyServable(variantDir: string, runId: string, distDir: string): string[] {
  // The output must be the run's own, reached through no link at any level (E2; Codex
  // CP1 corrective-4, finding 1). The trust anchor is the canonical variant path the
  // caller gives (namespaceFor resolves the staging base to its real path), never a fresh
  // resolution of a folder that may have been redirected: the fully resolved dist/ must
  // equal <variant>/<run>/root/dist exactly. A link at the base, the namespace, the
  // variant, the run or root/ therefore fails here, before any record is read.
  const own = path.join(path.resolve(variantDir), runId, 'root', 'dist');
  let real: string;
  try {
    real = realpathSync(distDir);
  } catch (error) {
    return [`${distDir} cannot be resolved: ${(error as Error).message}`];
  }
  if (path.resolve(distDir) !== own || real !== own) {
    return [`${distDir} is not this run's own dist/ reached through no link (it is ${real})`];
  }
  const built = verifyBuilt(variantDir, runId, distDir);
  if (built.length > 0) return built;
  const lock = `${variantDir}.lock`;
  if (existsSync(lock) || isLink(lock)) return [`${lock} exists: a run holds or held the variant`];
  const completion = path.join(variantDir, COMPLETION_FILE);
  if (!existsSync(completion)) return [`no ${COMPLETION_FILE}: the run did not complete`];
  const released = readRelease(variantDir, runId);
  if (!released) return [`no ${RELEASE_FILE}: the run's lock was not released by the run`];
  if (released.runId !== runId || typeof released.token !== 'string') {
    return [`${RELEASE_FILE} is not this run's lock`];
  }
  const expected = completionText(runId, released.token, markerDigest(variantDir));
  if (lstatSync(completion).isSymbolicLink() || readFileSync(completion, 'utf8') !== expected) {
    return [`${COMPLETION_FILE} is not this run's completion of this ${MARKER_FILE}`];
  }
  return [];
}
