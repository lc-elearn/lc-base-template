/**
 * profile-run.ts — stage a profile outside the repository, build it there, and mark the
 * result (RTL PR 6 plan, §3.2). `bun run profile:run <id>` is its command line
 * (`scripts/profile-run.ts`); the isolation checks (`scripts/profile-isolation.ts`)
 * drive it directly.
 *
 * One run, in order:
 *
 *   1. the namespace `<base>/<checkout-id>/`, created and checked by
 *      `profile-namespace.ts` (a real folder of this user's, outside the checkout);
 *   2. the variant's lock, held to the end of the run (a live holder fails it at once;
 *      a stale one only with `reclaimStale`); then, if a `profile:clean` is under way,
 *      or the lock is no longer exactly this run's (a clean renamed the namespace away
 *      meanwhile), the run stops before changing anything;
 *   3. invalidation: the variant's previous run folder and its `BUILD-OK` go first, so
 *      no older output stays servable whatever happens next;
 *   4. a fresh `run-<ts>-<pid>/` holding `root/` (the stage), `tmp/` (its TMPDIR),
 *      `logs/` and `report.json`; no repository may be found above `root/`;
 *   5. the copy plan (shared files + the profile's overlay), then the dependencies
 *      (`profile-deps.ts`) and their checks;
 *   6. the build steps, cwd = stage, with the allow-listed environment, each in its own
 *      process group, whose id is recorded in the lock while it runs;
 *   7. `BUILD-OK` with the run id and the dist manifest, only after every step passed
 *      and only for a real build (a `dist/` with `index.html`): the run's own check
 *      before its browser step (`verifyBuilt`);
 *   8. optional steps after the build (the browser run), only once the marker is
 *      verified for this run and `dist/` still matches it. If any of them fails, is
 *      interrupted or fails that verification, this run's `BUILD-OK` is withdrawn
 *      before the lock is released, so a failed run is never servable (Codex CP1, F3);
 *   9. `RUN-COMPLETE`, written by `finalise` only for a run that finished everything and
 *      wrote its report, before it releases the lock. Reuse requires it (`verifyServable`),
 *      so a run that fails, is killed, or cannot withdraw its marker is never reused
 *      (Codex CP1 corrective, C3 and C7).
 *
 * No child runs unregistered: each step is held at a gate until its process group is in
 * the lock, and while the synchronous dependency copy runs the lock says so, so a dead
 * runner's lock is then left for a person, not recovered automatically (C7).
 *
 * The lock is released in a `finally`. An abort (the command line turns SIGINT, SIGTERM
 * and SIGHUP into one) kills the running step's whole process group. If the runner is
 * killed outright instead, the recorded process group keeps the lock live until the
 * step ends (`profile-lock.ts`). Failures come back as a report with `ok: false` rather
 * than an exception, so the caller always learns which run and which folder it was.
 */
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  closeSync,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { courseContentFiles, filesUnder, planStageCopy } from './profile-copy-plan';
import {
  checkDependencyLayout,
  copyDependencies,
  findRepositoryAbove,
  type CopyDependenciesResult,
  type Exec,
  type ResolverInfo,
} from './profile-deps';
import { stageEnv } from './profile-env';
import {
  acquireLock,
  assertOwnLock,
  releaseInto,
  releaseOwnLock,
  updateLock,
  type LockInfo,
} from './profile-lock';
import { writeFileThroughTemporary } from './profile-isolation-safety';
import {
  buildOutputProblems,
  distManifest,
  RELEASE_FILE,
  verifyBuilt,
  withdrawCompletion,
  withdrawMarker,
  writeCompletion,
  writeMarker,
} from './profile-manifest';
import { cleaningInProgress } from './profile-clean';
import {
  assertNoRepositoryIn,
  assertRemovable,
  assertStagingLocation,
  ensureNamespace,
  realOrResolved,
} from './profile-namespace';
import {
  checkoutId,
  isInside,
  profileBuildBase,
  runDirName,
  variantId,
} from './profile-stage-paths';
import type { ProfileDefinition } from './profiles';

type Env = Record<string, string | undefined>;

/** A profile's course content: where it is and which files it has. */
export interface ProfileSource {
  /** The profile id: names the variant and is written to `LC_PROFILE`. */
  id: string;
  /** Absolute folder the overlay files are read from. */
  dir: string;
  /** Overlay files, relative to `dir`. */
  files: string[];
}

export interface RunProfileOptions {
  checkoutRoot: string;
  profile: ProfileSource;
  /** The parent environment: read for the variant, filtered for the children. */
  env: Env;
  systemTmp?: string;
  reclaimStale?: boolean;
  dependencyCopy?: 'auto' | 'full-copy';
  /** Build commands, run in order in the stage. Default: `bun run build`. */
  steps?: string[][];
  /** Commands run after the marker is verified (the browser run). Default: none. */
  afterBuild?: string[][];
  /** The checkout's file list; default `git ls-files` in the checkout. */
  checkoutFiles?: string[];
  signal?: AbortSignal;
  log?: (line: string) => void;
  now?: () => Date;
  /** Test seam: called once a step is registered and let go ('build' or 'after' step). */
  onStepStart?: (kind: 'build' | 'after', index: number, pgid: number) => void;
  /** Test seam: how the lock is rewritten (default `updateLock`). */
  lockUpdate?: (lockPath: string, info: LockInfo) => void;
  /** Test seam: called after report.json is written, before the lock is released. */
  onFinalise?: () => void;
  /** Test seam: called inside a completed run's release, right after its lock is moved. */
  afterReleaseMove?: () => void;
  /** Test seam: how the dependency copy command runs (default `spawnSync`). */
  dependencyExec?: Exec;
  /** Test seam: called once the lock is taken, before the run checks for a clean; awaited. */
  afterLockAcquired?: () => void | Promise<void>;
}

export interface RunReport {
  ok: boolean;
  profile: string;
  variant: string;
  namespace: string;
  variantDir: string;
  lockPath: string;
  runId?: string;
  runDir?: string;
  stageRoot?: string;
  files?: { shared: number; overlay: number };
  dependencies?: CopyDependenciesResult;
  /** The Node that resolved the required packages (review R3). */
  resolver?: ResolverInfo;
  layoutProblems?: string[];
  /** Seconds per phase. */
  timings: Record<string, number>;
  error?: string;
  /** The signal that stopped the run, if one did. */
  aborted?: string;
}

const DEFAULT_STEPS = [['bun', 'run', 'build']];
const KILL_GRACE_MS = 5000;
const LOG_TAIL_LINES = 25;

/**
 * The environment without any `GIT_` variable. A git hook (pre-push runs the tests) exports
 * `GIT_DIR` and `GIT_INDEX_FILE`, which override `git -C <dir>`: inherited, they would make
 * git read the hook's repository instead of the checkout named.
 */
export function gitEnvFree(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return Object.fromEntries(Object.entries(env).filter(([key]) => !key.startsWith('GIT_')));
}

/** `git ls-files --cached --others --exclude-standard`, files that exist, sorted. */
export function listCheckoutFiles(checkoutRoot: string): string[] {
  const out = execFileSync(
    'git',
    ['-C', checkoutRoot, 'ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: gitEnvFree(process.env) },
  );
  const files = new Set(out.split('\0').filter((file) => file !== ''));
  return [...files]
    .filter((file) => {
      try {
        lstatSync(path.join(checkoutRoot, file));
        return true;
      } catch {
        return false; // tracked but deleted in the working tree: the build cannot see it either
      }
    })
    .sort();
}

/** Every file below `dir`, relative POSIX paths, sorted: a profile outside any repository. */
export function listTreeFiles(dir: string): string[] {
  const out: string[] = [];
  const walk = (absolute: string, relative: string) => {
    for (const entry of readdirSync(absolute, { withFileTypes: true })) {
      const next = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(path.join(absolute, entry.name), next);
      else out.push(next);
    }
  };
  walk(dir, '');
  return out.sort();
}

/** The source of a registry profile: the root's course content, or its own folder. */
export function registryProfileSource(
  checkoutRoot: string,
  checkoutFiles: readonly string[],
  profile: ProfileDefinition,
): ProfileSource {
  if (profile.dir === '') {
    return { id: profile.id, dir: checkoutRoot, files: courseContentFiles(checkoutFiles) };
  }
  const files = filesUnder(checkoutFiles, profile.dir);
  if (files.length === 0) throw new Error(`Profile ${profile.id}: ${profile.dir} holds no files`);
  return { id: profile.id, dir: path.join(checkoutRoot, profile.dir), files };
}

export interface NamespaceInfo {
  checkoutReal: string;
  /** PROFILE_BUILD_DIR or `<TMPDIR>/lc-profile-build`, as written. */
  lexicalBase: string;
  base: string;
  namespace: string;
  variant: string;
  variantDir: string;
  lockPath: string;
}

/** Where a run of these options lives. Throws on an invalid profile id. Creates nothing. */
export function namespaceFor({
  checkoutRoot,
  profile,
  env,
  systemTmp = tmpdir(),
}: Pick<RunProfileOptions, 'checkoutRoot' | 'profile' | 'env' | 'systemTmp'>): NamespaceInfo {
  const checkoutReal = realpathSync(checkoutRoot);
  const lexicalBase = profileBuildBase(env, systemTmp);
  const base = realOrResolved(lexicalBase);
  const namespace = path.join(base, checkoutId(checkoutReal));
  const variant = variantId(profile.id, env);
  return {
    checkoutReal,
    lexicalBase,
    base,
    namespace,
    variant,
    variantDir: path.join(namespace, variant),
    lockPath: path.join(namespace, `${variant}.lock`),
  };
}

function copyInto(fromRoot: string, toRoot: string, files: readonly string[]): void {
  for (const file of files) {
    const target = path.join(toRoot, file);
    mkdirSync(path.dirname(target), { recursive: true });
    copyFileSync(path.join(fromRoot, file), target);
  }
}

function tail(file: string): string {
  if (!existsSync(file)) return '';
  return readFileSync(file, 'utf8').trimEnd().split('\n').slice(-LOG_TAIL_LINES).join('\n');
}

interface StepHooks {
  /** Registers the step's process group; the step is held until this returns. */
  onStart: (pgid: number) => void;
  /** Called once the step has been let go (test seam). */
  afterStart?: (pgid: number) => void;
  /** Called once the step and its group are gone. */
  onEnd: () => void;
}

/**
 * The shell that holds a step back until its runner has registered it (Codex CP1
 * corrective, C7). It reads one line from the runner; only `go` lets it `exec` the step
 * (same pid, same process group). A runner that dies before registering the group closes
 * the pipe, the read fails, and the step never starts: no child the lock does not know
 * of can write into the stage.
 */
const GATE = 'IFS= read -r go || exit 97; [ "$go" = go ] || exit 97; exec "$0" "$@" </dev/null';
export const GATE_EXIT = 97;

/**
 * Opens a step's log for writing: a new file, created exclusively (a link planted at its
 * name is refused, not followed), in a logs folder that is a real folder inside the run
 * folder (C4).
 */
function openLog(logFile: string, runDir: string): number {
  const logs = path.dirname(logFile);
  const stat = lstatSync(logs);
  if (
    stat.isSymbolicLink() ||
    !stat.isDirectory() ||
    realpathSync(logs) !== path.join(runDir, 'logs')
  ) {
    throw new Error(`Refusing to write ${logFile}: ${logs} is not the run's own logs folder`);
  }
  return openSync(logFile, 'wx');
}

/** Runs one command in its own process group, logging to `logFile`; kills it on abort. */
function runStep(
  command: string[],
  cwd: string,
  env: Record<string, string>,
  logFile: string,
  signal: AbortSignal | undefined,
  hooks: StepHooks,
): Promise<void> {
  signal?.throwIfAborted();
  const fd = openLog(logFile, path.dirname(path.dirname(logFile)));
  return new Promise((resolve, reject) => {
    let child: ReturnType<typeof spawn>;
    try {
      // POSIX only, like the process groups (`process.kill(-pgid)`) the tool relies on.
      child = spawn('/bin/sh', ['-c', GATE, ...command], {
        cwd,
        env,
        detached: true,
        stdio: ['pipe', fd, fd],
      });
    } finally {
      closeSync(fd);
    }
    child.stdin?.on('error', () => {}); // a step that is already gone cannot read its go
    let killTimer: NodeJS.Timeout | undefined;
    const kill = (sig: NodeJS.Signals) => {
      try {
        if (child.pid) process.kill(-child.pid, sig);
      } catch {
        // already gone
      }
    };
    const onAbort = () => {
      if (killTimer) return; // already stopping
      kill('SIGTERM');
      killTimer = setTimeout(() => kill('SIGKILL'), KILL_GRACE_MS);
    };
    // Listen before anything else can run: an abort that arrives while the step is being
    // published (lock, hooks) must still reach the child's process group.
    signal?.addEventListener('abort', onAbort, { once: true });
    let startError: Error | undefined;
    try {
      if (child.pid) hooks.onStart(child.pid);
      child.stdin?.end('go\n'); // registered: only now may the step start
    } catch (error) {
      // Its process group cannot be protected: it never starts; fail when it is gone.
      startError = error as Error;
      child.stdin?.destroy();
      kill('SIGKILL');
    }
    if (!startError && child.pid) hooks.afterStart?.(child.pid);
    if (signal?.aborted) onAbort();
    child.on('error', (error) => reject(new Error(`${command.join(' ')}: ${error.message}`)));
    child.on('close', (code, sig) => {
      signal?.removeEventListener('abort', onAbort);
      if (killTimer) clearTimeout(killTimer);
      kill('SIGKILL'); // anything the step left running in its group goes with it
      let endError: Error | undefined;
      try {
        hooks.onEnd();
      } catch (error) {
        endError = error as Error;
      }
      if (startError) {
        return reject(
          new Error(
            `${command.join(' ')} was stopped: could not record its process group in the lock: ${startError.message}`,
          ),
        );
      }
      if (signal?.aborted) return reject(signal.reason);
      if (endError) {
        return reject(
          new Error(
            `${command.join(' ')}: could not clear its process group from the lock: ${endError.message}`,
          ),
        );
      }
      if (code === 0) return resolve();
      const why = sig ? `was killed by ${sig}` : `exited with code ${code}`;
      reject(new Error(`${command.join(' ')} ${why}. Log ${logFile}:\n${tail(logFile)}`));
    });
  });
}

function seconds(since: number): number {
  return Math.round((performance.now() - since) / 100) / 10;
}

function failedReport(profile: string, error: unknown): RunReport {
  return {
    ok: false,
    profile,
    variant: '',
    namespace: '',
    variantDir: '',
    lockPath: '',
    timings: {},
    error: (error as Error).message,
  };
}

/** Stages, builds and marks one profile variant. Never throws for a failed run. */
export async function runProfile(options: RunProfileOptions): Promise<RunReport> {
  const { profile, signal, log = () => {}, now = () => new Date() } = options;
  let where: NamespaceInfo;
  try {
    where = namespaceFor(options);
  } catch (error) {
    return failedReport(profile.id, error);
  }
  const report: RunReport = {
    ok: false,
    profile: profile.id,
    variant: where.variant,
    namespace: where.namespace,
    variantDir: where.variantDir,
    lockPath: where.lockPath,
    timings: {},
  };
  const started = now();
  const lock: LockInfo = {
    pid: process.pid,
    runId: runDirName(started, process.pid),
    startedAt: started.toISOString(),
    token: randomBytes(8).toString('hex'),
  };
  try {
    // Before anything is created or removed (Codex CP1, F2). The variant folder is checked
    // too: a repository planted inside the namespace or the variant would otherwise be
    // found only after the older variant was removed (review R4).
    assertStagingLocation(where.lexicalBase, where.checkoutReal);
    ensureNamespace(where.base, path.basename(where.namespace), where.checkoutReal);
    assertStagingLocation(where.variantDir, where.checkoutReal);
    acquireLock(where.lockPath, lock, { reclaimStale: options.reclaimStale });
  } catch (error) {
    report.error = (error as Error).message;
    return report;
  }
  const trust: Trust = { folders: [] };
  try {
    const paused = options.afterLockAcquired?.();
    if (paused) await paused; // only a test's pause yields here
    const cleaner = cleaningInProgress(where.namespace);
    if (cleaner !== null) throw new Error(`${where.namespace} is being cleaned by pid ${cleaner}`);
    // After the guard check, before any change: still our lock, in the current namespace.
    assertOwnLock(where.lockPath, lock);
    await stageAndBuild(options, where, lock, report, log, trust);
    report.ok = true;
  } catch (error) {
    if (signal?.aborted) report.aborted = String(signal.reason);
    fail(
      report,
      signal?.aborted ? `Stopped by ${String(signal.reason)}` : (error as Error).message,
    );
  } finally {
    finalise(options, where, lock, report, trust);
  }
  return report;
}

/** A folder the run made, by identity: replacing it (a link, another folder) changes it. */
interface FolderId {
  path: string;
  dev: number;
  ino: number;
}

/** The folders a run made, so its later writes can check they are still the same (D2). */
interface Trust {
  folders: FolderId[];
}

function recordFolders(paths: readonly string[]): FolderId[] {
  return paths.map((folder) => {
    const stat = lstatSync(folder);
    return { path: folder, dev: stat.dev, ino: stat.ino };
  });
}

/**
 * Which of the run's folders are no longer the folders it made (Codex CP1 corrective-2,
 * D2): gone, a link, not a folder, or another folder (device and inode differ). Checked
 * after every child step and before every record, lock update and release, so a step
 * (or anything else) that swaps the variant for a link can never steer a write, a
 * withdrawal or a release outside it.
 */
function replacedFolders(folders: readonly FolderId[]): string[] {
  return folders.flatMap(({ path: folder, dev, ino }) => {
    try {
      const stat = lstatSync(folder);
      if (!stat.isSymbolicLink() && stat.isDirectory() && stat.dev === dev && stat.ino === ino) {
        return [];
      }
    } catch {
      // gone: replaced too
    }
    return [`${folder} was replaced after the run made it`];
  });
}

function fail(report: RunReport, message: string): void {
  report.ok = false;
  report.error = report.error ? `${report.error}\n${message}` : message;
}

/**
 * Writes the run's report.json without following anything a step planted (Codex CP1
 * corrective, C4): the run folder must be a real folder, reached through no link, inside
 * the namespace; the report goes to an exclusively created temporary file that is then
 * renamed over the name, and a link at the name is refused, so neither a symbolic nor a
 * hard link at `report.json` carries the write anywhere else.
 */
function writeRunReport(runDir: string, namespace: string, report: RunReport): void {
  const stat = lstatSync(runDir);
  const real = realpathSync(runDir);
  if (
    stat.isSymbolicLink() ||
    !stat.isDirectory() ||
    real !== runDir ||
    !isInside(real, realpathSync(namespace))
  ) {
    throw new Error(`${runDir} is not a real folder inside ${namespace}`);
  }
  writeFileThroughTemporary(
    path.join(runDir, 'report.json'),
    `${JSON.stringify(report, null, 2)}\n`,
  );
}

/**
 * The end of every run that took the lock (Codex CP1, F3 and F7; review R1 and R2;
 * Codex CP1 corrective, C3 and C4).
 *
 *   1. A failed run withdraws its own RUN-COMPLETE and BUILD-OK, while it still owns
 *      the variant.
 *   2. report.json is written (`writeRunReport`), after the withdrawal, so it says what
 *      is on disk; if it cannot be written the run fails and the withdrawal is repeated.
 *   3. A run that is still ok writes RUN-COMPLETE, the positive record reuse needs; if it
 *      cannot, the run fails. Nothing else ever makes output reusable, so a failure that
 *      cannot even remove the marker still leaves nothing to reuse.
 *   4. The lock is released. A completed run releases it by moving it, atomically and
 *      only if it is still this run's, to `RELEASED` in its own run folder: the last
 *      proof reuse needs, which a missing lock or a failed rename never leaves (Codex
 *      CP1 corrective-2, D1). That move hands the variant over: after it, the run changes
 *      nothing anywhere, even if it then finds a problem (corrective-3, E1). A failed run's lock is removed. A release that fails makes the
 *      run fail, so both records are withdrawn again (only this run's own) and its report
 *      rewritten; even where nothing can be withdrawn, there is no `RELEASED`.
 *
 * Each step runs whatever the one before it did, so a report that cannot be written
 * never keeps the lock.
 */
function finalise(
  options: RunProfileOptions,
  where: NamespaceInfo,
  lock: LockInfo,
  report: RunReport,
  trust: Trust,
): void {
  // Nothing is written, withdrawn or released through a folder that was replaced (D2).
  const trusted = (): boolean => {
    const replaced = replacedFolders(trust.folders);
    if (replaced.length === 0) return true;
    const why = `${replaced.join('; ')}: nothing is written, withdrawn or released through it`;
    if (!report.error?.includes(why)) fail(report, why);
    return false;
  };
  const settle = () => {
    if (report.ok || !report.runId || !trusted()) return;
    for (const withdrawal of [
      withdrawCompletion(where.variantDir, report.runId),
      withdrawMarker(where.variantDir, report.runId),
    ]) {
      if (withdrawal && !report.error?.includes(withdrawal)) fail(report, withdrawal);
    }
  };
  const writeReport = (): boolean => {
    if (!report.runDir || !trusted() || !existsSync(report.runDir)) return true;
    try {
      writeRunReport(report.runDir, where.namespace, report);
      return true;
    } catch (error) {
      fail(
        report,
        `could not write ${path.join(report.runDir, 'report.json')}: ${(error as Error).message}`,
      );
      return false;
    }
  };
  settle();
  if (!writeReport()) settle();
  if (report.ok && report.runId && trusted()) {
    try {
      writeCompletion(where.variantDir, report.runId, lock.token ?? '');
    } catch (error) {
      fail(report, `could not record the run as complete: ${(error as Error).message}`);
      settle();
      writeReport();
    }
  }
  try {
    options.onFinalise?.();
  } finally {
    // A completed run's release is its proof (D1); a failed run's lock is just removed.
    // The lock lives in the namespace: through a replaced namespace nothing is released;
    // with a replaced variant (the run has failed) the lock is removed, but no proof is
    // written into the variant (D2).
    const allTrusted = trusted();
    const namespaceTrusted = replacedFolders(trust.folders.slice(0, 1)).length === 0;
    // Set the moment the lock is moved: from then on the variant may be a next run's
    // or a clean's, and this run changes nothing more anywhere (Codex CP1 corrective-3,
    // E1). Its failure is then only in the report it returns.
    let handedOver = false;
    const released = !namespaceTrusted
      ? null
      : allTrusted && report.ok && report.runId
        ? releaseInto(where.lockPath, lock, path.join(report.runDir!, RELEASE_FILE), () => {
            handedOver = true;
            options.afterReleaseMove?.();
          })
        : releaseOwnLock(where.lockPath, lock);
    if (released) {
      fail(report, released);
      if (!handedOver) {
        settle();
        writeReport();
      }
    }
  }
}

/**
 * Records the running step's process group in the lock, and clears it afterwards. A
 * failure is not logged and passed over: without the group in the lock, a runner killed
 * outright would leave a build that nothing protects, so the step is stopped and the run
 * fails (Codex CP1, F7).
 */
function lockHooks(
  lockPath: string,
  lock: LockInfo,
  lockUpdate: (lockPath: string, info: LockInfo) => void,
): StepHooks {
  return {
    onStart: (pgid) => lockUpdate(lockPath, { ...lock, pgid }),
    onEnd: () => lockUpdate(lockPath, lock),
  };
}

/** The stage's dependencies: copied, then checked (`profile-deps.ts`). */
function copyAndCheckDependencies(
  options: RunProfileOptions,
  where: NamespaceInfo,
  report: RunReport,
  runDir: string,
  stageRoot: string,
): void {
  report.dependencies = copyDependencies({
    from: path.join(where.checkoutReal, 'node_modules'),
    to: path.join(stageRoot, 'node_modules'),
    runDir,
    method: options.dependencyCopy,
    signal: options.signal,
    ...(options.dependencyExec ? { exec: options.dependencyExec } : {}),
  });
  report.layoutProblems = checkDependencyLayout({
    stageRoot,
    checkoutNodeModules: path.join(where.checkoutReal, 'node_modules'),
    checkoutRoot: where.checkoutReal,
    onResolver: (info) => (report.resolver = info),
  });
}

async function stageAndBuild(
  options: RunProfileOptions,
  where: NamespaceInfo,
  lock: LockInfo,
  report: RunReport,
  log: (line: string) => void,
  trust: Trust,
): Promise<void> {
  const { profile, env, signal } = options;
  const runId = lock.runId;
  let phase = performance.now();
  // Invalidate first: once this returns, no older output of this variant is servable.
  if (existsSync(where.variantDir)) {
    assertStagingLocation(where.variantDir, where.checkoutReal);
    assertRemovable(where.variantDir, where.namespace);
    assertNoRepositoryIn(where.variantDir); // Codex CP1 corrective, C2
    rmSync(where.variantDir, { recursive: true, force: true });
  }
  const runDir = path.join(where.variantDir, runId);
  const stageRoot = path.join(runDir, 'root');
  // Not recursive above the variant: a namespace that is gone is never made again here.
  for (const dir of [where.variantDir, runDir, stageRoot]) mkdirSync(dir, { mode: 0o700 });
  for (const dir of [path.join(runDir, 'tmp'), path.join(runDir, 'logs')]) mkdirSync(dir);
  Object.assign(report, { runId, runDir, stageRoot });
  // From here on, every record, lock update and release first checks these folders (D2).
  // root/ is every step's working folder and tmp/ its TMPDIR: recorded too (E2).
  trust.folders = recordFolders([
    where.namespace,
    where.variantDir,
    runDir,
    stageRoot,
    path.join(runDir, 'tmp'),
    path.join(runDir, 'logs'),
  ]);
  const assertTrusted = () => {
    const replaced = replacedFolders(trust.folders);
    if (replaced.length > 0) throw new Error(replaced.join('; '));
  };
  const repository = findRepositoryAbove(stageRoot);
  if (repository) throw new Error(`There is a repository above the stage: ${repository}`);

  const checkoutFiles = options.checkoutFiles ?? listCheckoutFiles(where.checkoutReal);
  const plan = planStageCopy({
    checkoutFiles,
    overlayFiles: profile.files,
    overlayLabel: path.relative(where.checkoutReal, profile.dir) || profile.dir,
  });
  copyInto(where.checkoutReal, stageRoot, plan.shared);
  copyInto(profile.dir, stageRoot, plan.overlay);
  report.files = { shared: plan.shared.length, overlay: plan.overlay.length };
  report.timings.files = seconds(phase);
  log(`staged ${plan.shared.length} shared + ${plan.overlay.length} profile files in ${stageRoot}`);

  signal?.throwIfAborted();
  phase = performance.now();
  const lockUpdate = (lockPath: string, info: LockInfo) => {
    assertTrusted();
    (options.lockUpdate ?? updateLock)(lockPath, info);
  };
  // The copy's children run synchronously and cannot be registered: until they are done,
  // a dead runner's lock may not be recovered automatically (Codex CP1 corrective, C7).
  lockUpdate(where.lockPath, { ...lock, unregisteredChild: 'the dependency copy' });
  let copyError: unknown;
  try {
    copyAndCheckDependencies(options, where, report, runDir, stageRoot);
  } catch (error) {
    copyError = error;
  }
  try {
    lockUpdate(where.lockPath, lock);
  } catch (error) {
    // Both are reported: the copy's failure is the cause, not the lock's (review of C7).
    const cause = copyError ? `${(copyError as Error).message}\n` : '';
    throw new Error(`${cause}${(error as Error).message}`, { cause: error });
  }
  if (copyError) throw copyError;
  report.timings.dependencies = seconds(phase);
  log(`dependencies: ${report.dependencies!.method} (${report.dependencies!.command})`);
  if (report.layoutProblems!.length > 0) {
    throw new Error(
      `Stage dependencies are not the stage's own:\n  ${report.layoutProblems!.join('\n  ')}`,
    );
  }

  const distDir = path.join(stageRoot, 'dist');
  const childEnv = stageEnv(env, {
    profile: profile.id,
    tmpDir: path.join(runDir, 'tmp'),
    distDir,
    checkoutRoot: where.checkoutReal,
  });
  const hooks = lockHooks(where.lockPath, lock, lockUpdate);
  const withSeam = (base: StepHooks, kind: 'build' | 'after', index: number): StepHooks => ({
    onStart: base.onStart,
    afterStart: (pgid) => options.onStepStart?.(kind, index, pgid),
    onEnd: base.onEnd,
  });
  phase = performance.now();
  for (const [index, step] of (options.steps ?? DEFAULT_STEPS).entries()) {
    log(`step: ${step.join(' ')}`);
    const logFile = path.join(runDir, 'logs', `build-${index}.log`);
    assertTrusted(); // before a child is given root/ and tmp/ (E2)
    await runStep(step, stageRoot, childEnv, logFile, signal, withSeam(hooks, 'build', index));
  }
  report.timings.build = seconds(phase);
  signal?.throwIfAborted();
  assertTrusted(); // before dist/ is read through root/ (E2)
  const manifest = distManifest(distDir);
  const notBuild = buildOutputProblems(manifest);
  if (notBuild.length > 0) throw new Error(`The build steps passed but ${notBuild.join('; ')}`);
  assertTrusted();
  writeMarker(where.variantDir, runId, manifest);
  log(`BUILD-OK ${runId}`);

  phase = performance.now();
  for (const [index, step] of (options.afterBuild ?? []).entries()) {
    assertTrusted();
    const problems = verifyBuilt(where.variantDir, runId, distDir);
    if (problems.length > 0)
      throw new Error(`Refusing to serve ${stageRoot}: ${problems.join('; ')}`);
    log(`after build: ${step.join(' ')}`);
    const logFile = path.join(runDir, 'logs', `after-${index}.log`);
    await runStep(step, stageRoot, childEnv, logFile, signal, withSeam(hooks, 'after', index));
  }
  if (options.afterBuild?.length) report.timings.afterBuild = seconds(phase);
}
