/**
 * profile-stage-paths.ts — where a profile stage lives and what it is called (RTL PR 6
 * plan, §3.2 items 1, 2 and 5).
 *
 *   ${PROFILE_BUILD_DIR:-$TMPDIR/lc-profile-build}/<checkout-id>/<variant>/run-<ts>-<pid>/
 *
 * WHY OUTSIDE THE REPOSITORY. A stage inside the checkout would be seen by every root
 * tool that walks the tree (`eslint .`, `prettier --write .`, Vitest's `src/**`,
 * Tailwind's scan) and would find the checkout's `.git` above it. In the temp folder no
 * tool sees it and no repository is found above it. In CI the base is `runner.temp`.
 *
 * WHY THE CHECKOUT ID. Two checkouts (worktrees, clones) on one machine share the temp
 * folder. Hashing the checkout's REAL path gives each its own namespace, so
 * `profile:clean` in one never touches another's stages (§3.2 item 10).
 *
 * WHY THE VARIANT ID HAS A HASH. Its readable part is a slug of the base and the serve
 * path, and two different paths can slug alike (`/a-b/` and `/a/b/`). The hash of the
 * exact inputs keeps them apart; the readable part is for whoever lists the folder.
 *
 * Pure: no file system. Relative imports only, so any Node entry point may use it.
 */
import { createHash } from 'node:crypto';
import path from 'node:path';
import { buildBase, servePath } from './build-base';
import { isDebugRequested } from './build-entries';

/** Hex characters of the checkout's SHA-256 used as its namespace folder. */
export const CHECKOUT_ID_LENGTH = 12;
/** The folder under the temp folder that holds every checkout's namespace. */
export const BUILD_DIR_NAME = 'lc-profile-build';

type Env = Record<string, string | undefined>;

/**
 * What a profile id may be: it names a folder inside the namespace, so no `/`, no `.`
 * and no `__` (the variant id's separator). CP1 review, finding 7.
 */
export const PROFILE_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The namespace name for the checkout whose real path is `realPath`. */
export function checkoutId(realPath: string): string {
  if (!path.isAbsolute(realPath)) {
    throw new Error(`checkoutId needs an absolute real path, not "${realPath}"`);
  }
  return createHash('sha256').update(realPath).digest('hex').slice(0, CHECKOUT_ID_LENGTH);
}

/** The folder holding every namespace: PROFILE_BUILD_DIR, else `<TMPDIR>/lc-profile-build`. */
export function profileBuildBase(env: Env, systemTmp: string): string {
  if (env.PROFILE_BUILD_DIR) {
    if (!path.isAbsolute(env.PROFILE_BUILD_DIR)) {
      throw new Error(`PROFILE_BUILD_DIR must be an absolute path, not "${env.PROFILE_BUILD_DIR}"`);
    }
    return env.PROFILE_BUILD_DIR;
  }
  return path.join(env.TMPDIR || systemTmp, BUILD_DIR_NAME);
}

/** `/any/folder/` → `any-folder`; `./` → `dot`; `/` → `root`. */
function slug(value: string): string {
  if (value === './') return 'dot';
  const words = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return words || 'root';
}

/**
 * The variant a build environment selects: profile + base + serve path + effective
 * debug mode, read through the same functions the build and the browser config use.
 */
export function variantId(profile: string, env: Env): string {
  if (!PROFILE_ID_PATTERN.test(profile)) {
    throw new Error(
      `Invalid profile id "${profile}": lower-case letters, digits and single hyphens only`,
    );
  }
  const base = buildBase(env);
  const serve = servePath(env);
  const debug = isDebugRequested(env);
  const digest = createHash('sha256')
    .update(JSON.stringify({ profile, base, serve, debug }))
    .digest('hex')
    .slice(0, 8);
  return [
    profile,
    `base-${slug(base)}`,
    `serve-${slug(serve)}`,
    debug ? 'debug' : 'prod',
    digest,
  ].join('__');
}

/** `run-<yyyymmddThhmmssmmmZ>-<pid>`: one fresh folder per run (§3.2 item 5). */
export function runDirName(now: Date, pid: number): string {
  const stamp = now.toISOString().replace(/[-:.]/g, '');
  return `run-${stamp}-${pid}`;
}

/** Whether `child` is `parent` or below it, compared lexically after normalising. */
export function isInside(child: string, parent: string): boolean {
  const relative = path.relative(path.resolve(parent), path.resolve(child));
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}
