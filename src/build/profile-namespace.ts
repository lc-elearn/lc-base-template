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
 * `stagingLocationProblems` is checked before anything is created or removed at all
 * (Codex CP1, F2). Removing the namespace, against runs and other cleans, is
 * `profile-clean.ts`.
 */
import { existsSync, lstatSync, mkdirSync, readdirSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { isInside } from './profile-stage-paths';

export const NAMESPACE_NAME_PATTERN = /^[0-9a-f]{12}$/;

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

/**
 * Why an existing staging base may not hold namespaces (review R6): it must be this user's
 * and writable by no one else, or another user could plant a namespace, a guard or an
 * aside copy in it. A base that does not exist yet has no problem; it is made 0700.
 */
export function baseProblems(
  base: string,
  { uid = process.getuid?.() }: NamespaceCheckOptions = {},
): string[] {
  let stat;
  try {
    stat = lstatSync(base);
  } catch {
    return [];
  }
  const problems: string[] = [];
  if (uid !== undefined && stat.uid !== uid)
    problems.push(`${base} is owned by uid ${stat.uid}, not ${uid}`);
  if ((stat.mode & 0o022) !== 0) {
    problems.push(
      `${base} can be written by other users (mode ${(stat.mode & 0o777).toString(8)})`,
    );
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
  const unsafeBase = baseProblems(base);
  if (unsafeBase.length > 0) throw new Error(`Unsafe staging folder: ${unsafeBase.join('; ')}`);
  try {
    lstatSync(namespace);
  } catch {
    mkdirSync(namespace, { mode: 0o700 });
  }
  const problems = namespaceProblems(namespace, checkoutReal);
  if (problems.length > 0) throw new Error(`Unsafe stage namespace: ${problems.join('; ')}`);
  return namespace;
}

/**
 * Every entry named `.git` at or below `dir` (a folder, a worktree's file or a link),
 * without following links (Codex CP1 corrective, C2). A tree that holds one is never
 * removed: the stage tool makes no repository, so one there was put there by someone
 * else, and deleting it could delete their history.
 */
export function repositoriesIn(dir: string): string[] {
  const found: string[] = [];
  const walk = (current: string) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const absolute = path.join(current, entry.name);
      if (entry.name === '.git') found.push(absolute);
      else if (entry.isDirectory()) walk(absolute);
    }
  };
  if (existsSync(dir) && lstatSync(dir).isDirectory()) walk(dir);
  return found;
}

/** Throws, naming them, if `dir` holds any repository (`repositoriesIn`). */
export function assertNoRepositoryIn(dir: string): void {
  const found = repositoriesIn(dir);
  if (found.length > 0) {
    throw new Error(`Refusing to remove ${dir}: it holds a repository (${found.join(', ')})`);
  }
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
