/**
 * logical-properties-markup.test.ts — guard j's rules for `.ts` and `.tsx` (RTL PR 4).
 *
 * Tailwind utilities in any string (JSX attributes, `cn()` arguments, constants,
 * conditional interpolations, a template's static parts), arbitrary properties and
 * values, dynamic class roots, and inline styles: style objects and style writes.
 * Synthetic text only; the repository sweep is in logical-properties.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { findTsSides } from './logical-properties';

const inClass = (token: string): string[] =>
  findTsSides('src/exercises/x/X.tsx', `const A = () => <div className="${token}" />;`).map(
    (f) => f.rule,
  );
const inCode = (code: string): string[] =>
  findTsSides('src/exercises/x/X.tsx', code).map((f) => f.rule);

describe('physical-utility: a side utility fails, after variants, ! and -', () => {
  it.each([
    'ml-4',
    '-ml-2',
    'md:ml-4',
    'hover:!pl-2',
    'pl-2!',
    'data-[open]:right-0',
    '*:text-left',
    '[&_svg]:mr-1',
    'ml-[3px]',
    'ml-(--gap)',
    'mr-auto',
    'pr-2.5',
    'left-1/2',
    '-left-1/2',
    'right-px',
    'left-full',
    'border-l',
    'border-l-2',
    'border-l-primary',
    'border-r-border/60',
    'rounded-tl-lg',
    'rounded-r',
    'rounded-l-full',
    'text-right',
    'float-left',
    'clear-right',
    'scroll-ml-2',
    'scroll-pr-4',
    'bg-left',
    'bg-right-top',
    'bg-top-left',
    'object-left',
    'object-top-right',
    'origin-top-right',
    'origin-left',
    'group-open/x:pl-2',
  ])('%s', (token) => expect(inClass(token)).toEqual(['physical-utility']));
});

describe('physical-arbitrary and asymmetric-arbitrary', () => {
  it.each(['[margin-left:4px]', '[left:0]', '[text-align:left]', '[object-position:right]'])(
    'physical-arbitrary: %s',
    (token) => expect(inClass(token)).toEqual(['physical-arbitrary']),
  );

  it.each([
    'p-[0_1rem_0_2rem]',
    'm-[0_auto_0_0]',
    'inset-[0_1rem_0_0]',
    'scroll-m-[0_1px_0_2px]',
    'scroll-p-[0_1px_0_2px]',
    'border-[1px_0_1px_2px]',
    'rounded-[8px_0]',
    '[padding:0_1rem_0_2rem]',
    '[border-radius:4px_0]',
  ])('asymmetric-arbitrary: %s', (token) =>
    expect(inClass(token)).toEqual(['asymmetric-arbitrary']),
  );
});

describe('every place a class string can be', () => {
  it('in a cn() argument behind a condition', () => {
    expect(inCode("const A = () => <div className={cn('px-2', x && 'pl-2')} />;")).toEqual([
      'physical-utility',
    ]);
  });

  it('in a conditional interpolation', () => {
    expect(inCode("const c = `${on ? 'pl-2' : ''} py-1`;")).toEqual(['physical-utility']);
  });

  it("in a template's static part", () => {
    expect(inCode('const c = `${a} ml-4 ${b}`;')).toEqual(['physical-utility']);
  });

  it('in a constant', () => {
    expect(inCode("const ROW = 'flex mr-4';")).toEqual(['physical-utility']);
  });
});

describe('dynamic-physical: a side root running into an interpolation', () => {
  it.each(['`ml-${n}`', '`border-l-${tone}`', '`left-${x}`', '`md:pr-${n}`'])('%s', (tpl) =>
    expect(inCode(`const c = ${tpl};`)).toEqual(['dynamic-physical']),
  );

  it('a shared root is not a side (text- is also colours and sizes)', () => {
    expect(inCode('const c = `text-${n}-${m}`;')).toEqual([]);
  });

  it('a partial token after an interpolation is not read as a whole token', () => {
    expect(inCode('const c = `${side}-ml-x`;')).toEqual([]);
  });
});

describe('physical-style: inline styles', () => {
  it.each([
    'const A = () => <div style={{ marginLeft: 4 }} />;',
    'const A = () => <div style={{ scrollMarginLeft: 4 }} />;',
    'const A = () => <div style={{ scrollPaddingRight: 4 }} />;',
    "const A = () => <div style={{ textAlign: 'right' }} />;",
    "const A = () => <div style={{ float: 'left' }} />;",
    "const A = () => <div style={{ backgroundPosition: 'left top' }} />;",
    'const A = () => <div style={{ left: 0 }} />;',
    'const s = { left: 0 };\nconst A = () => <div style={s} />;',
    'const s: CSSProperties = { right: 0 };',
    'const s = { borderTopLeftRadius: 2 };',
    'const s = { borderLeftWidth: 1 };',
    'el.style.left = x;',
    'el.style.marginLeft = x;',
    "el.style.textAlign = 'right';",
    "el.style.setProperty('padding-right', x);",
    "el.style.cssText = 'margin-left: 2px';",
  ])('%s', (code) => expect(inCode(code)).toEqual(['physical-style']));
});

describe('what passes', () => {
  it.each([
    'ms-4',
    'ps-2',
    'pe-2.5',
    'start-0',
    'end-2',
    'border-s-4',
    'rounded-s',
    'rounded-ee-lg',
    'text-start',
    'inset-x-0',
    'mx-auto',
    'px-4',
    'space-x-2',
    'divide-x',
    'translate-x-1/2',
    '-translate-x-1/2',
    'shadow-[-1px_-1px_0_var(--border)]',
    'p-[0_1rem_0_1rem]',
    'right',
    'right-aligned',
    'left-out',
    '[*right|wrong]',
    'border-lime-500',
    'rounded-lg',
    'place-items-center',
    'prose',
    'text-center',
  ])('%s', (token) => expect(inClass(token)).toEqual([]));

  it.each([
    "const s = 'on the left';",
    '// ml-4 in a comment\nconst x = 1;',
    "const A = () => <div style={{ textAlign: 'center' }} />;",
    'const A = () => <div style={{ insetInlineStart: 0 }} />;',
    'const box = { start: rect.left, end: rect.right };',
    'const pair = { left: a, right: b };',
    'el.style.insetInlineStart = x;',
    'const v = el.style.left;',
    "el.style.setProperty('--side', 'left');",
    "el.style.cssText = 'margin-inline-start: 2px';",
  ])('%s', (code) => expect(inCode(code)).toEqual([]));

  // The plan's "What the rule does not cover", each pinned as passing: data the syntax
  // tree cannot follow (another file, a spread, a computed key), shared dynamic roots,
  // and JavaScript geometry and keys, which are not styling.
  it.each([
    "import { s } from './styles';\nconst A = () => <div style={s} />;",
    'const A = () => <div style={{ ...base }} />;',
    'const A = () => <div style={{ [side]: 0 }} />;',
    'const c = `text-${align}`;',
    'const x = e.clientX - el.getBoundingClientRect().left;',
    "if (event.key === 'ArrowLeft') move(-1);",
    'const A = () => <div className={props.className} />;',
  ])('limit, passes: %s', (code) => expect(inCode(code)).toEqual([]));
});

describe('what a finding carries', () => {
  it('the token, its owner and the logical replacement', () => {
    const [f] = findTsSides(
      'src/exercises/x/X.tsx',
      'export function Row() {\n  return <li><span className="flex ml-auto" /></li>;\n}',
    );
    expect(f).toMatchObject({
      line: 2,
      rule: 'physical-utility',
      kind: 'utility',
      detail: 'ml-auto',
      where: '<span className> at li>span in function Row',
      replacement: 'use `ms-auto`',
      identity: {
        kind: 'utility',
        token: 'ml-auto',
        owner: {
          kind: 'jsx',
          tag: 'span',
          attribute: 'className',
          path: 'li>span',
          within: ['function Row'],
        },
      },
    });
  });

  it('replacements follow the utility', () => {
    const replacement = (token: string) =>
      findTsSides('x.tsx', `const A = () => <i className="${token}" />;`)[0]?.replacement;
    expect(replacement('md:-mr-2')).toBe('use `md:-me-2`');
    expect(replacement('text-left')).toBe('use `text-start`');
    expect(replacement('left-0')).toBe('use `start-0`');
    expect(replacement('rounded-tl-lg')).toBe('use `rounded-ss-lg`');
    expect(replacement('border-r')).toBe('use `border-e`');
    expect(replacement('bg-left')).toBe('position it by direction in code');
  });

  it('a style key is identified by its owner and key', () => {
    const [f] = findTsSides(
      'x.tsx',
      'function Card() {\n  return <div style={{ marginLeft: 4 }} />;\n}',
    );
    expect(f?.identity).toEqual({
      kind: 'style',
      key: 'marginLeft',
      owner: {
        kind: 'jsx',
        tag: 'div',
        attribute: 'style',
        path: 'div',
        within: ['function Card'],
      },
    });
  });
});
