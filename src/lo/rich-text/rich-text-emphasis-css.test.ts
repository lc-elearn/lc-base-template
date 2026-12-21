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
  for (const scope of ['.rich-text-paragraph', '.rich-text-list', '.rich-text-table']) {
    for (const tag of ['em', 'strong']) {
      expect(ruleFor(`${scope} ${tag}`)).toContain('color: var(--emphasis);');
    }
  }
});

test('emphasis does not reach the app chrome: every selector sits under a rich-text scope', () => {
  for (const match of css.matchAll(/([^{}]+)\{[^{}]*var\(--emphasis\)[^{}]*\}/g)) {
    for (const selector of (match[1] as string).split(',')) {
      expect(selector.trim()).toMatch(/^(\.rich-text-|\.hover-card-line)/);
    }
  }
});

test('a hover term and a link set their own colour, so they keep it inside an emphasis', () => {
  expect(ruleFor('.hover-term')).toContain('color: var(--hover-term);');
  expect(ruleFor('.modal-link')).toContain('color: var(--primary);');
});

// E68 P2: the card's arrow and its one-line layout are CSS, drawn from tokens.
test('the hover card has a decorative arrow that follows the nudge', () => {
  const arrow = ruleFor('.hover-card::before');
  expect(arrow).toContain("content: ''");
  expect(arrow).toContain('--hover-card-shift');
  expect(arrow).toContain('var(--popover)');
  expect(arrow).toContain('var(--border)');
});

test('the inline card is a row, with a dash after the title that screen readers skip', () => {
  expect(ruleFor('.hover-card-inline')).toContain('flex-flow: row wrap;');
  const dash = ruleFor('.hover-card-inline .hover-card-title::after');
  expect(dash).toContain("content: '—' / ''");
});
