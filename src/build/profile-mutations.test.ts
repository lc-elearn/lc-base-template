/**
 * profile-mutations.test.ts — each mutation changes what it says and nothing else, and a
 * run is accepted only for the failures it lists (RTL PR 6 plan, §4.5). The matrix itself
 * stages the profile and is a command (`bun run profile:mutations`).
 */
import { cpSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { REPO_ROOT } from '../docs/docs-tree';
import { checksFor } from '../guards/profile-checks';
import { validationContext } from '../guards/profile-context';
import {
  controlVerdict,
  matrixProblems,
  mutationById,
  mutationVerdict,
  PROFILE_MUTATIONS,
  tagsWithoutArabicSpans,
} from './profile-mutations';
import { hashTree } from './profile-manifest';
import { PROFILE_SUITE_FILE, SHARED_GUARD_FILES, type SuiteTest } from './profile-suite';
import { profileById } from './profiles';

const BLOCK = 'lo-config/lo-00-example/blocks/00-intro/block.json';
const created: string[] = [];
/** Plain writes to a test's own copy; the real writer is profile-mutation-step.ts. */
const writerTo = (root: string) => ({
  write: (file: string, value: string) => writeFileSync(path.join(root, file), value),
  rename: (from: string, to: string) => renameSync(path.join(root, from), path.join(root, to)),
});
const tools = (root: string) => ({ stage: writerTo(root), loadLesson: vi.fn() });

/** A copy of the real Arabic profile. */
function profileCopy(): string {
  const root = mkdtempSync(path.join(tmpdir(), 'profile-mutations-'));
  created.push(root);
  cpSync(path.join(REPO_ROOT, profileById('rtl-ar').dir), root, { recursive: true });
  return root;
}

const text = (root: string): string =>
  JSON.parse(readFileSync(path.join(root, BLOCK), 'utf8')).content.text[0];

function setText(root: string, value: string): void {
  const block = JSON.parse(readFileSync(path.join(root, BLOCK), 'utf8'));
  writeFileSync(
    path.join(root, BLOCK),
    JSON.stringify({ ...block, content: { text: [value] } }, null, 2),
  );
}

afterEach(() => {
  for (const root of created.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe('the nine mutations', () => {
  it('cover the six per-profile guards, each id once', () => {
    const ids = PROFILE_MUTATIONS.map((mutation) => mutation.id);
    expect(new Set(ids).size).toBe(9);
    expect([...new Set(ids.map((id) => id[0]))]).toEqual(['a', 'b', 'd', 'e', 'h', 'i']);
    expect(() => mutationById('z-other')).toThrow('Unknown mutation "z-other". Known: a-card');
  });

  it('expect only tests the explicit Arabic context runs', () => {
    const names = checksFor(validationContext({ LC_PROFILE: 'rtl-ar' })).map(
      (check) => `${check.guard}: ${check.name}`,
    );
    for (const { expected } of PROFILE_MUTATIONS) {
      for (const { guard, test } of expected) expect(names).toContain(`${guard}: ${test}`);
    }
  });

  it.each([
    ['a-card-without-title', [BLOCK]],
    ['a-wrong-language', ['course.json']],
    ['b-renamed-block-folder', [BLOCK, BLOCK.replace('00-intro', '00-renamed')]],
    ['d-missing-lesson-image', ['lo-config/lo-00-example/lo.json']],
    ['d-missing-logo', ['course.json']],
    ['e-unregistered-block-type', [BLOCK]],
    ['i-persian-yeh', [BLOCK]],
    ['i-arabic-spans-removed', [BLOCK]],
  ])('%s changes only %j', (id, files) => {
    const root = profileCopy();
    const before = hashTree(root);
    mutationById(id).apply!(root, tools(root));
    const after = hashTree(root);
    const all = new Set([...before.keys(), ...after.keys()]);
    expect([...all].filter((file) => before.get(file) !== after.get(file)).sort()).toEqual(
      [...files].sort(),
    );
  });

  it.each(
    PROFILE_MUTATIONS.filter(({ id, apply }) => apply && !id.startsWith('i-')).map(({ id }) => id),
  )('%s stops, as a precondition, where its target is not there', (id) => {
    const root = profileCopy();
    mutationById(id).apply!(root, tools(root));
    expect(() => mutationById(id).apply!(root, tools(root))).toThrow('precondition');
  });

  it('h-skipped-heading-level changes no file: it is made in memory', () => {
    const mutation = mutationById('h-skipped-heading-level');
    expect(mutation.apply).toBeUndefined();
    expect(mutation.env).toEqual({ LC_PROFILE_MARKUP_MUTATION: 'skipped-heading' });
  });
});

describe('i-persian-yeh', () => {
  it('changes exactly one character, inside the top-level Arabic span', () => {
    const root = profileCopy();
    const before = [...text(root)];
    const facts = mutationById('i-persian-yeh').apply!(root, tools(root));
    const after = [...text(root)];
    const changed = before.flatMap((char, i) => (char === after[i] ? [] : [[char, after[i]]]));
    expect(after).toHaveLength(before.length);
    expect(changed).toEqual([['\u064A', '\u06CC']]);
    expect(facts).toMatchObject({ from: 'U+064A', to: 'U+06CC' });
    expect(text(root)).toMatch(/^[^<]*<span lang="ar">[^<]*\u06CC[^<]*<\/span>/);
  });

  it('stops where the top-level span has no Arabic yeh, even if the nested one has', () => {
    const root = profileCopy();
    setText(
      root,
      '<span lang="ar">\u0643</span> <span lang="en">a <span lang="ar">\u064A</span></span>',
    );
    expect(() => mutationById('i-persian-yeh').apply!(root, tools(root))).toThrow('no U+064A');
  });
});

describe('i-arabic-spans-removed', () => {
  const apply = (root: string, loadLesson = vi.fn()) =>
    mutationById('i-arabic-spans-removed').apply!(root, { stage: writerTo(root), loadLesson });

  it('unwraps both spans, keeps the text and the English span, and loads the lesson', () => {
    const root = profileCopy();
    const before = text(root);
    const loadLesson = vi.fn();
    const facts = apply(root, loadLesson);
    const after = text(root);
    expect(after.match(/<[^>]*>/g)).toEqual(['<span lang="en">', '</span>']);
    expect(after.replace(/<[^>]*>/g, '')).toBe(before.replace(/<[^>]*>/g, ''));
    expect(loadLesson).toHaveBeenCalledExactlyOnceWith('lo-00-example');
    expect(facts.spansBefore).toHaveLength(2);
    expect(facts.spansAfter).toEqual([]);
  });

  it.each([
    ['one span', '<span lang="ar">\u0643</span> only'],
    ['none', 'no Arabic'],
  ])('stops, as a precondition, with %s', (_name, value) => {
    const root = profileCopy();
    setText(root, value);
    expect(() => apply(root)).toThrow('precondition: expected two Arabic spans');
  });

  it('stops, as a postcondition, when a span it cannot unwrap is left', () => {
    const root = profileCopy();
    setText(root, '<span lang=\'ar\'>\u0643</span> <span lang="ar">ت</span>');
    expect(() => apply(root)).toThrow('postcondition: Arabic spans left');
  });

  it('fails when the lesson no longer loads', () => {
    const broken = vi.fn(() => {
      throw new Error('block.json is invalid');
    });
    expect(() => apply(profileCopy(), broken)).toThrow('block.json is invalid');
  });

  it('matches each closing tag to its own opening one', () => {
    expect(
      tagsWithoutArabicSpans('<span lang="en"><em>a</em><span lang="ar">b</span></span><br>'),
    ).toEqual(['<span lang="en">', '<em>', '</em>', '</span>', '<br>']);
  });
});

describe('the verdict on a run', () => {
  const passed = (file: string, title: string): SuiteTest => ({
    file,
    title,
    status: 'passed',
    message: '',
  });
  const control: SuiteTest[] = [
    ...checksFor(validationContext({ LC_PROFILE: 'rtl-ar' })).map(({ guard, name }) =>
      passed(PROFILE_SUITE_FILE, `guard ${guard}: ${name}`),
    ),
    ...Object.values(SHARED_GUARD_FILES).map((file) => passed(file, 'its own test')),
  ];
  const mutation = mutationById('i-arabic-spans-removed');
  const SPAN_TEST = 'guard i: an explicit Arabic span resolves to rtl';
  const MESSAGE =
    'AssertionError: 1 problem(s):\n  profile rtl-ar: no explicit Arabic span resolved to rtl\n    at x';
  /** The control with these tests failing: title → message. */
  const run = (failures: Record<string, string>): SuiteTest[] =>
    control.map((test) =>
      test.title in failures ? { ...test, status: 'failed', message: failures[test.title] } : test,
    );

  it('passes the control only when every test passed', () => {
    expect(controlVerdict(control).ok).toBe(true);
    expect(controlVerdict(run({ [SPAN_TEST]: MESSAGE })).problems).toEqual([
      `failed: ${PROFILE_SUITE_FILE} › ${SPAN_TEST}`,
    ]);
    expect(controlVerdict([]).ok).toBe(false);
  });

  it('accepts exactly the expected failure, and keeps its message without the stack', () => {
    const verdict = mutationVerdict(mutation, run({ [SPAN_TEST]: MESSAGE }), control);
    expect(verdict).toMatchObject({ ok: true, problems: [] });
    expect(verdict.failures).toEqual([
      { test: `${PROFILE_SUITE_FILE} › ${SPAN_TEST}`, message: MESSAGE.split('\n    at')[0] },
    ]);
  });

  it.each<[string, () => SuiteTest[], string]>([
    ['the mutation is not noticed', () => control, 'did not fail: '],
    [
      'another test fails too',
      () => run({ [SPAN_TEST]: MESSAGE, 'its own test': 'AssertionError: 1 problem(s):\n  x' }),
      'unexpected failure: src/guards/asset-path.test.ts › its own test',
    ],
    [
      'the right test fails for another reason',
      () => run({ [SPAN_TEST]: 'AssertionError: 1 problem(s):\n  something else' }),
      'does not say: profile rtl-ar: no explicit Arabic span',
    ],
    [
      'the right test reports a second problem',
      () => run({ [SPAN_TEST]: MESSAGE.replace('1 problem', '2 problem') }),
      'reported 2 problems, not 1',
    ],
    [
      'the right test gives two counts of its problems',
      () => run({ [SPAN_TEST]: `${MESSAGE}\nAssertionError: 4 problem(s):\n  other` }),
      'reported an uncounted number of problems, not 1',
    ],
    [
      'the failure is a crash that happens to carry the words',
      () => run({ [SPAN_TEST]: 'TypeError: no explicit Arabic span resolved to rtl' }),
      'reported an uncounted number of problems, not 1',
    ],
    [
      'a guard did not run',
      () => run({ [SPAN_TEST]: MESSAGE }).filter((test) => !test.file.includes('asset-path')),
      'guard c ran no test',
    ],
    [
      'a test of the control is missing',
      () => run({ [SPAN_TEST]: MESSAGE }).filter((test) => !test.title.includes('is valid')),
      'ran in the control but not here: ',
    ],
  ])('fails when %s', (_name, tests, problem) => {
    const verdict = mutationVerdict(mutation, tests(), control);
    expect(verdict.ok).toBe(false);
    expect(verdict.problems.join('\n')).toContain(problem);
  });
});

describe('which test failed', () => {
  const GROUP = 'profile suite (explicit rtl-ar)';
  const control: SuiteTest[] = [
    ...checksFor(validationContext({ LC_PROFILE: 'rtl-ar' })).map(({ guard, name }) => ({
      file: PROFILE_SUITE_FILE,
      groups: [GROUP],
      title: `guard ${guard}: ${name}`,
      status: 'passed',
      message: '',
    })),
    ...Object.values(SHARED_GUARD_FILES).map((file) => ({
      file,
      groups: ['a', 'b'],
      title: 'its own test',
      status: 'passed',
      message: '',
    })),
  ];
  const failing = (mutation: (typeof PROFILE_MUTATIONS)[number]): SuiteTest[] =>
    control.map((test) => {
      const entry = mutation.expected.find(
        (one) => test.title === `guard ${one.guard}: ${one.test}`,
      );
      return entry === undefined
        ? test
        : {
            ...test,
            status: 'failed',
            message: `${entry.problems ?? 1} problem(s):\n${entry.includes.join('\n')}`,
          };
    });
  const spans = mutationById('i-arabic-spans-removed');
  const problemsOf = (tests: SuiteTest[], against = control) =>
    mutationVerdict(spans, tests, against).problems;

  it.each(PROFILE_MUTATIONS.map((mutation) => [mutation.id, mutation] as const))(
    '%s needs each listed failure once, the further ones too',
    (_id, mutation) => {
      const tests = failing(mutation);
      const failures = tests.filter((test) => test.status === 'failed');
      expect(mutationVerdict(mutation, tests, control)).toMatchObject({ ok: true, problems: [] });
      expect(failures).toHaveLength(mutation.expected.length);
      for (const failure of failures) {
        const passes = { ...failure, status: 'passed', message: '' };
        const without = tests.map((test) => (test === failure ? passes : test));
        expect(mutationVerdict(mutation, without, control).ok).toBe(false);
        expect(mutationVerdict(mutation, [...tests, failure], control).ok).toBe(false);
      }
    },
  );

  it('lets exactly one test fail for the span removal', () => {
    expect(spans.expected).toHaveLength(1);
    const [failure] = failing(spans).filter((test) => test.status === 'failed');
    expect(problemsOf([...failing(spans), failure])).toContain('2 tests failed, not 1');
  });

  it('tells two groups apart even when their names join to the same words', () => {
    const regrouped = failing(spans).map((test) =>
      test.file === SHARED_GUARD_FILES.c ? { ...test, groups: ['a › b'] } : test,
    );
    expect(problemsOf(regrouped)).toEqual([
      expect.stringContaining('ran in the control but not here: '),
      expect.stringContaining('ran here but not in the control: '),
    ]);
  });

  it('refuses an expectation the control cannot settle: no such test, or two', () => {
    const own = control.find((test) => test.title.endsWith('span resolves to rtl'))!;
    const other = { ...own, groups: ['second group'] };
    expect(problemsOf([...failing(spans), other], [...control, other])).toContain(
      'the control has 2 tests, not one, called guard i: an explicit Arabic span resolves to rtl',
    );
    const without = (tests: SuiteTest[]) => tests.filter((test) => test.title !== own.title);
    expect(problemsOf(without(failing(spans)), without(control))).toContain(
      'the control has 0 tests, not one, called guard i: an explicit Arabic span resolves to rtl',
    );
  });

  it('refuses a control that lists a test twice', () => {
    expect(controlVerdict(control).ok).toBe(true);
    expect(controlVerdict([...control, control[0]]).problems).toEqual([
      expect.stringContaining(`ran 2 times, not once: ${PROFILE_SUITE_FILE} › ${GROUP} › guard `),
    ]);
  });
});

describe('the whole matrix', () => {
  const all = ['control', ...PROFILE_MUTATIONS.map(({ id }) => id)].map((id) => ({ id, ok: true }));

  it('is the control and nine mutations, each once and as required', () => {
    expect(all).toHaveLength(10);
    expect(matrixProblems(all)).toEqual([]);
  });

  it('fails for a missing, repeated, unknown or failed entry, and for an empty run', () => {
    expect(matrixProblems(all.slice(1))).toEqual(['control: did not run']);
    expect(matrixProblems([...all, all[0]])).toEqual(['control: ran 2 times']);
    expect(matrixProblems([...all, { id: 'x', ok: true }])).toEqual(['x: unexpected']);
    expect(matrixProblems([{ ...all[0], ok: false }, ...all.slice(1)])).toEqual([
      'control: failed',
    ]);
    expect(matrixProblems([])).toHaveLength(10);
  });
});
