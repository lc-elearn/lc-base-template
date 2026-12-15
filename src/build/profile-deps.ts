/**
 * profile-deps.ts — a stage's own `node_modules/`, and the checks that prove it is its
 * own (RTL PR 6 plan, §3.2 item 7).
 *
 * WHY A COPY AND NEVER A LINK. CP0 staged with symbolic links to the checkout's packages.
 * Node resolves a linked package to its real path, outside the stage, which reordered
 * `<link>` tags in three debug HTML files; and a linked `.vite-temp` let `vite build`
 * write its bundled config into the checkout. A hard link is no better: an in-place
 * write in the stage would change the checkout's file. So the stage gets a copy, and
 * the check before the build accepts a multiply linked file only if every one of its
 * links is inside the stage (Codex CP1, F8):
 *
 *   1. a copy-on-write clone where the file system has one (macOS `cp -Rc`, Linux
 *      `cp -R --reflink=always`): cheap, and still a separate file per path;
 *   2. otherwise an independent full copy, `cp -R`.
 *
 * A failed clone falls back to the full copy, never to links. Before the fallback the
 * partial clone is removed, and only after checking that its real path is inside this
 * run's folder; the removal never follows a link out (`rmSync` unlinks links, it does
 * not descend through them). If it cannot be removed, the run stops, naming the path.
 *
 * Only `.bin` and entries not starting with a dot are copied, so every cache (`.vite`,
 * `.vite-temp`, `.tmp`, `.cache`, any future one) starts empty inside the stage.
 *
 * `cp -c` ON macOS FALLS BACK SILENTLY (its manual): across file systems, or where the
 * target cannot clone, it copies instead of failing. So a run whose source and target
 * are on different devices records `full-copy` with the reason, and one on a single
 * device records `clone-unverified`, never `clone`, with the free space the copy used
 * as the evidence (CP1 review, finding 10). Linux's `--reflink=always` fails rather than
 * copy, so its success is recorded as `clone`. A copy killed by a signal, or a run
 * aborted meanwhile, stops there: no fallback copy is started (finding 9).
 *
 * The checks before the build (`checkDependencyLayout`) run on every stage, whichever
 * method was used: nothing is relaxed for a fallback.
 *
 * WHAT "RESOLVES INSIDE THE STAGE" PROVES (Codex CP1, F4). Each required package goes
 * through Node's own resolver from the stage root (`resolveFromStage`), and its selected
 * entry must exist, be a regular file and have its real path inside the stage. That is
 * the resolution Node, Vite's config loader and the Bun prerender use for these imports.
 * Two other resolvers read the same packages with other conditions: Vite bundling react
 * for the browser, and Tailwind resolving `@import 'tailwindcss'` with `style`. The
 * package folder they find is the same (the walk up `node_modules/` does not depend on
 * conditions), so the containment holds for them too; only their entry file within the
 * package is not separately checked here. Byte-identical builds (the equivalence check)
 * cover what they produce.
 */
import { spawnSync } from 'node:child_process';
import {
  accessSync,
  constants as fsConstants,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readlinkSync,
  realpathSync,
  rmSync,
  statSync,
  statfsSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { repositoriesIn } from './profile-namespace';
import { isInside } from './profile-stage-paths';

/** Packages that must resolve from the stage root to a path inside the stage. */
export const REQUIRED_PACKAGES = [
  'vite',
  'react',
  'react-dom',
  'tailwindcss',
  '@tailwindcss/vite',
] as const;

/**
 * `clone-unverified`: macOS `cp -c` reported success on one device, but it copies
 * instead of cloning wherever it cannot clone and says nothing (CP1 review, finding 10),
 * so a clone is not claimed. `diskUsedMb` (free space before minus after) is the
 * evidence a person can read: a clone uses next to none.
 */
export type CopyMethod = 'clone' | 'clone-unverified' | 'full-copy';

export interface ExecResult {
  status: number | null;
  stderr: string;
  /** The signal that killed the command, if one did. */
  signal?: string | null;
}
/** Runs a command; injectable so a failing clone can be tested. */
export type Exec = (command: string, args: string[]) => ExecResult;

const FULL_COPY = ['cp', '-R'];

function defaultExec(command: string, args: string[]): ExecResult {
  const result = spawnSync(command, args, { encoding: 'utf8' });
  return {
    status: result.status,
    stderr: result.stderr || String(result.error ?? ''),
    signal: result.signal,
  };
}

/** The entries of a `node_modules/` that a stage copies. */
export function dependencyEntries(names: readonly string[]): string[] {
  return names.filter((name) => name === '.bin' || !name.startsWith('.')).sort();
}

/** The copy-on-write clone command for a platform, or null where there is none. */
export function cloneCommand(platform: NodeJS.Platform): string[] | null {
  if (platform === 'darwin') return ['cp', '-Rc'];
  if (platform === 'linux') return ['cp', '-R', '--reflink=always'];
  return null;
}

/**
 * Removes the run's own copy target before a fallback. Throws if its real path is not
 * inside `runDir`, or if it still exists afterwards.
 */
export function removePartialTarget(
  target: string,
  runDir: string,
  remove: (target: string) => void = (t) => rmSync(t, { recursive: true, force: true }),
): void {
  try {
    lstatSync(target);
  } catch {
    return;
  }
  const real = realpathSync(target);
  if (!isInside(real, realpathSync(runDir))) {
    throw new Error(
      `Refusing to remove ${target}: its real path ${real} is outside the run folder`,
    );
  }
  // A repository in it is never removed: the run stops here, before any fallback (D4).
  const repositories = repositoriesIn(target);
  if (repositories.length > 0) {
    throw new Error(
      `Refusing to remove the partial dependency clone ${target}: it holds a repository (${repositories.join(', ')}); no fallback copy was started`,
    );
  }
  try {
    remove(target);
  } catch (error) {
    throw new Error(
      `Could not remove the partial dependency clone ${target}: ${(error as Error).message}`,
      { cause: error },
    );
  }
  if (existsSync(target)) {
    throw new Error(`Could not remove the partial dependency clone ${target}: it still exists`);
  }
}

export interface CopyDependenciesOptions {
  /** The checkout's `node_modules/`. */
  from: string;
  /** The stage's `node_modules/`, which must not exist yet. */
  to: string;
  /** The run folder; the only place a partial clone may be removed from. */
  runDir: string;
  /** `full-copy` skips the clone (to measure it, or where clones are unwanted). */
  method?: 'auto' | 'full-copy';
  platform?: NodeJS.Platform;
  exec?: Exec;
  remove?: (target: string) => void;
  /** The run's abort signal: once aborted, no fallback copy is started. */
  signal?: AbortSignal;
}

export interface CopyDependenciesResult {
  method: CopyMethod;
  command: string;
  /** Why the clone was not used, when it was tried and failed or fell back. */
  cloneError?: string;
  /** Why the method is recorded as it is, where that needs saying. */
  note?: string;
  /** Free space on the stage's file system before the copy minus after, in MB. */
  diskUsedMb: number;
  seconds: number;
}

function runCopy(exec: Exec, command: string[], sources: string[], to: string): ExecResult {
  mkdirSync(to);
  return exec(command[0], [...command.slice(1), ...sources, `${to}/`]);
}

function freeBytes(dir: string): number {
  const stat = statfsSync(dir);
  return stat.bavail * stat.bsize;
}

/** Throws if the copy was killed by a signal or the run was aborted: never fall back then. */
function assertNotInterrupted(result: ExecResult, signal: AbortSignal | undefined): void {
  if (result.signal) throw new Error(`Copying dependencies was interrupted by ${result.signal}`);
  if (signal?.aborted)
    throw new Error(`Copying dependencies was stopped by ${String(signal.reason)}`);
}

/** The method a successful clone command may claim (finding 10). */
function cloneOutcome(platform: NodeJS.Platform, from: string, runDir: string) {
  if (platform !== 'darwin') return { method: 'clone' as const };
  if (statSync(from).dev !== statSync(runDir).dev) {
    return {
      method: 'full-copy' as const,
      cloneError: 'source and stage are on different devices: cp -c copied instead of cloning',
    };
  }
  return {
    method: 'clone-unverified' as const,
    note: 'cp -c copies instead of cloning where it cannot clone, without failing; see diskUsedMb',
  };
}

/** Copies the dependencies into the stage: a clone where possible, else a full copy. */
export function copyDependencies({
  from,
  to,
  runDir,
  method = 'auto',
  platform = process.platform,
  exec = defaultExec,
  remove,
  signal,
}: CopyDependenciesOptions): CopyDependenciesResult {
  const started = performance.now();
  const freeBefore = freeBytes(runDir);
  const sources = dependencyEntries(readdirSync(from)).map((name) => path.join(from, name));
  const measured = () => ({
    diskUsedMb: Math.round((freeBefore - freeBytes(runDir)) / 1024 / 1024),
    seconds: Math.round((performance.now() - started) / 100) / 10,
  });
  const clone = method === 'auto' ? cloneCommand(platform) : null;
  let cloneError: string | undefined;
  if (clone) {
    const result = runCopy(exec, clone, sources, to);
    assertNotInterrupted(result, signal);
    if (result.status === 0) {
      return { ...cloneOutcome(platform, from, runDir), command: clone.join(' '), ...measured() };
    }
    cloneError = result.stderr.trim() || `exit ${result.status}`;
    removePartialTarget(to, runDir, remove);
  }
  const result = runCopy(exec, FULL_COPY, sources, to);
  assertNotInterrupted(result, signal);
  if (result.status !== 0) {
    throw new Error(
      `Copying dependencies failed (${FULL_COPY.join(' ')}): ${result.stderr.trim() || `exit ${result.status}`}`,
    );
  }
  return {
    method: 'full-copy',
    command: FULL_COPY.join(' '),
    ...(cloneError ? { cloneError } : {}),
    ...measured(),
  };
}

interface WalkedFile {
  relative: string;
  absolute: string;
}

function walk(
  root: string,
  base: string,
  onLink: (f: WalkedFile) => void,
  onFile: (f: WalkedFile) => void,
): void {
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const absolute = path.join(root, entry.name);
    const relative = path.relative(base, absolute).split(path.sep).join('/');
    if (entry.isSymbolicLink()) onLink({ relative, absolute });
    else if (entry.isDirectory()) walk(absolute, base, onLink, onFile);
    else if (entry.isFile()) onFile({ relative, absolute });
  }
}

/** What Node's resolver selected for one package, anchored at the stage root. */
export interface ResolvedPackage {
  name: string;
  /** The selected entry file, as a path. */
  file?: string;
  /** Why it did not resolve (an error code, or the failure to run Node at all). */
  error?: string;
}

const RESOLVE_SCRIPT = `
const out = [];
for (const name of JSON.parse(process.argv[1])) {
  try { out.push({ name, url: import.meta.resolve(name) }); }
  catch (error) { out.push({ name, error: error.code || error.message }); }
}
const versions = { node: process.versions.node, bun: process.versions.bun };
process.stdout.write(JSON.stringify({ versions, out }));
`;

/** The program that resolved the packages, as it describes itself (review R3). */
export interface ResolverInfo {
  /** The binary's real path. */
  binary: string;
  /** `process.versions.node` as the binary reports it. */
  node?: string;
  /** `process.versions.bun`: set when the binary is Bun, which also reports a Node version. */
  bun?: string;
}

/**
 * The first executable `node` on `pathValue` that is neither inside the checkout nor in a
 * `node_modules/.bin` folder, or null (review R3). `bun run` puts the checkout's
 * `node_modules/.bin` first, and where Node is not installed it adds a `node` that is Bun;
 * the same filtering as the stage's own `PATH` (`profile-env.ts`) keeps both out, comparing
 * real paths as well as the paths as written. The executable found is then judged by its
 * own real path: a `node` linked into the checkout or into any `node_modules` is passed
 * over for the next folder (Codex CP1 corrective, C6). The path found is returned and
 * run, so a shim that reads its own name still works; the probe records the real path.
 */
export function findNode(pathValue: string | undefined, checkoutRoot: string): string | null {
  const checkoutReal = realOr(checkoutRoot);
  for (const entry of (pathValue ?? '').split(path.delimiter)) {
    if (entry === '' || !path.isAbsolute(entry)) continue;
    if (/[\\/]node_modules[\\/]\.bin[\\/]?$/.test(entry)) continue;
    if (isInside(entry, checkoutRoot) || isInside(realOr(entry), checkoutReal)) continue;
    const candidate = path.join(entry, 'node');
    let real: string;
    try {
      real = realpathSync(candidate);
      accessSync(real, fsConstants.X_OK);
      if (!statSync(real).isFile()) continue;
    } catch {
      continue; // not here
    }
    // The binary itself, by its real path (Codex CP1 corrective, C6): a `node` that is a
    // link into the checkout, or to a package's executable (Bun ships one), is skipped.
    if (isInside(real, checkoutReal) || real.split(path.sep).includes('node_modules')) continue;
    // Run under the name found, not the real path: a shim (Volta) reads its argv0.
    return candidate;
  }
  return null;
}

/**
 * What `node` says it is: `process.versions.node` and, if it is Bun, `process.versions.bun`.
 * A probe of its own, before any resolution, so a resolver that fails in the stage is still
 * identified; `failure` says why it could not even report that.
 */
export function probeResolver(node: string): ResolverInfo & { failure?: string } {
  const result = spawnSync(
    node,
    [
      '-e',
      'process.stdout.write(JSON.stringify({ node: process.versions.node, bun: process.versions.bun }))',
    ],
    { env: { PATH: process.env.PATH ?? '' }, encoding: 'utf8' },
  );
  const binary = realOr(node);
  if (result.status !== 0) {
    const why = (result.stderr || String(result.error ?? `exit ${result.status}`)).trim();
    return { binary, failure: why };
  }
  try {
    const versions = JSON.parse(result.stdout) as { node?: string; bun?: string };
    return { binary, node: versions.node, bun: versions.bun };
  } catch {
    return { binary, failure: `unreadable version report: ${result.stdout.slice(0, 200)}` };
  }
}

function realOr(dir: string): string {
  try {
    return realpathSync(dir);
  } catch {
    return dir;
  }
}

/**
 * Resolves `names` the way the build loads them (Codex CP1, F4): Node's own ESM resolver
 * (`import.meta.resolve`, default conditions `node` and `import`, `exports` honoured,
 * ESM-only packages included), run in a child process whose working folder is the stage
 * root, so resolution is anchored there and walks up like the build's would. Not a
 * walk to a `package.json`: metadata proves no entry. Node's resolver does not check that
 * an `exports` target exists, so the caller does (`checkDependencyLayout`).
 */
export function resolveFromStage(
  stageRoot: string,
  names: readonly string[],
  node = 'node',
): ResolvedPackage[] {
  return resolveWithInfo(stageRoot, names, node).packages;
}

/** `resolveFromStage`, plus what the resolving program reports about itself. */
export function resolveWithInfo(
  stageRoot: string,
  names: readonly string[],
  node: string,
): { packages: ResolvedPackage[]; versions?: { node?: string; bun?: string } } {
  const result = spawnSync(
    node,
    ['--input-type=module', '-e', RESOLVE_SCRIPT, JSON.stringify(names)],
    {
      cwd: stageRoot,
      env: { PATH: process.env.PATH ?? '' },
      encoding: 'utf8',
    },
  );
  if (result.status !== 0) {
    const why = `could not run ${node}: ${(result.stderr || String(result.error ?? `exit ${result.status}`)).trim()}`;
    return { packages: names.map((name) => ({ name, error: why })) };
  }
  const { versions, out } = JSON.parse(result.stdout) as {
    versions: { node?: string; bun?: string };
    out: { name: string; url?: string; error?: string }[];
  };
  const packages = out.map(({ name, url, error }) =>
    url?.startsWith('file:')
      ? { name, file: fileURLToPath(url) }
      : { name, error: error ?? `not a file: ${url}` },
  );
  return { packages, versions };
}

/** Why one resolved package is not a real entry inside the stage, or null. */
function resolutionProblem(resolved: ResolvedPackage, stageReal: string): string | null {
  if (!resolved.file)
    return `package does not resolve from the stage: ${resolved.name} (${resolved.error})`;
  let real: string;
  try {
    real = realpathSync(resolved.file);
  } catch {
    return `package entry does not exist: ${resolved.name} -> ${resolved.file}`;
  }
  if (!statSync(real).isFile()) return `package entry is not a file: ${resolved.name} -> ${real}`;
  if (!isInside(real, stageReal))
    return `package resolves outside the stage: ${resolved.name} -> ${real}`;
  return null;
}

interface LinkGroup {
  relative: string;
  inStage: bigint;
  nlink: bigint;
}

/**
 * A multiply linked file is allowed only when every one of its links is inside the stage
 * (Codex CP1, F8): one shared with anything outside, not only the checkout's
 * `node_modules/`, would let a write in the stage change a file elsewhere. A link into
 * the checkout's `node_modules/` is named with its other path; any other outside link is
 * reported by its counts, since finding it would mean searching the whole disk.
 */
function hardLinkProblems(linked: Map<string, LinkGroup>, checkoutNodeModules: string): string[] {
  const external = new Map([...linked].filter(([, group]) => group.inStage < group.nlink));
  if (external.size === 0) return [];
  const named = new Map<string, string>();
  walk(
    checkoutNodeModules,
    checkoutNodeModules,
    () => {},
    ({ absolute }) => {
      const stat = lstatSync(absolute, { bigint: true });
      const key = `${stat.dev}:${stat.ino}`;
      if (external.has(key) && !named.has(key)) named.set(key, absolute);
    },
  );
  return [...external]
    .sort(([, a], [, b]) => (a.relative < b.relative ? -1 : 1))
    .map(([key, group]) =>
      named.has(key)
        ? `file shares its inode with the checkout: ${group.relative} = ${named.get(key)}`
        : `file is hard-linked outside the stage: ${group.relative} (${group.nlink} links, ${group.inStage} inside the stage)`,
    );
}

export interface LayoutCheckInput {
  /** The stage's project root (holding its `node_modules/`). */
  stageRoot: string;
  /** The checkout's `node_modules/`, for the inode comparison. */
  checkoutNodeModules: string;
  /**
   * The checkout's root: `node` is looked up on `pathValue` outside it and outside every
   * `node_modules/.bin` (review R3). Without it, `node` is taken from `pathValue` as is.
   */
  checkoutRoot?: string;
  /** The `PATH` to find `node` on; default the runner's own. */
  pathValue?: string;
  /** Receives what resolved the packages, for the run's report. */
  onResolver?: (info: ResolverInfo) => void;
}

/** The resolver's own problem, or null: it must be found, run, and be Node, not Bun. */
function resolverProblem(
  info: (ResolverInfo & { failure?: string }) | undefined,
  found: string | null,
): string | null {
  if (found === null) return 'no Node found on PATH outside the checkout and node_modules/.bin';
  if (info?.failure !== undefined)
    return `the package resolver could not run: ${found}: ${info.failure}`;
  if (info?.bun !== undefined)
    return `the package resolver is not Node: ${info.binary} is Bun; its node reports Bun ${info.bun}`;
  if (info?.node === undefined)
    return `the package resolver did not report a Node version: ${found}`;
  return null;
}

/** Every reason the stage's dependencies are not its own; [] when they are. */
export function checkDependencyLayout({
  stageRoot,
  checkoutNodeModules,
  checkoutRoot,
  pathValue = process.env.PATH,
  onResolver,
}: LayoutCheckInput): string[] {
  const problems: string[] = [];
  const stageReal = realpathSync(stageRoot);
  const nodeModules = path.join(stageRoot, 'node_modules');
  for (const name of readdirSync(nodeModules)) {
    if (name.startsWith('.') && name !== '.bin') {
      problems.push(`dot entry copied into the stage: node_modules/${name}`);
    }
  }
  // Multiply linked files, grouped by device and inode: first stage path, links seen.
  const linked = new Map<string, { relative: string; inStage: bigint; nlink: bigint }>();
  walk(
    nodeModules,
    stageRoot,
    ({ relative, absolute }) => {
      let real: string;
      try {
        real = realpathSync(absolute);
      } catch {
        problems.push(`link does not resolve: ${relative} -> ${readlinkSync(absolute)}`);
        return;
      }
      if (!isInside(real, stageReal))
        problems.push(`link resolves outside the stage: ${relative} -> ${real}`);
    },
    ({ relative, absolute }) => {
      const stat = lstatSync(absolute, { bigint: true });
      if (stat.nlink < 2n) return;
      const key = `${stat.dev}:${stat.ino}`;
      const group = linked.get(key) ?? { relative, inStage: 0n, nlink: stat.nlink };
      linked.set(key, { ...group, inStage: group.inStage + 1n });
    },
  );
  problems.push(...hardLinkProblems(linked, checkoutNodeModules));
  const found = findNode(pathValue, checkoutRoot ?? path.dirname(checkoutNodeModules));
  const probed = found === null ? undefined : probeResolver(found);
  if (probed) onResolver?.({ binary: probed.binary, node: probed.node, bun: probed.bun });
  const notNode = resolverProblem(probed, found);
  // A resolver that is not Node proves nothing about Node's resolution: report that alone.
  if (notNode || found === null) return [...problems, ...(notNode ? [notNode] : [])];
  const { packages, versions } = resolveWithInfo(stageRoot, REQUIRED_PACKAGES, found);
  if (versions?.bun !== undefined || versions?.node !== probed?.node) {
    problems.push(
      `the package resolver changed between probe and resolution: ${JSON.stringify(versions)}`,
    );
  }
  for (const resolved of packages) {
    const problem = resolutionProblem(resolved, stageReal);
    if (problem) problems.push(problem);
  }
  return problems;
}

/** The first `.git` in `dir` or a folder above it (stopping after `stopAt`), or null. */
export function findRepositoryAbove(dir: string, stopAt?: string): string | null {
  let current = path.resolve(dir);
  for (;;) {
    const candidate = path.join(current, '.git');
    if (existsSync(candidate)) return candidate;
    const parent = path.dirname(current);
    if (parent === current || (stopAt && current === path.resolve(stopAt))) return null;
    current = parent;
  }
}
