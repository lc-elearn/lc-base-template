/**
 * profile-clean.ts — `profile:clean`: remove this checkout's namespace, safely against
 * runs and against other cleans (RTL PR 6 plan, §3.2 item 10; Codex CP1, F1).
 *
 * THE GUARD LIVES OUTSIDE WHAT IS DELETED. A clean holds `<base>/<checkout-id>.clean`,
 * beside the namespace, for its whole duration. (It used to live inside the namespace,
 * where a recursive removal could delete it while the rest was still being removed, and
 * a run starting then found no guard: Codex reproduced the run's live lock being lost.)
 *
 * A clean, in order:
 *
 *   1. takes the guard, atomically; a live holder refuses it. A dead holder's guard is
 *      recovered only inside a second exclusive guard (`.clean.recover`), and only if it
 *      is still the very guard judged dead, so a replacement owner's guard is never
 *      removed;
 *   2. refuses if any lock or reclaim guard in the namespace is live (a runner, or a
 *      runner's build process group);
 *   3. renames the namespace aside (`<id>.removing-<token>`) in one atomic step, then
 *      deletes the aside copy, still holding the guard; a dead clean's aside copies go too;
 *   4. releases the guard, if it is still its own.
 *
 * A run takes its variant lock, then refuses while a guard exists, then checks that the
 * lock it took is still there and still its own, and only then changes anything. Every
 * order of the two is safe: a run that took its lock before step 2 makes the clean
 * refuse; one that took it after step 2 either finds the guard (the clean has not let go
 * yet) or, if it looks only once the clean has let go, finds its lock gone with the
 * renamed namespace, and stops without touching what a later run made (Codex CP1
 * corrective, C1: a runner paused between taking its lock and checking for the guard
 * used to remove the next run's stage). A run that starts during step 3 finds no
 * namespace to lock in, or the guard, and stops.
 *
 * Unrelated checkouts have their own guards, and runs never take the guard, so neither
 * other checkouts nor parallel variants of this one are serialised by it.
 */
import { randomBytes } from 'node:crypto';
import {
  lstatSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  unlinkSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  createExclusive,
  lockIsLive,
  processIsAlive,
  readLock,
  type Liveness,
} from './profile-lock';
import {
  assertStagingLocation,
  baseProblems,
  namespaceProblems,
  realOrResolved,
} from './profile-namespace';
import { checkoutId, isInside, profileBuildBase } from './profile-stage-paths';

/** Where a clean of `namespace` keeps its guard: beside the namespace, never inside it. */
export function cleaningGuardPath(namespace: string): string {
  return `${namespace}.clean`;
}

interface GuardRead {
  text: string;
  pid: number | null;
}

/**
 * The guard's text and pid; null only when there is no guard. A guard that exists but
 * cannot be read (a folder at its name, no permission) throws: an unreadable guard is
 * never taken for an absent one (Codex CP1 corrective, C1).
 */
function readGuard(guard: string): GuardRead | null {
  let text: string;
  try {
    text = readFileSync(guard, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw new Error(`${guard} cannot be read: ${(error as Error).message}`, { cause: error });
  }
  try {
    const { pid } = JSON.parse(text) as { pid: unknown };
    return { text, pid: Number.isInteger(pid) ? (pid as number) : null };
  } catch {
    return { text, pid: null };
  }
}

/** The pid of a live `profile:clean` of `namespace`, -1 for an unreadable guard, else null. */
export function cleaningInProgress(
  namespace: string,
  isAlive: (pid: number) => boolean = processIsAlive,
): number | null {
  const guard = readGuard(cleaningGuardPath(namespace));
  if (!guard) return null;
  if (guard.pid === null) return -1;
  return isAlive(guard.pid) ? guard.pid : null;
}

/** Points in a clean a test can act at (seam; no effect when absent). */
export type CleanPhase = 'stale-guard-observed' | 'guarded' | 'checked' | 'moved';

/**
 * Recovers a dead clean's guard inside the recovery guard, or throws.
 *
 * A recoverer that dies holding `.clean.recover` is not recovered automatically (review
 * R5): doing so safely needs yet another exclusive guard, or renaming a file that may be
 * live, which the lock rules forbid. It is held only for a few file operations, so this
 * is rare; the error names its holder and whether it still runs, and a person removes it.
 */
function recoverGuard(
  guard: string,
  observed: GuardRead,
  mine: string,
  isAlive: (pid: number) => boolean,
): void {
  const recovery = `${guard}.recover`;
  if (!createExclusive(recovery, mine)) {
    const holder = readGuard(recovery);
    if (holder?.pid != null && isAlive(holder.pid)) {
      throw new Error(`${guard} is being recovered by pid ${holder.pid}; run again later`);
    }
    const who =
      holder?.pid != null ? `pid ${holder.pid}, which is not running` : 'an unreadable holder';
    throw new Error(`${recovery} is held by ${who}; remove ${recovery} by hand`);
  }
  try {
    const current = readGuard(guard);
    if (current && current.text !== observed.text) {
      throw new Error(`${guard} changed while it was being recovered; run again`);
    }
    if (current) unlinkSync(guard);
    if (!createExclusive(guard, mine)) {
      throw new Error(`${guard} was taken by another clean while it was being recovered`);
    }
  } finally {
    unlinkSync(recovery);
  }
}

/** Takes the clean guard for `namespace`; returns the content that marks it as ours. */
function takeCleaningGuard(
  namespace: string,
  isAlive: (pid: number) => boolean,
  onPhase: (phase: CleanPhase) => void,
): string {
  const guard = cleaningGuardPath(namespace);
  const mine = JSON.stringify({
    pid: process.pid,
    token: randomBytes(8).toString('hex'),
    startedAt: new Date().toISOString(),
  });
  if (createExclusive(guard, mine)) return mine;
  const holder = readGuard(guard);
  if (holder === null) {
    if (createExclusive(guard, mine)) return mine;
    throw new Error(`${namespace} is being cleaned by another run`);
  }
  if (holder.pid === null)
    throw new Error(`${guard} is unreadable; remove it by hand if no clean runs`);
  if (isAlive(holder.pid)) throw new Error(`${namespace} is being cleaned by pid ${holder.pid}`);
  onPhase('stale-guard-observed');
  recoverGuard(guard, holder, mine, isAlive);
  return mine;
}

/** Throws if any lock or reclaim guard in `namespace` belongs to a live run. */
function assertNoLiveRun(namespace: string, liveness: Liveness): void {
  for (const name of readdirSync(namespace)) {
    if (!name.endsWith('.lock') && !name.endsWith('.lock.reclaim')) continue;
    const lockPath = path.join(namespace, name);
    const holder = readLock(lockPath);
    if (holder && lockIsLive(holder, liveness)) {
      throw new Error(
        `${namespace} is in use: profile lock ${lockPath} is held by pid ${holder.pid} (run ${holder.runId})`,
      );
    }
  }
}

/** Aside copies a clean left in `base` for this namespace: real folders only. */
function asideCopies(base: string, id: string): string[] {
  return readdirSync(base)
    .filter((name) => name.startsWith(`${id}.removing-`))
    .map((name) => path.join(base, name))
    .filter((aside) => {
      const stat = lstatSync(aside);
      return stat.isDirectory() && !stat.isSymbolicLink();
    });
}

/**
 * Why an aside copy may not be removed (review R6): it must be this user's, resolve to
 * itself, and not contain or sit inside the checkout. Checked for all before removing any.
 */
export function asideProblems(
  aside: string,
  checkoutReal: string,
  uid: number | undefined,
): string[] {
  const stat = lstatSync(aside);
  const problems: string[] = [];
  if (uid !== undefined && stat.uid !== uid)
    problems.push(`${aside} is owned by uid ${stat.uid}, not ${uid}`);
  const real = realpathSync(aside);
  if (real !== path.resolve(aside)) problems.push(`${aside} resolves to ${real}, not itself`);
  if (isInside(real, checkoutReal) || isInside(checkoutReal, real)) {
    problems.push(`${aside} and the checkout ${checkoutReal} must not contain each other`);
  }
  return problems;
}

export interface CleanOptions extends Liveness {
  checkoutRoot: string;
  env: Record<string, string | undefined>;
  systemTmp?: string;
  /** Test seam: called at each phase of the clean. */
  onPhase?: (phase: CleanPhase) => void;
  /** Test seam: how a tree is removed (default recursive `rmSync`). */
  removeTree?: (target: string) => void;
  /** The user every folder it removes must belong to; default this process's. */
  uid?: number;
}

function exists(target: string): boolean {
  try {
    lstatSync(target);
    return true;
  } catch {
    return false;
  }
}

/** Removes this checkout's namespace, and nothing else. Refuses while a run is live. */
export function cleanNamespace({
  checkoutRoot,
  env,
  systemTmp = tmpdir(),
  onPhase = () => {},
  removeTree = (target) => rmSync(target, { recursive: true, force: true }),
  uid = process.getuid?.(),
  ...liveness
}: CleanOptions): { removed: string | null } {
  const checkoutReal = realpathSync(checkoutRoot);
  const lexicalBase = profileBuildBase(env, systemTmp);
  assertStagingLocation(lexicalBase, checkoutReal);
  const base = realOrResolved(lexicalBase);
  const unsafeBase = baseProblems(base, { uid });
  if (unsafeBase.length > 0) throw new Error(`Refusing to clean: ${unsafeBase.join('; ')}`);
  const id = checkoutId(checkoutReal);
  const namespace = path.join(base, id);
  const hasNamespace = exists(namespace);
  if (!hasNamespace && (!exists(base) || asideCopies(base, id).length === 0)) {
    return { removed: null };
  }
  if (hasNamespace) {
    const problems = namespaceProblems(namespace, checkoutReal, { uid });
    if (problems.length > 0) throw new Error(`Refusing to clean: ${problems.join('; ')}`);
  }
  const mine = takeCleaningGuard(namespace, liveness.isAlive ?? processIsAlive, onPhase);
  let removed: string | null = null;
  try {
    onPhase('guarded');
    // Sampled again under the guard: a clean that won meanwhile may have removed it (R7).
    const stillThere = exists(namespace);
    if (stillThere) {
      const problems = namespaceProblems(namespace, checkoutReal, { uid });
      if (problems.length > 0) throw new Error(`Refusing to clean: ${problems.join('; ')}`);
      assertNoLiveRun(namespace, liveness);
    }
    onPhase('checked');
    const asides = asideCopies(base, id);
    const unsafe = asides.flatMap((aside) => asideProblems(aside, checkoutReal, uid));
    if (unsafe.length > 0) throw new Error(`Refusing to clean: ${unsafe.join('; ')}`);
    if (stillThere) {
      const token = (JSON.parse(mine) as { token: string }).token;
      renameSync(namespace, `${namespace}.removing-${token}`);
      onPhase('moved');
      removed = namespace;
    }
    for (const aside of asideCopies(base, id)) removeTree(aside);
  } finally {
    const guard = cleaningGuardPath(namespace);
    if (readGuard(guard)?.text === mine) unlinkSync(guard);
  }
  return { removed };
}
