/**
 * logical-properties-css.test.ts — guard j's CSS rules (RTL PR 4, spec §6.5).
 *
 * Course-content stylesheets write start and end, never left and right. Every failing
 * and passing case of the approved plan's CSS tables is here, on synthetic text; the
 * repository sweep is in logical-properties.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { findCssSides } from './logical-properties';

const rules = (css: string): string[] =>
  findCssSides('src/exercises/x/x.css', css).map((f) => f.rule);
const fails = (decl: string, rule: string) =>
  expect(rules(`.x { ${decl}; }`), decl).toEqual([rule]);
const passes = (decl: string) => expect(rules(`.x { ${decl}; }`), decl).toEqual([]);

describe('physical-prop: a side property fails whatever its value', () => {
  it.each([
    'left: 0',
    'right: 1rem',
    'margin-left: 1rem',
    'margin-right: auto',
    'padding-left: 2px',
    'padding-right: 0',
    'border-left: 1px solid var(--border)',
    'border-right: none',
    'border-left-width: 2px',
    'border-right-style: dashed',
    'border-left-color: red',
    'border-right-width: 0',
    'border-top-left-radius: 4px',
    'border-top-right-radius: 4px',
    'border-bottom-left-radius: 4px',
    'border-bottom-right-radius: 4px',
    'scroll-margin-left: 1rem',
    'scroll-margin-right: 1rem',
    'scroll-padding-left: 1rem',
    'scroll-padding-right: 1rem',
    'left: var(--x)',
    'margin-left: calc(var(--s) * 2)',
    'left: 50%',
    'LEFT: 0',
  ])('%s', (decl) => fails(decl, 'physical-prop'));
});

describe('physical-value: a side keyword in a value fails', () => {
  it.each([
    'text-align: left',
    'text-align: right',
    'float: left',
    'clear: right',
    'background-position: right top',
    'background-position-x: left',
    'object-position: left',
    'mask-position: right 10% top',
    'transform-origin: right',
    'text-align: left !important',
  ])('%s', (decl) => fails(decl, 'physical-value'));
});

describe('asymmetric-four: a four-value shorthand whose sides differ', () => {
  it.each([
    'padding: 0 1rem 0 2rem',
    'margin: 0 auto 0 0',
    'inset: 0 1rem 0 0',
    'border-width: 1px 0 1px 2px',
    'border-style: solid none solid dashed',
    'border-color: red blue red green',
    'scroll-margin: 0 1px 0 2px',
    'scroll-padding: 0 1px 0 2px',
    'padding: var(--a) var(--b) var(--c) var(--d)',
  ])('%s', (decl) => fails(decl, 'asymmetric-four'));

  it.each([
    'padding: 1rem',
    'padding: 0 1rem',
    'padding: 0 1rem 2rem',
    'padding: 1px 2px 3px 2px',
    'inset: 0',
    'margin: 0 calc(1rem + 2px) 0 calc(1rem + 2px)',
    'padding:  0   1rem   0   1rem ',
  ])('passes: %s', passes);
});

describe('asymmetric-radius: border-radius expanded per corner, each side of the slash', () => {
  it.each([
    ['border-radius: 8px', true],
    ['border-radius: 8px 8px', true],
    ['border-radius: 8px 0', false],
    ['border-radius: 8px 8px 0 0', true],
    ['border-radius: 8px 0 0 8px', false],
    ['border-radius: 4px 4px 0 0 / 2px', true],
    ['border-radius: 4px / 8px 0', false],
    ['border-radius: 8px 0 8px', false],
    ['border-radius: 0 0 8px', false],
    ['border-radius: 8px 8px 8px', true],
    ['border-radius: 4px / 0 0 8px 8px', true],
    ['border-radius: 4px / 0 8px 8px 0', false],
    ['border-radius: calc(var(--r) + 4px) 0', false],
    ['border-radius:  8px   8px ', true],
  ] as const)('%s → %s', (decl, ok) => (ok ? passes(decl) : fails(decl, 'asymmetric-radius')));
});

describe('every conditional context is read', () => {
  it.each([
    '@media (width >= 40rem) { .x { margin-left: 1rem; } }',
    '@container card (width > 30rem) { .x { margin-left: 1rem; } }',
    '@supports (display: grid) { .x { margin-left: 1rem; } }',
    '@layer components { .x { margin-left: 1rem; } }',
    '@scope (.card) { .x { margin-left: 1rem; } }',
    '@keyframes slide { from { margin-left: 0; } to { margin-left: 1rem; } }',
    '.x { &:hover { margin-left: 1rem; } }',
  ])('%s', (css) => expect(rules(css).length).toBeGreaterThan(0));
});

describe('@apply is read as utilities', () => {
  it('fails a physical utility, with or without a variant', () => {
    expect(rules('.x { @apply ml-4; }')).toEqual(['physical-utility']);
    expect(rules('.x { @apply px-2 hover:text-right; }')).toEqual(['physical-utility']);
  });

  it('passes logical utilities', () => {
    expect(rules('.x { @apply ms-4 text-start; }')).toEqual([]);
  });
});

describe('what passes', () => {
  it.each([
    'margin-inline-start: 1rem',
    'padding-inline-end: 0',
    'inset-inline-start: 0',
    'border-inline-start: 1px solid',
    'border-start-start-radius: 4px',
    'text-align: start',
    'text-align: end',
    'text-align: center',
    'text-align: justify',
    'text-align: var(--a)',
    'float: inline-start',
    '--side: left',
    'top: 0',
    'transform: translateX(-50%)',
    'translate: -50% -50%',
    'background: linear-gradient(to right, red 50%, blue 50%)',
    'clip-path: polygon(100% 0, 100% 100%, 0 100%)',
    'box-shadow: -1px 0 0 var(--border)',
    'padding: var(--p)',
    'content: "left"',
  ])('%s', passes);

  // The plan's "What the rule does not cover": each limit is pinned as passing, so
  // widening the guard to it is a deliberate act.
  it.each([
    'transform-origin: 100% 0',
    'background-position: 100% 0',
    'object-position: 0 50%',
    'padding: var(--p)',
    'box-shadow: 1px 0 0 var(--border), -1px 0 0 var(--border)',
    'background-image: linear-gradient(to bottom right, transparent 50%, red 50%)',
  ])('limit, passes: %s', passes);

  it('a physical side in a comment is not read', () => {
    expect(rules('.x { /* margin-left: 1rem */ margin-inline-start: 1rem; }')).toEqual([]);
  });
});

describe('what a finding carries', () => {
  it('line, the declaration, its context and the logical replacement', () => {
    const [f] = findCssSides(
      'src/exercises/foo/foo.css',
      '@layer components {\n  .foo-row {\n    margin-left: 1rem;\n  }\n}',
    );
    expect(f).toMatchObject({
      file: 'src/exercises/foo/foo.css',
      line: 3,
      rule: 'physical-prop',
      kind: 'css',
      detail: 'margin-left: 1rem',
      where: '@layer components > .foo-row',
      replacement: 'use `margin-inline-start`',
      identity: {
        kind: 'css',
        context: ['@layer components', '.foo-row'],
        property: 'margin-left',
        value: '1rem',
      },
    });
  });

  it('a value with no logical keyword says so', () => {
    const [f] = findCssSides('x.css', '.x { background-position: left top; }');
    expect(f?.replacement).toBe('position it by direction in code');
  });
});
