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
 * the `## Supported engines` section, inside a code block, or sharing a line with other
 * text. It is pure, so a refusal leaves the file untouched; `writeRtlEnginesFile` writes
 * only a result it got back.
 *
 * MARKDOWN'S BOUNDARIES, NOT A REGEX'S (Codex, CP1 review B1): headings and blocks come
 * from markdown-it's parse (already a dev dependency, for the sandbox docs) and its
 * source-line maps, so an indented heading, a tab after the hashes, a Setext heading and
 * a fenced code example are read as GitHub reads them. The parse only locates lines; the
 * document is never rendered or re-serialised, and every byte outside the region is
 * copied as it was.
 *
 * Node-side and alias-free, like `docs-tree.ts`: run by bun from `scripts/`, never bundled.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import MarkdownIt from 'markdown-it';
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

/** Parse only, never render: `html` so comment lines become their own blocks. */
const parser = new MarkdownIt({ html: true });

interface Heading {
  /** 0-based source line of the heading's text (a Setext heading's first line). */
  readonly line: number;
  readonly level: number;
  readonly text: string;
  readonly topLevel: boolean;
}

/** The document's real headings, and its top-level HTML blocks by first line. */
function outline(markdown: string): {
  headings: readonly Heading[];
  htmlBlocks: ReadonlyMap<number, string>;
} {
  const tokens = parser.parse(markdown, {});
  const headings: Heading[] = [];
  const htmlBlocks = new Map<number, string>();
  tokens.forEach((token, index) => {
    if (token.map === null) return;
    if (token.type === 'heading_open') {
      headings.push({
        line: token.map[0],
        level: Number(token.tag.slice(1)),
        text: (tokens[index + 1]?.content ?? '').trim(),
        topLevel: token.level === 0,
      });
    }
    if (token.type === 'html_block' && token.level === 0) {
      htmlBlocks.set(token.map[0], token.content.trim());
    }
  });
  return { headings, htmlBlocks };
}

/**
 * `markdown` with the lines between the markers replaced by `body`, set off by one blank
 * line each side. Every byte outside the region is kept. Throws, naming the problem, if
 * the heading or markers are not exactly where they belong.
 */
export function spliceRtlEngines(markdown: string, body: string): string {
  const where = path.relative(REPO_ROOT, RTL_ENGINES_PATH);
  if (markdown.includes('\r')) {
    throw new Error(`${where} must use LF line endings`);
  }
  const lines = markdown.split('\n');
  const { headings, htmlBlocks } = outline(markdown);

  const title = RTL_ENGINES_HEADING.replace(/^## /, '');
  const sections = headings.filter((h) => h.level === 2 && h.text === title);
  const section = sections[0];
  if (
    sections.length !== 1 ||
    section === undefined ||
    !section.topLevel ||
    lines[section.line] !== RTL_ENGINES_HEADING
  ) {
    throw new Error(
      `${where} needs exactly one "${RTL_ENGINES_HEADING}" heading, written exactly so; found ${sections.length}`,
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
  if (htmlBlocks.get(start) !== RTL_ENGINES_START || htmlBlocks.get(end) !== RTL_ENGINES_END) {
    throw new Error(
      `${where}: each rtl-engines marker must be on a line of its own, outside any code block`,
    );
  }
  if (end < start) {
    throw new Error(`${where}: the end marker comes before the start marker`);
  }

  // A real H1 or H2 after the heading ends the section; H3 and deeper stay inside it.
  const next = headings.find((h) => h.level <= 2 && h.line > section.line);
  const sectionEnd = next === undefined ? lines.length : next.line;
  if (start < section.line || end >= sectionEnd) {
    throw new Error(`${where}: both markers must sit inside the "${RTL_ENGINES_HEADING}" section`);
  }

  return [...lines.slice(0, start + 1), '', body, '', ...lines.slice(end)].join('\n');
}

/**
 * Rewrite the region in the file at `filePath` from `supported`. Writes only when the
 * splice succeeded and changed something, so a refused document is left byte-identical.
 * Returns whether it wrote.
 */
export function writeRtlEnginesFile(filePath: string, supported: readonly ExerciseType[]): boolean {
  const before = readFileSync(filePath, 'utf8');
  const after = spliceRtlEngines(before, renderRtlEngines(supported));
  if (after === before) return false;
  writeFileSync(filePath, after);
  return true;
}
