/**
 * ts-source.test.ts — the TypeScript syntax adapter guard j reads code through (RTL PR 4,
 * R4, R5, P4-11).
 *
 * One file's syntax tree, no program and no type checking. What it must report, each
 * with a line and an OWNER (where in the code it is, by structure, never by line):
 *   - every string: literals, no-substitution templates, a template's static parts (with
 *     whether each part runs straight into an interpolation);
 *   - every object-literal key, with its literal value and whether the object is a style;
 *   - every style write (`el.style.x = …`, `setProperty`, `cssText`).
 * And a file that does not parse must fail loudly, never read as empty.
 */
import { describe, expect, it } from 'vitest';
import { parseTs, TsParseError } from './ts-source';

const tsx = (text: string) => parseTs('x.tsx', text);

describe('strings and their owners', () => {
  it('a JSX attribute string: owner is the element, the attribute and its path', () => {
    const { strings } = tsx(
      'export function Row() {\n  return <li><button className="pl-3 py-2" /></li>;\n}',
    );
    expect(strings).toEqual([
      {
        text: 'pl-3 py-2',
        line: 2,
        openStart: false,
        openEnd: false,
        owner: {
          kind: 'jsx',
          tag: 'button',
          attribute: 'className',
          path: 'li>button',
          within: ['function Row'],
        },
      },
    ]);
  });

  it('strings inside a call in an attribute still belong to that attribute', () => {
    const { strings } = tsx(
      "const A = () => <SelectItem className={cn('py-1.5', on && 'pl-3')} />;",
    );
    expect(strings.map((s) => [s.text, s.owner])).toEqual([
      [
        'py-1.5',
        {
          kind: 'jsx',
          tag: 'SelectItem',
          attribute: 'className',
          path: 'SelectItem',
          within: ['const A'],
        },
      ],
      [
        'pl-3',
        {
          kind: 'jsx',
          tag: 'SelectItem',
          attribute: 'className',
          path: 'SelectItem',
          within: ['const A'],
        },
      ],
    ]);
  });

  it('identical sibling elements are told apart by their position among same-tag siblings', () => {
    const { strings } = tsx(
      'const A = () => <div><span className="a" /><b /><span className="pl-3" /></div>;',
    );
    expect(strings.map((s) => s.owner.kind === 'jsx' && s.owner.path)).toEqual([
      'div>span:1',
      'div>span:2',
    ]);
  });

  it('a member tag name is kept whole', () => {
    const { strings } = tsx('const A = () => <Select.Item className="pl-3" />;');
    expect(strings[0]?.owner).toMatchObject({ tag: 'Select.Item', path: 'Select.Item' });
  });

  it('a string outside JSX: owner is the chain of enclosing named declarations', () => {
    const { strings } = tsx(
      "const PILL_ROW = 'ml-2';\nfunction renderMobileRow() {\n  const inner = () => 'mr-1';\n  return inner;\n}\nclass K { method() { return 'pl-1'; } }",
    );
    expect(strings.map((s) => [s.text, s.owner])).toEqual([
      ['ml-2', { kind: 'code', within: ['const PILL_ROW'] }],
      ['mr-1', { kind: 'code', within: ['function renderMobileRow', 'const inner'] }],
      ['pl-1', { kind: 'code', within: ['class K', 'method method'] }],
    ]);
  });

  it('template parts: static text, with which ends run into an interpolation', () => {
    const { strings } = tsx('const c = `ml-${n} px-2 ${on ? "pl-2" : ""} end`;');
    expect(strings.map((s) => [s.text, s.openStart, s.openEnd])).toEqual([
      ['ml-', false, true],
      [' px-2 ', true, true],
      ['pl-2', false, false],
      ['', false, false],
      [' end', true, false],
    ]);
  });

  it('a no-substitution template is one closed string', () => {
    expect(
      tsx('const c = `text-left`;').strings.map((s) => [s.text, s.openStart, s.openEnd]),
    ).toEqual([['text-left', false, false]]);
  });

  it('import and export specifiers, object keys and comments are not strings', () => {
    const { strings } = tsx(
      "import x from './left-pane';\nexport * from './right';\n// 'ml-4'\nconst o = { 'margin-left': 1 };",
    );
    expect(strings).toEqual([]);
  });

  it('a .ts file parses as TypeScript, not TSX (a generic arrow is not JSX)', () => {
    const { strings } = parseTs('x.ts', "const f = <T,>(v: T) => v;\nconst s = <string>'pl-2';");
    expect(strings.map((s) => s.text)).toEqual(['pl-2']);
  });
});

describe('object keys', () => {
  it('reports every key with its literal value and line', () => {
    const { keys } = tsx("const o = {\n  marginLeft: 4,\n  'text-align': 'left',\n  [k]: 1,\n};");
    expect(keys.map((k) => [k.key, k.value, k.line, k.style])).toEqual([
      ['marginLeft', null, 2, false],
      ['text-align', 'left', 3, false],
    ]);
  });

  it('a style attribute object is a style', () => {
    const { keys } = tsx("const A = () => <div style={{ left: 0, textAlign: 'right' }} />;");
    expect(keys.map((k) => [k.key, k.value, k.style])).toEqual([
      ['left', null, true],
      ['textAlign', 'right', true],
    ]);
    expect(keys[0]?.owner).toMatchObject({ kind: 'jsx', tag: 'div', attribute: 'style' });
  });

  it('a const named by a style attribute is a style; another const is not', () => {
    const { keys } = tsx(
      'const s = { left: 0 };\nconst pair = { left: 1, right: 2 };\nconst A = () => <div style={s} />;',
    );
    expect(keys.map((k) => [k.key, k.style])).toEqual([
      ['left', true],
      ['left', false],
      ['right', false],
    ]);
  });

  it('a CSSProperties annotation, assertion or satisfies makes a style', () => {
    const { keys } = tsx(
      'const a: CSSProperties = { right: 0 };\nconst b = { right: 0 } as React.CSSProperties;\nconst c = { right: 0 } satisfies CSSProperties;',
    );
    expect(keys.map((k) => k.style)).toEqual([true, true, true]);
  });

  it('an object nested inside a style object is not itself the style', () => {
    const { keys } = tsx('const A = () => <div style={{ x: { left: 0 } }} />;');
    expect(keys.map((k) => [k.key, k.style])).toEqual([
      ['x', true],
      ['left', false],
    ]);
  });
});

describe('style writes', () => {
  it('assignments to a style property, by name or by bracket', () => {
    const { styleWrites } = tsx(
      "el.style.left = x;\nel.style['margin-left'] = '2px';\nel.style.insetInlineStart = x;",
    );
    expect(styleWrites.map((w) => [w.kind, w.property, w.value, w.line])).toEqual([
      ['assign', 'left', null, 1],
      ['assign', 'margin-left', '2px', 2],
      ['assign', 'insetInlineStart', null, 3],
    ]);
  });

  it('setProperty with a literal name, and cssText with a literal value', () => {
    const { styleWrites } = tsx(
      "el.style.setProperty('padding-right', x);\nel.style.cssText = 'margin-left: 2px';",
    );
    expect(styleWrites.map((w) => [w.kind, w.property, w.value])).toEqual([
      ['setProperty', 'padding-right', null],
      ['cssText', 'cssText', 'margin-left: 2px'],
    ]);
  });

  it('reading a style property is not a write', () => {
    expect(tsx('const v = el.style.left;\nconst r = rect.left;').styleWrites).toEqual([]);
  });
});

describe('a file that does not parse', () => {
  it('throws a TsParseError naming the file, line and column', () => {
    expect(() => parseTs('src/exercises/broken.tsx', 'const a = <div className="x" ;\n')).toThrow(
      TsParseError,
    );
    expect(() => parseTs('src/exercises/broken.tsx', 'const a = (;\n')).toThrow(
      /src\/exercises\/broken\.tsx:1:\d+/,
    );
  });
});
