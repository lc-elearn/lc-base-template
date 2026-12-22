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

test('the dash inherits the card title colour, which is the card foreground', () => {
  expect(ruleFor('.hover-card-inline .hover-card-title::after')).not.toContain('color:');
});

// E69: a card with no room below opens above, its arrow on the lower edge.
test('a card above its term swaps the offset and the arrow to its lower edge', () => {
  const above = ruleFor('.hover-card[data-above]');
  expect(above).toContain('inset-block: auto calc(100% + 0.75rem);');
  expect(ruleFor('.hover-card[data-above]::before')).toContain('inset-block: auto -0.3125rem;');
});

test('a narrow column can cap the card with --hover-card-room', () => {
  expect(ruleFor('.hover-card')).toContain('var(--hover-card-room, calc(100vw - 2rem))');
});
