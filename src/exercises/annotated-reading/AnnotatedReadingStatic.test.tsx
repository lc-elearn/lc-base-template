/** AnnotatedReadingStatic.test.tsx — the text is on the page before any JavaScript (spec §6). */
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { TARGET_LANG } from '@/lib/lang';
import { ModalProvider } from '@/lo/rich-text/modal/ModalProvider';
import { AnnotatedReadingStatic } from './AnnotatedReadingStatic';

const NOTE = '<a class="modal-link" href="#content" data-modal-target="n1">[1]</a>';
const render = (config: unknown, children: ReactNode = <p>message</p>) =>
  renderToStaticMarkup(
    <ModalProvider modals={{}}>
      <AnnotatedReadingStatic config={config}>{children}</AnnotatedReadingStatic>
    </ModalProvider>,
  );

test('holds the whole text, its source and the message, and no notes', () => {
  const html = render({
    content: { text: [`Uno${NOTE}<br>dos`, 'Tres'], source: '<em>Libro</em>' },
  });
  expect(html).toContain('Uno<br/>dos');
  expect(html).toContain('Tres');
  expect(html).toContain('<em>Libro</em>');
  expect(html).toContain('<p>message</p>');
  expect(html).not.toContain('[1]');
  expect(html.match(new RegExp(`lang="${TARGET_LANG}"`, 'g'))).toHaveLength(2);
});

test.each([
  [{}],
  [{ content: {} }],
  [{ content: { text: 'x' } }],
  [{ content: { text: ['<b>'] } }],
])('shows only the message when the text cannot be read: %j', (config) => {
  expect(render(config)).toBe('<p>message</p>');
});
