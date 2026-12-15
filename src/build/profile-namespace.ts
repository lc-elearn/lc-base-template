/**
 * profile-namespace.ts — the checkout's namespace folder, made and removed safely (RTL
 * PR 6 plan, §3.2 items 1 and 10; CP1 review, findings 3, 4 and 5).
 *
 * The namespace is `<base>/<checkout-id>/`. Everything the stage tool deletes lives in
 * it, so before anything is created in it or removed from it, it must be what it claims
 * to be: a real folder (not a symbolic link, and not reached through one), named like a
 * checkout id, owned by this user, and neither inside the checkout nor containing it. A
 * link planted at that name could otherwise steer a lock, a `mkdir` or an `rmSync` into
 * the checkout. Base and namespace are created with mode 0700.
 *
 * `assertRemovable` is called before every removal: the target must be a real folder
 * strictly inside the namespace, by its real path.
 *
 * CLEANING VERSUS A RUN. `profile:clean` must not delete a stage a run is starting to
 * use. Both sides write their own marker before checking the other's: a run takes its
 * variant lock, then refuses if a live clean's guard (`.cleaning`) exists; a clean takes
 * the guard, then refuses if any live lock (or reclaim guard) exists. Whatever the
 * interleaving, one of the two sees the other and stops.
 */
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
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
import { checkoutId, isInside, profileBuildBase } from './profile-stage-paths';

export const NAMESPACE_NAME_PATTERN = /^[0-9a-f]{12}$/;
/** The guard a running `profile:clean` holds in the namespace. */
export const CLEANING_GUARD = '.cleaning';

/** `target` with its existing part resolved to a real path and the rest appended. */
export function realOrResolved(target: string): string {
  let existing = path.resolve(target);
  const missing: string[] = [];
  while (!existsSync(existing)) {
    missing.unshift(path.basename(existing));
    existing = path.dirname(existing);
  }
  return path.join(realpathSync(existing), ...missing);
}

/** The folder holding the `.git` (folder or file) at or above `dir`, else null. */
function repositoryContaining(dir: string): string | null {
  let current = path.resolve(dir);
  for (;;) {
    if (existsSync(path.join(current, '.git'))) return current;
    const parent = path.dirname(current);
    if (parent === current) return null;
    current = parent;
  }
}

/**
 * Every reason `base` may not hold stages, decided before anything is created in it or
 * removed from it (Codex CP1, F2): it must be outside the checkout (and not contain it)
 * and inside no repository at all, judged on both the path as written and its real path
 * (the nearest existing ancestor resolved, the rest appended), so a symlinked parent
 * cannot lead into a repository. A `.git` file (a linked worktree) counts.
 */
export function stagingLocationProblems(base: string, checkoutReal: string): string[] {
  const problems = new Set<string>();
  for (const candidate of new Set([path.resolve(base), realOrResolved(base)])) {
    if (isInside(candidate, checkoutReal) || isInside(checkoutReal, candidate)) {
      problems.add(`The staging folder ${base} must be outside the checkout ${checkoutReal}`);
    }
    const repository = repositoryContaining(candidate);
    if (repository)
      problems.add(`The staging folder ${base} is inside the repository ${repository}`);
  }
  return [...problems];
}

/** Throws, naming every problem, unless `base` may hold stages. Creates nothing. */
export function assertStagingLocation(base: string, checkoutReal: string): void {
  const problems = stagingLocationProblems(base, checkoutReal);
  if (problems.length > 0) throw new Error(problems.join('; '));
}

export interface NamespaceCheckOptions {
  /** The user the namespace must belong to; default this process's. */
  uid?: number;
}

/** Every reason `namespace` may not be used or removed; [] when it may. */
export function namespaceProblems(
  namespace: string,
  checkoutReal: string,
  { uid = process.getuid?.() }: NamespaceCheckOptions = {},
): string[] {
  const name = path.basename(namespace);
  if (!NAMESPACE_NAME_PATTERN.test(name)) {
    return [`namespace name "${name}" is not 12 hexadecimal characters`];
  }
  let stat;
  try {
    stat = lstatSync(namespace);
  } catch {
    return [`${namespace} does not exist`];
  }
  if (stat.isSymbolicLink()) return [`${namespace} is a symbolic link`];
  if (!stat.isDirectory()) return [`${namespace} is not a folder`];
  const problems: string[] = [];
  if (uid !== undefined && stat.uid !== uid) {
    problems.push(`${namespace} is owned by uid ${stat.uid}, not ${uid}`);
  }
  const real = realpathSync(namespace);
  if (real !== path.resolve(namespace))
    problems.push(`${namespace} resolves to ${real}, not itself`);
  if (isInside(real, checkoutReal) || isInside(checkoutReal, real)) {
    problems.push(`${namespace} and the checkout ${checkoutReal} must not contain each other`);
  }
  return problems;
}

/** Creates (mode 0700) and checks `<base>/<id>`; returns it. Throws naming each problem. */
export function ensureNamespace(base: string, id: string, checkoutReal: string): string {
  const namespace = path.join(base, id);
  if (isInside(namespace, checkoutReal) || isInside(checkoutReal, namespace)) {
    throw new Error(
      `The stage namespace ${namespace} must be outside the checkout ${checkoutReal}`,
    );
  }
  mkdirSync(base, { recursive: true, mode: 0o700 });
  try {
    lstatSync(namespace);
  } catch {
    mkdirSync(namespace, { mode: 0o700 });
  }
  const problems = namespaceProblems(namespace, checkoutReal);
  if (problems.length > 0) throw new Error(`Unsafe stage namespace: ${problems.join('; ')}`);
  return namespace;
}

/** Throws unless `target` is a real path strictly inside the real folder `namespace`. */
export function assertRemovable(target: string, namespace: string): void {
  const resolved = path.resolve(target);
  if (resolved === path.resolve(namespace) || !isInside(resolved, namespace)) {
    throw new Error(`Refusing to remove ${target}: it is not inside ${namespace}`);
  }
  if (lstatSync(resolved).isSymbolicLink()) {
    throw new Error(`Refusing to remove ${target}: it is a symbolic link`);
  }
  const real = realpathSync(resolved);
  if (real !== resolved || !isInside(real, realpathSync(namespace))) {
    throw new Error(`Refusing to remove ${target}: it resolves to ${real}`);
  }
}

/** The pid of a live `profile:clean` in `namespace`, -1 for an unreadable guard, else null. */
export function cleaningInProgress(
  namespace: string,
  isAlive: (pid: number) => boolean = processIsAlive,
): number | null {
  let text: string;
  try {
    text = readFileSync(path.join(namespace, CLEANING_GUARD), 'utf8');
  } catch {
    return null;
  }
  try {
    const { pid } = JSON.parse(text) as { pid: number };
    return Number.isInteger(pid) && isAlive(pid) ? pid : null;
  } catch {
    return -1;
  }
}

function takeCleaningGuard(namespace: string, isAlive: (pid: number) => boolean): string {
  const guard = path.join(namespace, CLEANING_GUARD);
  const content = JSON.stringify({ pid: process.pid });
  if (createExclusive(guard, content)) return guard;
  const holder = cleaningInProgress(namespace, isAlive);
  if (holder !== null) throw new Error(`${namespace} is being cleaned by pid ${holder}`);
  unlinkSync(guard); // a dead clean's guard
  if (!createExclusive(guard, content))
    throw new Error(`${namespace} is being cleaned by another run`);
  return guard;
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

export interface CleanOptions extends Liveness {
  checkoutRoot: string;
  env: Record<string, string | undefined>;
  systemTmp?: string;
}

/** Removes this checkout's namespace, and nothing else. Refuses while a run is live. */
export function cleanNamespace({
  checkoutRoot,
  env,
  systemTmp = tmpdir(),
  ...liveness
}: CleanOptions): { removed: string | null } {
  const checkoutReal = realpathSync(checkoutRoot);
  const lexicalBase = profileBuildBase(env, systemTmp);
  assertStagingLocation(lexicalBase, checkoutReal);
  const base = realOrResolved(lexicalBase);
  const namespace = path.join(base, checkoutId(checkoutReal));
  try {
    lstatSync(namespace);
  } catch {
    return { removed: null };
  }
  const problems = namespaceProblems(namespace, checkoutReal);
  if (problems.length > 0) throw new Error(`Refusing to clean: ${problems.join('; ')}`);
  const guard = takeCleaningGuard(namespace, liveness.isAlive ?? processIsAlive);
  try {
    assertNoLiveRun(namespace, liveness);
  } catch (error) {
    unlinkSync(guard);
    throw error;
  }
  rmSync(namespace, { recursive: true, force: true });
  return { removed: namespace };
}
