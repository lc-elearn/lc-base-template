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
 *   - Rules 1–3 on DECODED rich text (text and spoken labels), only where a field holds
 *     a character reference: otherwise the decoded text is the raw text without its
 *     tags, which the raw check already read. A decoded problem identical to a raw one is
 *     reported once.
 *   - Bidi controls ENCODED in a rich-text field: each character reference the parser
 *     would decode to one, wherever it sits (text, a retained attribute, an attribute the
 *     parser ignores), one problem per reference, located in the raw text. A typed control
 *     is the raw check's; an encoded one is this check's; neither can stand for the other
 *     (Codex review of Checkpoints 1–2). References are found with the parser's own
 *     `CHARACTER_REFERENCE` and `decodeReference`, never a second definition.
 *   - Every leaf is classified by the map (text-fields.ts), and every rich-text field
 *     parses with the load's own parser.
 *
 * Until Checkpoint 3 (effective language) rule 4 runs as it always has: under the
 * course's own profile, on every raw value.
 *
 * Node only; relative imports only (AGENTS.md, hard constraint 1).
 */
import { CHARACTER_REFERENCE, decodeReference } from '../lo/rich-text/parse-rich-text';
import {
  BIDI_CONTROLS,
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

/** Code points written out either side of a reference, as the rules do. */
const CONTEXT = 12;

const at = (leaf: TextLeaf, problem: Pick<SweepProblem, 'kind' | 'detail'>): SweepProblem => ({
  source: leaf.file,
  pointer: pointerOf(leaf.path),
  kind: problem.kind,
  detail: problem.detail,
});

/** Rules 1–3 on decoded text and labels, less what the raw value already reported. */
function decodedGeneric(leaf: TextLeaf, values: readonly DecodedValue[]): SweepProblem[] {
  if (values.length === 0) return [];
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

/** True when a rich-text field holds a reference the parser would decode. */
const holdsReference = (value: string): boolean => value.search(CHARACTER_REFERENCE) !== -1;

/**
 * One problem per character reference in a rich-text field that the parser decodes to a
 * bidi control, located by its own position in the raw text.
 */
function encodedBidi(leaf: TextLeaf): SweepProblem[] {
  return [...leaf.value.matchAll(CHARACTER_REFERENCE)].flatMap((match) => {
    const control = decodeReference(match[0]);
    if (!BIDI_CONTROLS.includes(control)) return [];
    const [problem] = bidiProblems(control);
    const from = Math.max(0, match.index - CONTEXT);
    const where = leaf.value.slice(from, match.index + match[0].length + CONTEXT);
    const name = problem?.detail.split(' in «')[0] ?? control;
    const detail =
      `${name} from a character reference, ${match[0]}, in «${where}»: direction ` +
      "comes from a language tag (<span lang='…'>), never from a stored control; delete it";
    return [at(leaf, { kind: 'bidi-control', detail })];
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
  const unparsed = new Set(invalid.map(({ leaf }) => leaf));
  const decodedBy = new Map<TextLeaf, DecodedValue[]>();
  for (const value of decoded) {
    decodedBy.set(value.leaf, [...(decodedBy.get(value.leaf) ?? []), value]);
  }
  return [
    ...leaves.flatMap((leaf) => {
      const generic = leaf.isAssetPath ? [] : findTextProblems(leaf.value, profile);
      const values = holdsReference(leaf.value) ? (decodedBy.get(leaf) ?? []) : [];
      const isRich = leaf.rule?.format === 'inline' || leaf.rule?.format === 'entries';
      return [
        ...generic.map((problem) => at(leaf, problem)),
        ...bidiProblems(leaf.value).map((problem) => at(leaf, problem)),
        ...decodedGeneric(leaf, values),
        ...(isRich && !unparsed.has(leaf) ? encodedBidi(leaf) : []),
        ...unclassified(leaf),
      ];
    }),
    ...invalid.map(({ leaf, message }) => at(leaf, { kind: 'rich-text-invalid', detail: message })),
  ];
}
