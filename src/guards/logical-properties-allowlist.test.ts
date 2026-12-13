/**
 * logical-properties-allowlist.test.ts — guard j's scope, allowlist checks and messages
 * (RTL PR 4, R4). Every case runs on a temporary folder, never the repository.
 *
 * The allowlist is checked both ways: a physical side no entry names fails, and an entry
 * that names nothing, or the wrong number of sites, fails too. An entry names its site by
 * STRUCTURE (a CSS rule's full context; a JSX element's tag, attribute and path, or the
 * enclosing declarations), so an exception cannot move to another place unnoticed.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { formatViolation, scopeFiles, sweep, type AllowlistEntry } from './logical-properties';

const roots: string[] = [];
const repo = (files: Record<string, string>): string => {
  const root = mkdtempSync(path.join(tmpdir(), 'guard-j-'));
  roots.push(root);
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), text);
  }
  return root;
};
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

const REASON = 'English chrome, the same side in every course.';
const cssEntry = (
  context: string[],
  property: string,
  value: string,
  extra: Partial<AllowlistEntry> = {},
): AllowlistEntry => ({
  file: 'src/exercises/a/a.css',
  match: { kind: 'css', context, property, value },
  count: 1,
  category: 'chrome',
  reason: REASON,
  ...extra,
});

describe('scope', () => {
  it('reads shipped .css, .ts and .tsx under src/exercises and src/lo, any new folder included', () => {
    const root = repo({
      'src/exercises/a/A.tsx': '',
      'src/exercises/a/a.css': '',
      'src/exercises/new-engine/N.ts': '',
      'src/lo/L.tsx': '',
      'src/exercises/a/A.test.tsx': '',
      'src/exercises/a/A.test-helpers.ts': '',
      'src/exercises/a/a.fixture.ts': '',
      'src/exercises/a/fixtures/F.tsx': '',
      'src/exercises/a/notes.md': '',
      'src/components/C.tsx': '',
      'src/styles/s.css': '',
    });
    expect(scopeFiles(root)).toEqual([
      'src/exercises/a/A.tsx',
      'src/exercises/a/a.css',
      'src/exercises/new-engine/N.ts',
      'src/lo/L.tsx',
    ]);
  });

  it('a physical side outside scope or in a test is not reported', () => {
    const root = repo({
      'src/components/C.tsx': 'const c = "ml-4";',
      'src/exercises/a/A.test.tsx': 'const c = "ml-4";',
      'src/exercises/a/fixtures/F.tsx': 'const c = "ml-4";',
    });
    expect(sweep(root, []).violations).toEqual([]);
  });

  it('a file that does not parse fails the sweep, naming it', () => {
    const root = repo({ 'src/exercises/a/A.tsx': 'const a = (;' });
    expect(() => sweep(root, [])).toThrow(/src\/exercises\/a\/A\.tsx:1:/);
  });
});

describe('the allowlist answers for exactly what it names', () => {
  it('an unlisted site fails; the listed one passes', () => {
    const root = repo({ 'src/exercises/a/a.css': '.a { right: 0; }\n.b { left: 0; }' });
    const result = sweep(root, [cssEntry(['.a'], 'right', '0')]);
    expect(result.problems).toEqual([]);
    expect(result.violations.map((v) => v.detail)).toEqual(['left: 0']);
  });

  it('an entry still matches after lines are inserted above its site', () => {
    const root = repo({ 'src/exercises/a/a.css': '\n\n\n.x { color: red; }\n.a { right: 0; }' });
    expect(sweep(root, [cssEntry(['.a'], 'right', '0')])).toMatchObject({
      violations: [],
      problems: [],
    });
  });

  it('the same declaration twice in one rule needs count 2', () => {
    const root = repo({ 'src/exercises/a/a.css': '.a { right: 0; right: 0; }' });
    expect(sweep(root, [cssEntry(['.a'], 'right', '0', { count: 2 })])).toMatchObject({
      violations: [],
      problems: [],
    });
    expect(sweep(root, [cssEntry(['.a'], 'right', '0')]).problems).toEqual([
      expect.stringMatching(/matches 2 sites, count says 1/),
    ]);
  });

  it('an entry matching fewer sites than its count fails', () => {
    const root = repo({ 'src/exercises/a/a.css': '.a { right: 0; }' });
    expect(sweep(root, [cssEntry(['.a'], 'right', '0', { count: 3 })]).problems).toEqual([
      expect.stringMatching(/matches 1 site, count says 3/),
    ]);
  });
});

describe('every allowlist check fails on its own', () => {
  const root = (): string => repo({ 'src/exercises/a/a.css': '.a { right: 0; }' });
  const problems = (entries: AllowlistEntry[]): string[] => sweep(root(), entries).problems;
  const ok = cssEntry(['.a'], 'right', '0');

  it.each([
    ['stale: matches nothing', [cssEntry(['.zzz'], 'right', '0')], /matches nothing \(stale\)/],
    [
      'two entries for one site',
      [ok, { ...ok, reason: `${REASON} Again.` }],
      /two entries name the same site/,
    ],
    ['empty reason', [{ ...ok, reason: '' }], /reason/],
    ['whitespace reason', [{ ...ok, reason: '        ' }], /reason/],
    ['short reason', [{ ...ok, reason: 'chrome' }], /reason/],
    ['unknown category', [{ ...ok, category: 'misc' as AllowlistEntry['category'] }], /category/],
    ['deferred without until', [{ ...ok, category: 'deferred' as const }], /until/],
    ['until on a non-deferred entry', [{ ...ok, until: 'PR 13' }], /until/],
    ['count not a positive integer', [{ ...ok, count: 0 }], /count/],
    ['file missing', [{ ...ok, file: 'src/exercises/gone/gone.css' }], /missing/],
    [
      'file out of scope',
      [{ ...ok, file: 'src/components/ui/select.tsx' }],
      /outside guard j's scope/,
    ],
    ['a test file', [{ ...ok, file: 'src/exercises/a/a.test.tsx' }], /outside guard j's scope/],
  ] as const)('%s', (_name, entries, pattern) => {
    expect(problems([...entries]).join('\n')).toMatch(pattern);
  });

  it('a deferred entry with until passes', () => {
    expect(problems([{ ...ok, category: 'deferred', until: 'PR 13' }])).toEqual([]);
  });
});

describe('an exception cannot move (R4, C4)', () => {
  const SELECT = (item: string, extra: string): string =>
    [
      'export function SelectExercise() {',
      '  return (',
      '    <div>',
      '      <SelectTrigger className="pr-2.5 pl-3" />',
      `      <SelectItem className="${item}" />`,
      `      <span className="${extra}" />`,
      '    </div>',
      '  );',
      '}',
    ].join('\n');
  const owner = (tag: string, p: string) => ({
    kind: 'jsx' as const,
    tag,
    attribute: 'className',
    path: p,
    within: ['function SelectExercise'],
  });
  const utility = (tag: string, p: string, token: string): AllowlistEntry => ({
    file: 'src/exercises/select/SelectExercise.tsx',
    match: { kind: 'utility', owner: owner(tag, p), token },
    count: 1,
    category: 'primitive-override',
    reason: "Overrides the generated primitive's physical padding.",
  });
  const entries = [
    utility('SelectTrigger', 'div>SelectTrigger', 'pr-2.5'),
    utility('SelectTrigger', 'div>SelectTrigger', 'pl-3'),
    utility('SelectItem', 'div>SelectItem', 'pl-3'),
  ];

  it('in place, every token is answered for', () => {
    const root = repo({ 'src/exercises/select/SelectExercise.tsx': SELECT('py-1.5 pl-3', 'flex') });
    expect(sweep(root, entries)).toMatchObject({ violations: [], problems: [] });
  });

  it('moved from <SelectItem> to an unrelated <span>: the entry goes stale and the span fails', () => {
    const root = repo({ 'src/exercises/select/SelectExercise.tsx': SELECT('py-1.5', 'flex pl-3') });
    const result = sweep(root, entries);
    expect(result.problems).toEqual([
      expect.stringMatching(/SelectItem.*matches nothing \(stale\)/),
    ]);
    expect(result.violations.map((v) => v.where)).toEqual([
      '<span className> at div>span in function SelectExercise',
    ]);
  });

  it('moved between two otherwise identical owners (same tag, same attribute): still caught', () => {
    const twin = (first: string, second: string) =>
      `export function Row() {\n  return <div><span className="${first}" /><span className="${second}" /></div>;\n}`;
    const entry: AllowlistEntry = {
      file: 'src/exercises/a/Row.tsx',
      match: {
        kind: 'utility',
        owner: {
          kind: 'jsx',
          tag: 'span',
          attribute: 'className',
          path: 'div>span:1',
          within: ['function Row'],
        },
        token: 'pl-3',
      },
      count: 1,
      category: 'chrome',
      reason: REASON,
    };
    expect(sweep(repo({ 'src/exercises/a/Row.tsx': twin('pl-3', 'flex') }), [entry])).toMatchObject(
      { violations: [], problems: [] },
    );
    const moved = sweep(repo({ 'src/exercises/a/Row.tsx': twin('flex', 'pl-3') }), [entry]);
    expect(moved.problems).toEqual([expect.stringMatching(/matches nothing \(stale\)/)]);
    expect(moved.violations.map((v) => v.where)).toEqual([
      '<span className> at div>span:2 in function Row',
    ]);
  });

  it('a CSS exception moved to another selector: stale, and the new rule fails', () => {
    const entry = cssEntry(['.flip-cue'], 'right', '0');
    const moved = sweep(
      repo({ 'src/exercises/a/a.css': '.flip-cue { bottom: 0; }\n.flip-cue-shard { right: 0; }' }),
      [entry],
    );
    expect(moved.problems).toEqual([expect.stringMatching(/matches nothing \(stale\)/)]);
    expect(moved.violations.map((v) => v.where)).toEqual(['.flip-cue-shard']);
  });

  it('a CSS exception moved to another condition of the same selector: stale, and it fails', () => {
    const entry = cssEntry(['@media (width >= 40rem)', '.x'], 'left', '0');
    const css = (q: string) => `@media (${q}) { .x { left: 0; } }`;
    expect(sweep(repo({ 'src/exercises/a/a.css': css('width >= 40rem') }), [entry])).toMatchObject({
      violations: [],
      problems: [],
    });
    const moved = sweep(repo({ 'src/exercises/a/a.css': css('width < 40rem') }), [entry]);
    expect(moved.problems).toEqual([expect.stringMatching(/matches nothing \(stale\)/)]);
    expect(moved.violations.map((v) => v.where)).toEqual(['@media (width < 40rem) > .x']);
  });
});

describe('messages', () => {
  it('name the file, line, rule, the side with where it is, and the way out', () => {
    const root = repo({ 'src/exercises/foo/foo.css': '\n\n.foo-row {\n  margin-left: 1rem;\n}' });
    const [v] = sweep(root, []).violations;
    expect(v && formatViolation(v)).toBe(
      'src/exercises/foo/foo.css:4  physical-prop  `margin-left: 1rem` in `.foo-row`\n' +
        '  → use `margin-inline-start`, or add an entry to src/guards/logical-properties-allowlist.ts with its reason',
    );
  });
});
