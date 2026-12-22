/** ExerciseHost.static-part.test.tsx — a type may show something before its engine (E69). */
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vitest';
import { ExerciseHost } from './ExerciseHost';

vi.mock('@/exercises/static-parts', () => ({
  getStaticPart: (type: string) =>
    type === 'reading'
      ? ({ children }: { children: ReactNode }) => <section>static {children}</section>
      : undefined,
}));

test('wraps the message in the type’s static part, and leaves other types alone', () => {
  const html = (type: 'reading' | 'select') =>
    renderToStaticMarkup(<ExerciseHost type={type} config={{ content: {} }} />);
  expect(html('reading')).toMatch(/<section>static <p[^>]*>This exercise needs JavaScript/);
  expect(html('select')).not.toContain('<section>');
});
