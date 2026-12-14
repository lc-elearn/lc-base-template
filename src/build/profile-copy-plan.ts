/**
 * profile-copy-plan.ts — which files a profile stage gets, and from where (RTL PR 6
 * plan, §3.2 item 6 and §3.3). Pure: lists in, lists out; the stage tool does the I/O.
 *
 * The shared copy is the checkout's `git ls-files --cached --others --exclude-standard`
 * (what a fresh clone plus the author's new files would hold) minus the course content:
 *
 *   - `course.json`, `lo-config/**` and `text-integrity-examples.json`: always the
 *     profile's own;
 *   - lesson media BY FOLDER: `public/<kind>/<F>/**` for each root `lo-config/` folder
 *     `F`. Never by file pattern, so `public/images/lo-placeholder.svg` (and a folder that
 *     merely starts with a lesson's name) stays shared;
 *   - `profiles/**`: never copied, so no profile can see another.
 *
 * The overlay is the profile's files, at the same relative paths. For the root profile
 * (`ltr-es`) that is exactly the course content removed above. An overlay file that
 * would replace a shared file is an error naming both paths: a profile changes content,
 * never the shared machinery, and a silent replacement would make "one shared `src/`"
 * untrue without anyone seeing it.
 */
import { PROFILES_DIR } from './profiles';

export interface CopyPlanInput {
  /** The checkout's file list, repo-relative POSIX paths. */
  checkoutFiles: readonly string[];
  /** The profile's files, relative to the profile's folder. */
  overlayFiles: readonly string[];
  /** How overlay paths are named in errors (the profile's folder); '' for the root. */
  overlayLabel?: string;
}

export interface CopyPlan {
  /** Copied from the checkout to the same path in the stage. */
  shared: string[];
  /** Copied from the profile's folder to the same path in the stage. */
  overlay: string[];
}

const SINGLE_FILES = ['course.json', 'text-integrity-examples.json'];
const LO_CONFIG = 'lo-config/';

function sorted(files: Iterable<string>): string[] {
  return [...files].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

function assertSafe(files: readonly string[]): void {
  const seen = new Set<string>();
  for (const file of files) {
    const segments = file.split('/');
    const isSafe =
      file !== '' &&
      !file.startsWith('/') &&
      !file.includes('\\') &&
      segments.every((segment) => segment !== '' && segment !== '.' && segment !== '..');
    if (!isSafe) throw new Error(`Not a safe relative path: "${file}"`);
    if (seen.has(file)) throw new Error(`Listed twice: "${file}"`);
    seen.add(file);
  }
}

/** The lesson folder names under `lo-config/` in a file list. */
function lessonFolders(files: readonly string[]): Set<string> {
  const folders = new Set<string>();
  for (const file of files) {
    const [top, folder, ...rest] = file.split('/');
    if (`${top}/` === LO_CONFIG && folder && rest.length > 0) folders.add(folder);
  }
  return folders;
}

function isCourseContent(file: string, lessons: ReadonlySet<string>): boolean {
  if (SINGLE_FILES.includes(file) || file.startsWith(LO_CONFIG)) return true;
  const [top, , folder, ...rest] = file.split('/');
  return top === 'public' && folder !== undefined && rest.length > 0 && lessons.has(folder);
}

/** The course content in a checkout's file list (§3.3), sorted. */
export function courseContentFiles(checkoutFiles: readonly string[]): string[] {
  const lessons = lessonFolders(checkoutFiles);
  return sorted(checkoutFiles.filter((file) => isCourseContent(file, lessons)));
}

/** Every file of the checkout a stage shares: not course content, not `profiles/`. */
export function sharedFiles(checkoutFiles: readonly string[]): string[] {
  const lessons = lessonFolders(checkoutFiles);
  return sorted(
    checkoutFiles.filter(
      (file) => !file.startsWith(`${PROFILES_DIR}/`) && !isCourseContent(file, lessons),
    ),
  );
}

/** The files below `dir` in a file list, relative to `dir`, sorted. */
export function filesUnder(files: readonly string[], dir: string): string[] {
  const prefix = `${dir}/`;
  return sorted(
    files.filter((file) => file.startsWith(prefix)).map((file) => file.slice(prefix.length)),
  );
}

/** The stage's copy plan. Throws on an unsafe path, a clash or a missing course.json. */
export function planStageCopy({
  checkoutFiles,
  overlayFiles,
  overlayLabel = '',
}: CopyPlanInput): CopyPlan {
  assertSafe(checkoutFiles);
  assertSafe(overlayFiles);
  const shared = sharedFiles(checkoutFiles);
  const overlay = sorted(overlayFiles);
  if (!overlay.includes('course.json')) {
    throw new Error(`Profile overlay has no course.json (${overlayLabel || 'checkout root'})`);
  }
  const sharedSet = new Set(shared);
  const clashes = overlay.filter((file) => sharedSet.has(file));
  if (clashes.length > 0) {
    const from = (file: string) => (overlayLabel ? `${overlayLabel}/${file}` : file);
    throw new Error(
      `Profile overlay would replace shared files:\n${clashes
        .map((file) => `  ${from(file)} would replace ${file}`)
        .join('\n')}`,
    );
  }
  return { shared, overlay };
}
