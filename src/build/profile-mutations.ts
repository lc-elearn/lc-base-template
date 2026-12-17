/**
 * profile-mutations.ts — the guard mutation matrix on the Arabic profile (RTL PR 6 plan,
 * §4.5): the nine changes, what each must make fail, and the verdict on a run.
 *
 * A guard that passes good content proves little; these show each one failing for its own
 * reason. A run counts only if the failing tests are EXACTLY the ones listed, each once,
 * with the listed problems and no other, and the tests that ran are the control's, one for
 * one. An unrelated failure, a second one, or a bare non-zero exit fails the matrix.
 *
 * SOME CHANGES FAIL MORE THAN ONE TEST, and each such test is listed with what it must
 * say; the change's own guard is the first letter of its id. A lesson that cannot load
 * cannot be rendered either, so guard h reports the same loader error. A wrong letter is
 * one problem that both of guard i's text checks read. Guard i's field rules are keyed by
 * block type, so an unregistered type leaves its fields unclassified and its spans unread.
 * The span removal must fail a single test (plan §4.5, step 4).
 *
 * The changes are made by a step of the stage's own run, before its suite and under its
 * lock (`scripts/profile-mutations.ts --apply <id> --stage <path>`). Nothing here writes: a
 * mutation is given a writer that works only for that running step
 * (`profile-mutation-step.ts`), so not in a finished stage or in the checkout. Text edits replace characters in the file rather than rewriting the
 * JSON, so nothing but the intended characters can change.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { walkCourse } from '../guards/text-walk';
import type { StageWriter } from './profile-mutation-step';
import {
  guardCounts,
  PROFILE_SUITE_FILE,
  suitePassProblems,
  suiteRunProblems,
  type CourseGuard,
  type SuiteTest,
} from './profile-suite';

const LESSON_FOLDER = 'lo-00-example';
const LESSON = `lo-config/${LESSON_FOLDER}`;
const LESSON_FILE = `${LESSON}/lo.json`;
const BLOCK_FILE = `${LESSON}/blocks/00-intro/block.json`;
const TEXT_POINTER = `${BLOCK_FILE}/content/text/0`;

const ARABIC_YEH = '\u064A';
const FARSI_YEH = '\u06CC';

/** What applying a mutation established, kept as evidence. */
export type MutationFacts = Record<string, unknown>;

export interface MutationTools {
  /** The only way a mutation changes the stage (`profile-mutation-step.ts`). */
  stage: StageWriter;
  /** Loads a lesson of the stage through the disk reader; throws if it is invalid. */
  loadLesson: (folder: string) => unknown;
}

/** One test that must fail, and what it must report. */
export interface ExpectedFailure {
  readonly guard: CourseGuard;
  readonly test: string;
  /** Each must be in what it reports. */
  readonly includes: readonly string[];
  /** How many problems it must report: one, unless the change makes two by nature. */
  readonly problems?: number;
}

export interface ProfileMutation {
  readonly id: string;
  readonly change: string;
  /** Edits the stage. Absent when the change is made in memory (`env`). */
  readonly apply?: (root: string, tools: MutationTools) => MutationFacts;
  /** Set for the suite only. */
  readonly env?: Readonly<Record<string, string>>;
  readonly expected: readonly ExpectedFailure[];
}

const readText = (root: string, file: string): string =>
  readFileSync(path.join(root, file), 'utf8');

/** Replaces `from` in a file. Throws unless it is there exactly once. */
function replaceOnce(
  root: string,
  { stage }: MutationTools,
  file: string,
  from: string,
  to: string,
): MutationFacts {
  const text = readText(root, file);
  const found = text.split(from).length - 1;
  if (found !== 1) throw new Error(`precondition: ${file} holds ${from} ${found} times, not once`);
  const changed = text.replace(from, () => to);
  stage.write(file, changed);
  return { file, from, to };
}

// ------------------------------------------------------------------ the Arabic spans

interface DecodedSpan {
  file: string;
  text: string;
}

/** The decoded values inside an Arabic language span, anywhere in the course. */
function arabicSpans(root: string): DecodedSpan[] {
  return walkCourse(root)
    .decoded.filter((value) => value.spanLang === 'ar')
    .map((value) => ({ file: value.leaf.file, text: value.value }));
}

/** The two spans of plan §3.6, or a precondition failure: the matrix relies on them. */
function requireBothSpans(root: string): DecodedSpan[] {
  const spans = arabicSpans(root);
  if (spans.length !== 2 || spans.some((span) => span.file !== BLOCK_FILE)) {
    throw new Error(
      `precondition: expected two Arabic spans in ${BLOCK_FILE}, found ${JSON.stringify(spans)}`,
    );
  }
  return spans;
}

const blockText = (root: string): string =>
  (JSON.parse(readText(root, BLOCK_FILE)) as { content: { text: string[] } }).content.text[0];

const tagsOf = (html: string): string[] => html.match(/<[^>]*>/g) ?? [];
const plainText = (html: string): string => html.replace(/<[^>]*>/g, '');

/** The tags of `html` in order, without the Arabic spans and their own closing tags. */
export function tagsWithoutArabicSpans(html: string): string[] {
  const openIsArabic: boolean[] = [];
  return tagsOf(html).filter((tag) => {
    if (tag === '</span>') return !openIsArabic.pop();
    const isArabic = tag === '<span lang="ar">';
    if (tag.startsWith('<span')) openIsArabic.push(isArabic);
    return !isArabic;
  });
}

function putFarsiYehInTopLevelSpan(root: string, { stage }: MutationTools): MutationFacts {
  const [topLevel] = requireBothSpans(root);
  const before = readText(root, BLOCK_FILE);
  const spanAt = before.indexOf(topLevel.text);
  const at = before.indexOf(ARABIC_YEH, spanAt);
  if (spanAt < 0 || at < 0 || at >= spanAt + topLevel.text.length) {
    throw new Error(`precondition: no U+064A in the top-level span «${topLevel.text}»`);
  }
  const after = `${before.slice(0, at)}${FARSI_YEH}${before.slice(at + 1)}`;
  stage.write(BLOCK_FILE, after);
  return { file: BLOCK_FILE, span: topLevel.text, offset: at, from: 'U+064A', to: 'U+06CC' };
}

/** Unwraps each `<span lang="ar">`, innermost first; its text and other markup stay. */
function unwrapArabicSpans(root: string, { stage, loadLesson }: MutationTools): MutationFacts {
  const spansBefore = requireBothSpans(root);
  const original = blockText(root);
  // As the file spells it: a quote inside a JSON string is escaped.
  const innermost = /<span lang=\\"ar\\">((?:(?!<span)[\s\S])*?)<\/span>/;
  let raw = readText(root, BLOCK_FILE);
  while (innermost.test(raw)) raw = raw.replace(innermost, (_whole, inner: string) => inner);
  stage.write(BLOCK_FILE, raw);

  const result = blockText(root);
  const spansAfter = arabicSpans(root);
  const keptTags = tagsWithoutArabicSpans(original);
  const problems = [
    ...(spansAfter.length === 0 ? [] : [`Arabic spans left: ${JSON.stringify(spansAfter)}`]),
    ...(plainText(result) === plainText(original) ? [] : ['the plain text changed']),
    ...(JSON.stringify(tagsOf(result)) === JSON.stringify(keptTags)
      ? []
      : ['other markup changed']),
  ];
  if (problems.length > 0) throw new Error(`postcondition: ${problems.join('; ')}`);
  loadLesson(LESSON_FOLDER); // still valid markup; throws if not
  return { file: BLOCK_FILE, spansBefore, spansAfter, keptTags, original, result, loads: true };
}

// ------------------------------------------------------------------------ the matrix

const LOADS = 'every lesson loads';
const PAGES = 'every page is semantic HTML';
const ASSETS = 'every asset the course names exists';

const SPAN = 'an explicit Arabic span resolves to rtl';
const NO_SPAN = 'profile rtl-ar: no explicit Arabic span resolved to rtl';

const CARD_NEEDS_TITLE = [
  `${BLOCK_FILE} is invalid`,
  "A card block needs a title — it is the accordion's <h3>.",
];
const BLOCK_GONE = [`${BLOCK_FILE} is missing`, 'a section references "00-intro"'];
const WRONG_LETTER = [`${TEXT_POINTER} → wrong-letter: `, 'U+06CC', 'ar writes ي U+064A'];

export const PROFILE_MUTATIONS: readonly ProfileMutation[] = [
  {
    id: 'a-card-without-title',
    change: 'the block becomes a card, which needs a title, and has none',
    apply: (root, tools) =>
      replaceOnce(root, tools, BLOCK_FILE, '"presentation": "plain"', '"presentation": "card"'),
    expected: [
      { guard: 'a', test: LOADS, includes: CARD_NEEDS_TITLE },
      { guard: 'h', test: PAGES, includes: CARD_NEEDS_TITLE },
    ],
  },
  {
    id: 'a-wrong-language',
    change: 'course.json says the course is Spanish',
    apply: (root, tools) =>
      replaceOnce(root, tools, 'course.json', '"languageCode": "ar"', '"languageCode": "es"'),
    expected: [
      {
        guard: 'a',
        test: 'the course is the profile asked for',
        includes: ['profile rtl-ar: course.json languageCode is "es", expected "ar"'],
      },
    ],
  },
  {
    id: 'b-renamed-block-folder',
    change: 'the block folder is renamed away from its reference',
    apply: (root, { stage }) => {
      const [from, to] = [`${LESSON}/blocks/00-intro`, `${LESSON}/blocks/00-renamed`];
      if (!existsSync(path.join(root, from))) throw new Error(`precondition: no ${from}`);
      stage.rename(from, to);
      return { from, to };
    },
    expected: [
      { guard: 'a', test: LOADS, includes: BLOCK_GONE },
      {
        guard: 'b',
        test: 'every part and its reference match',
        problems: 2, // the reference without a folder, and the folder without a reference
        includes: [
          `${BLOCK_FILE}: missing (blocks ref "00-intro")`,
          `${LESSON}/blocks/00-renamed/block.json: unreferenced (blocks ref "00-renamed")`,
        ],
      },
      { guard: 'h', test: PAGES, includes: BLOCK_GONE },
    ],
  },
  {
    id: 'd-missing-lesson-image',
    change: "the lesson's image names a file that is not there",
    apply: (root, tools) =>
      replaceOnce(root, tools, LESSON_FILE, 'images/lo-placeholder.svg', 'images/not-there.svg'),
    expected: [
      {
        guard: 'd',
        test: ASSETS,
        includes: [`missing asset: ${LESSON_FILE} → images/not-there.svg`],
      },
    ],
  },
  {
    id: 'd-missing-logo',
    change: "the course's logo names a file that is not there",
    apply: (root, tools) =>
      replaceOnce(root, tools, 'course.json', '"logo": "logo.svg"', '"logo": "not-there.svg"'),
    expected: [
      {
        guard: 'd',
        test: ASSETS,
        includes: ['missing asset: src/config/course.config.ts → not-there.svg'],
      },
    ],
  },
  {
    id: 'e-unregistered-block-type',
    change: 'the block has a type no renderer is registered for',
    apply: (root, tools) =>
      replaceOnce(root, tools, BLOCK_FILE, '"type": "intro"', '"type": "not-a-block"'),
    expected: [
      {
        guard: 'e',
        test: 'every authored type is registered',
        includes: [`${BLOCK_FILE}: unregistered block type "not-a-block"`],
      },
      {
        guard: 'i',
        test: 'the full text sweep is clean',
        problems: 3, // the file's three fields: a type with no field rules has none of them
        includes: ['/type', '/presentation', '/content/text/0'].map(
          (pointer) => `${BLOCK_FILE}${pointer} → unclassified-field: `,
        ),
      },
      { guard: 'i', test: SPAN, includes: [NO_SPAN] }, // an unclassified field is never decoded
    ],
  },
  {
    id: 'h-skipped-heading-level',
    change: "an h4 right after the rendered lesson page's h2, in memory",
    env: { LC_PROFILE_MARKUP_MUTATION: 'skipped-heading' },
    expected: [{ guard: 'h', test: PAGES, includes: ['example.html: skipped-heading-level at '] }],
  },
  {
    id: 'i-persian-yeh',
    change: 'one letter of the top-level Arabic span becomes Persian yeh, U+06CC',
    apply: putFarsiYehInTopLevelSpan,
    expected: [
      { guard: 'i', test: 'the full text sweep is clean', includes: WRONG_LETTER },
      { guard: 'i', test: 'the repository text check is clean', includes: WRONG_LETTER },
    ],
  },
  {
    id: 'i-arabic-spans-removed',
    change: 'both Arabic language spans are unwrapped, their text kept',
    apply: unwrapArabicSpans,
    expected: [
      {
        guard: 'i',
        test: SPAN,
        includes: [NO_SPAN],
      },
    ],
  },
];

/** The mutation named `id`. Throws, listing the known ids, for any other value. */
export function mutationById(id: string): ProfileMutation {
  const mutation = PROFILE_MUTATIONS.find((candidate) => candidate.id === id);
  if (mutation) return mutation;
  const known = PROFILE_MUTATIONS.map((candidate) => candidate.id).join(', ');
  throw new Error(`Unknown mutation "${id}". Known: ${known}.`);
}

// ----------------------------------------------------------------------- the verdicts

export interface MatrixVerdict {
  ok: boolean;
  /** Why not, one line each. */
  problems: string[];
  /** The tests that failed, with what each reported. */
  failures: { test: string; message: string }[];
  /** How many tests each guard ran. */
  guards: Record<string, number>;
}

const partsOf = (test: SuiteTest) => [test.file, ...(test.groups ?? []), test.title];
/** A test for a reader. */
const nameOf = (test: SuiteTest): string => partsOf(test).join(' › ');
/** A test for comparing: its title alone, or the joined name, could be another's too. */
const keyOf = (test: SuiteTest): string => JSON.stringify(partsOf(test));

/** Every test in `tests` that is not the only one of its name. */
function repeatProblems(tests: readonly SuiteTest[], did = 'ran'): string[] {
  const keys = tests.map(keyOf);
  const times = (key: string) => keys.filter((other) => other === key).length;
  return tests
    .filter((_, i) => keys.indexOf(keys[i]) === i && times(keys[i]) > 1)
    .map((test) => `${did} ${times(keyOf(test))} times, not once: ${nameOf(test)}`);
}

/** The tests of `tests` that `others` does not have. */
function notIn(tests: readonly SuiteTest[], others: readonly SuiteTest[]): SuiteTest[] {
  const keys = new Set(others.map(keyOf));
  return tests.filter((test) => !keys.has(keyOf(test)));
}

function verdictOf(tests: readonly SuiteTest[], problems: readonly string[]): MatrixVerdict {
  return {
    ok: problems.length === 0,
    problems: [...problems],
    failures: tests
      .filter((test) => test.status === 'failed')
      .map((test) => ({ test: nameOf(test), message: test.message.split('\n    at ')[0] })),
    guards: guardCounts(tests),
  };
}

/** The control: the unchanged profile passes every test, each once, and every guard ran. */
export function controlVerdict(tests: readonly SuiteTest[]): MatrixVerdict {
  return verdictOf(tests, [...suitePassProblems(tests), ...repeatProblems(tests)]);
}

/**
 * How many problems a suite test reported, from its first line (`profile-suite.test.ts`);
 * undefined for two such counts, or a failure of any other shape, which is never the
 * expected one.
 */
function reportedCount(message: string): number | undefined {
  const counts = [...message.matchAll(/(?:^|\s)(\d+) problem\(s\):/g)].map((match) => match[1]);
  return counts.length === 1 ? Number(counts[0]) : undefined;
}

/** Why an expected failure is not the one listed. */
function reportProblems(test: SuiteTest, entry: ExpectedFailure): string[] {
  const absent = entry.includes
    .filter((text) => !test.message.includes(text))
    .map((text) => `${nameOf(test)} does not say: ${text}`);
  const count = reportedCount(test.message);
  const wanted = entry.problems ?? 1;
  return count === wanted
    ? absent
    : [
        ...absent,
        `${nameOf(test)} reported ${count ?? 'an uncounted number of'} problems, not ${wanted}`,
      ];
}

/** The control's one test that `entry` means, group and all; or why that is not settled. */
function expectedTest(entry: ExpectedFailure, control: readonly SuiteTest[]): SuiteTest | string {
  const title = `guard ${entry.guard}: ${entry.test}`;
  const named = control.filter((test) => test.file === PROFILE_SUITE_FILE && test.title === title);
  return named.length === 1
    ? named[0]
    : `the control has ${named.length} tests, not one, called ${title}`;
}

/**
 * One mutation's run: exactly the expected tests fail, each once and with exactly its
 * problems, among exactly the control's tests. With no test repeated on either side and as
 * many failures as expectations, each failure answers one expectation and each is answered.
 */
export function mutationVerdict(
  mutation: ProfileMutation,
  tests: readonly SuiteTest[],
  control: readonly SuiteTest[],
): MatrixVerdict {
  const wanted = mutation.expected.map((entry) => ({ entry, test: expectedTest(entry, control) }));
  const failed = tests.filter((test) => test.status === 'failed');
  const missing = wanted.flatMap(({ test }) => {
    if (typeof test === 'string') return [test];
    return notIn([test], failed).map((absent) => `did not fail: ${nameOf(absent)}`);
  });
  const wrong = failed.flatMap((test) => {
    const match = wanted.find(
      (one) => typeof one.test !== 'string' && keyOf(one.test) === keyOf(test),
    );
    return match === undefined
      ? [`unexpected failure: ${nameOf(test)}`]
      : reportProblems(test, match.entry);
  });
  const count =
    failed.length === wanted.length ? [] : [`${failed.length} tests failed, not ${wanted.length}`];
  return verdictOf(tests, [
    ...suiteRunProblems(tests),
    ...missing,
    ...wrong,
    ...count,
    ...repeatProblems(failed, 'failed'),
    ...repeatProblems(tests),
    ...notIn(control, tests).map((test) => `ran in the control but not here: ${nameOf(test)}`),
    ...notIn(tests, control).map((test) => `ran here but not in the control: ${nameOf(test)}`),
  ]);
}

/** The whole matrix: the control and every mutation, each once, each as required. */
export function matrixProblems(
  results: readonly { id: string; ok: boolean }[],
  expected: readonly string[] = ['control', ...PROFILE_MUTATIONS.map((mutation) => mutation.id)],
): string[] {
  const times = (id: string) => results.filter((result) => result.id === id).length;
  return [
    ...expected.filter((id) => times(id) === 0).map((id) => `${id}: did not run`),
    ...expected.filter((id) => times(id) > 1).map((id) => `${id}: ran ${times(id)} times`),
    ...results
      .filter((result) => !expected.includes(result.id))
      .map((result) => `${result.id}: unexpected`),
    ...results.filter((result) => !result.ok).map((result) => `${result.id}: failed`),
  ];
}
