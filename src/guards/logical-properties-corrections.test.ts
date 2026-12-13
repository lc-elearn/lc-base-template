/**
 * logical-properties-corrections.test.ts — guard j's Checkpoint 3 corrections (RTL PR 4,
 * Codex's review R1–R5). Each block was seen failing against 5957cd7 first.
 *
 * R1  border side colours with a hyphenated theme name or an opacity, and arbitrary
 *     positions (`object-[right_top]`), checked against Tailwind 4.3.1 with this theme.
 * R2  a style write keeps the shared checker's asymmetry findings.
 * R3  inherited object properties (`constructor`, `__proto__`) are never rule entries.
 * R4  the object keys of `cn()` / `clsx()` are class names.
 * R5  `style={name}` makes a style of the object that name resolves to in scope, not of
 *     every object bound to the same spelling.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { findCssSides, findTsSides, sweep, type AllowlistEntry } from './logical-properties';
import {
  checkDeclaration,
  checkString,
  checkStyleKey,
  checkStyleWrite,
  checkToken,
} from './logical-properties-rules';

const FILE = 'src/exercises/x/X.tsx';
const inClass = (token: string): string[] =>
  findTsSides(FILE, `const A = () => <div className="${token}" />;`).map((f) => f.rule);
const inCode = (code: string): string[] => findTsSides(FILE, code).map((f) => f.rule);

describe('R1: border side colours, as Tailwind 4.3.1 compiles them with this theme', () => {
  it.each([
    'border-l-muted-foreground',
    'border-r-primary-foreground/60',
    'border-l-[#abc]/50',
    'border-l-(--color-primary)/50',
    'border-r-red-500/[0.3]',
    'border-l-red-500/50',
    'border-l-primary/[37%]',
    'border-l-primary/(--a)',
    'border-l-chart-1',
    'md:border-l-muted-foreground',
    '!border-l-primary-foreground',
    'border-l-[color:var(--x)]',
    'border-r-(length:--w)',
  ])('%s fails', (token) => expect(inClass(token)).toEqual(['physical-utility']));

  it('every colour the theme defines fails on either side, with and without an opacity', () => {
    const app = readFileSync(path.join(process.cwd(), 'src/styles/app.css'), 'utf8');
    const names = [...new Set([...app.matchAll(/--color-([a-z0-9-]+)\s*:/g)].map((m) => m[1]))];
    expect(names.length).toBeGreaterThan(30);
    const missed = names.flatMap((name) =>
      [
        `border-l-${name}`,
        `border-r-${name}`,
        `border-l-${name}/60`,
        `border-r-${name}/[0.5]`,
      ].filter((token) => checkToken(token)?.rule !== 'physical-utility'),
    );
    expect(missed).toEqual([]);
  });

  it.each([
    'border-lime-500',
    'border-s-muted-foreground',
    'border-e-primary-foreground/60',
    'border-x-primary',
    'border-y-[#abc]/50',
    'border-line',
    'border-leftover',
    'border-left',
    'right-aligned',
    'left-handed',
  ])('%s passes', (token) => expect(inClass(token)).toEqual([]));
});

describe('R1: arbitrary positions in the guard scope (object, transform-origin, background, mask)', () => {
  it.each([
    'object-[right_top]',
    'object-[left]',
    'object-[position:left]',
    'origin-[left_top]',
    'origin-[right]',
    'bg-position-[right_top]',
    'bg-position-[left]',
    'bg-[right_top]',
    'bg-[left]',
    'bg-[position:right_top]',
    'mask-position-[right_top]',
    'mask-[right_top]',
    'mask-[position:right_top]',
    'hover:object-[right_top]',
  ])('%s fails', (token) => expect(inClass(token)).toEqual(['physical-arbitrary']));

  it.each([
    'object-[50%_50%]',
    'origin-[50%_50%]',
    'bg-position-[50%_50%]',
    'bg-[position:50%_50%]',
    'object-(--pos)',
    'origin-(--o)',
    'bg-[url(left.png)]',
    'bg-[linear-gradient(to_left,red,blue)]',
    'bg-[#abc]',
    'bg-[color:var(--left)]',
    'mask-[url(left.svg)]',
    // perspective-origin is not one of the approved position properties: pinned, not read.
    'perspective-origin-[left_top]',
  ])('%s passes', (token) => expect(inClass(token)).toEqual([]));
});

describe('R2: a style write keeps the asymmetry findings a style key gets', () => {
  it.each([
    ["el.style.padding = '0 1rem 0 2rem';"],
    ["el.style.borderRadius = '8px 0';"],
    ["el.style['scrollMargin'] = '0 1rem 0 2rem';"],
    ["el.style.setProperty('margin', '0 1rem 0 2rem');"],
    ["el.style.setProperty('border-radius', '8px 0');"],
    ["el.style.setProperty('inset', '0 auto 0 1rem');"],
  ])('%s fails', (code) => expect(inCode(code)).toEqual(['physical-style']));

  it.each([
    ["el.style.padding = '0 1rem';"],
    ["el.style.padding = '0 1rem 0 1rem';"],
    ["el.style.borderRadius = '8px';"],
    ["el.style.borderRadius = '8px 8px 0 0';"],
    ["el.style.setProperty('margin', '0 1rem 0 1rem');"],
    ["el.style.setProperty('border-radius', '8px 8px 0 0');"],
  ])('%s passes', (code) => expect(inCode(code)).toEqual([]));

  it('the write and the key give the same finding for the same declaration', () => {
    const write = checkStyleWrite('assign', 'padding', '0 1rem 0 2rem');
    const key = checkStyleKey('padding', '0 1rem 0 2rem', true);
    expect(write.map((h) => [h.rule, h.replacement])).toEqual([[key?.rule, key?.replacement]]);
  });
});

const INHERITED = [
  'constructor',
  'toString',
  '__proto__',
  'hasOwnProperty',
  'valueOf',
  'isPrototypeOf',
  'propertyIsEnumerable',
  'toLocaleString',
  '__defineGetter__',
];

describe('R3: inherited object properties are never rule entries', () => {
  it.each(INHERITED)('%s: no token, string, declaration, key or write finding', (name) => {
    expect(checkToken(name)).toBeNull();
    expect(checkToken(`md:${name}`)).toBeNull();
    expect(checkString(`${name} p-2`, false, false)).toEqual([]);
    expect(checkDeclaration(name, 'left')).toBeNull();
    expect(checkDeclaration(name, '0 1rem 0 2rem')).toBeNull();
    for (const style of [false, true]) {
      expect(() => checkStyleKey(name, null, style)).not.toThrow();
      expect(checkStyleKey(name, null, style)).toBeNull();
      expect(checkStyleKey(name, 'left', style)).toBeNull();
    }
    expect(checkStyleWrite('assign', name, 'left')).toEqual([]);
    expect(checkStyleWrite('setProperty', name, '0 1rem 0 2rem')).toEqual([]);
    expect(checkStyleWrite('cssText', 'cssText', `${name}: left`)).toEqual([]);
  });

  it('in a whole TSX file: classes, data keys, style keys and writes', () => {
    const code = `
      const data = { constructor: 1, toString: 'left', __proto__: null, valueOf: '0 1rem 0 2rem' };
      const A = () => (
        <div className="constructor toString __proto__" style={{ constructor: 'left', toString: 'x' }} />
      );
      el.style.constructor = 'left';
      el.style.setProperty('__proto__', '0 1rem 0 2rem');
    `;
    expect(inCode(code)).toEqual([]);
  });

  it('in a CSS file', () => {
    const css =
      '@layer components { .x { constructor: left; __proto__: 0 1rem 0 2rem; toString: right; } }';
    expect(findCssSides('src/exercises/x/x.css', css)).toEqual([]);
  });
});

describe('R4: the object keys of cn() and clsx() are class names', () => {
  it('a conditional key fails, at the element it styles', () => {
    const code = `const A = ({ active, selected }) => (
      <div className={cn({
        'ml-4': active,
        'text-right': selected,
      })} />
    );`;
    const found = findTsSides(FILE, code);
    expect(found.map((f) => [f.rule, f.line, f.detail])).toEqual([
      ['physical-utility', 3, 'ml-4'],
      ['physical-utility', 4, 'text-right'],
    ]);
    expect(found[0]?.identity).toEqual({
      kind: 'utility',
      owner: { kind: 'jsx', tag: 'div', attribute: 'className', path: 'div', within: ['const A'] },
      token: 'ml-4',
    });
  });

  it.each([
    ["cn({ 'md:pl-2 hover:mr-1': a })", 2],
    ["clsx({ 'text-left': a })", 1],
    ["cn('p-2', [{ 'ml-4': a }])", 1],
    ["cn(cond && { 'pr-2': b })", 1],
    ["cn(x ? { 'left-0': c } : { 'right-0': d })", 2],
    ["cn(({ 'border-l-primary': a }))", 1],
    ["cn({ ['ml-4']: a })", 1], // a computed literal key is a string, read like any other
    ["cn({ 'ms-4 text-start': a, italic: b })", 0],
  ])('%s → %i', (call, count) =>
    expect(inCode(`const c = ${call};`)).toEqual(Array(count).fill('physical-utility')),
  );

  it.each([
    "const config = { 'text-right': 1, 'ml-4': 2 };",
    "const labels = { 'pl-3': 'label', left: 'x' };",
    "track({ 'ml-4': true });",
    "const v = cva('p-2', { variants: { side: { 'ml-4': 'ms-4' } } });",
    "const v = cn.call(null, 'p-2');",
  ])('not a class composition: %s passes', (code) => expect(inCode(code)).toEqual([]));

  it('an exception for one cn() key cannot answer for the same key on another element', () => {
    const owner = {
      kind: 'jsx',
      tag: 'li',
      attribute: 'className',
      path: 'ul>li',
      within: ['const A'],
    };
    const entry: AllowlistEntry = {
      file: FILE,
      match: { kind: 'utility', owner, token: 'ml-4' } as AllowlistEntry['match'],
      count: 1,
      category: 'chrome',
      reason: 'English chrome, the same side in every course.',
    };
    const root = mkdtempSync(path.join(tmpdir(), 'guard-j-r4-'));
    roots.push(root);
    const write = (code: string): void => {
      mkdirSync(path.join(root, 'src/exercises/x'), { recursive: true });
      writeFileSync(path.join(root, FILE), code);
    };
    write("const A = () => <ul><li className={cn({ 'ml-4': a })} /></ul>;");
    expect(sweep(root, [entry]).violations).toEqual([]);
    write("const A = () => <ul><li /><p className={cn({ 'ml-4': a })} /></ul>;");
    const moved = sweep(root, [entry]);
    expect(moved.violations.map((v) => v.detail)).toEqual(['ml-4']);
    expect(moved.problems.join('\n')).toMatch(/matches nothing \(stale\)/);
  });
});

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe('R5: a style={name} reaches only the object that name resolves to', () => {
  it('the same spelling in another function is ordinary data', () => {
    const code = `
      function First() {
        const options = { left: 10 };
        return <div>{options.left}</div>;
      }
      function Second() {
        const options = { color: 'red' };
        return <div style={options} />;
      }`;
    expect(inCode(code)).toEqual([]);
  });

  it('a module-level style used inside a function is still a style', () => {
    expect(
      inCode('const box = { left: 0 };\nfunction A() { return <div style={box} />; }'),
    ).toEqual(['physical-style']);
  });

  it('a style in the same function is still a style', () => {
    expect(inCode('function A() { const s = { left: 0 }; return <div style={s} />; }')).toEqual([
      'physical-style',
    ]);
  });

  it('an inner declaration shadows an outer one of the same name', () => {
    const code = `
      const pos = { left: 0 };
      function A() { const pos = { color: 'red' }; return <div style={pos} />; }
      function B() { return <div>{pos.left}</div>; }`;
    expect(inCode(code)).toEqual([]);
  });

  it('a parameter shadows a module-level object', () => {
    expect(inCode('const s = { left: 0 };\nconst A = (s) => <div style={s} />;')).toEqual([]);
    expect(
      inCode('const s = { left: 0 };\nfunction A({ s }) { return <div style={s} />; }'),
    ).toEqual([]);
  });

  it('block scope: only the block-level object the attribute sees', () => {
    const code = `function A(x) {
      if (x) {
        const s = { left: 0 };
        return <div style={s} />;
      }
      const s = { left: 1 };
      return <p>{s.left}</p>;
    }`;
    expect(findTsSides(FILE, code).map((f) => [f.rule, f.line])).toEqual([['physical-style', 3]]);
  });
});
