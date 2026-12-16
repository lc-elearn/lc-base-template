/**
 * profile-isolation-safety.ts — what `bun run profile:isolation` may write and remove,
 * and in what order it finishes (Codex CP1, F5).
 *
 * The command used to remove `<report>.manifests` unconditionally, so an unrelated
 * folder of that name lost its contents; to clear the checkout's `dist/` and caches
 * without checking that `node_modules/` was not a link elsewhere; and to delete its work
 * folder whatever the final `profile:clean` said. Now:
 *
 *   - the evidence folder is created by this tool with an exact ownership marker, and
 *     reused only when that marker is there; each invocation writes into a fresh folder
 *     of its own inside it and nothing is ever deleted from it (Codex CP1 corrective,
 *     C5); a folder it did not make is refused, untouched; the report target is checked
 *     before anything is written, and neither may be a link or reached through one;
 *   - the ordinary build's clean-up targets are checked first: `node_modules/` must be
 *     the checkout's own real folder, and no target may be a link;
 *   - the lifecycle always runs the final clean, even after a failure or an interruption,
 *     and removes the work folder only when that clean succeeded, kept nothing, and no
 *     repository is in it (Codex CP1 corrective-2, D4). Otherwise it keeps everything
 *     for diagnosis and the command fails;
 *   - no ordinary clean-up target is removed if any of them holds a repository (D4).
 */
import { randomBytes } from 'node:crypto';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { repositoriesIn } from './profile-namespace';
import type { RunReport } from './profile-run';
import { isInside } from './profile-stage-paths';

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

const EVIDENCE_OWNER_TEXT = 'made by bun run profile:isolation\n';

/** Throws unless `report` may be written: a real parent folder, and no link or folder at it. */
function assertReportTarget(report: string): void {
  assertRealFolder(path.dirname(report), 'The report folder');
  if (isLink(report)) throw new Error(`${report} is a symbolic link`);
  if (existsSync(report) && !lstatSync(report).isFile()) {
    throw new Error(`${report} is not a file`);
  }
}

/**
 * Prepares this invocation's evidence folder and returns it: a fresh folder of its own,
 * created exclusively inside `<report>.manifests` (Codex CP1 corrective, C5). Nothing is
 * ever deleted: earlier evidence and anything a person put there stay. The report target
 * is checked first, then `<report>.manifests` must be absent (it is made, with the exact
 * ownership marker) or a real folder holding that exact marker; anything else is
 * refused before anything is written.
 */
export function prepareEvidenceDir(reportFile: string): string {
  const report = path.resolve(reportFile);
  assertReportTarget(report);
  const evidence = `${report}.manifests`;
  if (isLink(evidence)) throw new Error(`${evidence} is a symbolic link`);
  const marker = path.join(evidence, EVIDENCE_OWNER_FILE);
  if (!existsSync(evidence)) {
    mkdirSync(evidence);
    writeFileSync(marker, EVIDENCE_OWNER_TEXT, { flag: 'wx' });
  } else if (
    !lstatSync(evidence).isDirectory() ||
    !existsSync(marker) ||
    !lstatSync(marker).isFile() ||
    readFileSync(marker, 'utf8') !== EVIDENCE_OWNER_TEXT
  ) {
    throw new Error(
      `${evidence} exists and was not made by profile:isolation; move it or choose another --report`,
    );
  }
  const stamp = new Date().toISOString().replace(/[-:.]/g, '');
  const own = path.join(evidence, `run-${stamp}-${process.pid}-${randomBytes(4).toString('hex')}`);
  mkdirSync(own); // exclusive: fails if the name exists
  return own;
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
  // All checked before the first is removed: none may hold a repository (D4).
  const repositories = targets.flatMap((target) => repositoriesIn(target));
  if (repositories.length > 0) {
    throw new Error(
      `Refusing to clean the checkout's build output: it holds a repository (${repositories.join(', ')})`,
    );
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
  // What the clean kept, and any repository, survive the work folder's removal (D4).
  const kept = cleaned.stderr.split('\n').filter((line) => line.includes('profile:clean — kept '));
  if (kept.length > 0) {
    return {
      failure,
      cleanupProblem: `profile:clean kept something (${kept.join('; ')}); the work folder ${work} is kept`,
    };
  }
  const repositories = repositoriesIn(work);
  if (repositories.length > 0) {
    return {
      failure,
      cleanupProblem: `the work folder ${work} holds a repository (${repositories.join(', ')}); it is kept`,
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

/**
 * Writes the run's report.json without following anything a step planted (Codex CP1
 * corrective, C4): the run folder must be a real folder, reached through no link, inside
 * the namespace; the report goes to an exclusively created temporary file that is then
 * renamed over the name, and a link at the name is refused, so neither a symbolic nor a
 * hard link at `report.json` carries the write anywhere else.
 */
export function writeRunReport(runDir: string, namespace: string, report: RunReport): void {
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
