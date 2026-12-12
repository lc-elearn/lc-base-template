/**
 * text-sweep.ts — guard i over one whole course: every problem, with file and field
 * (RTL PR 3, plan revision 4, Checkpoint 2).
 *
 * WHAT EACH CHECK READS (plan, "How each check reads a string"):
 *   - Rules 1–4 on RAW values: exactly the strings guard i swept before PR 3, every string
 *     but one directly under an asset key (`collectStrings`'s set; text-sweep.test.ts
 *     holds the two equal). The text-field map does not narrow this: a field the map calls
 *     `none` is still swept (plan, "Generic coverage: today and PR 3").
 *   - Bidi controls on RAW values: every string, asset paths included (decision R7).
 *   - Rules 1–3 and bidi on DECODED rich text, only where a field holds a character
 *     reference: otherwise the decoded text is the raw text without its tags, which the
 *     raw check already read. Text and spoken labels get rules 1–3; every decoded value,
 *     URLs, targets and audio paths included, gets the bidi check and nothing else. A
 *     decoded problem identical to a raw one is reported once, and a bidi control only as
 *     many times as references add it.
 *   - Every leaf is classified by the map (text-fields.ts), and every rich-text field
 *     parses with the load's own parser.
 *
 * Until Checkpoint 3 (effective language) rule 4 runs as it always has: under the
 * course's own profile, on every raw value.
 *
 * Node only; relative imports only (AGENTS.md, hard constraint 1).
 */
import {
  bidiControlsIn,
  bidiProblems,
  findTextProblems,
  type LanguageProfile,
  type TextProblem,
  type TextProblemKind,
} from './text-integrity';
import type { DecodedValue, TextLeaf } from './text-walk';
import { pointerOf, walkCourse } from './text-walk';

/** One problem, located so an author can find it. */
export interface SweepProblem {
  /** Repo-relative file. */
  readonly source: string;
  /** JSON pointer to the string, `/content/cards/0/target`. */
  readonly pointer: string;
  readonly kind: TextProblemKind | 'unclassified-field' | 'rich-text-invalid';
  readonly detail: string;
}

/** A decimal, hexadecimal or named character reference: what the parser decodes. */
const REFERENCE = /&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/i;

const at = (leaf: TextLeaf, problem: Pick<SweepProblem, 'kind' | 'detail'>): SweepProblem => ({
  source: leaf.file,
  pointer: pointerOf(leaf.path),
  kind: problem.kind,
  detail: problem.detail,
});

/** Rules 1–3 on decoded text and labels, less what the raw value already reported. */
function decodedGeneric(leaf: TextLeaf, values: readonly DecodedValue[]): SweepProblem[] {
  const reported = new Set(findTextProblems(leaf.value).map((problem) => problem.detail));
  return values
    .filter((value) => value.kind !== 'attribute')
    .flatMap((value) => findTextProblems(value.value))
    .filter((problem) => {
      if (reported.has(problem.detail)) return false;
      reported.add(problem.detail);
      return true;
    })
    .map((problem: TextProblem) =>
      at(leaf, { kind: problem.kind, detail: `${problem.detail} (after decoding)` }),
    );
}

/** Bidi controls in decoded values beyond those typed literally in the raw value. */
function decodedBidi(leaf: TextLeaf, values: readonly DecodedValue[]): SweepProblem[] {
  const typed = new Map<string, number>();
  for (const control of bidiControlsIn(leaf.value)) {
    typed.set(control, (typed.get(control) ?? 0) + 1);
  }
  return values.flatMap((value) => {
    const problems = bidiProblems(value.value);
    return bidiControlsIn(value.value).flatMap((control, index) => {
      const left = typed.get(control) ?? 0;
      if (left > 0) {
        typed.set(control, left - 1);
        return [];
      }
      const where = value.kind === 'attribute' ? ` in its ${value.name ?? 'attribute'}` : '';
      const detail = `${problems[index]?.detail ?? control}${where} (from a character reference)`;
      return [at(leaf, { kind: 'bidi-control', detail })];
    });
  });
}

function unclassified(leaf: TextLeaf): SweepProblem[] {
  if (leaf.rule !== undefined) return [];
  return [
    at(leaf, {
      kind: 'unclassified-field',
      detail:
        `${leaf.pattern} is in no rule of src/guards/text-fields.ts: add it there, with ` +
        'the language its view renders it in',
    }),
  ];
}

/**
 * Every guard i problem in a course.
 *
 * @param profile The course's language profile (`profileFor(TARGET_LANG)`), if any.
 * @throws naming the file, on JSON that does not parse.
 */
export function sweepCourse(repoRoot: string, profile?: LanguageProfile): SweepProblem[] {
  const { leaves, decoded, invalid } = walkCourse(repoRoot);
  const decodedBy = new Map<TextLeaf, DecodedValue[]>();
  for (const value of decoded) {
    decodedBy.set(value.leaf, [...(decodedBy.get(value.leaf) ?? []), value]);
  }
  return [
    ...leaves.flatMap((leaf) => {
      const generic = leaf.isAssetPath ? [] : findTextProblems(leaf.value, profile);
      const values = REFERENCE.test(leaf.value) ? (decodedBy.get(leaf) ?? []) : [];
      return [
        ...generic.map((problem) => at(leaf, problem)),
        ...bidiProblems(leaf.value).map((problem) => at(leaf, problem)),
        ...decodedGeneric(leaf, values),
        ...decodedBidi(leaf, values),
        ...unclassified(leaf),
      ];
    }),
    ...invalid.map(({ leaf, message }) => at(leaf, { kind: 'rich-text-invalid', detail: message })),
  ];
}
