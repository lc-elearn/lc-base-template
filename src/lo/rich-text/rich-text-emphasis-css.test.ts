/**
 * rich-text-emphasis-css.test.ts — E68 P1: <em> and <strong> in lesson rich text take the
 * `--emphasis` token (Cambridge purple, readable on the page in both themes). Amber is the
 * glossary word, blue the link, green and red right and wrong, so emphasis is purple.
 *
 * A term or link INSIDE an emphasised phrase keeps its own colour: each sets `color` on
 * its own element, which beats the colour it would inherit from the <em>.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';

const css = readFileSync(path.join(import.meta.dirname, 'rich-text.css'), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  '',
);

/** The declarations of the rule whose WHOLE selector text is `needle` (for `:is(a, b)`). */
function ruleWhole(needle: string): string {
  for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if ((match[1] as string).replace(/\s+/g, ' ').trim() === needle) return match[2] as string;
  }
  return '';
}

/** The declarations of the first rule whose selector text contains `needle`. */
function ruleHas(needle: string): string {
  for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if ((match[1] as string).replace(/\s+/g, ' ').includes(needle)) return match[2] as string;
  }
  return '';
}

/** The declarations of the first rule whose selector list contains `needle`. */
function ruleFor(needle: string): string {
  for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if ((match[1] as string).split(',').some((selector) => selector.trim() === needle)) {
      return match[2] as string;
    }
  }
  return '';
}

test('em and strong in rich text use the emphasis token', () => {
  // Lesson paragraphs, lists and table cells; one rule covers both tags and all scopes.
  expect(
    ruleWhole(':is(.rich-text-paragraph, .rich-text-list, .rich-text-table) :is(em, strong)'),
  ).toContain('color: var(--emphasis);');
});

test('emphasis does not reach the app chrome: every selector sits under a rich-text scope', () => {
  for (const match of css.matchAll(/([^{}]+)\{[^{}]*var\(--emphasis\)[^{}]*\}/g)) {
    expect((match[1] as string).trim()).toMatch(/^(:is\(\.rich-text-|\.hover-card )/);
  }
});

test('a hover term and a link set their own colour, so they keep it inside an emphasis', () => {
  expect(ruleFor('.hover-term')).toContain('color: var(--hover-term);');
  expect(ruleFor('.modal-link')).toContain('color: var(--primary);');
});

// A control keeps its own colour, and so does what is drawn inside it. The override must
// come AFTER the emphasis rule (same specificity, so order decides).
test('em and strong inside a control inherit the control colour', () => {
  const selector = ':is(.modal-link, .rich-text-link, .hover-term) :is(em, strong)';
  const emphasis = ':is(.rich-text-paragraph, .rich-text-list, .rich-text-table) :is(em, strong)';
  expect(ruleHas(selector)).toContain('color: inherit;');
  expect(css.indexOf(selector)).toBeGreaterThan(css.indexOf(emphasis));
});

test('a bold control name (with its glyph) stays ink, not purple', () => {
  const selector =
    ':is(.rich-text-paragraph, .rich-text-list, .rich-text-table) strong.rich-text-control';
  expect(ruleHas(selector)).toContain('color: inherit;');
});

test('emphasis inside a hover card line still applies, after the control override', () => {
  expect(ruleHas('.hover-card .hover-card-line :is(em, strong)')).toContain(
    'color: var(--emphasis);',
  );
  expect(css.indexOf('.hover-card .hover-card-line :is(em, strong)')).toBeGreaterThan(
    css.indexOf(':is(.modal-link, .rich-text-link, .hover-term) :is(em, strong)'),
  );
});

test("the card title keeps the card's foreground colour", () => {
  expect(ruleFor('.hover-card .hover-card-title')).toContain('color: var(--popover-foreground);');
});
