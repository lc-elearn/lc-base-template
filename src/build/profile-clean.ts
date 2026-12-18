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
 * A REMOVAL COUNTS ONLY ONCE IT IS CONFIRMED (Codex CP2 corrective-1 review, C1). A
 * recursive removal that returns normally is not proof: Bun's `rmSync` has returned with
 * no error and thousands of files left while another process deleted part of the same
 * tree. After each removal the clean checks its trusted base again and then looks at the
 * exact path without following a link: only ENOENT there is confirmed absence. The same
 * folder still there is residue; anything else in its place, a moved base or an
 * inspection error leaves its state unknown. Either way the clean stops, retries
 * nothing, touches nothing found in the folder's place, and says what it removed, what
 * is still there, what is unknown, what it kept and what it never attempted. A later
 * clean removes a leftover it can still prove is its own. The same rule applies to its
 * first looks: an entry that cannot be inspected is never taken for an absent one.
 *
 * NOTHING DROPS OUT OF THE ACCOUNT (Codex C1 review, B1 and B2). A folder is in the
 * clean's ledger from the moment it is validated, or renamed, until it is classified, so
 * an error at any point names it; after the staging folder changed, a folder never
 * attempted is named by its last known path and is not inspected. A removal that throws
 * while its target is confirmed gone counts as removed, by the ENOENT rule, but its error
 * is kept: printed as a note when the clean otherwise succeeds (exit 0), and first in the
 * message when anything else fails. A failed release of the guard is added after the
 * clean's own error, with no promise about what a later clean can recover.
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
  writeFileSync,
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
  needsManualRecovery,
  processIsAlive,
  readLock,
  type Liveness,
} from './profile-lock';
import {
  assertNoRepositoryIn,
  assertStagingLocation,
  baseProblems,
  namespaceProblems,
  realOrResolved,
  repositoriesIn,
} from './profile-namespace';
import {
  anchorProblems,
  recordAnchor,
  recordFolders,
  replacedFolders,
  type FolderId,
} from './profile-folders';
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
 * `createExclusive`, only through the base the clean established (Codex CP1 corrective-7,
 * finding 1). Creating writes a temporary file beside `target` and links it into place, so
 * even a creation that loses must not happen through a moved or redirected base; and a file
 * already there is read, and named in advice to a person, only once the base is proven.
 */
function createChecked(target: string, content: string, assertBase: () => void): boolean {
  assertBase();
  return createExclusive(target, content);
}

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
  assertBase: () => void,
): void {
  const recovery = `${guard}.recover`;
  if (!createChecked(recovery, mine, assertBase)) {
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
    assertBase(); // a guard is never removed through a moved or redirected base
    if (current) unlinkSync(guard);
    if (!createChecked(guard, mine, assertBase)) {
      throw new Error(`${guard} was taken by another clean while it was being recovered`);
    }
  } finally {
    assertBase();
    unlinkSync(recovery);
  }
}

/** Takes the clean guard for `namespace`; returns the content that marks it as ours. */
function takeCleaningGuard(
  namespace: string,
  isAlive: (pid: number) => boolean,
  onPhase: (phase: CleanPhase) => void,
  assertBase: () => void,
): string {
  const guard = cleaningGuardPath(namespace);
  const mine = JSON.stringify({
    pid: process.pid,
    token: randomBytes(8).toString('hex'),
    startedAt: new Date().toISOString(),
  });
  if (createChecked(guard, mine, assertBase)) return mine;
  const holder = readGuard(guard);
  if (holder === null) {
    if (createChecked(guard, mine, assertBase)) return mine;
    throw new Error(`${namespace} is being cleaned by another run`);
  }
  if (holder.pid === null)
    throw new Error(`${guard} is unreadable; remove it by hand if no clean runs`);
  if (isAlive(holder.pid)) throw new Error(`${namespace} is being cleaned by pid ${holder.pid}`);
  onPhase('stale-guard-observed');
  recoverGuard(guard, holder, mine, isAlive, assertBase);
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
    const manual = holder ? needsManualRecovery(lockPath, holder) : null;
    if (manual) throw new Error(`${namespace} is in use: ${manual}`);
  }
}

/** The file a clean writes into the namespace, holding its token, before renaming it aside. */
export const ASIDE_PROVENANCE_FILE = '.profile-clean-aside';
const TOKEN_PATTERN = /^[0-9a-f]{16}$/;

/**
 * Aside copies in `base` with this namespace's exact aside name, `<id>.removing-<token>`,
 * that are real folders. A name that only starts that way is not one, and is never
 * looked at again (Codex CP1 corrective, C2). Under the guard, `assertBase` runs before the
 * listing and each entry's lookup: nothing in a changed base is looked at (Codex C1-2, N1).
 */
function asideCandidates(
  base: string,
  id: string,
  assertBase: () => void = () => {},
): { dir: string; token: string }[] {
  const prefix = `${id}.removing-`;
  assertBase();
  return readdirSync(base)
    .filter((name) => name.startsWith(prefix) && TOKEN_PATTERN.test(name.slice(prefix.length)))
    .map((name) => ({ dir: path.join(base, name), token: name.slice(prefix.length) }))
    .filter(({ dir }) => {
      assertBase();
      const stat = lstatSync(dir);
      return stat.isDirectory() && !stat.isSymbolicLink();
    });
}

/**
 * Why a well-named aside copy is still not provably a clean's own, or null: it must hold
 * the provenance file a clean writes before renaming, a regular file whose text is the
 * token in its name, and no repository anywhere inside (C2). Such a copy is kept.
 */
function asideUnproven(dir: string, token: string): string | null {
  const provenance = path.join(dir, ASIDE_PROVENANCE_FILE);
  try {
    const stat = lstatSync(provenance);
    if (!stat.isFile() || readFileSync(provenance, 'utf8') !== `${token}\n`) {
      return `${dir} was not left by profile:clean (its ${ASIDE_PROVENANCE_FILE} does not match)`;
    }
  } catch {
    return `${dir} was not left by profile:clean (no ${ASIDE_PROVENANCE_FILE})`;
  }
  const repositories = repositoriesIn(dir);
  if (repositories.length > 0) return `${dir} holds a repository (${repositories.join(', ')})`;
  return null;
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

/**
 * Whether `target` exists. Only ENOENT is "no": an entry that cannot be inspected
 * (permission, I/O) throws, so it is never reported as nothing to remove (C1).
 */
function entryExists(target: string): boolean {
  try {
    lstatSync(target);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false;
    throw new Error(`${target} cannot be inspected: ${(error as Error).message}`, {
      cause: error,
    });
  }
}

export interface CleanResult {
  /** The namespace, once its renamed copy is confirmed gone; null otherwise. */
  removed: string | null;
  /** Dead cleans' aside copies removed and confirmed gone (C1). */
  asides: string[];
  /** Aside copies with an aside's name that were not provably a clean's own, kept (C2). */
  kept: string[];
  /**
   * Errors a removal raised although its target is confirmed gone (Codex C1 review, B2).
   * The target counts as removed, since only ENOENT decides that; the error is kept and
   * printed as a note. Absent when there were none.
   */
  notes?: string[];
}

/**
 * What became of each folder a clean set out to remove (C1). Residue and unknown entries
 * carry the reason after the path.
 */
export interface CleanAccount {
  /** Confirmed gone: ENOENT at the exact path, through the trusted base. */
  removed: string[];
  /** The very folder it checked, still there. */
  residue: string[];
  /** Not established: something else in its place, a moved base, an inspection error. */
  unknown: string[];
  /** Deliberately kept: not provably a clean's own. */
  kept: string[];
  /** Never handed to a removal, because an earlier step failed. */
  notAttempted: string[];
  /** Errors from removals whose targets are confirmed gone (B2): `<path>: <message>`. */
  raised: string[];
}

/** The account in one sentence per kind, for an error a person reads. */
export function describeAccount(account: CleanAccount): string {
  const parts = [
    `Removed: ${account.removed.length > 0 ? account.removed.join(', ') : 'nothing'}`,
    ...(account.residue.length > 0 ? [`Still there: ${account.residue.join(', ')}`] : []),
    ...(account.unknown.length > 0 ? [`State unknown: ${account.unknown.join(', ')}`] : []),
    ...(account.kept.length > 0 ? [`Kept: ${account.kept.join(', ')}`] : []),
    ...(account.notAttempted.length > 0
      ? [`Not attempted: ${account.notAttempted.join(', ')}`]
      : []),
    ...(account.raised.length > 0
      ? [`Errors from removals confirmed gone: ${account.raised.join('; ')}`]
      : []),
  ];
  return `${parts.join('. ')}.`;
}

/** A clean that could not confirm what it set out to remove; carries its account (C1). */
export class CleanFailure extends Error {
  readonly account: CleanAccount;

  constructor(message: string, account: CleanAccount) {
    super(`${message} ${describeAccount(account)}`);
    this.name = 'CleanFailure';
    this.account = account;
  }
}

/** What is at a removed folder's path instead of nothing (C1). */
interface Leftover {
  kind: 'residue' | 'unknown';
  /** The path, then the reason in brackets. */
  text: string;
}

function entriesIn(dir: string): string {
  try {
    const count = readdirSync(dir).length;
    return `${count} ${count === 1 ? 'entry' : 'entries'} directly in it`;
  } catch (error) {
    return `its entries cannot be listed: ${(error as Error).message}`;
  }
}

/**
 * Null when `target` is confirmed gone, else what is there (C1). The base is checked
 * first, so a path that is absent only because the base was moved or redirected proves
 * nothing; then the exact path, by `lstat`, never following a link. Only ENOENT is
 * absence. Changes between these checks and the call are outside what it guarantees,
 * as for every other check of the clean.
 */
function confirmGone(target: FolderId, base: readonly FolderId[]): Leftover | null {
  const moved = anchorProblems(base);
  if (moved.length > 0) {
    return {
      kind: 'unknown',
      text: `${target.path} (the staging folder was moved or redirected: ${moved.join('; ')})`,
    };
  }
  let stat;
  try {
    stat = lstatSync(target.path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    return {
      kind: 'unknown',
      text: `${target.path} (cannot be inspected: ${(error as Error).message})`,
    };
  }
  if (
    !stat.isSymbolicLink() &&
    stat.isDirectory() &&
    stat.dev === target.dev &&
    stat.ino === target.ino
  ) {
    return { kind: 'residue', text: `${target.path} (${entriesIn(target.path)})` };
  }
  const what = stat.isSymbolicLink()
    ? 'a symbolic link'
    : stat.isDirectory()
      ? 'another folder'
      : 'another entry';
  return { kind: 'unknown', text: `${target.path} (replaced: ${what} is there now, left alone)` };
}

/**
 * What a person is told when the guard could not be released (B2). The clean knows only
 * that it did not remove the guard: not whether anything is at that path, nor whether a
 * later clean will be able to recover it.
 */
function guardAdvice(guard: string): string {
  return `This clean did not remove ${guard}; check that path by hand before the next profile:clean.`;
}

/**
 * What a person is told when the clean could no longer verify its staging folder (Codex C1
 * corrective-1 review, R1). It released nothing there: the guard moved with the base, so
 * its old path may now hold nothing, or an unrelated file of the same name. The path is
 * given only as the guard's last known one, and nobody is told to act through it.
 */
function untrustedGuardNotice(guard: string): string {
  return (
    'The clean could no longer verify its staging folder, so it skipped releasing its guard. ' +
    `Last known path of the guard: ${guard}; its current location and ownership are ` +
    'unverified. Before any recovery, establish that no profile:clean or profile:run of this ' +
    'checkout is still running, and do not delete or change anything through that path ' +
    'while the staging folder may still be redirected.'
  );
}

const NOT_RETRIED =
  "Nothing was retried, and nothing found in a removed folder's place was touched: a later " +
  'profile:clean removes a leftover it can still prove is its own; anything else, a person ' +
  'checks by hand.';

/** Writes the provenance file into the namespace, exclusively, then renames it into place. */
function writeProvenance(namespace: string, token: string): void {
  const target = path.join(namespace, ASIDE_PROVENANCE_FILE);
  const temporary = `${target}.${randomBytes(8).toString('hex')}.tmp`;
  writeFileSync(temporary, `${token}\n`, { flag: 'wx' });
  renameSync(temporary, target);
}

/**
 * The refusal of a clean that can no longer prove it is acting on what it checked (Codex
 * CP1 corrective-6, finding 1): it changes nothing more, and says what a person must do.
 */
function refusal(problems: readonly string[]): Error {
  return new Error(
    `Refusing to clean: ${problems.join('; ')}. Nothing more was written, renamed or ` +
      `removed: a person must recover, by checking that no clean or run is in progress ` +
      `and then putting back or removing the moved folders by hand`,
  );
}

/** A folder the clean checked and may remove, with the token its provenance must hold. */
interface RemovalTarget {
  folder: FolderId;
  token: string;
  /** Its own aside copy, the namespace it renamed; otherwise a dead clean's. */
  own: boolean;
}

/**
 * Why `target` may not be removed now, re-checked right before its recursive removal:
 * the base is still the one the clean established; the folder is still the very folder
 * it checked (identity carried across the rename), a real folder directly in the base;
 * this user's, resolving to itself and apart from the checkout (`asideProblems`); base first (N1).
 */
function removalProblems(
  target: FolderId,
  base: readonly FolderId[],
  checkoutReal: string,
  uid: number | undefined,
): string[] {
  const unanchored = anchorProblems(base);
  const moved = unanchored.length > 0 ? unanchored : replacedFolders([target]);
  if (moved.length > 0) return moved;
  if (path.dirname(target.path) !== base[0].path) {
    return [`${target.path} is not directly in ${base[0].path}`];
  }
  return asideProblems(target.path, checkoutReal, uid);
}

/**
 * Removes this checkout's namespace, and nothing else. Refuses while a run is live, and
 * refuses any tree that holds a repository (Codex CP1 corrective, C2). It removes exactly
 * the folders it validated: its own aside copy, and dead cleans' copies that carry their
 * provenance; a folder that appears after the checks is never removed, and a well-named
 * copy without provenance is kept and reported.
 */
export function cleanNamespace({
  checkoutRoot,
  env,
  systemTmp = tmpdir(),
  onPhase = () => {},
  removeTree = (target) => rmSync(target, { recursive: true, force: true }),
  uid = process.getuid?.(),
  ...liveness
}: CleanOptions): CleanResult {
  const checkoutReal = realpathSync(checkoutRoot);
  const lexicalBase = profileBuildBase(env, systemTmp);
  assertStagingLocation(lexicalBase, checkoutReal);
  const base = realOrResolved(lexicalBase);
  const unsafeBase = baseProblems(base, { uid });
  if (unsafeBase.length > 0) throw new Error(`Refusing to clean: ${unsafeBase.join('; ')}`);
  const id = checkoutId(checkoutReal);
  const namespace = path.join(base, id);
  const hasNamespace = entryExists(namespace);
  if (!hasNamespace && (!entryExists(base) || asideCandidates(base, id).length === 0)) {
    return { removed: null, asides: [], kept: [] };
  }
  if (hasNamespace) {
    const problems = namespaceProblems(namespace, checkoutReal, { uid });
    if (problems.length > 0) throw new Error(`Refusing to clean: ${problems.join('; ')}`);
  }
  const guard = cleaningGuardPath(namespace);
  // The base as established here, canonical and by identity, before the guard is taken:
  // nothing is written, renamed or removed once it has moved or been redirected
  // (Codex CP1 corrective-6, finding 1).
  const baseAnchor = recordAnchor(base);
  // In order, the base first: once a folder fails, nothing after it, inside it, is checked (N1).
  const assertAnchored = (anchor: readonly FolderId[]) => {
    for (const folder of anchor) {
      const problems = anchorProblems([folder]);
      if (problems.length > 0) throw refusal(problems);
    }
  };
  const assertBase = () => assertAnchored(baseAnchor);
  const mine = takeCleaningGuard(
    namespace,
    liveness.isAlive ?? processIsAlive,
    onPhase,
    assertBase,
  );
  const token = (JSON.parse(mine) as { token: string }).token;
  let removed: string | null = null;
  const asides: string[] = [];
  const kept: string[] = [];
  const account: CleanAccount = {
    removed: [],
    residue: [],
    unknown: [],
    kept,
    notAttempted: [],
    raised: [],
  };
  // The ledger (Codex C1 review, B1): every folder the clean means to remove, from the
  // moment it is validated or renamed until it is classified. An error at any point names
  // what is still in it as not attempted.
  const pending: string[] = [];
  // Errors from removals whose targets are confirmed gone (B2), kept as they were raised.
  const raisedErrors: { path: string; message: string }[] = [];
  const settle = (path: string) => pending.splice(pending.indexOf(path), 1);
  // Never inspects a folder: after the base changed, a pending folder is named by the path
  // it last had, and nothing is claimed about where it is now.
  const fillNotAttempted = () => {
    const changed = anchorProblems(baseAnchor).length > 0;
    const note = ' (last known path; not inspected, because the staging folder changed)';
    account.notAttempted.splice(0, Infinity, ...pending.map((p) => (changed ? p + note : p)));
  };
  // Set once anything has been renamed or handed to a removal: from then on, every error
  // says what became of each folder (C1).
  let begun = false;
  let failed: Error | undefined;
  try {
    onPhase('guarded');
    assertBase(); // after every phase, the base before anything in it (N1)
    // Sampled again under the guard: a clean that won meanwhile may have removed it (R7).
    const stillThere = entryExists(namespace);
    if (stillThere) {
      const problems = namespaceProblems(namespace, checkoutReal, { uid });
      if (problems.length > 0) throw new Error(`Refusing to clean: ${problems.join('; ')}`);
      assertNoLiveRun(namespace, liveness);
      assertNoRepositoryIn(namespace);
    }
    // The namespace as validated under the guard, by identity: it is this very folder that
    // gets the provenance, is renamed and is removed, or nothing is.
    const checked = stillThere ? recordFolders([namespace]) : [];
    assertAnchored([...baseAnchor, ...checked]);
    onPhase('checked');
    assertAnchored([...baseAnchor, ...checked]);
    const toRemove: RemovalTarget[] = [];
    for (const { dir, token: theirs } of asideCandidates(base, id, assertBase)) {
      assertBase();
      const unsafe = asideProblems(dir, checkoutReal, uid);
      if (unsafe.length > 0) throw new Error(`Refusing to clean: ${unsafe.join('; ')}`);
      if (asideUnproven(dir, theirs) === null) {
        toRemove.push({ folder: recordFolders([dir])[0], token: theirs, own: false });
        pending.push(dir);
      } else kept.push(dir);
    }
    if (stillThere) {
      assertAnchored([...baseAnchor, ...checked]);
      writeProvenance(namespace, token);
      assertAnchored([...baseAnchor, ...checked]);
      const own = `${namespace}.removing-${token}`;
      renameSync(namespace, own);
      // In the ledger before anything else can throw (B1).
      pending.push(own);
      begun = true;
      onPhase('moved');
      // A rename keeps the folder's identity: the aside is the namespace that was checked.
      const ownFolder: FolderId = { ...checked[0], path: own };
      // Checked again once out of reach of new runs: anything put in meanwhile is kept.
      assertBase();
      if (asideUnproven(own, token) === null) {
        toRemove.push({ folder: ownFolder, token, own: true });
      } else {
        kept.push(own);
        settle(own);
      }
    }
    for (const target of toRemove) {
      // Every recursive removal re-checks its target first: base, identity, location.
      const problems = removalProblems(target.folder, baseAnchor, checkoutReal, uid);
      if (problems.length > 0) throw refusal(problems);
      if (asideUnproven(target.folder.path, target.token) !== null) {
        kept.push(target.folder.path);
        settle(target.folder.path);
        continue;
      }
      begun = true;
      let removalError: Error | undefined;
      try {
        removeTree(target.folder.path);
      } catch (error) {
        removalError = error as Error;
      }
      // Confirmed or not, never retried (C1).
      const left = confirmGone(target.folder, baseAnchor);
      settle(target.folder.path);
      if (left === null) {
        // Removed, since only ENOENT decides that; its error is kept, never dropped (B2).
        if (removalError) {
          raisedErrors.push({ path: target.folder.path, message: removalError.message });
          account.raised.push(`${target.folder.path}: ${removalError.message}`);
        }
        if (target.own) {
          removed = namespace;
          account.removed.push(`${namespace} (renamed to ${target.folder.path})`);
        } else {
          asides.push(target.folder.path);
          account.removed.push(target.folder.path);
        }
        continue;
      }
      (left.kind === 'residue' ? account.residue : account.unknown).push(left.text);
      fillNotAttempted();
      const why = removalError
        ? `Removing ${target.folder.path} failed: ${removalError.message}.`
        : `Removing ${target.folder.path} returned, but it is not confirmed gone.`;
      throw new CleanFailure(`profile:clean could not confirm its removals. ${why}`, account);
    }
  } catch (error) {
    failed = error as Error;
    if (!(failed instanceof CleanFailure) && (begun || pending.length > 0 || kept.length > 0)) {
      fillNotAttempted();
      failed.message += ` ${describeAccount(account)}`;
    }
    throw error;
  } finally {
    // The guard is removed only through the base the clean established; otherwise its
    // release is skipped, and the error names its last known path only (R1). A failed
    // release never hides the clean's own error.
    const moved = anchorProblems(baseAnchor);
    let releaseProblem: string | undefined;
    if (moved.length === 0) {
      try {
        if (readGuard(guard)?.text === mine) unlinkSync(guard);
      } catch (error) {
        releaseProblem = `releasing the clean's guard failed: ${(error as Error).message}`;
      }
    }
    // The clean's own error first; a failed release is added after it, never instead.
    if (failed) {
      if (moved.length > 0) failed.message += ` ${untrustedGuardNotice(guard)}`;
      if (releaseProblem) failed.message += ` Then ${releaseProblem}. ${guardAdvice(guard)}`;
      if (failed instanceof CleanFailure) failed.message += ` ${NOT_RETRIED}`;
    } else if (moved.length > 0) {
      fillNotAttempted();
      const error = refusal(moved);
      error.message += ` ${untrustedGuardNotice(guard)} ${describeAccount(account)}`;
      // eslint-disable-next-line no-unsafe-finally -- the clean must not report success
      throw error;
    } else if (releaseProblem) {
      // A removal's own error, if any, comes first (B2).
      const first = raisedErrors.map(
        ({ path: at, message }) => `Removing ${at} raised: ${message}.`,
      );
      // eslint-disable-next-line no-unsafe-finally -- the clean must not report success
      throw new CleanFailure(
        ['profile:clean removed what it set out to, but not cleanly.', ...first]
          .concat(`Then ${releaseProblem}.`, guardAdvice(guard))
          .join(' '),
        account,
      );
    }
  }
  if (raisedErrors.length === 0) return { removed, asides, kept };
  const notes = raisedErrors.map(
    ({ path: at, message }) =>
      `removing ${at} raised an error, but it is confirmed gone: ${message}`,
  );
  return { removed, asides, kept, notes };
}

/** The lines `profile:clean` prints for a clean that succeeded (C1). */
export interface CleanSummary {
  out: string[];
  /** Each kept folder, in the wording `profile:isolation` and `profile:mutations` read. */
  err: string[];
}

export function cleanSummary({ removed, asides, kept, notes = [] }: CleanResult): CleanSummary {
  const done = [
    ...(removed ? [`profile:clean — removed ${removed}`] : []),
    ...asides.map((dir) => `profile:clean — removed ${dir}, left by an earlier profile:clean`),
  ];
  const nothing =
    kept.length > 0 ? 'profile:clean — removed nothing' : 'profile:clean — nothing to remove';
  return {
    out: done.length > 0 ? done : [nothing],
    err: [
      ...kept.map(
        (dir) =>
          `profile:clean — kept ${dir}: not provably left by profile:clean; check it by hand`,
      ),
      ...notes.map((note) => `profile:clean — note: ${note}`),
    ],
  };
}

/** Where the command writes its lines. */
export interface CleanIo {
  out: (line: string) => void;
  err: (line: string) => void;
}

/**
 * The `profile:clean` command: cleans, prints what it did, and returns the exit status;
 * 1 whenever the clean failed or could not confirm a removal (C1).
 */
export function runCleanCommand(options: CleanOptions, io: CleanIo): number {
  let result: CleanResult;
  try {
    result = cleanNamespace(options);
  } catch (error) {
    io.err(`profile:clean failed: ${(error as Error).message}`);
    return 1;
  }
  const { out, err } = cleanSummary(result);
  for (const line of out) io.out(line);
  for (const line of err) io.err(line);
  return 0;
}
