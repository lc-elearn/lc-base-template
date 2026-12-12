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
 * LANGUAGE RULES (Checkpoint 3) read each piece of text in its effective language
 * (text-language.ts): `wrong-letter` under the Arabic or Persian profile, and rule 4
 * (`misplaced-mark`) under the text's own profile or `RU_LEGACY_RULE_4`. Rules 1–3 never
 * depend on language. Every diagnostic has its bidi controls written out as code points.
 *
 * TEACHING EXAMPLES (Checkpoint 4, text-integrity-examples.ts): a run whose nearest
 * language span is a marked, listed example loses its `wrong-letter` problems and only
 * those; the register's own problems are reported here too.
 *
 * Node only; relative imports only (AGENTS.md, hard constraint 1).
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { langInfo } from '../lib/lang-dir';
import { CHARACTER_REFERENCE, decodeReference } from '../lo/rich-text/parse-rich-text';
import {
  BIDI_CONTROLS,
  bidiProblems,
  findTextProblems,
  type LanguageProfile,
  misplacedMarkProblems,
  profileFor,
  showControls,
  type TextProblem,
  type TextProblemKind,
  wrongLetterProblems,
} from './text-integrity';
import { type ExampleProblemKind, loadExamples, matchExamples } from './text-integrity-examples';
import { type LangContext, type LanguageRun, languageRuns } from './text-language';
import type { DecodedValue, MarkedSpan, TextLeaf } from './text-walk';
import { pointerOf, walkCourse } from './text-walk';

/** One problem, located so an author can find it. */
export interface SweepProblem {
  /** Repo-relative file. */
  readonly source: string;
  /** JSON pointer to the string, `/content/cards/0/target`. */
  readonly pointer: string;
  readonly kind:
    | TextProblemKind
    | 'unclassified-field'
    | 'rich-text-invalid'
    | 'unknown-lang'
    | 'hover-in-hover'
    | ExampleProblemKind
    | 'example-without-violation';
  readonly detail: string;
}

/** Code points written out either side of a reference, as the rules do. */
const CONTEXT = 12;

const at = (leaf: TextLeaf, problem: Pick<SweepProblem, 'kind' | 'detail'>): SweepProblem => ({
  source: leaf.file,
  pointer: pointerOf(leaf.path),
  kind: problem.kind,
  detail: showControls(problem.detail),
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

const primary = (lang: string): string => lang.toLowerCase().split('-')[0] ?? '';

/**
 * RU_LEGACY_RULE_4 (decision R3, plan revisions 3–4): the Russian stress-mark rule keeps
 * the coverage it had before effective language, and nothing more. In a course whose
 * `languageCode` is Russian, rule 4 also reads text that is English only implicitly
 * (clause 2) and text whose language is unresolved (clause 3). Clause 1, Russian text in
 * any course, is the text's own profile and needs no exception. Explicit language is
 * authoritative in every clause. It never applies the Arabic or Persian letter rules,
 * and no other profile gets it.
 *
 * D7 (approved): in a Russian course, rule 4 also keeps reading values that are not
 * text, as before PR 3 (`sweepCourse`); a Russian-only backwards-compatibility decision
 * that leaves with this exception.
 *
 * EXIT CONDITION: once the Russian course's content and the template's language limits
 * it works around (plain-string engine fields with no override, spec §11; untagged
 * English fields holding Russian) have been reviewed and corrected, reassess whether
 * strict effective language can replace this without losing needed protection, and
 * remove it only by a recorded decision (TODO E67).
 */
export function RU_LEGACY_RULE_4(context: LangContext, courseLang: string): boolean {
  if (primary(courseLang) !== 'ru') return false;
  if (context.source === 'unresolved') return true;
  return context.source === 'implicit' && primary(context.lang ?? '') === 'en';
}

/** The profile rule 4 reads a run under, if any: its own, else the Russian legacy one. */
function markProfileFor(context: LangContext, courseLang: string): LanguageProfile | undefined {
  const own = context.lang === undefined ? undefined : profileFor(context.lang);
  if (own?.markBases !== undefined) return own;
  return RU_LEGACY_RULE_4(context, courseLang) ? profileFor('ru') : undefined;
}

/** The language rules for one run. */
function runProblems(run: LanguageRun, courseLang: string): TextProblem[] {
  const { lang } = run.context;
  const letters = lang === undefined ? undefined : profileFor(lang);
  const marks = markProfileFor(run.context, courseLang);
  return [
    ...(lang !== undefined && letters?.forbiddenLetters !== undefined
      ? wrongLetterProblems(run.value, letters, lang)
      : []),
    ...(marks === undefined ? [] : misplacedMarkProblems(run.value, marks)),
  ];
}

/** The course's `languageCode`, and a problem when it is missing or not in the map. */
function courseLanguageOf(repoRoot: string): { code: string; problem?: SweepProblem } {
  const file = path.join(repoRoot, 'course.json');
  const parsed: unknown = existsSync(file) ? JSON.parse(readFileSync(file, 'utf-8')) : undefined;
  const code =
    parsed !== null && typeof parsed === 'object' && 'languageCode' in parsed
      ? parsed.languageCode
      : undefined;
  const fail = (detail: string) => ({
    source: 'course.json',
    pointer: '/languageCode',
    kind: 'unknown-lang' as const,
    detail: showControls(detail),
  });
  if (typeof code !== 'string') {
    const where =
      parsed === undefined ? 'there is no course.json' : 'course.json has no languageCode';
    return { code: '', problem: fail(`${where}: no language is assumed for the course`) };
  }
  try {
    langInfo(code);
    return { code };
  } catch (error) {
    return { code, problem: fail(`course.json languageCode: ${(error as Error).message}`) };
  }
}

/**
 * The language rules for every run, once per piece of text and pair of profiles: a hover
 * card read in two contexts that select the same rules is checked once, while every
 * occurrence inside one piece of text is still reported.
 *
 * A run whose nearest language span is a listed teaching example (`exempt`) loses its
 * `wrong-letter` problems, and only those; the span is noted as having earned its mark.
 * Every other rule, rule 4 included, still reads it.
 */
function languageProblems(
  runs: readonly LanguageRun[],
  courseLang: string,
  exempt: ReadonlySet<MarkedSpan>,
): { problems: SweepProblem[]; earned: ReadonlySet<MarkedSpan> } {
  const seen = new Map<object, Set<string>>();
  const earned = new Set<MarkedSpan>();
  const problems = runs.flatMap((run) => {
    const letters = run.context.lang ?? '';
    const marks = markProfileFor(run.context, courseLang) === undefined ? '' : 'marks';
    const key = `${letters}|${marks}`;
    const piece: object = run.from ?? run.leaf;
    const keys = seen.get(piece) ?? new Set<string>();
    if (keys.has(key)) return [];
    seen.set(piece, keys.add(key));
    const example = run.from?.example;
    // Only the span's own visible text: a spoken label never inherits the exemption.
    const isExempt =
      example !== undefined &&
      run.from?.kind === 'text' &&
      exempt.has(example) &&
      run.context.lang === example.lang;
    return runProblems(run, courseLang)
      .filter((problem) => {
        if (!isExempt || problem.kind !== 'wrong-letter') return true;
        earned.add(example);
        return false;
      })
      .map((problem) => at(run.leaf, problem));
  });
  return { problems, earned };
}

/** A listed example with no wrong letter in its own language has not earned its mark. */
function unearned(
  exempt: ReadonlySet<MarkedSpan>,
  earned: ReadonlySet<MarkedSpan>,
): SweepProblem[] {
  return [...exempt]
    .filter((span) => !earned.has(span))
    .map((span) =>
      at(span.leaf, {
        kind: 'example-without-violation',
        detail:
          `span lang '${span.lang}' «${span.text}» is listed as a teaching example but has no ` +
          `wrong letter in '${span.lang}': remove the mark and its entry`,
      }),
    );
}

/**
 * Every guard i problem in a course, in its own language (`course.json`'s
 * `languageCode`, which must be in the generated language map: a missing or unknown
 * code is reported at course.json, and no language or direction is assumed).
 *
 * @throws naming the file, on JSON that does not parse.
 */
export function sweepCourse(repoRoot: string): SweepProblem[] {
  const { code: courseLang, problem: courseLangProblem } = courseLanguageOf(repoRoot);
  const walk = walkCourse(repoRoot);
  const { leaves, decoded, invalid } = walk;
  const unparsed = new Set(invalid.map(({ leaf }) => leaf));
  const decodedBy = new Map<TextLeaf, DecodedValue[]>();
  for (const value of decoded) {
    decodedBy.set(value.leaf, [...(decodedBy.get(value.leaf) ?? []), value]);
  }
  const language = languageRuns(walk, courseLang);
  const register = loadExamples(repoRoot);
  const examples = matchExamples(register.entries, walk.markedSpans);
  const lettered = languageProblems(language.runs, courseLang, examples.exempt);
  const russian = primary(courseLang) === 'ru' ? profileFor('ru') : undefined;
  return [
    ...leaves.flatMap((leaf) => {
      const generic = leaf.isAssetPath ? [] : findTextProblems(leaf.value);
      const values = holdsReference(leaf.value) ? (decodedBy.get(leaf) ?? []) : [];
      const isRich = leaf.rule?.format === 'inline' || leaf.rule?.format === 'entries';
      // D7, Russian backwards compatibility (approved, TODO E67): in a Russian course a
      // value that is not text (an id, an enum, a lang) keeps the rule 4 it had before
      // effective language. It gets no rendered language, no Arabic or Persian letter
      // rule, and a direct asset path stays excluded. It leaves with RU_LEGACY_RULE_4.
      const notText = leaf.rule === undefined || leaf.rule.language === 'none';
      const legacy = notText && !leaf.isAssetPath && russian !== undefined;
      return [
        ...generic.map((problem) => at(leaf, problem)),
        ...(legacy ? misplacedMarkProblems(leaf.value, russian) : []).map((p) => at(leaf, p)),
        ...bidiProblems(leaf.value).map((problem) => at(leaf, problem)),
        ...decodedGeneric(leaf, values),
        ...(isRich && !unparsed.has(leaf) ? encodedBidi(leaf) : []),
        ...unclassified(leaf),
      ];
    }),
    ...lettered.problems,
    ...examples.problems.map((problem) => ({ ...problem, detail: showControls(problem.detail) })),
    ...register.problems.map((problem) => ({ ...problem, detail: showControls(problem.detail) })),
    ...unearned(examples.exempt, lettered.earned),
    ...language.unknownLangs.map(({ leaf, message }) =>
      at(leaf, { kind: 'unknown-lang', detail: message }),
    ),
    ...language.hoverInHover.map(({ leaf }) =>
      at(leaf, {
        kind: 'hover-in-hover',
        detail: 'a hover card cannot hold another hover term (the load refuses it too)',
      }),
    ),
    ...invalid.map(({ leaf, message }) => at(leaf, { kind: 'rich-text-invalid', detail: message })),
    ...(courseLangProblem === undefined ? [] : [courseLangProblem]),
  ];
}
