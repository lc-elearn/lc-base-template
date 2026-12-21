/**
 * hover-card-css.test.ts — E68 P2: the card's arrow and its one-line layout are CSS, drawn
 * from tokens.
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

// E68 P2: the card's arrow and its one-line layout are CSS, drawn from tokens.
test('the hover card has a decorative arrow that follows the nudge', () => {
  const arrow = ruleFor('.hover-card::before');
  expect(arrow).toContain("content: ''");
  expect(arrow).toContain('--hover-card-shift');
  expect(arrow).toContain('var(--popover)');
  expect(arrow).toContain('var(--border)');
});

test('the inline card wraps like a sentence, with a dash after the title that screen readers skip', () => {
  expect(ruleFor('.hover-card-inline')).toContain('display: block;');
  const dash = ruleFor('.hover-card-inline .hover-card-title::after');
  expect(dash).toContain("content: '—' / ''");
});

test('the card sits clear of the term, so the arrow tip does not cover its underline', () => {
  expect(ruleFor('.hover-card')).toContain('inset-block-start: calc(100% + 0.75rem);');
});

test('the dash keeps the card foreground colour', () => {
  expect(ruleFor('.hover-card-inline .hover-card-title::after')).toContain(
    'color: var(--popover-foreground);',
  );
});
