/** profile-suite.test.ts — the suite's inventory, and reading its result (plan §4.2). */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PROFILE_CHECKS } from '../guards/profile-checks';
import { REPO_ROOT } from '../docs/docs-tree';
import {
  COURSE_GUARDS,
  guardCounts,
  PROFILE_SUITE_FILE,
  readSuiteReport,
  SHARED_GUARD_FILES,
  suiteCommand,
  suiteInventoryProblems,
  suitePassProblems,
  suiteRunProblems,
  type SuiteTest,
} from './profile-suite';

const checked = PROFILE_CHECKS.map((check) => check.guard);

/** A complete passing run: one test per guard. */
const completeRun = (): SuiteTest[] => [
  ...COURSE_GUARDS.map((guard) => ({
    file: PROFILE_SUITE_FILE,
    title: `guard ${guard}: a check`,
    status: 'passed',
    message: '',
  })),
  ...Object.values(SHARED_GUARD_FILES).map((file) => ({
    file,
    title: 'a test of its own',
    status: 'passed',
    message: '',
  })),
];

describe('every guard a–j runs on a profile', () => {
  it('has a per-profile check or a shared test file for each', () => {
    expect(suiteInventoryProblems(REPO_ROOT, checked)).toEqual([]);
  });

  it.each(COURSE_GUARDS)('fails when guard %s has no per-profile check', (guard) => {
    const without = checked.filter((other) => other !== guard);
    expect(suiteInventoryProblems(REPO_ROOT, without)).toEqual([
      `guard ${guard}: no per-profile check`,
    ]);
  });

  it.each(Object.keys(SHARED_GUARD_FILES))(
    "fails when guard %s is missing from the stage's test list",
    (guard) => {
      const files = Object.fromEntries(
        Object.entries(SHARED_GUARD_FILES).filter(([other]) => other !== guard),
      );
      expect(suiteInventoryProblems(REPO_ROOT, checked, files)).toEqual([
        `guard ${guard}: not in the stage's test list`,
      ]);
    },
  );

  it('fails when a listed test file is not there', () => {
    const files = { ...SHARED_GUARD_FILES, f: 'src/guards/renamed.test.ts' };
    expect(suiteInventoryProblems(REPO_ROOT, checked, files)).toEqual([
      'guard f: src/guards/renamed.test.ts does not exist',
    ]);
  });

  it('runs the suite and each shared guard file in one command, reporting as JSON', () => {
    const command = suiteCommand('../tmp/suite.json');
    for (const file of [PROFILE_SUITE_FILE, ...Object.values(SHARED_GUARD_FILES)]) {
      expect(command).toContain(file);
    }
    expect(command).toContain('--outputFile.json=../tmp/suite.json');
    expect(command.join(' ')).not.toContain('profile-suite-reporter');
  });

  it('can also report how the run ended, by a reporter that exists', () => {
    const added = suiteCommand('x.json', { withEnding: true }).filter(
      (part) => !suiteCommand('x.json').includes(part),
    );
    expect(added).toEqual(['--reporter=./src/build/profile-suite-reporter.ts']);
    expect(existsSync(path.join(REPO_ROOT, 'src/build/profile-suite-reporter.ts'))).toBe(true);
  });
});

describe('a run is complete only when every guard ran', () => {
  it('accepts a run with a test for each guard', () => {
    expect(suiteRunProblems(completeRun())).toEqual([]);
    expect(Object.values(guardCounts(completeRun()))).toEqual(Array(10).fill(1));
  });

  it('names a guard that ran no test, and counts an empty run as missing all ten', () => {
    const withoutH = completeRun().filter((test) => !test.title.startsWith('guard h'));
    expect(suiteRunProblems(withoutH)).toEqual(['guard h ran no test']);
    expect(suiteRunProblems([])).toHaveLength(10);
  });

  it('refuses a skipped test', () => {
    const [first, ...rest] = completeRun();
    expect(suiteRunProblems([{ ...first, status: 'skipped' }, ...rest])).toEqual([
      `${PROFILE_SUITE_FILE} › guard a: a check: skipped`,
    ]);
  });
});

describe('a verified profile', () => {
  it('passed every test, with every guard run', () => {
    expect(suitePassProblems(completeRun())).toEqual([]);
  });

  it('is refused for a failing test, named, as well as for a guard that did not run', () => {
    const [first, second, ...rest] = completeRun();
    const tests = [{ ...first, status: 'failed', message: 'Error: no' }, ...rest];
    expect(suitePassProblems(tests)).toEqual([
      `guard ${second.title.charAt(6)} ran no test`,
      `failed: ${PROFILE_SUITE_FILE} › guard a: a check`,
    ]);
  });
});

describe('readSuiteReport', () => {
  it('lists each test with its file, relative to the root, and its failure text', () => {
    const report = {
      testResults: [
        {
          name: '/stage/src/guards/x.test.ts',
          assertionResults: [
            { title: 'one', status: 'passed' },
            { title: 'two', status: 'failed', failureMessages: ['Error: a', 'Error: b'] },
          ],
        },
      ],
    };
    expect(readSuiteReport(JSON.stringify(report), '/stage')).toEqual([
      { file: 'src/guards/x.test.ts', title: 'one', status: 'passed', message: '' },
      {
        file: 'src/guards/x.test.ts',
        title: 'two',
        status: 'failed',
        message: 'Error: a\nError: b',
      },
    ]);
  });

  it('keeps the groups a test is in, which tell it from another of its title', () => {
    const test = { title: 'one', status: 'passed' };
    const assertionResults = [
      { ...test, ancestorTitles: ['a', 'b'] },
      { ...test, ancestorTitles: ['c'] },
    ];
    const report = { testResults: [{ name: '/stage/x.test.ts', assertionResults }] };
    expect(readSuiteReport(JSON.stringify(report), '/stage').map(({ groups }) => groups)).toEqual([
      ['a', 'b'],
      ['c'],
    ]);
  });

  it('turns a file that did not load into a failing test', () => {
    const report = {
      testResults: [{ name: '/stage/a.test.ts', message: 'SyntaxError', assertionResults: [] }],
    };
    expect(readSuiteReport(JSON.stringify(report), '/stage')).toEqual([
      {
        file: 'a.test.ts',
        title: '(the file did not load)',
        status: 'failed',
        message: 'SyntaxError',
      },
    ]);
  });

  it('reads a report with no results as no tests', () => {
    expect(readSuiteReport('{}', '/stage')).toEqual([]);
  });
});
