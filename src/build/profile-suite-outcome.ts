/**
 * profile-suite-outcome.ts — whether a staged suite ended the way its run needed, and for
 * no other reason (Codex CP2 review, finding 2).
 *
 * A mutation's suite must fail, so its run cannot end well, and "the run failed and the
 * report matches" is not enough: a suite killed after writing its report, a lock lost, an
 * error outside any test all look like that. Here each layer has one acceptable outcome:
 *
 *   - THE PROCESS: the suite's command exited with the expected code and no signal. The
 *     step that ran it (`profile-suite-step.ts`) recorded that and ended well only then.
 *   - THE RUN: having passed every step, the stage tool refused the stage for the one
 *     thing a mutation's run never does, building: its whole error is that sentence. Any
 *     signal, lock, process-group or finalising problem is another sentence, or one more.
 *   - VITEST: its own record, written as it exited, says the tests failed (or passed) and
 *     the code it exited with, with no error outside a test and nothing after them: exit 1
 *     is also what a SIGTERM gives once a test has failed (`profile-suite-reporter.ts`).
 *   - THE REPORT: complete and consistent with itself, for exactly the expected files: each
 *     file and test says what it is and whether it passed, and every total is theirs. What
 *     it leaves out or contradicts is never read as a pass (Codex, finding B1).
 *   - WHAT IS LEFT: for a mutation, nothing a later reader would accept as a build.
 *
 * Which tests failed, and with what words, stays `mutationVerdict`'s to judge.
 */
import { buildOutputProblems } from './profile-manifest';
import { PROFILE_SUITE_FILE, SHARED_GUARD_FILES } from './profile-suite';
import type { SuiteRunRecord } from './profile-suite-reporter';

/** How the suite's own process ended, as the step that ran it saw it. */
export interface SuiteExit {
  code: number | null;
  signal: string | null;
  /** Set when it could not be started. */
  error?: string;
}

/** Everything kept from one staged run, whatever became of it. */
export interface StagedRun {
  run: { ok: boolean; error?: string; aborted?: string; releaseNote?: string };
  /** Undefined when the file was never written; a string when it could not be read. */
  exit?: SuiteExit | string;
  vitest?: SuiteRunRecord | string;
  /** The JSON report's text, as written. */
  report?: string;
  /** Records in the variant that only a finished build has, by name. */
  buildRecords: readonly string[];
  /** Why the stage tool would not serve the stage; empty if it would. */
  servable: readonly string[];
  /** Whether the variant's lock is still there. */
  lockLeft: boolean;
}

/** The suite's exit code for an unchanged profile, and for a mutated one. */
export const EXPECTED_EXIT = { passes: 0, fails: 1 } as const;
export type Expectation = keyof typeof EXPECTED_EXIT;

/** The stage tool's whole error for a run whose steps passed and built nothing. */
export const NOTHING_BUILT = `The build steps passed but ${buildOutputProblems(new Map()).join('; ')}`;

function runProblems({ run }: StagedRun, expected: Expectation): string[] {
  const unexpected = [
    ...(run.aborted === undefined ? [] : [`the run was stopped by ${run.aborted}`]),
    ...(run.releaseNote === undefined ? [] : [`the run's release: ${run.releaseNote}`]),
  ];
  if (expected === 'passes') {
    return run.ok && run.error === undefined
      ? unexpected
      : [...unexpected, `the run failed: ${run.error ?? 'for no stated reason'}`];
  }
  if (run.ok) return [...unexpected, 'the stage tool accepted the run of a mutated stage'];
  return run.error === NOTHING_BUILT
    ? unexpected
    : [...unexpected, `the run failed for another reason: ${run.error ?? 'none stated'}`];
}

function exitProblems({ exit }: StagedRun, expected: Expectation): string[] {
  if (exit === undefined) return ['the suite’s exit was not recorded'];
  if (typeof exit === 'string') return [`the suite’s exit cannot be read: ${exit}`];
  if (exit.error !== undefined) return [`the suite did not start: ${exit.error}`];
  if (exit.signal) return [`the suite was killed by ${exit.signal}`];
  const wanted = EXPECTED_EXIT[expected];
  return exit.signal === null && exit.code === wanted
    ? []
    : [`the suite exited with code ${exit.code}, not ${wanted}`];
}

function vitestProblems({ vitest }: StagedRun, expected: Expectation): string[] {
  if (vitest === undefined) return ['Vitest did not record how its run ended'];
  if (typeof vitest === 'string') return [`Vitest’s record cannot be read: ${vitest}`];
  const { reason, errors, interruptions, exitCode } = vitest;
  if (typeof reason !== 'string' || !Array.isArray(errors) || !Array.isArray(interruptions)) {
    return [`Vitest’s record is not one: ${JSON.stringify(vitest)}`];
  }
  const wanted = expected === 'passes' ? 'passed' : 'failed';
  const code = EXPECTED_EXIT[expected];
  return [
    ...(reason === wanted ? [] : [`Vitest’s run ${reason}, not ${wanted}`]),
    ...(exitCode === code ? [] : [`Vitest itself exited with code ${exitCode}, not ${code}`]),
    ...errors.map((error) => `an error outside every test: ${error}`),
    ...interruptions.map((what) => `Vitest did not end cleanly: ${what}`),
  ];
}

interface JsonReport {
  success: boolean;
  numTotalTests: number;
  numPassedTests: number;
  numFailedTests: number;
  numPendingTests: number;
  numTodoTests: number;
  /** Vitest counts each file and each `describe` as a suite. */
  numTotalTestSuites: number;
  numPassedTestSuites: number;
  numFailedTestSuites: number;
  numPendingTestSuites: number;
  testResults: ReportedFile[];
}

/** As it should be; until `fileProblems` has passed it, only the lists are certain. */
interface ReportedFile {
  name: string;
  status: string;
  message: string;
  assertionResults: ReportedTest[];
}

interface ReportedTest {
  ancestorTitles: string[];
  title: string;
  /** The groups and the title, joined with spaces. */
  fullName: string;
  status: string;
  failureMessages: string[];
}

const isText = (value: unknown): value is string => typeof value === 'string';
const isTexts = (value: unknown): value is string[] => Array.isArray(value) && value.every(isText);

/** Vitest's JSON report, or what is wrong with it as one. */
function parseReport(text: string | undefined): JsonReport | string {
  if (text === undefined) return 'the suite wrote no report';
  let parsed: Partial<JsonReport> | null;
  try {
    parsed = JSON.parse(text) as Partial<JsonReport> | null;
  } catch (error) {
    return `the report is not JSON: ${(error as Error).message}`;
  }
  const isComplete =
    Array.isArray(parsed?.testResults) &&
    typeof parsed.success === 'boolean' &&
    parsed.testResults.every(
      (file) =>
        isText(file?.name) &&
        isText(file.message) &&
        Array.isArray(file.assertionResults) &&
        file.assertionResults.every((test) => isTexts(test?.failureMessages)),
    );
  return isComplete ? (parsed as JsonReport) : 'the report is not a complete Vitest report';
}

/** A status must be one of two words: an absent or unknown one is not a pass. */
const statusProblems = (what: string, status: unknown): string[] =>
  status === 'passed' || status === 'failed'
    ? []
    : [`${what} has the status ${JSON.stringify(status)}, not passed or failed`];

/** Whether a test says which one it is: its groups, its title, and the two agreeing. */
const isNamed = ({ ancestorTitles, title, fullName }: ReportedTest): boolean =>
  isTexts(ancestorTitles) &&
  isText(title) &&
  title !== '' &&
  fullName === [...ancestorTitles, title].join(' ');

/**
 * Whether the report's tests can be told apart and compared. One that cannot be counted on
 * for another reason is still read, so that the reason given is not only its totals.
 */
export function isReadableReport(text: string | undefined): boolean {
  const report = parseReport(text);
  return (
    typeof report !== 'string' &&
    report.testResults.every((file) =>
      file.assertionResults.every((test) => isNamed(test) && isText(test.status)),
    )
  );
}

function testProblems(file: string, test: ReportedTest): string[] {
  const { ancestorTitles, title, fullName, status, failureMessages } = test;
  if (!isNamed(test)) {
    const name = JSON.stringify({ ancestorTitles, title, fullName });
    return [`${file} has a test that is not named in full: ${name}`];
  }
  const errors = failureMessages.length;
  return [
    ...statusProblems(`${file} › ${fullName}`, status),
    ...(status === 'passed' && errors > 0 ? [`${title} passed, but reports a failure`] : []),
    // A second error in one test (a hook after it) would hide behind the first.
    ...(status === 'failed' && errors !== 1
      ? [`${title} failed with ${errors} errors, not one`]
      : []),
  ];
}

function fileProblems({ name, status, message, assertionResults }: ReportedFile): string[] {
  const implied = assertionResults.some((test) => test.status === 'failed') ? 'failed' : 'passed';
  const unknown = statusProblems(name, status);
  return [
    ...unknown,
    ...(unknown.length > 0 || status === implied
      ? []
      : [`${name} is ${status}, but its tests say otherwise`]),
    ...(message === '' ? [] : [`${name} failed outside its tests: ${message}`]),
    ...(assertionResults.length > 0 ? [] : [`${name} lists no test`]),
    ...assertionResults.flatMap((test) => testProblems(name, test)),
  ];
}

/** How many suites (files, and groups in them) hold the tests `isCounted` picks. */
function suitesWith(
  files: readonly ReportedFile[],
  isCounted: (test: ReportedTest) => boolean,
): number {
  const suites = files.flatMap(({ name, assertionResults }) =>
    assertionResults
      .filter(isCounted)
      .flatMap(({ ancestorTitles: groups }) =>
        [name, ...groups].map((_, depth) => JSON.stringify([name, ...groups.slice(0, depth)])),
      ),
  );
  return new Set(suites).size;
}

/** Whether every total in the report is what its tests add up to. */
function countsAgree(report: JsonReport): boolean {
  const { testResults: files } = report;
  const tests = files.flatMap((file) => file.assertionResults);
  const failed = tests.filter((test) => test.status === 'failed').length;
  const passed = tests.filter((test) => test.status === 'passed').length;
  // Exactly: Vitest counts two groups of one name in a file as two, this as one. Such a file
  // is refused, since a group's name would no longer say which group a test is in.
  const suites = suitesWith(files, () => true);
  const failedSuites = suitesWith(files, (test) => test.status === 'failed');
  return (
    report.numTotalTests === tests.length &&
    report.numFailedTests === failed &&
    report.numPassedTests === passed &&
    passed + failed === tests.length &&
    report.numPendingTests === 0 &&
    report.numTodoTests === 0 &&
    report.numTotalTestSuites === suites &&
    report.numFailedTestSuites === failedSuites &&
    report.numPassedTestSuites === suites - failedSuites &&
    report.numPendingTestSuites === 0 &&
    report.success === (failed === 0)
  );
}

/** Why the report is not a full and consistent one of exactly the suite's files. */
export function suiteReportProblems(text: string | undefined): string[] {
  const report = parseReport(text);
  if (typeof report === 'string') return [report];
  const wanted = [PROFILE_SUITE_FILE, ...Object.values(SHARED_GUARD_FILES)];
  const times = (file: string) =>
    report.testResults.filter(({ name }) => name.endsWith(`/${file}`)).length;
  return [
    ...wanted
      .filter((file) => times(file) !== 1)
      .map((file) => `the report has ${file} ${times(file)} times, not once`),
    ...(report.testResults.length === wanted.length ? [] : ['the report has other files']),
    ...report.testResults.flatMap(fileProblems),
    // Tests are counted by group, so only once each says its own.
    ...(!isReadableReport(text) || countsAgree(report)
      ? []
      : ['the report’s counts do not agree with its tests']),
  ];
}

function leftProblems(staged: StagedRun, expected: Expectation): string[] {
  const { buildRecords, servable, lockLeft } = staged;
  const lock = lockLeft ? ['the run left its lock behind'] : [];
  if (expected === 'passes') {
    return [...lock, ...servable.map((problem) => `the control cannot be served: ${problem}`)];
  }
  return [
    ...lock,
    ...buildRecords.map((name) => `a mutated stage was left marked as built: ${name}`),
    ...(servable.length === 0 ? ['a mutated stage would be served as a build'] : []),
  ];
}

/** Every reason a staged run did not end as expected, at any layer. */
export function outcomeProblems(staged: StagedRun, expected: Expectation): string[] {
  return [
    ...runProblems(staged, expected),
    ...exitProblems(staged, expected),
    ...vitestProblems(staged, expected),
    ...suiteReportProblems(staged.report),
    ...leftProblems(staged, expected),
  ];
}
