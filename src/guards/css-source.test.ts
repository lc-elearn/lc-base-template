/**
 * css-source.test.ts — the CSS reader's selector context (RTL PR 4, guard j, R2).
 *
 * Guards f and g read declarations by property and at-rule NAME only. Guard j also needs
 * WHERE a declaration sits — the selector that styles it and the exact conditions around
 * it — so that an allowlisted `right: 0` in one rule cannot answer for a `right: 0` in
 * another, or under another `@media` condition. The reader gains three additive fields:
 * `selectors` and `context` on each declaration, and `statements` (at-rule statements
 * such as `@apply`) on the tree. Nothing it reported before changes; the first block of
 * tests pins that.
 */
import { describe, expect, it } from 'vitest';
import { parseCss } from './css-source';

describe('what the reader reported before is unchanged', () => {
  it('declarations keep property, value, line and at-rule names', () => {
    const tree = parseCss('@layer a {\n  @media (width >= 40rem) {\n    .x { left: 0; }\n  }\n}');
    expect(tree.declarations).toHaveLength(1);
    const [decl] = tree.declarations;
    expect(decl).toMatchObject({
      property: 'left',
      value: '0',
      line: 3,
      atRules: ['layer', 'media'],
    });
  });

  it('blocks keep prelude, line, at-rule and enclosing at-rules', () => {
    const tree = parseCss('@layer a {\n  .x { left: 0; }\n}');
    expect(tree.blocks).toEqual([
      { prelude: '@layer a', line: 1, atRule: 'layer', atRules: [] },
      { prelude: '.x', line: 2, atRule: '', atRules: ['layer'] },
    ]);
  });

  it('an @apply with a variant is still read as a declaration, as guards f and g always saw it', () => {
    // `@apply hover:text-right` contains a colon, so the walk has always split it into a
    // bogus `@apply hover` property. Guards f and g never matched it; it is kept as it was,
    // and guard j reads `statements` instead and skips properties starting with `@`.
    const tree = parseCss('.x { @apply hover:text-right; }');
    expect(tree.declarations.map((d) => d.property)).toEqual(['@apply hover']);
  });
});

describe('selectors and context', () => {
  it('a flat rule: one selector, context is the rule', () => {
    const [decl] = parseCss('.flip-cue { right: 0; }').declarations;
    expect(decl?.selectors).toEqual(['.flip-cue']);
    expect(decl?.context).toEqual(['.flip-cue']);
  });

  it('a nested & rule gives the chain, outermost first', () => {
    const [decl] = parseCss('.card-wrap {\n  &::before { left: 0; }\n}').declarations;
    expect(decl?.selectors).toEqual(['.card-wrap', '&::before']);
  });

  it('at-rules are in context with their conditions, and not in selectors', () => {
    const [decl] = parseCss(
      '@layer components {\n  @media (width >= 40rem) {\n    .x { left: 0; }\n  }\n}',
    ).declarations;
    expect(decl?.selectors).toEqual(['.x']);
    expect(decl?.context).toEqual(['@layer components', '@media (width >= 40rem)', '.x']);
  });

  it('a rule nesting a condition keeps the order: selector, then at-rule', () => {
    const [decl] = parseCss('.x {\n  @media (width >= 40rem) { left: 0; }\n}').declarations;
    expect(decl?.context).toEqual(['.x', '@media (width >= 40rem)']);
    expect(decl?.selectors).toEqual(['.x']);
  });

  it('distinct conditions give distinct contexts', () => {
    const tree = parseCss(
      '@media (width >= 40rem) { .x { left: 0; } }\n@media (width < 40rem) { .x { left: 0; } }',
    );
    const [wide, narrow] = tree.declarations;
    expect(wide?.selectors).toEqual(narrow?.selectors);
    expect(wide?.context).not.toEqual(narrow?.context);
  });

  it('@container, @supports and @scope are recorded like @media', () => {
    const tree = parseCss(
      '@container card (width > 30rem) { .a { left: 0; } }\n@supports (display: grid) { .b { left: 0; } }\n@scope (.c) { .d { left: 0; } }',
    );
    expect(tree.declarations.map((d) => d.context)).toEqual([
      ['@container card (width > 30rem)', '.a'],
      ['@supports (display: grid)', '.b'],
      ['@scope (.c)', '.d'],
    ]);
  });

  it('@keyframes steps are context, not selectors', () => {
    const [decl] = parseCss('@keyframes slide {\n  0% { left: 0; }\n}').declarations;
    expect(decl?.context).toEqual(['@keyframes slide', '0%']);
    expect(decl?.selectors).toEqual([]);
    expect(decl?.atRules).toEqual(['keyframes']);
  });

  it('two declarations on one line are two declarations, same line, same context', () => {
    const tree = parseCss('.x { left: 0; right: 1px; }');
    expect(tree.declarations.map((d) => [d.property, d.line, d.context])).toEqual([
      ['left', 1, ['.x']],
      ['right', 1, ['.x']],
    ]);
  });

  it('one declaration in a selector list keeps the list as one selector', () => {
    const [decl] = parseCss('.a,\n.b { left: 0; }').declarations;
    expect(decl?.selectors).toEqual(['.a, .b']);
  });

  it('the same declaration in two rules with one selector has the same context twice', () => {
    const tree = parseCss('.x { left: 0; }\n.x { left: 0; }');
    expect(tree.declarations.map((d) => d.context)).toEqual([['.x'], ['.x']]);
    expect(tree.declarations.map((d) => d.line)).toEqual([1, 2]);
  });

  it('a declaration after a closed nested rule is back in the outer rule', () => {
    const tree = parseCss('.x {\n  .y { left: 0; }\n  right: 0;\n}');
    expect(tree.declarations.map((d) => [d.property, d.selectors])).toEqual([
      ['left', ['.x', '.y']],
      ['right', ['.x']],
    ]);
  });

  it('comments never become context', () => {
    const [decl] = parseCss('/* .fake { */ .x { /* } */ left: 0; }').declarations;
    expect(decl?.context).toEqual(['.x']);
  });
});

describe('statements (at-rules with no block, inside a rule)', () => {
  it('records @apply with its parameters, line and context', () => {
    const tree = parseCss('@layer components {\n  .x {\n    @apply ml-4 hover:text-right;\n  }\n}');
    expect(tree.statements).toEqual([
      {
        name: 'apply',
        params: 'ml-4 hover:text-right',
        line: 3,
        context: ['@layer components', '.x'],
        selectors: ['.x'],
      },
    ]);
  });

  it('the last @apply without a semicolon is still read', () => {
    expect(parseCss('.x { @apply pl-2 }').statements.map((s) => s.params)).toEqual(['pl-2']);
  });

  it('file-level statements are not recorded (they are not inside a rule)', () => {
    expect(parseCss("@import 'x.css';\n@layer a, b;").statements).toEqual([]);
  });
});
