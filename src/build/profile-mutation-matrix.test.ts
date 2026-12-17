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
  title: string;
  status: string;
  failureMessages: string[];
}

interface JsonReport {
  success: boolean;
  numTotalTests: number;
  numPassedTests: number;
  numFailedTests: number;
  testResults: { name: string; status: string; message: string; assertionResults: JsonTest[] }[];
}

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
      title,
      status: message ? 'failed' : 'passed',
      failureMessages: message ? [message] : [],
    };
  });
  const shared = Object.values(SHARED_GUARD_FILES).map((file) => ({
    file,
    tests: [{ title: 'its own test', status: 'passed', failureMessages: [] }],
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
