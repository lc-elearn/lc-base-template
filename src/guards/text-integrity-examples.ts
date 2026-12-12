/**
 * text-integrity-examples.ts — the register of intentional teaching examples (RTL PR 3,
 * plan revision 4, Checkpoint 4, "Intentional teaching examples: matching semantics").
 *
 * A teaching example shows a wrong letter on purpose, such as the Arabic kaf in a Persian
 * word. The author marks it in the text, `<span lang='fa' data-example='incorrect'>…</span>`,
 * and the maintainer lists it in the course root's `text-integrity-examples.json`
 * (CODEOWNERS: maintainer-owned). Only a span that is both marked and listed is exempt,
 * and only from `wrong-letter` problems in visible text runs whose nearest language span
 * is that span, in its own language. Every other rule still fires inside it. A spoken
 * label inside it (`data-audio-label`) is outside its registered text and never shares
 * the exemption, nor earns its required violation (Codex review of Checkpoint 4).
 *
 * IDENTITY. `(file, field, lang, text, occurrence)`: `field` the JSON pointer of the string,
 * `text` the span's whole decoded text exactly (every run, nested formatting and nested
 * spans included; no trimming or normalising), `occurrence` 1-based among the marked
 * spans in that field with the same `lang` and `text`, given exactly when there is more
 * than one. An entry exempts one occurrence and nothing else.
 *
 * FAILURES: `unlisted-example`, `stale-example`, `duplicate-example`,
 * `ambiguous-example`, `nested-example`, `example-without-violation` (the sweep's: a
 * listed span with no wrong letter in its own language), and `examples-invalid` for a
 * file that does not parse or fails the schema, naming the file and the field.
 *
 * Node only; relative imports only (AGENTS.md, hard constraint 1).
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import type { MarkedSpan } from './text-walk';
import { pointerOf } from './text-walk';

/** The register's file name, at the course root. */
export const EXAMPLES_FILE = 'text-integrity-examples.json';

const ExampleEntrySchema = z.strictObject({
  /** Repo-relative path of the file holding the span, forward slashes. */
  file: z.string().min(1),
  /** JSON pointer to the string, `/content/text/0`. */
  field: z.string().regex(/^(\/[^/]+)+$/, 'a JSON pointer such as /content/text/0'),
  lang: z.string().min(1),
  text: z.string().min(1),
  occurrence: z.number().int().min(1).optional(),
  rule: z.literal('wrong-letter'),
  reason: z
    .string()
    .refine((reason) => reason.trim() !== '', 'a reason a reviewer can read, not blank'),
});

const ExamplesFileSchema = z.strictObject({
  examples: z.array(ExampleEntrySchema),
});

export type ExampleEntry = z.infer<typeof ExampleEntrySchema>;

export type ExampleProblemKind =
  | 'examples-invalid'
  | 'unlisted-example'
  | 'stale-example'
  | 'duplicate-example'
  | 'ambiguous-example'
  | 'nested-example';

/** A problem with the register or a marked span, located like any sweep problem. */
export interface ExampleProblem {
  readonly source: string;
  readonly pointer: string;
  readonly kind: ExampleProblemKind;
  readonly detail: string;
}

export interface ExamplesResult {
  /** The marked spans a valid entry lists: the only ones whose wrong letters are exempt. */
  readonly exempt: ReadonlySet<MarkedSpan>;
  readonly problems: readonly ExampleProblem[];
}

const atEntry = (index: number, kind: ExampleProblemKind, detail: string): ExampleProblem => ({
  source: EXAMPLES_FILE,
  pointer: `/examples/${index}`,
  kind,
  detail,
});

const atSpan = (span: MarkedSpan, kind: ExampleProblemKind, detail: string): ExampleProblem => ({
  source: span.leaf.file,
  pointer: pointerOf(span.leaf.path),
  kind,
  detail,
});

/** The register's entries, or the problems that stop it being read. Missing: empty. */
export function loadExamples(repoRoot: string): {
  entries: readonly ExampleEntry[];
  problems: readonly ExampleProblem[];
} {
  const file = path.join(repoRoot, EXAMPLES_FILE);
  if (!existsSync(file)) return { entries: [], problems: [] };
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(file, 'utf-8'));
  } catch (error) {
    const detail = `${EXAMPLES_FILE} is not JSON: ${(error as Error).message}`;
    return {
      entries: [],
      problems: [{ source: EXAMPLES_FILE, pointer: '', kind: 'examples-invalid', detail }],
    };
  }
  const parsed = ExamplesFileSchema.safeParse(json);
  if (parsed.success) return { entries: parsed.data.examples, problems: [] };
  return {
    entries: [],
    problems: parsed.error.issues.map((issue) => ({
      source: EXAMPLES_FILE,
      pointer: issue.path.map((part) => `/${String(part)}`).join(''),
      kind: 'examples-invalid' as const,
      detail: `${EXAMPLES_FILE}: ${issue.message}`,
    })),
  };
}

const keyOf = (file: string, field: string, lang: string, text: string): string =>
  JSON.stringify([file, field, lang, text]);

/** "«text»" for a message, short enough to read. */
const quoted = (text: string): string => `«${text.length > 40 ? `${text.slice(0, 40)}…` : text}»`;

/**
 * Match the register's entries to the course's marked spans.
 *
 * @param spans Every marked span in the course, in document order (text-walk.ts).
 */
export function matchExamples(
  entries: readonly ExampleEntry[],
  spans: readonly MarkedSpan[],
): ExamplesResult {
  const problems: ExampleProblem[] = [];
  // Marked spans by key, each list in document order: index + 1 is the occurrence.
  const byKey = new Map<string, MarkedSpan[]>();
  for (const span of spans) {
    const key = keyOf(span.leaf.file, pointerOf(span.leaf.path), span.lang, span.text);
    byKey.set(key, [...(byKey.get(key) ?? []), span]);
  }
  const exempt = new Set<MarkedSpan>();
  const listed = new Set<MarkedSpan>();
  const seen = new Set<string>();
  entries.forEach((entry, index) => {
    const identity = JSON.stringify([
      entry.file,
      entry.field,
      entry.lang,
      entry.text,
      entry.occurrence,
    ]);
    if (seen.has(identity)) {
      problems.push(atEntry(index, 'duplicate-example', 'the same example is listed twice'));
      return;
    }
    seen.add(identity);
    const candidates = byKey.get(keyOf(entry.file, entry.field, entry.lang, entry.text)) ?? [];
    if (candidates.length === 0) {
      problems.push(
        atEntry(
          index,
          'stale-example',
          `no span marked data-example='incorrect' with lang '${entry.lang}' and text ${quoted(entry.text)} at ${entry.file}#${entry.field}`,
        ),
      );
      return;
    }
    if (candidates.length > 1 && entry.occurrence === undefined) {
      problems.push(
        atEntry(
          index,
          'ambiguous-example',
          `${entry.file}#${entry.field} holds this marked text ${candidates.length} times: add "occurrence" (1–${candidates.length})`,
        ),
      );
      return;
    }
    if (candidates.length === 1 && entry.occurrence !== undefined) {
      problems.push(
        atEntry(
          index,
          'ambiguous-example',
          `${entry.file}#${entry.field} holds this marked text once: remove "occurrence"`,
        ),
      );
      return;
    }
    const span = candidates[(entry.occurrence ?? 1) - 1];
    if (span === undefined) {
      problems.push(
        atEntry(
          index,
          'stale-example',
          `occurrence ${String(entry.occurrence)} of ${candidates.length} at ${entry.file}#${entry.field}`,
        ),
      );
      return;
    }
    listed.add(span);
    exempt.add(span);
  });
  for (const span of spans) {
    if (span.outer !== undefined) {
      problems.push(
        atSpan(
          span,
          'nested-example',
          `a span marked data-example sits inside another; mark one span per example`,
        ),
      );
    } else if (!listed.has(span)) {
      problems.push(
        atSpan(
          span,
          'unlisted-example',
          `span lang '${span.lang}' ${quoted(span.text)} is marked data-example='incorrect' but not listed in ${EXAMPLES_FILE}; the maintainer lists reviewed examples there`,
        ),
      );
    }
  }
  // A marked span inside another exempts neither of the two.
  for (const span of spans) {
    if (span.outer === undefined) continue;
    exempt.delete(span);
    exempt.delete(span.outer);
  }
  return { exempt, problems };
}
