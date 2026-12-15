/**
 * profile-env.ts — the environment a stage's child processes get (RTL PR 6 plan, §3.2
 * item 3).
 *
 * AN ALLOW-LIST, NOT A DENY-LIST. A build reads its environment in places nobody lists
 * (`NODE_OPTIONS`, `VITE_*`, a tool's own variables), so anything not named here is
 * dropped. Named: `PATH`, `HOME`, `CI`, the locale variables, `BASE_URL`, `SERVE_PATH`,
 * `E2E_PORT`, `E2E_DIST_DIR` and `LC_PROFILE`. Four are set, not inherited:
 *
 *   - `DEBUG` is `1` or empty, from `isDebugRequested` (which also reads the `SHOWCASE`
 *     alias); `SHOWCASE` itself is never passed on, so one name decides the mode.
 *   - `TMPDIR` is the run's own empty `tmp/`, so temporary files stay inside the stage.
 *   - `E2E_DIST_DIR` is the stage's own `dist/`: an inherited one could point a browser
 *     run in the stage at the checkout's build (CP1 review, finding 8).
 *   - `LC_PROFILE` names the stage's profile: the identity checks (CP2) read the
 *     expected language through it, so the parent's value must not leak in.
 *
 * `PATH` IS FILTERED. `bun run` prepends `node_modules/.bin` of the folder it runs in
 * and of every folder above it, so a runner started from the checkout carries the
 * checkout's binaries. A stage that lacked a binary would then run the checkout's copy
 * silently. Entries ending in `node_modules/.bin`, and any inside the checkout, are
 * dropped; the stage's own `bun run` adds the stage's.
 */
import { realpathSync } from 'node:fs';
import path from 'node:path';
import { isDebugRequested } from './build-entries';
import { isInside } from './profile-stage-paths';

/** Inherited unchanged when the parent sets them. */
export const PASSED_THROUGH = ['PATH', 'HOME', 'CI', 'BASE_URL', 'SERVE_PATH', 'E2E_PORT'] as const;

/** The POSIX locale variables, named one by one: `LC_PROFILE` is not one of them. */
export const LOCALE_VARS = [
  'LANG',
  'LANGUAGE',
  'LC_ALL',
  'LC_COLLATE',
  'LC_CTYPE',
  'LC_MESSAGES',
  'LC_MONETARY',
  'LC_NUMERIC',
  'LC_TIME',
] as const;

export interface StageEnvOptions {
  /** The profile id, written to `LC_PROFILE`. */
  profile: string;
  /** The run's own temporary folder, written to `TMPDIR`. */
  tmpDir: string;
  /** The stage's own `dist/`, written to `E2E_DIST_DIR`: a browser run in a stage serves it. */
  distDir: string;
  /** The checkout's real path: no `PATH` entry inside it reaches the stage. */
  checkoutRoot: string;
}

/** `entry`'s real path, or `entry` itself when it does not exist. */
function realOr(entry: string): string {
  try {
    return realpathSync(entry);
  } catch {
    return entry;
  }
}

/**
 * `PATH` without package-manager folders and without folders in the checkout, judged on
 * the entry as written and on its real path: a folder that is a link into the checkout
 * is dropped too (Codex CP1 corrective, C6).
 */
function filteredPath(value: string, checkoutRoot: string): string {
  const checkoutReal = realOr(checkoutRoot);
  const packageBin = /[\\/]node_modules[\\/]\.bin[\\/]?$/;
  return value
    .split(path.delimiter)
    .filter((entry) => entry !== '')
    .filter((entry) => !packageBin.test(entry) && !packageBin.test(realOr(entry)))
    .filter((entry) => !isInside(entry, checkoutRoot) && !isInside(realOr(entry), checkoutReal))
    .join(path.delimiter);
}

/** The complete environment for a child process run inside a stage. */
export function stageEnv(
  parent: Record<string, string | undefined>,
  { profile, tmpDir, distDir, checkoutRoot }: StageEnvOptions,
): Record<string, string> {
  const env: Record<string, string> = {};
  for (const name of [...PASSED_THROUGH, ...LOCALE_VARS]) {
    const value = parent[name];
    if (value !== undefined) env[name] = value;
  }
  if (env.PATH !== undefined) env.PATH = filteredPath(env.PATH, checkoutRoot);
  return {
    ...env,
    TMPDIR: tmpDir,
    E2E_DIST_DIR: distDir,
    DEBUG: isDebugRequested(parent) ? '1' : '',
    LC_PROFILE: profile,
  };
}
