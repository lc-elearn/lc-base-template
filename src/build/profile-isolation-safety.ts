/**
 * profile-isolation-safety.ts — what `bun run profile:isolation` may write and remove,
 * and in what order it finishes (Codex CP1, F5).
 *
 * The command used to remove `<report>.manifests` unconditionally, so an unrelated
 * folder of that name lost its contents; to clear the checkout's `dist/` and caches
 * without checking that `node_modules/` was not a link elsewhere; and to delete its work
 * folder whatever the final `profile:clean` said. Now:
 *
 *   - the evidence folder is created by this tool with an ownership marker, and reused
 *     only when the marker is there; a folder it did not make is refused, untouched;
 *     neither the report nor the folder may be a link or reached through one;
 *   - the ordinary build's clean-up targets are checked first: `node_modules/` must be
 *     the checkout's own real folder, and no target may be a link;
 *   - the lifecycle always runs the final clean, even after a failure or an interruption,
 *     and removes the work folder only when that clean succeeded. Otherwise it keeps
 *     everything for diagnosis and the command fails.
 */
import { randomBytes } from 'node:crypto';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';

/** The marker that says this tool made an evidence folder. */
export const EVIDENCE_OWNER_FILE = '.profile-isolation-evidence';

function isLink(target: string): boolean {
  try {
    return lstatSync(target).isSymbolicLink();
  } catch {
    return false;
  }
}

/** Throws unless `dir` exists, is a folder, and is reached through no link. */
function assertRealFolder(dir: string, role: string): void {
  const resolved = path.resolve(dir);
  if (!existsSync(resolved)) throw new Error(`${role} ${resolved} is not an existing folder`);
  const real = realpathSync(resolved);
  if (isLink(resolved) || real !== resolved) {
    // Refused on purpose (Codex CP1 F5); on macOS that includes /tmp (review R10).
    throw new Error(
      `${role} ${resolved} is reached through a symbolic link; give its real path instead: ${real}`,
    );
  }
  if (!lstatSync(resolved).isDirectory()) {
    throw new Error(`${role} ${resolved} is not an existing folder`);
  }
}

/** Creates or reclaims `<report>.manifests`; returns it. Never touches a folder it did not make. */
export function prepareEvidenceDir(reportFile: string): string {
  const report = path.resolve(reportFile);
  assertRealFolder(path.dirname(report), 'The report folder');
  const evidence = `${report}.manifests`;
  if (isLink(evidence)) throw new Error(`${evidence} is a symbolic link`);
  if (!existsSync(evidence)) {
    mkdirSync(evidence);
    writeFileSync(path.join(evidence, EVIDENCE_OWNER_FILE), 'made by bun run profile:isolation\n');
    return evidence;
  }
  const marker = path.join(evidence, EVIDENCE_OWNER_FILE);
  if (!lstatSync(evidence).isDirectory() || !existsSync(marker) || !lstatSync(marker).isFile()) {
    throw new Error(
      `${evidence} exists and was not made by profile:isolation; move it or choose another --report`,
    );
  }
  for (const name of readdirSync(evidence)) {
    if (name !== EVIDENCE_OWNER_FILE)
      rmSync(path.join(evidence, name), { recursive: true, force: true });
  }
  return evidence;
}

/**
 * Writes `target` through a temporary file created exclusively under a random name, then a
 * rename (review R9): a link planted at a predictable temporary name is never followed,
 * and a link at `target` itself is refused.
 */
export function writeFileThroughTemporary(target: string, text: string): void {
  if (isLink(target)) throw new Error(`${target} is a symbolic link`);
  const temporary = `${target}.${randomBytes(8).toString('hex')}.tmp`;
  writeFileSync(temporary, text, { flag: 'wx' });
  renameSync(temporary, target);
}

/** Writes the report through a temporary file and a rename; refuses a link at its path. */
export function writeReportFile(reportFile: string, text: string): void {
  const report = path.resolve(reportFile);
  assertRealFolder(path.dirname(report), 'The report folder');
  writeFileThroughTemporary(report, text);
}

/** Writes one file into an evidence folder this tool made; refuses links and paths. */
export function writeEvidenceFile(evidenceDir: string, name: string, text: string): void {
  if (name !== path.basename(name) || name === '.' || name === '..') {
    throw new Error(`${name} is not a plain file name`);
  }
  assertRealFolder(evidenceDir, 'The evidence folder');
  writeFileThroughTemporary(path.join(evidenceDir, name), text);
}

/**
 * Prints the report, then writes it to `reportFile` if one was asked for (review R8): the
 * report is never lost to a failing write. Returns why the write failed, or undefined.
 */
export function deliverReport(
  text: string,
  reportFile: string | undefined,
  { print, write }: { print: (text: string) => void; write: (file: string, text: string) => void },
): string | undefined {
  print(text);
  if (!reportFile) return undefined;
  try {
    write(reportFile, text);
    return undefined;
  } catch (error) {
    return `could not write the report ${reportFile}: ${(error as Error).message}`;
  }
}

/** The ordinary build's clean-up targets, after checking none leads out of the checkout. */
export function ordinaryCleanupTargets(checkoutRoot: string): string[] {
  const checkoutReal = realpathSync(checkoutRoot);
  const nodeModules = path.join(checkoutReal, 'node_modules');
  if (isLink(nodeModules)) throw new Error(`${nodeModules} is a symbolic link`);
  const targets = ['dist', 'node_modules/.vite', 'node_modules/.tmp'].map((entry) =>
    path.join(checkoutReal, entry),
  );
  for (const target of targets) {
    if (isLink(target)) throw new Error(`${target} is a symbolic link`);
  }
  return targets;
}

export interface LifecycleInput {
  /** The checks themselves. May throw; an interruption arrives as a thrown abort. */
  main: () => Promise<void>;
  /** Runs profile:clean for the command's own staging folder. */
  clean: () => { exit: number | null; stderr: string };
  /** Removes the work folder. */
  removeWork: () => void;
  work: string;
}

export interface LifecycleOutcome {
  /** Why the checks did not finish, if they did not. */
  failure: string | undefined;
  /** Why clean-up could not be established, if it could not. */
  cleanupProblem: string | undefined;
}

/** Runs the checks, then always the clean, and removes the work folder only after a clean that succeeded. */
export async function runIsolationLifecycle({
  main,
  clean,
  removeWork,
  work,
}: LifecycleInput): Promise<LifecycleOutcome> {
  let failure: string | undefined;
  try {
    await main();
  } catch (error) {
    failure = error instanceof Error ? (error.stack ?? error.message) : String(error);
  }
  const cleaned = clean();
  if (cleaned.exit !== 0) {
    return {
      failure,
      cleanupProblem: `profile:clean exited ${cleaned.exit} (${cleaned.stderr.trim()}); the stages and the work folder ${work} are kept`,
    };
  }
  try {
    removeWork();
  } catch (error) {
    return {
      failure,
      cleanupProblem: `could not remove the work folder ${work}: ${(error as Error).message}`,
    };
  }
  return { failure, cleanupProblem: undefined };
}
