/**
 * profile-lock.ts — one run per stage variant at a time (RTL PR 6 plan, §3.2 item 4).
 *
 * `profile:run` holds `<variant>.lock` from staging until its last step (the browser
 * run, when asked) ends, so an active stage cannot be replaced under a test that is
 * using it. A second run of the same variant fails at once, naming the holder.
 *
 * ATOMIC WITH ITS CONTENT. A lock (or guard) is written to a temporary file first and
 * then hard-linked to its name: `link(2)` fails if the name exists, so creation is
 * atomic and no reader ever sees an empty or half-written lock. The temporary file is
 * always removed; the hard link is of the lock's own temporary file, never of anything
 * in a checkout. The owner rewrites its own lock by renaming a new file over it.
 *
 * LIVE MEANS THE RUNNER OR ITS BUILD. Each build step runs in its own process group, and
 * the runner records that group's id (`pgid`) in its lock while the step runs. A runner
 * killed outright (SIGKILL, a crash) cannot kill its step, which goes on writing into
 * the stage; so a lock is live while its runner OR its recorded process group is alive,
 * and only a lock with both gone is stale (CP1 review, finding 2).
 *
 * STALE LOCKS ARE NEVER TAKEN SILENTLY, AND RECLAIMS ARE SERIALISED. A stale lock is
 * reported and kept. Only `--reclaim-stale` replaces it, and only inside an exclusive
 * guard, `<lock>.reclaim`, created atomically: within it the lock is read again, must
 * still be the very lock judged stale and still not live, and only then is it removed
 * and this run's created. The lock is never renamed aside, so a live lock is never
 * moved out of the way, and two reclaimers can never both win (CP1 review, finding 1).
 * A guard left by a crashed reclaimer is reported, naming it, for a person to remove.
 *
 * A lock whose runner died while waiting on a child it could not register (the
 * dependency copy) is never reclaimed or cleaned automatically: `needsManualRecovery`.
 * Build and browser steps cannot start before they are registered (`profile-run.ts`).
 */
import { randomBytes } from 'node:crypto';
import { linkSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';

export interface LockInfo {
  pid: number;
  runId: string;
  startedAt: string;
  /** Random per run: two runs of one process started in the same millisecond still differ. */
  token?: string;
  /** The running build step's process group, while one runs. */
  pgid?: number;
  /**
   * Set while the runner waits on a child it cannot register (the synchronous dependency
   * copy): if the runner dies then, that child may still be writing and nothing records
   * it, so the lock is never reclaimed or cleaned automatically (Codex CP1 corrective, C7).
   */
  unregisteredChild?: string;
}

export interface Liveness {
  /** Whether a pid is a running process; injectable for tests. */
  isAlive?: (pid: number) => boolean;
  /** Whether a process group still has a member; injectable for tests. */
  isGroupAlive?: (pgid: number) => boolean;
}

export interface AcquireOptions extends Liveness {
  /** Replace a lock whose runner and build are gone. Never replaces a live one. */
  reclaimStale?: boolean;
  /** Test seam: runs after a lock is judged stale, before the reclaim guard is taken. */
  beforeReclaim?: () => void;
}

function signalSucceeds(target: number): boolean {
  try {
    process.kill(target, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/** Whether `pid` names a running process (one we may not signal still counts). */
export function processIsAlive(pid: number): boolean {
  return signalSucceeds(pid);
}

/** Whether process group `pgid` still has a member. */
export function processGroupIsAlive(pgid: number): boolean {
  return pgid > 0 && signalSucceeds(-pgid);
}

/** Whether the lock's runner, or the build it recorded, is still running. */
export function lockIsLive(
  info: LockInfo,
  { isAlive = processIsAlive, isGroupAlive = processGroupIsAlive }: Liveness = {},
): boolean {
  return isAlive(info.pid) || (info.pgid !== undefined && isGroupAlive(info.pgid));
}

function describeHolder(info: LockInfo, groupRunning = false): string {
  const group = groupRunning ? `, process group ${info.pgid} still running` : '';
  return `pid ${info.pid} (run ${info.runId}, started ${info.startedAt}${group})`;
}

function isLockInfo(value: unknown): value is LockInfo {
  const candidate = value as Partial<LockInfo> | null;
  return (
    typeof candidate === 'object' &&
    candidate !== null &&
    Number.isInteger(candidate.pid) &&
    typeof candidate.runId === 'string' &&
    typeof candidate.startedAt === 'string' &&
    (candidate.token === undefined || typeof candidate.token === 'string') &&
    (candidate.unregisteredChild === undefined ||
      typeof candidate.unregisteredChild === 'string') &&
    (candidate.pgid === undefined || Number.isInteger(candidate.pgid))
  );
}

/** The lock's contents, null when there is no lock. Throws when it cannot be read. */
export function readLock(lockPath: string): LockInfo | null {
  let text: string;
  try {
    text = readFileSync(lockPath, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = undefined;
  }
  if (!isLockInfo(parsed)) {
    throw new Error(`Profile lock ${lockPath} is unreadable; remove it by hand if no run holds it`);
  }
  return parsed;
}

function sameLock(a: LockInfo, b: LockInfo): boolean {
  return (
    a.pid === b.pid &&
    a.runId === b.runId &&
    a.startedAt === b.startedAt &&
    a.token === b.token &&
    a.pgid === b.pgid &&
    a.unregisteredChild === b.unregisteredChild
  );
}

/**
 * Throws unless `lockPath` holds exactly this run's lock (Codex CP1 corrective, C1). A
 * run calls it after checking for a clean and before it changes anything: a clean that
 * renamed the namespace away took the lock with it, and a later run's lock is not ours.
 */
export function assertOwnLock(lockPath: string, info: LockInfo): void {
  const holder = readLock(lockPath);
  if (!holder || !sameLock(holder, info)) {
    const now = holder ? `held by ${holder.runId}` : 'gone';
    throw new Error(
      `This run no longer holds ${lockPath} (it is ${now}): a clean removed the namespace; run again`,
    );
  }
}

function temporaryNear(target: string): string {
  return `${target}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`;
}

/** Creates `target` with `content` atomically. False when the name already exists. */
export function createExclusive(target: string, content: string): boolean {
  const temporary = temporaryNear(target);
  writeFileSync(temporary, content);
  try {
    linkSync(temporary, target);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') return false;
    throw error;
  } finally {
    unlinkSync(temporary);
  }
}

/**
 * Why a lock that is not live still may not be recovered automatically, or null: its
 * runner died while a child it could not register may still be writing (C7). A person
 * checks that no such process runs, then removes the lock by hand.
 */
export function needsManualRecovery(lockPath: string, info: LockInfo): string | null {
  if (info.unregisteredChild === undefined) return null;
  return (
    `Profile lock ${lockPath}: its runner, pid ${info.pid} (run ${info.runId}), died during ` +
    `${info.unregisteredChild}, which may still be writing into its stage; check that no such ` +
    `process runs, then remove ${lockPath} by hand`
  );
}

/** Replaces a stale lock with this run's, inside the reclaim guard. */
function reclaim(lockPath: string, stale: LockInfo, info: LockInfo, liveness: Liveness): void {
  const guard = `${lockPath}.reclaim`;
  if (!createExclusive(guard, JSON.stringify(info))) {
    let holder = 'unknown';
    try {
      holder = String(readLock(guard)?.pid ?? 'unknown');
    } catch {
      // an unreadable guard is still a guard
    }
    throw new Error(
      `Profile lock ${lockPath} is being reclaimed by another run (guard ${guard}, pid ${holder}); ` +
        'if no run is reclaiming it, remove the guard by hand',
    );
  }
  try {
    const current = readLock(lockPath);
    if (current && (!sameLock(current, stale) || lockIsLive(current, liveness))) {
      throw new Error(`Profile lock ${lockPath} changed while it was being reclaimed; run again`);
    }
    if (current) unlinkSync(lockPath);
    if (!createExclusive(lockPath, JSON.stringify(info))) {
      throw new Error(`Profile lock ${lockPath} was taken by another run while reclaiming`);
    }
  } finally {
    unlinkSync(guard);
  }
}

/** Takes `lockPath` for this run, or throws naming the live or stale holder. */
export function acquireLock(
  lockPath: string,
  info: LockInfo,
  { reclaimStale = false, beforeReclaim, ...liveness }: AcquireOptions = {},
): void {
  if (createExclusive(lockPath, JSON.stringify(info))) return;
  const holder = readLock(lockPath);
  if (!holder) {
    if (createExclusive(lockPath, JSON.stringify(info))) return;
    throw new Error(`Profile lock ${lockPath} was taken by another run; run again`);
  }
  if (lockIsLive(holder, liveness)) {
    const runnerAlive = (liveness.isAlive ?? processIsAlive)(holder.pid);
    throw new Error(`Profile lock ${lockPath} is held by ${describeHolder(holder, !runnerAlive)}`);
  }
  // Before the advice to reclaim: such a lock is never reclaimed (review of C7).
  const manual = needsManualRecovery(lockPath, holder);
  if (manual) throw new Error(manual);
  if (!reclaimStale) {
    throw new Error(
      `Profile lock ${lockPath} is stale: ${describeHolder(holder)} is not running. ` +
        'Run again with --reclaim-stale to reclaim it.',
    );
  }
  beforeReclaim?.();
  reclaim(lockPath, holder, info, liveness);
}

/**
 * Whether `holder` is the same run as `info`: pid, run id, start and token, the parts
 * that never change while a run holds its lock (`pgid` and `unregisteredChild` do). Two
 * runs with the same run id differ by their token (Codex CP1 corrective-2, D3).
 */
export function sameOwner(holder: LockInfo, info: LockInfo): boolean {
  return (
    holder.pid === info.pid &&
    holder.runId === info.runId &&
    holder.startedAt === info.startedAt &&
    holder.token === info.token
  );
}

function describeOther(holder: LockInfo, info: LockInfo): string {
  return holder.runId === info.runId
    ? `another run with the same run id ${holder.runId} (pid ${holder.pid}, a different token)`
    : `${holder.runId}, not ${info.runId}`;
}

/** Rewrites this run's own lock (to record or clear its build's process group). */
export function updateLock(lockPath: string, info: LockInfo): void {
  const holder = readLock(lockPath);
  if (!holder || !sameOwner(holder, info)) {
    throw new Error(`Profile lock ${lockPath} is not held by ${info.runId}`);
  }
  const temporary = temporaryNear(lockPath);
  writeFileSync(temporary, JSON.stringify(info));
  renameSync(temporary, lockPath);
}

/**
 * Releases this run's lock, or explains why it could not: gone already, held by another
 * run, or unreadable. A lock that is not this run's is never touched (Codex CP1, F7).
 */
export function releaseOwnLock(lockPath: string, info: LockInfo): string | null {
  const prefix = `Profile lock ${lockPath} was not released:`;
  try {
    const holder = readLock(lockPath);
    if (!holder) return `${prefix} it was already gone`;
    if (!sameOwner(holder, info)) return `${prefix} it is held by ${describeOther(holder, info)}`;
    unlinkSync(lockPath);
    return null;
  } catch (error) {
    return `${prefix} ${(error as Error).message}`;
  }
}

/**
 * Releases this run's lock by moving it, in one atomic rename, to `proof`, after checking
 * it is this run's own. `proof` is in the run's own folder (`<run>/RELEASED`), which no
 * other run ever writes to (Codex CP1 corrective-2, D1).
 *
 * The rename is the whole hand-over (Codex CP1 corrective-3, E1). It frees the lock's name
 * at once, so a next run or a clean may take the variant over straight away; from then on
 * this function changes nothing anywhere. It reads its proof back once: if that is gone
 * (a later run or clean already removed this run's folder) the release still happened;
 * if it cannot be read (Codex CP1 corrective-4, finding 2) the release still happened
 * too, and `note` is told why it could not be confirmed, so the run's outcome agrees with
 * what any reader later finds; if it is not this run's lock (one replaced ours in the
 * instant between the check and the rename) the release fails and the file is left where
 * it is, never moved or deleted on the guess that it is this run's. Every failure comes
 * back as a reason, never thrown.
 */
export function releaseInto(
  lockPath: string,
  info: LockInfo,
  proof: string,
  /** Test seam: called right after the lock is moved, before anything else. */
  afterMove: () => void = () => {},
  /** Told when the release happened but its proof could not be read back to confirm it. */
  note: (message: string) => void = () => {},
): string | null {
  const prefix = `Profile lock ${lockPath} was not released:`;
  try {
    const holder = readLock(lockPath);
    if (!holder) return `${prefix} it was already gone`;
    if (!sameOwner(holder, info)) return `${prefix} it is held by ${describeOther(holder, info)}`;
    renameSync(lockPath, proof);
  } catch (error) {
    return `${prefix} ${(error as Error).message}`;
  }
  afterMove();
  let moved: LockInfo | null;
  try {
    moved = readLock(proof);
  } catch (error) {
    // The rename committed the release; only its confirmation failed (finding 2).
    note(`${proof} could not be read back to confirm the release: ${(error as Error).message}`);
    return null;
  }
  if (moved === null || sameOwner(moved, info)) return null;
  return (
    `${prefix} the lock it moved to ${proof} was ${moved.runId}'s, not this run's: ` +
    'it is left there; that run will fail when it next checks its lock'
  );
}

/** Removes the lock if it is this run's (`sameOwner`). True when it was removed. */
export function releaseLock(lockPath: string, info: LockInfo): boolean {
  let holder: LockInfo | null;
  try {
    holder = readLock(lockPath);
  } catch {
    return false;
  }
  if (!holder || !sameOwner(holder, info)) return false;
  unlinkSync(lockPath);
  return true;
}
