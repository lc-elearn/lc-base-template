/**
 * profile-mutation-matrix.test.ts — the matrix believes a matching report only from a run
 * that ended as it should (Codex CP2 review, finding 2).
 *
 * The staged runs are supplied, each with the report its mutation really produces, so the
 * diagnostics always match and only how the run ended differs.
 */
import { describe, expect, it } from 'vitest';
import { checksFor } from '../guards/profile-checks';
import { validationContext } from '../guards/profile-context';
import { matrixReport, runMatrix, type FinishedRun } from './profile-mutation-matrix';
import { PROFILE_MUTATIONS, type ProfileMutation } from './profile-mutations';
import { PROFILE_SUITE_FILE, SHARED_GUARD_FILES } from './profile-suite';
import { NOTHING_BUILT, type StagedRun } from './profile-suite-outcome';

const ROOT = '/stages/run/root';
const SPANS = 'i-arabic-spans-removed';

interface JsonTest {
  ancestorTitles: string[];
  title: string;
  fullName: string;
  status: string;
  failureMessages: string[];
}

interface JsonReport {
  success: boolean;
  numTotalTests: number;
  numPassedTests: number;
  numFailedTests: number;
  numPendingTests: number;
  numTodoTests: number;
  numTotalTestSuites: number;
  numPassedTestSuites: number;
  numFailedTestSuites: number;
  numPendingTestSuites: number;
  testResults: JsonFile[];
}

interface JsonFile {
  name: string;
  status: string;
  message: string;
  assertionResults: JsonTest[];
}

const OWN_GROUP = 'profile suite (explicit rtl-ar)';

/** A test's name as Vitest writes it: its groups, its title, and the two joined. */
const named = (ancestorTitles: string[], title: string) => ({
  ancestorTitles,
  title,
  fullName: [...ancestorTitles, title].join(' '),
});

/** The report a run of `mutation` writes: the listed tests fail, each saying what it must. */
function reportOf(mutation?: ProfileMutation): JsonReport {
  const messages = new Map(
    (mutation?.expected ?? []).map(({ guard, test, includes, problems = 1 }) => [
      `guard ${guard}: ${test}`,
      `AssertionError: ${problems} problem(s):\n  ${includes.join('\n  ')}\n    at suite.ts:1:1`,
    ]),
  );
  const own = checksFor(validationContext({ LC_PROFILE: 'rtl-ar' })).map(({ guard, name }) => {
    const title = `guard ${guard}: ${name}`;
    const message = messages.get(title);
    return {
      ...named([OWN_GROUP], title),
      status: message ? 'failed' : 'passed',
      failureMessages: message ? [message] : [],
    };
  });
  const shared = Object.values(SHARED_GUARD_FILES).map((file) => ({
    file,
    tests: [{ ...named(['its group'], 'its own test'), status: 'passed', failureMessages: [] }],
  }));
  const testResults = [{ file: PROFILE_SUITE_FILE, tests: own }, ...shared].map(
    ({ file, tests }) => ({
      name: `${ROOT}/${file}`,
      status: tests.some((test) => test.status === 'failed') ? 'failed' : 'passed',
      message: '',
      assertionResults: tests,
    }),
  );
  return {
    success: messages.size === 0,
    numTotalTests: own.length + shared.length,
    numPassedTests: own.length + shared.length - messages.size,
    numFailedTests: messages.size,
    numPendingTests: 0,
    numTodoTests: 0,
    // Each of the five files has one group; a failure fails its group and its file.
    numTotalTestSuites: 10,
    numPassedTestSuites: messages.size === 0 ? 10 : 8,
    numFailedTestSuites: messages.size === 0 ? 0 : 2,
    numPendingTestSuites: 0,
    testResults,
  };
}

/** A run that ended as it should. */
function goodRun(mutation?: ProfileMutation): StagedRun {
  return {
    run: mutation ? { ok: false, error: NOTHING_BUILT } : { ok: true },
    exit: { code: mutation ? 1 : 0, signal: null },
    vitest: {
      reason: mutation ? 'failed' : 'passed',
      errors: [],
      interruptions: [],
      exitCode: mutation ? 1 : 0,
    },
    report: JSON.stringify(reportOf(mutation)),
    buildRecords: [],
    servable: mutation ? ['no BUILD-OK marker: the build did not finish'] : [],
    lockLeft: false,
  };
}

/** The matrix over good runs, with the one for `id` changed. */
async function matrixWith(id: string, change: (good: StagedRun) => Partial<StagedRun>) {
  const results = await runMatrix((mutation): Promise<FinishedRun> => {
    const good = goodRun(mutation);
    const isChanged = (mutation?.id ?? 'control') === id;
    const staged = isChanged ? { ...good, ...change(good) } : good;
    const facts = mutation?.apply ? { file: 'x' } : undefined;
    return Promise.resolve({ staged, root: ROOT, facts, seconds: 1 });
  });
  return { results, ...matrixReport(results, {}) };
}

/** The report with its parsed form changed. */
const edited = (good: StagedRun, edit: (report: JsonReport) => JsonReport): Partial<StagedRun> => ({
  report: JSON.stringify(edit(JSON.parse(good.report!) as JsonReport)),
});

describe('runMatrix', () => {
  it('passes the control and all nine mutations when every run ended as it should', async () => {
    const { results, ok, problems } = await matrixWith('none', () => ({}));
    expect(problems).toEqual([]);
    expect(ok).toBe(true);
    expect(results.map((result) => [result.id, result.ok])).toEqual(
      ['control', ...PROFILE_MUTATIONS.map(({ id }) => id)].map((id) => [id, true]),
    );
  });

  it.each<[string, (good: StagedRun) => Partial<StagedRun>, string]>([
    [
      'the suite was killed after writing its report',
      () => ({
        run: { ok: false, error: 'bun scripts/profile-mutations.ts exited with code 3. Log x' },
        exit: { code: null, signal: 'SIGKILL' },
      }),
      'the suite was killed by SIGKILL',
    ],
    [
      'the step itself was killed',
      () => ({ run: { ok: false, error: 'bun x was killed by SIGKILL' }, exit: undefined }),
      'was killed by SIGKILL',
    ],
    [
      'the suite exited with another code',
      () => ({ exit: { code: 3, signal: null } }),
      'exited with code 3, not 1',
    ],
    [
      'the suite exited well though its tests failed',
      () => ({ exit: { code: 0, signal: null } }),
      'exited with code 0, not 1',
    ],
    [
      'the suite could not be started',
      () => ({ exit: { code: null, signal: null, error: 'ENOENT' } }),
      'did not start: ENOENT',
    ],
    ['the exit was not recorded', () => ({ exit: undefined }), 'exit was not recorded'],
    ['the exit record is broken', () => ({ exit: 'Unexpected end' }), 'exit cannot be read'],
    [
      'an earlier step failed',
      () => ({ run: { ok: false, error: 'bun run lang:map exited with code 1. Log x' } }),
      'another reason: bun run lang:map exited with code 1',
    ],
    [
      'the process group could not be cleared',
      () => ({
        run: { ok: false, error: 'bun x: could not clear its process group from the lock' },
      }),
      'could not clear its process group',
    ],
    [
      'the lock was lost',
      () => ({ run: { ok: false, error: 'Profile lock /l is not held by run-1' } }),
      'is not held by run-1',
    ],
    [
      'finalising the run failed as well',
      () => ({
        run: { ok: false, error: `${NOTHING_BUILT}\nProfile lock /l was not released: gone` },
      }),
      'was not released',
    ],
    [
      'the run was interrupted',
      () => ({ run: { ok: false, error: NOTHING_BUILT, aborted: 'SIGTERM' } }),
      'stopped by SIGTERM',
    ],
    ['the run gives no reason', () => ({ run: { ok: false } }), 'another reason: none stated'],
    [
      'the stage tool accepted the run',
      () => ({ run: { ok: true }, servable: [] }),
      'accepted the run of a mutated stage',
    ],
    ['the lock was left behind', () => ({ lockLeft: true }), 'left its lock behind'],
    [
      'the mutated stage is marked as a build',
      () => ({ buildRecords: ['BUILD-OK'] }),
      'marked as built: BUILD-OK',
    ],
    ['the mutated stage would be served', () => ({ servable: [] }), 'would be served as a build'],
    [
      'an error was thrown outside every test',
      (good) => ({
        vitest: { ...(good.vitest as object), errors: ['boom'] } as StagedRun['vitest'],
      }),
      'outside every test: boom',
    ],
    [
      'Vitest was told to stop after it had written its report',
      (good) => ({
        vitest: {
          ...(good.vitest as object),
          interruptions: ['got SIGTERM'],
        } as StagedRun['vitest'],
      }),
      'did not end cleanly: got SIGTERM',
    ],
    [
      'Vitest’s own exit was another',
      (good) => ({
        vitest: { ...(good.vitest as object), exitCode: 143 } as StagedRun['vitest'],
      }),
      'itself exited with code 143, not 1',
    ],
    [
      'Vitest’s record is an empty one',
      () => ({ vitest: {} as StagedRun['vitest'] }),
      'record is not one: {}',
    ],
    ['Vitest’s record is broken', () => ({ vitest: 'Unexpected end' }), 'record cannot be read'],
    [
      'the exit record is an empty one',
      () => ({ exit: {} as StagedRun['exit'] }),
      'exited with code undefined, not 1',
    ],
    [
      'Vitest was interrupted',
      (good) => ({
        vitest: { ...(good.vitest as object), reason: 'interrupted' } as StagedRun['vitest'],
      }),
      'interrupted, not failed',
    ],
    ['Vitest recorded no end', () => ({ vitest: undefined }), 'did not record how its run ended'],
    [
      'a test of its own guard has a second error',
      (good) =>
        edited(good, (report) => ({
          ...report,
          testResults: report.testResults.map((file) => ({
            ...file,
            assertionResults: file.assertionResults.map((test) =>
              test.status === 'failed'
                ? { ...test, failureMessages: [...test.failureMessages, 'Error: teardown'] }
                : test,
            ),
          })),
        })),
      'failed with 2 errors, not one',
    ],
    [
      'the report was cut short',
      (good) => ({ report: good.report!.slice(0, -20) }),
      'the report is not JSON',
    ],
    ['the report is another document', () => ({ report: '{}' }), 'not a complete Vitest report'],
    ['there is no report', () => ({ report: undefined }), 'the suite wrote no report'],
    [
      'the report counts tests it does not list',
      (good) => edited(good, (report) => ({ ...report, numTotalTests: report.numTotalTests + 1 })),
      'counts do not agree',
    ],
    [
      'the report lacks a file',
      (good) =>
        edited(good, (report) => ({
          ...report,
          numTotalTests: report.numTotalTests - 1,
          numPassedTests: report.numPassedTests - 1,
          testResults: report.testResults.slice(0, -1),
        })),
      'logical-properties.test.ts 0 times, not once',
    ],
    [
      'a shared guard file failed in a hook',
      (good) =>
        edited(good, (report) => ({
          ...report,
          testResults: report.testResults.map((file, i) =>
            i === 1 ? { ...file, status: 'failed', message: 'afterAll failed' } : file,
          ),
        })),
      'failed outside its tests: afterAll failed',
    ],
  ])('refuses matching diagnostics when %s', async (_name, change, problem) => {
    const { results, ok, problems } = await matrixWith(SPANS, change);
    const result = results.find(({ id }) => id === SPANS)!;
    expect(result.ok).toBe(false);
    expect(result.problems.join('\n')).toContain(problem);
    expect(ok).toBe(false);
    expect(problems).toEqual([`${SPANS}: failed`]);
    expect(results.filter(({ id }) => id !== SPANS).every((other) => other.ok)).toBe(true);
  });

  it.each<[string, FinishedRun['facts']]>([
    ['is missing', undefined],
    ['cannot be read', 'Unexpected token'],
  ])('refuses a change to files whose account %s', async (_name, facts) => {
    const results = await runMatrix((mutation) =>
      Promise.resolve({ staged: goodRun(mutation), root: ROOT, facts, seconds: 1 }),
    );
    const failed = results.filter((result) => !result.ok).map((result) => result.id);
    expect(failed).toEqual(PROFILE_MUTATIONS.filter(({ apply }) => apply).map(({ id }) => id));
    expect(results[1].problems).toEqual([`no account of the change: ${facts ?? 'none'}`]);
  });

  it.each(PROFILE_MUTATIONS.map(({ id }) => id))(
    'refuses %s when its suite was killed',
    async (id) => {
      const { ok } = await matrixWith(id, () => ({
        run: { ok: false, error: 'the suite was killed by SIGKILL' },
        exit: { code: null, signal: 'SIGKILL' },
      }));
      expect(ok).toBe(false);
    },
  );

  it.each<[string, (good: StagedRun) => Partial<StagedRun>]>([
    ['failed', () => ({ run: { ok: false, error: 'x' } })],
    ['had a suite that exited 1', () => ({ exit: { code: 1, signal: null } })],
    [
      'had an error outside every test',
      (good) => ({
        vitest: { ...(good.vitest as object), errors: ['boom'] } as StagedRun['vitest'],
      }),
    ],
    ['cannot be served', () => ({ servable: ['no RELEASED'] })],
  ])('stops at a control that %s', async (_name, change) => {
    await expect(matrixWith('control', change)).rejects.toThrow('the control failed');
  });

  it('keeps how each run ended, accepted or not', async () => {
    const { results } = await matrixWith(SPANS, () => ({
      exit: { code: null, signal: 'SIGKILL' },
    }));
    const byId = (id: string) => results.find((result) => result.id === id);
    expect(byId(SPANS)?.process).toMatchObject({
      exit: { code: null, signal: 'SIGKILL' },
      run: { ok: false, error: NOTHING_BUILT },
      vitest: { reason: 'failed' },
    });
    expect(byId('a-wrong-language')?.process).toMatchObject({ exit: { code: 1, signal: null } });
  });
});

// ------------------------------------------------- the report itself (Codex, finding B1)

/** The report with the file at `index` changed: 0 is the profile suite, 1 a shared guard's. */
const withFile = (
  report: JsonReport,
  index: number,
  change: (file: JsonFile) => object,
): JsonReport => ({
  ...report,
  testResults: report.testResults.map((file, i) =>
    i === index ? ({ ...file, ...change(file) } as JsonFile) : file,
  ),
});

/** The report with `test` added to a file, and counted. */
const withTest = (report: JsonReport, index: number, test: JsonTest): JsonReport => ({
  ...withFile(report, index, (file) => ({ assertionResults: [...file.assertionResults, test] })),
  numTotalTests: report.numTotalTests + 1,
  numPassedTests: report.numPassedTests + (test.status === 'passed' ? 1 : 0),
  numFailedTests: report.numFailedTests + (test.status === 'failed' ? 1 : 0),
});

/** The report with the first test of a file changed. */
const withFirstTest = (report: JsonReport, index: number, change: object): JsonReport =>
  withFile(report, index, ({ assertionResults: [first, ...rest] }) => ({
    assertionResults: [{ ...first, ...change }, ...rest],
  }));

const UNWRITABLE = { toString: null };

const failedIn = (report: JsonReport): JsonTest =>
  report.testResults[0].assertionResults.find((test) => test.status === 'failed')!;

/** The report with its first failure under another group, and nothing else changed. */
const movedFailure = (report: JsonReport): JsonReport =>
  withFile(report, 0, (file) => ({
    assertionResults: file.assertionResults.map((test) =>
      test === failedIn(report) ? { ...test, ...named(['second group'], test.title) } : test,
    ),
  }));

const inAnotherGroup = (test: JsonTest): JsonTest => ({
  ...test,
  ...named(['second group'], test.title),
});

describe('the report of a mutated run', () => {
  it.each<[string, (report: JsonReport) => JsonReport, string]>([
    [
      'the expected failure is there twice',
      (report) => withTest(report, 0, failedIn(report)),
      'failed 2 times, not once: src/guards/profile-suite.test.ts › profile suite',
    ],
    [
      'a second test of the same title fails in another group',
      (report) => withTest(report, 0, inAnotherGroup(failedIn(report))),
      'unexpected failure: src/guards/profile-suite.test.ts › second group › guard i: ',
    ],
    [
      'the failure is in another group than the control’s test',
      movedFailure,
      'did not fail: src/guards/profile-suite.test.ts › profile suite (explicit rtl-ar) › guard i: ',
    ],
    [
      'a test ran that the control does not have',
      (report) =>
        withTest(report, 1, {
          ...named(['its group'], 'one more'),
          status: 'passed',
          failureMessages: [],
        }),
      'ran here but not in the control: src/guards/asset-path.test.ts › its group › one more',
    ],
    [
      'a passing test is there again in another group',
      (report) => withTest(report, 1, inAnotherGroup(report.testResults[1].assertionResults[0])),
      'ran here but not in the control: src/guards/asset-path.test.ts › second group › its own test',
    ],
    [
      'a passing test is there twice',
      (report) => withTest(report, 1, report.testResults[1].assertionResults[0]),
      'ran 2 times, not once: src/guards/asset-path.test.ts › its group › its own test',
    ],
    [
      'a test of the control is missing, though the counts agree',
      (report) => ({
        ...withFile(report, 0, (file) => ({ assertionResults: file.assertionResults.slice(1) })),
        numTotalTests: report.numTotalTests - 1,
        numPassedTests: report.numPassedTests - 1,
      }),
      'ran in the control but not here: src/guards/profile-suite.test.ts › profile suite',
    ],
    ...[undefined, null, '', 'skipped', 'pending', 1].map(
      (status): [string, (report: JsonReport) => JsonReport, string] => [
        `a passing file has the status ${JSON.stringify(status)}`,
        (report) => withFile(report, 1, () => ({ status })),
        `asset-path.test.ts has the status ${JSON.stringify(status)}, not passed or failed`,
      ],
    ),
    [
      'the failing file has no status',
      (report) => withFile(report, 0, () => ({ status: undefined })),
      'profile-suite.test.ts has the status undefined, not passed or failed',
    ],
    [
      'the failing file says it passed',
      (report) => withFile(report, 0, () => ({ status: 'passed' })),
      'is passed, but its tests say otherwise',
    ],
    [
      'a file is the one of another folder',
      (report) => withFile(report, 1, () => ({ name: `/other/${SHARED_GUARD_FILES.c}` })),
      'guard c ran no test',
    ],
    [
      'a file lists no test',
      (report) => ({
        ...withFile(report, 1, () => ({ assertionResults: [] })),
        numTotalTests: report.numTotalTests - 1,
        numPassedTests: report.numPassedTests - 1,
      }),
      'asset-path.test.ts lists no test',
    ],
    [
      'a test has no status',
      (report) => withFirstTest(report, 1, { status: undefined }),
      'its own test has the status undefined, not passed or failed',
    ],
    [
      'a test was skipped',
      (report) => ({
        ...withFirstTest(report, 1, { status: 'skipped' }),
        numPassedTests: report.numPassedTests - 1,
        numPendingTests: 1,
      }),
      'its own test has the status "skipped", not passed or failed',
    ],
    [
      'a passing test carries a failure',
      (report) => withFirstTest(report, 1, { failureMessages: ['Error: x'] }),
      'its own test passed, but reports a failure',
    ],
    [
      'a failure is not text',
      (report) => withFirstTest(report, 1, { failureMessages: [{}] }),
      'not a complete Vitest report',
    ],
    ...[
      { ancestorTitles: undefined },
      { ancestorTitles: 'its group' },
      { ancestorTitles: [1] },
      { title: undefined },
      { title: '', fullName: 'its group ' },
      { fullName: undefined },
      { fullName: 'another group its own test' },
    ].map((change): [string, (report: JsonReport) => JsonReport, string] => [
      `a test is not named in full: ${JSON.stringify(change, (_key, value) => value ?? null)}`,
      (report) => withFirstTest(report, 1, change),
      'asset-path.test.ts has a test that is not named in full: ',
    ]),
    ...(
      [
        ['numPendingTests', 1],
        ['numPendingTests', undefined],
        ['numTodoTests', 1],
        ['numPendingTestSuites', 1],
        ['numTotalTestSuites', 11],
        ['numFailedTestSuites', 0],
        ['numPassedTestSuites', undefined],
        ['numTotalTestSuites', '10'],
        ['numFailedTestSuites', '2'],
      ] as const
    ).map(([count, value]): [string, (report: JsonReport) => JsonReport, string] => [
      `${count} is ${JSON.stringify(value)}`,
      (report) => ({ ...report, [count]: value }),
      'counts do not agree with its tests',
    ]),
    ...[
      { numPassedTestSuites: -1, numFailedTestSuites: 11 },
      { numPassedTestSuites: 0, numFailedTestSuites: 10 },
      { numTotalTestSuites: 999, numPassedTestSuites: 997 },
    ].map((totals): [string, (report: JsonReport) => JsonReport, string] => [
      `its totals add up but are not its groups: ${JSON.stringify(totals)}`,
      (report) => ({ ...report, ...totals }),
      'counts do not agree with its tests',
    ]),
    // Valid JSON that cannot be put into a sentence: it must not stop the matrix.
    [
      'a file’s status cannot be written as text',
      (report) => withFile(report, 1, () => ({ status: UNWRITABLE })),
      'has the status {"toString":null}, not passed or failed',
    ],
    [
      'a test’s status cannot be written as text',
      (report) => withFirstTest(report, 1, { status: UNWRITABLE }),
      'has the status {"toString":null}, not passed or failed',
    ],
    [
      'a file’s message is not text',
      (report) => withFile(report, 1, () => ({ message: UNWRITABLE })),
      'not a complete Vitest report',
    ],
    [
      'failed groups are counted as passed',
      (report) => ({ ...report, numPassedTestSuites: 10, numFailedTestSuites: 0 }),
      'counts do not agree with its tests',
    ],
  ])('is refused when %s', async (_name, edit, problem) => {
    const { results, ok, problems } = await matrixWith(SPANS, (good) => edited(good, edit));
    const result = results.find(({ id }) => id === SPANS)!;
    expect(result.problems.join('\n')).toContain(problem);
    expect(result.ok).toBe(false);
    expect(ok).toBe(false);
    expect(problems).toEqual([`${SPANS}: failed`]);
  });

  it.each(PROFILE_MUTATIONS.map(({ id }) => id))(
    'of %s is refused with any one of its failures doubled, in its own group or another',
    async (id) => {
      const { expected } = PROFILE_MUTATIONS.find((mutation) => mutation.id === id)!;
      for (const { guard, test } of expected) {
        for (const change of [(same: JsonTest) => same, inAnotherGroup]) {
          const { ok } = await matrixWith(id, (good) =>
            edited(good, (report) => {
              const title = `guard ${guard}: ${test}`;
              const own = report.testResults[0].assertionResults;
              return withTest(report, 0, change(own.find((one) => one.title === title)!));
            }),
          );
          expect(ok).toBe(false);
        }
      }
    },
  );

  it('keeps every failure it lists, so a doubled one is seen', async () => {
    const { results } = await matrixWith(SPANS, (good) =>
      edited(good, (report) => withTest(report, 0, inAnotherGroup(failedIn(report)))),
    );
    expect(results.find(({ id }) => id === SPANS)!.failures.map(({ test }) => test)).toEqual([
      `${PROFILE_SUITE_FILE} › ${OWN_GROUP} › guard i: an explicit Arabic span resolves to rtl`,
      `${PROFILE_SUITE_FILE} › second group › guard i: an explicit Arabic span resolves to rtl`,
    ]);
  });
});

describe('the report of the control', () => {
  it.each<[string, (report: JsonReport) => JsonReport]>([
    [
      'lists a test twice',
      (report) => withTest(report, 1, report.testResults[1].assertionResults[0]),
    ],
    ['has a file with no status', (report) => withFile(report, 1, () => ({ status: undefined }))],
    [
      'has a test without its groups',
      (report) => withFirstTest(report, 1, { ancestorTitles: undefined }),
    ],
  ])('stops the matrix when it %s', async (_name, edit) => {
    await expect(matrixWith('control', (good) => edited(good, edit))).rejects.toThrow(
      'the control failed',
    );
  });
});

describe('matrixReport', () => {
  it('fails for a run or a clean-up that went wrong, whatever the results', async () => {
    const { results } = await matrixWith('none', () => ({}));
    expect(matrixReport(results, {}).ok).toBe(true);
    expect(matrixReport(results, { failure: 'stopped' })).toEqual({
      ok: false,
      problems: ['stopped'],
    });
    expect(matrixReport(results, { cleanupProblem: 'kept something' }).ok).toBe(false);
    expect(matrixReport(results.slice(1), {}).problems).toEqual(['control: did not run']);
  });
});
