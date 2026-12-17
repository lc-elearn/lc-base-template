/**
 * profile-suite.ts — what "guards a–j on a profile" runs, and how its result is read (RTL
 * PR 6 plan, §4.2).
 *
 * Guards a, b, d, e, h and i look at the course, so a profile needs its own run of them:
 * `src/guards/profile-suite.test.ts`, whose floors come from the files present. Guards c,
 * f, g and j look at the shared `src/`, so their existing test files run unchanged. The
 * two lists are here once, and `suiteInventoryProblems` fails if a guard is in neither.
 *
 * A run is judged from Vitest's JSON report, never from its exit code alone: a suite that
 * collected nothing, or lost a guard, also exits 0.
 *
 * Alias-free: the stage tool's commands and Bun scripts import it.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';

/** Guards with a per-profile check in `PROFILE_SUITE_FILE`. */
export const COURSE_GUARDS = ['a', 'b', 'd', 'e', 'h', 'i'] as const;
export type CourseGuard = (typeof COURSE_GUARDS)[number];

export const PROFILE_SUITE_FILE = 'src/guards/profile-suite.test.ts';

/** Guards over the shared sources: the existing test file each runs, unchanged. */
export const SHARED_GUARD_FILES: Readonly<Record<'c' | 'f' | 'g' | 'j', string>> = {
  c: 'src/guards/asset-path.test.ts',
  f: 'src/guards/token-integrity.test.ts',
  g: 'src/guards/layer-discipline.test.ts',
  j: 'src/guards/logical-properties.test.ts',
};

const ALL_GUARDS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];

/** Every guard missing from the per-profile checks or from the shared test files. */
export function suiteInventoryProblems(
  root: string,
  checkedGuards: readonly string[],
  sharedFiles: Readonly<Record<string, string>> = SHARED_GUARD_FILES,
): string[] {
  return ALL_GUARDS.flatMap((guard) => {
    if ((COURSE_GUARDS as readonly string[]).includes(guard)) {
      return checkedGuards.includes(guard) ? [] : [`guard ${guard}: no per-profile check`];
    }
    const file = sharedFiles[guard];
    if (file === undefined) return [`guard ${guard}: not in the stage's test list`];
    return existsSync(path.join(root, file)) ? [] : [`guard ${guard}: ${file} does not exist`];
  });
}

/** Reports how the run ended, which the JSON report does not (`profile-suite-reporter.ts`). */
const SUITE_REPORTER = './src/build/profile-suite-reporter.ts';

/**
 * The command that runs the suite, from a project root, with its JSON report at `output`.
 * `withEnding` adds the reporter above; `LC_PROFILE_SUITE_RUN` must then name its file.
 */
export function suiteCommand(output: string, { withEnding = false } = {}): string[] {
  return [
    ...['bun', 'run', 'vitest', 'run', PROFILE_SUITE_FILE, ...Object.values(SHARED_GUARD_FILES)],
    ...['--reporter=default', '--reporter=json', `--outputFile.json=${output}`],
    ...(withEnding ? [`--reporter=${SUITE_REPORTER}`] : []),
  ];
}

/** One test of a suite run. */
export interface SuiteTest {
  /** Repo-relative test file. */
  file: string;
  /** The groups it is in, outermost first; absent if the report does not say. */
  groups?: readonly string[];
  title: string;
  status: string;
  /** The failure messages, joined; '' when it passed. */
  message: string;
}

interface VitestReport {
  testResults?: {
    name: string;
    message?: string;
    assertionResults?: {
      ancestorTitles?: string[];
      title: string;
      status: string;
      failureMessages?: string[];
    }[];
  }[];
}

/**
 * The tests in a Vitest JSON report of a run in `root`. A file that failed to load has no
 * tests of its own: it is returned as one failing test, so it can never pass unseen.
 */
export function readSuiteReport(text: string, root: string): SuiteTest[] {
  const report = JSON.parse(text) as VitestReport;
  return (report.testResults ?? []).flatMap((result) => {
    const file = path.relative(root, result.name).split(path.sep).join('/');
    const tests = result.assertionResults ?? [];
    if (tests.length === 0) {
      const message = result.message ?? '';
      return [{ file, title: '(the file did not load)', status: 'failed', message }];
    }
    return tests.map((test) => ({
      file,
      groups: test.ancestorTitles,
      title: test.title,
      status: test.status,
      message: (test.failureMessages ?? []).join('\n'),
    }));
  });
}

/** The guard a per-profile test belongs to: `guard a: …` → `a`. */
function guardOf(title: string): string | undefined {
  return /^guard ([a-j]):/.exec(title)?.[1];
}

/** Each guard that ran in a suite, with its test count: what "guards a–j ran" rests on. */
export function guardCounts(tests: readonly SuiteTest[]): Record<string, number> {
  const counts = Object.fromEntries(ALL_GUARDS.map((guard) => [guard, 0]));
  for (const test of tests) {
    const guard =
      test.file === PROFILE_SUITE_FILE
        ? guardOf(test.title)
        : Object.entries(SHARED_GUARD_FILES).find(([, file]) => file === test.file)?.[0];
    if (guard !== undefined) counts[guard] += 1;
  }
  return counts;
}

/** Why a suite run is not complete: a guard that did not run, or a test that was skipped. */
export function suiteRunProblems(tests: readonly SuiteTest[]): string[] {
  const silent = Object.entries(guardCounts(tests))
    .filter(([, count]) => count === 0)
    .map(([guard]) => `guard ${guard} ran no test`);
  const unfinished = tests
    .filter((test) => test.status !== 'passed' && test.status !== 'failed')
    .map((test) => `${test.file} › ${test.title}: ${test.status}`);
  return [...silent, ...unfinished];
}

/** Why a suite run does not verify its profile: incomplete, or a test failed. */
export function suitePassProblems(tests: readonly SuiteTest[]): string[] {
  const failed = tests
    .filter((test) => test.status === 'failed')
    .map((test) => `failed: ${test.file} › ${test.title}`);
  return [...suiteRunProblems(tests), ...failed];
}
