/**
 * profile-suite-reporter.test.ts — how a suite really ended, recorded by real Vitest runs
 * (Codex CP2 review, finding 2).
 *
 * Each case fails one assertion, exits 1 and writes the same JSON report; only this record
 * tells the plain failure from the same failure with something else wrong.
 */
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { REPO_ROOT } from '../docs/docs-tree';
import ProfileSuiteReporter, {
  type ReportedVitest,
  type SuiteRunRecord,
} from './profile-suite-reporter';

/** A whole Vitest starts in each case, beside this one's own workers. */
const REAL_RUN = { timeout: 60_000 };

const made: string[] = [];
afterEach(() => {
  vi.unstubAllEnvs();
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const FAILS = "it('fails', () => { expect(1).toBe(2); });";
const PLAIN = { reason: 'failed', errors: [], interruptions: [], exitCode: 1 };

/** Runs one test file holding `body`, beside another reporter made of `methods`. */
function vitestRun(body: string, methods = '') {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'suite-reporter-')));
  made.push(dir);
  symlinkSync(path.join(REPO_ROOT, 'node_modules'), path.join(dir, 'node_modules'));
  const files = {
    'package.json': '{"type":"module"}',
    'a.test.js': `import { afterAll, describe, expect, it } from 'vitest';\n${body}\n`,
    'other.js': `export default class { ${methods} }\n`,
  };
  for (const [file, text] of Object.entries(files)) writeFileSync(path.join(dir, file), text);
  const record = path.join(dir, 'record.json');
  const output = path.join(dir, 'report.json');
  const { status, signal } = spawnSync(
    process.execPath,
    [
      path.join(REPO_ROOT, 'node_modules/vitest/vitest.mjs'),
      ...['run', '--root', dir, '--reporter=json', `--outputFile.json=${output}`],
      `--reporter=${path.join(REPO_ROOT, 'src/build/profile-suite-reporter.ts')}`,
      '--reporter=./other.js',
    ],
    { cwd: dir, env: { ...process.env, LC_PROFILE_SUITE_RUN: record }, encoding: 'utf8' },
  );
  const report = existsSync(output)
    ? (JSON.parse(readFileSync(output, 'utf8')) as {
        numFailedTests: number;
        testResults: { message: string }[];
      })
    : undefined;
  return {
    status,
    signal,
    failed: report?.numFailedTests,
    message: report?.testResults[0].message,
    record: existsSync(record)
      ? (JSON.parse(readFileSync(record, 'utf8')) as SuiteRunRecord)
      : undefined,
  };
}

/** Run by the other reporter just before Vitest has finished closing, the report long written. */
const whenClosing = (act: string) =>
  `onInit(vitest) { vitest.onClose(async () => { ${act}; await new Promise((r) => setTimeout(r, 200)); }); }`;

describe('ProfileSuiteReporter, in a real run', () => {
  it('records a failed assertion, alone, as just that', REAL_RUN, () => {
    expect(vitestRun(FAILS)).toEqual({
      status: 1,
      signal: null,
      failed: 1,
      message: '',
      record: PLAIN,
    });
  });

  it('records a passing run', REAL_RUN, () => {
    const { status, record } = vitestRun("it('passes', () => { expect(1).toBe(1); });");
    expect(status).toBe(0);
    expect(record).toEqual({ ...PLAIN, reason: 'passed', exitCode: 0 });
  });

  it.each<[string, string, string, Partial<Record<'errors' | 'interruptions', RegExp>>]>([
    [
      'an unhandled rejection in the file',
      `${FAILS}\nvoid Promise.reject(new Error('unrelated'));`,
      '',
      { errors: /unrelated/ },
    ],
    [
      'an error in a hook',
      `describe('group', () => { afterAll(() => { throw new Error('teardown'); }); ${FAILS} });`,
      '',
      { errors: /a\.test\.js: teardown/ },
    ],
    [
      'a SIGTERM while Vitest was closing',
      FAILS,
      whenClosing("process.kill(process.pid, 'SIGTERM')"),
      { interruptions: /got SIGTERM/ },
    ],
    [
      'a late rejection after the report was written',
      FAILS,
      whenClosing("void Promise.reject(new Error('late'))"),
      { interruptions: /late/ },
    ],
    [
      'a SIGTERM once the report was written, which Vitest itself turns into exit 1',
      FAILS,
      "async onTestRunEnd() { await new Promise((r) => setTimeout(r, 300)); process.kill(process.pid, 'SIGTERM'); await new Promise((r) => setTimeout(r, 300)); }",
      { interruptions: /got SIGTERM/ },
    ],
    [
      'a worker’s teardown error, which Vitest only keeps in its state',
      FAILS,
      whenClosing("vitest.state.catchError(new Error('worker teardown'), 'Teardown Error')"),
      { interruptions: /worker teardown/ },
    ],
    [
      'a worker that would not stop, which Vitest only logs',
      FAILS,
      whenClosing("vitest.logger.error('[vitest-pool]: Failed to terminate forks worker', 'x')"),
      { interruptions: /Failed to terminate/ },
    ],
    [
      'another reporter that throws',
      FAILS,
      "async onTestRunEnd() { await new Promise((r) => setTimeout(r, 200)); throw new Error('reporter'); }",
      { interruptions: /Unhandled Error: reporter/ },
    ],
  ])('tells %s from the plain failure', REAL_RUN, (_name, body, methods, expected) => {
    const { status, signal, failed, message, record } = vitestRun(body, methods);
    // Every case exits 1 with the same complete report as the plain failure.
    expect({ status, signal, failed, message }).toEqual({
      status: 1,
      signal: null,
      failed: 1,
      message: '',
    });
    expect(record).not.toEqual(PLAIN);
    for (const [kind, pattern] of Object.entries(expected)) {
      expect(record?.[kind as 'errors' | 'interruptions'].join('\n')).toMatch(pattern);
    }
  });

  it('writes no record when killed outright after the report was written', REAL_RUN, () => {
    const run = vitestRun(FAILS, whenClosing("process.kill(process.pid, 'SIGKILL')"));
    expect(run.failed).toBe(1);
    expect(run.record).toBeUndefined();
  });
});

describe('ProfileSuiteReporter', () => {
  it('fails, rather than say nothing, when no file is named', () => {
    vi.stubEnv('LC_PROFILE_SUITE_RUN', '');
    const vitest = {
      state: { getUnhandledErrors: () => [] },
      logger: { error: () => {}, printError: () => {} },
    };
    expect(() => new ProfileSuiteReporter().onInit(vitest)).toThrow('names no file');
  });

  it('records as the process exits, with what Vitest only logged', () => {
    const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'suite-reporter-')));
    made.push(dir);
    const file = path.join(dir, 'record.json');
    vi.stubEnv('LC_PROFILE_SUITE_RUN', file);
    const listeners = new Map<string, (value: unknown, more?: unknown) => void>();
    const on = vi.spyOn(process, 'on').mockImplementation(((name: string, listener: () => void) => {
      listeners.set(name, listener);
      return process;
    }) as typeof process.on);
    const logged: unknown[] = [];
    const loose = { message: 'loose' };
    const vitest: ReportedVitest = {
      state: { getUnhandledErrors: () => [loose, { message: 'too late' }] },
      logger: {
        error: (...args) => logged.push(args[0]),
        printError: (error) => logged.push(error),
      },
    };
    const reporter = new ProfileSuiteReporter();
    reporter.onInit(vitest);
    on.mockRestore();
    const inDescribe = { errors: () => [{ message: 'in a describe' }] };
    const module = {
      moduleId: '/x.test.ts',
      errors: () => [{ message: 'in the file' }],
      children: { allSuites: () => [inDescribe] },
    };
    reporter.onTestRunEnd([module], [loose], 'failed');
    vitest.logger.error('error during close', new Error('stuck'));
    vitest.logger.error('[vitest-pool]: Timeout terminating forks worker');
    vitest.logger.error('an ordinary line');
    vitest.logger.printError(new Error('thrown'), { type: 'Unhandled Error' });
    vitest.logger.printError(new Error('a failed test'));
    reporter.onProcessTimeout();
    listeners.get('SIGHUP')!(undefined);
    listeners.get('uncaughtExceptionMonitor')!(new Error('crash'), 'uncaughtException');
    listeners.get('unhandledRejection')!('a reason');
    expect(existsSync(file)).toBe(false);
    listeners.get('exit')!(1);
    expect(logged).toHaveLength(5); // Vitest still logs everything it did
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({
      reason: 'failed',
      errors: ['loose', '/x.test.ts: in the file', '/x.test.ts: in a describe'],
      interruptions: [
        'error during close: stuck',
        '[vitest-pool]: Timeout terminating forks worker',
        'Unhandled Error: thrown',
        'closing timed out',
        'got SIGHUP',
        'uncaughtException: crash',
        'unhandled rejection: a reason',
        'after the run: too late',
      ],
      exitCode: 1,
    });
  });
});
