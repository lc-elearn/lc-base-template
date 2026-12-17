/** profile-suite-step.test.ts — the suite's exit is recorded, and passed on only if expected. */
import { describe, expect, it, vi } from 'vitest';
import type { AuthorisedStage } from './profile-mutation-step';
import type { SuiteExit } from './profile-suite-outcome';
import { runSuiteStep, SUITE_FILES, type SuiteProcess } from './profile-suite-step';

function stepOf(exit: SuiteExit, expected: 'passes' | 'fails' = 'fails') {
  const record = vi.fn();
  const stage: AuthorisedStage = { root: '/run/root', write: vi.fn(), rename: vi.fn(), record };
  const run = vi.fn<(suite: SuiteProcess) => SuiteExit>(() => exit);
  return { code: runSuiteStep(stage, expected, { EXTRA: 'x' }, run), record, run, stage };
}

describe('runSuiteStep', () => {
  it('ends well for the exact exit expected: 1 for a mutation, 0 for the control', () => {
    expect(stepOf({ code: 1, signal: null }).code).toBe(0);
    expect(stepOf({ code: 0, signal: null }, 'passes').code).toBe(0);
  });

  it.each<[string, SuiteExit, 'passes' | 'fails']>([
    ['a suite that passed under a mutation', { code: 0, signal: null }, 'fails'],
    ['a control that failed', { code: 1, signal: null }, 'passes'],
    ['another code', { code: 3, signal: null }, 'fails'],
    ['a signal', { code: null, signal: 'SIGKILL' }, 'fails'],
    ['a signal beside the code expected', { code: 1, signal: 'SIGTERM' }, 'fails'],
    ['a suite that did not start', { code: 1, signal: null, error: 'ENOENT' }, 'fails'],
  ])('fails for %s, and records it all the same', (_name, exit, expected) => {
    const { code, record } = stepOf(exit, expected);
    expect(code).not.toBe(0);
    expect(record).toHaveBeenCalledExactlyOnceWith(SUITE_FILES.exit, JSON.stringify(exit));
  });

  it('runs the suite with both reports in the run’s own tmp, and the mutation’s variables', () => {
    const { run } = stepOf({ code: 1, signal: null });
    const [{ command, args, env }] = run.mock.calls[0];
    expect(command).toBe('bun');
    expect(args).toContain('--outputFile.json=/run/tmp/profile-suite.json');
    expect(args).toContain('--reporter=./src/build/profile-suite-reporter.ts');
    expect(env).toEqual({
      EXTRA: 'x',
      LC_PROFILE_SUITE_RUN: '/run/tmp/profile-suite-run.json',
    });
  });

  it('fails if the stage is no longer its own once the suite has run', () => {
    const lost = () => {
      throw new Error('there is no lock');
    };
    const stage = { root: '/run/root', write: vi.fn(), rename: vi.fn(), record: lost };
    expect(() => runSuiteStep(stage, 'fails', {}, () => ({ code: 1, signal: null }))).toThrow(
      'The suite ended with {"code":1,"signal":null}, not recorded: there is no lock',
    );
  });
});
