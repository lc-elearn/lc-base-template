/**
 * profile-mutation-step.ts — the proof `profile:mutations --apply` needs before it changes
 * a file, and the only way it can (Codex CP2 review, finding 1).
 *
 * The command edits course files in its working folder. Every folder that merely looks
 * right holds the same files: the profile's source in the checkout, a copy, a completed
 * stage, another run's. So nothing about the folder, its name or the environment is taken
 * as permission. The process must BE the step that a live run is running now:
 *
 *   - its working folder is the stage the matrix named, by its canonical path, reached
 *     through no link, laid out as the stage tool lays one out, under no repository;
 *   - the variant's lock is there and names this very run: the run folder's name is made
 *     from the lock's own pid and start time, and it carries its token;
 *   - the lock's runner is alive and is this process's parent, and the process group the
 *     lock records is the one this process leads;
 *   - the run is unfinished: no `BUILD-OK`, `RUN-COMPLETE` or `RELEASED`, and no clean.
 *
 * NO RACE AT THE START. The stage tool holds each step at a gate until its process group
 * is in the lock (`profile-run.ts`, GATE), then lets the same process go on as the step.
 * A step therefore never sees a lock without its group: one that does is not that step,
 * and is refused at once. There is nothing to wait for or to try again.
 *
 * CHECKED AGAIN BEFORE EACH WRITE. `AuthorisedStage` is the only writer the mutations are
 * and the suite's step are given. Each write or rename first repeats every check, requires the same lock and the
 * same folders as at the start, and requires its target to be the stage's own file: no
 * link on the way, no second hard link. What remains is the instant between a check and
 * the call after it, the limit the stage tool itself states.
 */
import { lstatSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { cleaningInProgress } from './profile-clean';
import { findRepositoryAbove } from './profile-deps';
import { recordFolders, replacedFolders, type FolderId } from './profile-folders';
import { processIsAlive, readLock, type LockInfo } from './profile-lock';
import { COMPLETION_FILE, MARKER_FILE, RELEASE_FILE } from './profile-manifest';
import { NAMESPACE_NAME_PATTERN } from './profile-namespace';
import { runDirName, variantId } from './profile-stage-paths';

/** The one profile the mutations are written for. */
export const MUTATED_PROFILE = 'rtl-ar';

/** What the process asking to change a stage is. */
export interface StepProcess {
  cwd: string;
  pid: number;
  ppid: number;
  env: Readonly<Record<string, string | undefined>>;
}

/** Writes inside one stage, each only while it is still this process's to change. */
export interface StageWriter {
  /** Replaces the text of an existing file. */
  write: (file: string, text: string) => void;
  /** Renames a folder or file to a name that is free. */
  rename: (from: string, to: string) => void;
}

export interface AuthorisedStage extends StageWriter {
  root: string;
  /** Writes a new file in the run's own `tmp/`, beside the stage; never over another. */
  record: (name: string, text: string) => void;
}

interface StageLayout {
  root: string;
  runDir: string;
  variantDir: string;
  namespace: string;
  lockPath: string;
}

function layoutOf(root: string): StageLayout {
  const runDir = path.dirname(root);
  const variantDir = path.dirname(runDir);
  return {
    root,
    runDir,
    variantDir,
    namespace: path.dirname(variantDir),
    lockPath: `${variantDir}.lock`,
  };
}

/** Whether anything is at `target`, a dangling link included. */
function isThere(target: string): boolean {
  return lstatSync(target, { throwIfNoEntry: false }) !== undefined;
}

/** Why the folder is not the stage named, or not laid out as a stage. */
function locationProblem(stage: string | undefined, me: StepProcess): string | undefined {
  if (stage === undefined || !path.isAbsolute(stage) || path.normalize(stage) !== stage) {
    return 'no stage was named by its full path';
  }
  let real: string;
  try {
    real = realpathSync(stage);
  } catch (error) {
    return `${stage} is not a stage: ${(error as Error).message}`;
  }
  if (real !== stage) return `${stage} is not the stage itself: it is reached as ${real}`;
  if (realpathSync(me.cwd) !== stage) return `${me.cwd} is not the stage named, ${stage}`;
  const { runDir, variantDir, namespace } = layoutOf(stage);
  const isLaidOut =
    path.basename(stage) === 'root' &&
    /^run-\d{8}T\d{9}Z-\d+$/.test(path.basename(runDir)) &&
    path.basename(variantDir) === variantId(MUTATED_PROFILE, me.env) &&
    NAMESPACE_NAME_PATTERN.test(path.basename(namespace));
  if (!isLaidOut) return `${stage} is not a stage of ${MUTATED_PROFILE} in this mode and base`;
  const repository = findRepositoryAbove(stage);
  if (repository) return `${stage} is not a stage: ${repository} is above it`;
  if (me.env.LC_PROFILE !== MUTATED_PROFILE || me.env.TMPDIR !== path.join(runDir, 'tmp')) {
    return 'this process was not given a stage’s environment';
  }
  return undefined;
}

/** Why the lock does not show this process as its run's running step. */
function lockProblem(
  { lockPath, runDir }: StageLayout,
  lock: LockInfo | null,
  me: StepProcess,
): string | undefined {
  if (lock === null) return `there is no lock at ${lockPath}: no run holds this stage`;
  const runId = path.basename(runDir);
  const started = new Date(lock.startedAt);
  const isOwnRun =
    lock.runId === runId &&
    !Number.isNaN(started.getTime()) &&
    runDirName(started, lock.pid) === runId &&
    /^[0-9a-f]{16}$/.test(lock.token ?? '');
  if (!isOwnRun) return `the lock is held by ${lock.runId}, not a complete record of ${runId}`;
  if (lock.unregisteredChild !== undefined) {
    return `the run is waiting on ${lock.unregisteredChild}, not running a step`;
  }
  if (!processIsAlive(lock.pid)) return `the run's runner, pid ${lock.pid}, is gone`;
  if (lock.pgid === undefined) return 'the run has no running step';
  if (lock.pgid !== me.pid || lock.pid !== me.ppid) {
    return (
      `pid ${me.pid} (parent ${me.ppid}) is not the running step: the lock records ` +
      `process group ${lock.pgid} of runner ${lock.pid}`
    );
  }
  return undefined;
}

/** Why the run is over, or being removed. */
function finishedProblem({ runDir, variantDir, namespace }: StageLayout): string | undefined {
  const records = [
    path.join(variantDir, MARKER_FILE),
    path.join(variantDir, COMPLETION_FILE),
    path.join(runDir, RELEASE_FILE),
  ].filter(isThere);
  if (records.length > 0) return `the run is not being built: ${records.join(', ')} exists`;
  return cleaningInProgress(namespace) === null
    ? undefined
    : `${namespace} is being cleaned by profile:clean`;
}

/** The stage's lock, after every check on this process and its run. Changes nothing. */
function checkStep(stage: string | undefined, me: StepProcess): LockInfo {
  const refuse = (problem: string): never => {
    throw new Error(`profile:mutations changes only its own running stage: ${problem}`);
  };
  const misplaced = locationProblem(stage, me);
  if (misplaced) return refuse(misplaced);
  const layout = layoutOf(stage!);
  const lockStat = lstatSync(layout.lockPath, { throwIfNoEntry: false });
  if (lockStat && !lockStat.isFile()) return refuse(`${layout.lockPath} is not a regular file`);
  const lock = readLock(layout.lockPath);
  const problem = lockProblem(layout, lock, me) ?? finishedProblem(layout);
  return problem ? refuse(problem) : lock!;
}

/** Why `file` is not the stage's own, as it is now. `''` is the stage itself. */
function assertOwnEntry(root: string, file: string): void {
  const target = path.join(root, file);
  if (path.isAbsolute(file) || path.normalize(file) !== file || file.startsWith('..')) {
    throw new Error(`Refusing to change ${file}: not a plain path inside the stage`);
  }
  if (realpathSync(target) !== target) {
    throw new Error(`Refusing to change ${target}: it is reached as ${realpathSync(target)}`);
  }
}

/**
 * The stage `me` may change, or an error saying why it may change nothing. Reads only;
 * the returned writer repeats the checks before each change.
 */
export function authoriseMutationStep(stage: string | undefined, me: StepProcess): AuthorisedStage {
  const lock = checkStep(stage, me);
  const root = stage!;
  const { runDir, variantDir, namespace } = layoutOf(root);
  const folders: FolderId[] = recordFolders([
    namespace,
    variantDir,
    runDir,
    root,
    path.join(runDir, 'tmp'),
  ]);
  const assertStill = (): void => {
    const now = checkStep(root, me);
    const replaced = replacedFolders(folders);
    if (replaced.length > 0) throw new Error(replaced.join('; '));
    if (JSON.stringify(now) !== JSON.stringify(lock)) {
      throw new Error('The run’s lock changed after this step was authorised');
    }
  };
  return {
    root,
    write: (file, text) => {
      assertOwnEntry(root, file);
      const target = path.join(root, file);
      const stat = lstatSync(target);
      if (!stat.isFile() || stat.nlink !== 1) {
        throw new Error(`Refusing to change ${target}: not a file of the stage’s own`);
      }
      assertStill();
      writeFileSync(target, text);
    },
    rename: (from, to) => {
      assertOwnEntry(root, from);
      assertOwnEntry(root, path.dirname(to));
      if (isThere(path.join(root, to))) throw new Error(`Refusing to replace ${to}`);
      assertStill();
      renameSync(path.join(root, from), path.join(root, to));
    },
    record: (name, text) => {
      if (name !== path.basename(name)) throw new Error(`${name} is not a plain file name`);
      assertStill();
      writeFileSync(path.join(runDir, 'tmp', name), text, { flag: 'wx' });
    },
  };
}
