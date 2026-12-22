/** annotated-reading-css.test.ts — the layout rules the browser specs rely on (E69). */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';

const css = readFileSync(path.join(import.meta.dirname, 'annotated-reading.css'), 'utf8');

test('switches on the exercise’s own width, not the window’s', () => {
  expect(css).toMatch(/container: annotated-reading \/ inline-size;/);
  expect(css).toMatch(/@container annotated-reading \(width >= 48rem\)/);
});

test('a hidden panel stays hidden, whatever its layout', () => {
  expect(css).toContain('.annotated-reading-translation:not([hidden])');
});

test('the highlight is drawn from tokens', () => {
  expect(css).toMatch(/\.hint-mark\s*\{[^}]*var\(--hint-mark\)[^}]*var\(--hint-mark-line\)/);
});
