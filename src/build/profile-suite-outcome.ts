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
 *   - THE REPORT: complete and consistent with itself, for exactly the expected files.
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
  testResults: {
    name: string;
    status: string;
    message: string;
    assertionResults: { title: string; status: string; failureMessages: string[] }[];
  }[];
}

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
        typeof file?.name === 'string' &&
        Array.isArray(file.assertionResults) &&
        file.assertionResults.every((test) => Array.isArray(test?.failureMessages)),
    );
  return isComplete ? (parsed as JsonReport) : 'the report is not a complete Vitest report';
}

/** Why the report is not a full and consistent one of exactly the suite's files. */
export function suiteReportProblems(text: string | undefined): string[] {
  const report = parseReport(text);
  if (typeof report === 'string') return [report];
  const wanted = [PROFILE_SUITE_FILE, ...Object.values(SHARED_GUARD_FILES)];
  const times = (file: string) =>
    report.testResults.filter(({ name }) => name.endsWith(`/${file}`)).length;
  const tests = report.testResults.flatMap((file) => file.assertionResults);
  const failed = tests.filter((test) => test.status === 'failed');
  const passed = tests.filter((test) => test.status === 'passed');
  const counts =
    report.numTotalTests === tests.length &&
    report.numFailedTests === failed.length &&
    report.numPassedTests === passed.length &&
    passed.length + failed.length === tests.length &&
    report.success === (failed.length === 0);
  return [
    ...wanted
      .filter((file) => times(file) !== 1)
      .map((file) => `the report has ${file} ${times(file)} times, not once`),
    ...(report.testResults.length === wanted.length ? [] : ['the report has other files']),
    ...(counts ? [] : ['the report’s counts do not agree with its tests']),
    ...report.testResults
      .filter((file) => file.message !== '')
      .map((file) => `${file.name} failed outside its tests: ${file.message}`),
    ...report.testResults
      .filter(
        ({ status, assertionResults }) =>
          (status === 'failed') !== assertionResults.some((test) => test.status === 'failed'),
      )
      .map(({ name, status }) => `${name} is ${status}, but its tests say otherwise`),
    // A second error in one test (a hook after it) would hide behind the first.
    ...failed
      .filter((test) => test.failureMessages.length !== 1)
      .map((test) => `${test.title} failed with ${test.failureMessages.length} errors, not one`),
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
