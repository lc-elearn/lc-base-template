/**
 * rtl-engines.ts — writes the list of exercise engines a right-to-left course may use into
 * `docs/process/RIGHT-TO-LEFT.md`, between its `rtl-engines` markers (RTL spec §5.5; plan
 * `docs/process/2026-12-13-rtl-pr5-plan.md`).
 *
 * WHY GENERATED: the spec says the docs render `RTL_SUPPORTED` and nobody keeps a second
 * copy. So the list in the doc is written from the code by `bun run docs:rtl-engines`, and
 * `rtl-engines.test.ts` fails when the two disagree — the pattern `docs-tree.ts` uses for
 * STRUCTURE.md's tree. A docs check, not a guard: it lives here, not in `src/guards/`.
 *
 * SAFE REPLACEMENT: `spliceRtlEngines` replaces only the lines between the markers, and
 * refuses a document whose heading or markers are missing, repeated, reversed, outside
 * the `## Supported engines` section, or sharing a line with other text. It is pure, so a
 * refusal leaves the file untouched; the script writes only a result it got back.
 *
 * Node-side and alias-free, like `docs-tree.ts`: run by bun from `scripts/`, never bundled.
 */
import path from 'node:path';
import { EXERCISE_TYPE_KEYS, RTL_SUPPORTED_DOC, type ExerciseType } from '../config/exercise-types';

export const REPO_ROOT = path.resolve(import.meta.dirname, '../..');

/** The file the gate's message names, and the one this module writes. */
export const RTL_ENGINES_PATH = path.join(REPO_ROOT, RTL_SUPPORTED_DOC.split('#')[0] ?? '');

/** The section the list sits in; `#supported-engines` in the gate's link points at it. */
export const RTL_ENGINES_HEADING = '## Supported engines';

/** The markers the generated list is written between, each on a line of its own. */
export const RTL_ENGINES_START = '<!-- rtl-engines:start -->';
export const RTL_ENGINES_END = '<!-- rtl-engines:end -->';

const EMPTY_STATE = 'No exercise engines are currently supported in right-to-left courses.';

/**
 * The list as Markdown: one bullet per engine in `EXERCISE_TYPE_KEYS` order, or the
 * empty-state sentence. Throws if an engine is listed twice.
 */
export function renderRtlEngines(supported: readonly ExerciseType[]): string {
  if (new Set(supported).size !== supported.length) {
    throw new Error('RTL_SUPPORTED lists an engine twice');
  }
  if (supported.length === 0) return EMPTY_STATE;
  return EXERCISE_TYPE_KEYS.filter((type) => supported.includes(type))
    .map((type) => `- \`${type}\``)
    .join('\n');
}

const occurrences = (text: string, needle: string): number => text.split(needle).length - 1;

/**
 * `markdown` with the lines between the markers replaced by `body`, set off by one blank
 * line each side. Every byte outside the region is kept. Throws, naming the problem, if
 * the heading or markers are not exactly where they belong.
 */
export function spliceRtlEngines(markdown: string, body: string): string {
  const where = path.relative(REPO_ROOT, RTL_ENGINES_PATH);
  const lines = markdown.split('\n');

  const headings = lines.flatMap((line, index) => (line === RTL_ENGINES_HEADING ? [index] : []));
  if (headings.length !== 1) {
    throw new Error(
      `${where} needs exactly one "${RTL_ENGINES_HEADING}" heading; found ${headings.length}`,
    );
  }
  if (
    occurrences(markdown, RTL_ENGINES_START) !== 1 ||
    occurrences(markdown, RTL_ENGINES_END) !== 1
  ) {
    throw new Error(`${where} needs exactly one start and one end marker`);
  }

  const start = lines.indexOf(RTL_ENGINES_START);
  const end = lines.indexOf(RTL_ENGINES_END);
  if (start === -1 || end === -1) {
    throw new Error(`${where}: each rtl-engines marker must be on a line of its own`);
  }
  if (end < start) {
    throw new Error(`${where}: the end marker comes before the start marker`);
  }

  const heading = headings[0] ?? -1;
  const next = lines.findIndex((line, index) => index > heading && /^#{1,2} /.test(line));
  const sectionEnd = next === -1 ? lines.length : next;
  if (start < heading || end >= sectionEnd) {
    throw new Error(`${where}: both markers must sit inside the "${RTL_ENGINES_HEADING}" section`);
  }

  return [...lines.slice(0, start + 1), '', body, '', ...lines.slice(end)].join('\n');
}
