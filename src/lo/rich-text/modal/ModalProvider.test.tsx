// @vitest-environment happy-dom
/**
 * ModalProvider.test.tsx — the dialog's title and body language (RTL plan Task 9,
 * "Popups"). A plain-string title keeps today's markup: the `DialogTitle` carries the
 * modal's `lang`. A segmented title follows the general rule in the root context, since
 * the title sits outside the body `div`. The body `div` carries `lang` and no `dir`, so
 * spans inside it are checked against their DOM ancestry, not a provider alone.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, test } from 'vitest';
import { domDir, domLang } from '@/components/lang/dom-lang.test-helpers';
import type { Title } from '@/config/title-schema';
import { parseRichTextEntry } from '../parse-rich-text-entry';
import { useModal, type ModalContent } from './modal-context';
import { ModalProvider } from './ModalProvider';

let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
});

function Opener() {
  const { open } = useModal();
  return (
    <button type="button" onClick={() => open('m')}>
      open
    </button>
  );
}

/** Mounts the provider with one modal, opens it, and returns the dialog element. */
function openModal(modal: Omit<ModalContent, 'id'>): HTMLElement {
  const container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  act(() =>
    root?.render(
      <ModalProvider modals={{ m: { id: 'm', ...modal } }}>
        <Opener />
      </ModalProvider>,
    ),
  );
  act(() => container.querySelector('button')?.click());
  const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
  if (dialog === null) throw new Error('no dialog rendered');
  return dialog;
}

const titleOf = (dialog: HTMLElement): HTMLElement => dialog.querySelector('h2')!;

describe('ModalProvider titles and the body language', () => {
  test('a plain-string title keeps the modal lang and holds no span', () => {
    const title = titleOf(openModal({ title: 'Conjugación', lang: 'es', content: [] }));
    expect(title.getAttribute('lang')).toBe('es');
    expect(title.querySelector('span')).toBeNull();
    expect(title.textContent).toBe('Conjugación');
  });

  test('a segmented title has no lang: untagged English is bare, Spanish its span', () => {
    const segmented: Title = [{ text: 'Verbs: ' }, { text: 'ser', lang: 'es' }];
    const title = titleOf(openModal({ title: segmented, lang: 'es', content: [] }));
    expect(title.hasAttribute('lang')).toBe(false);
    expect(title.firstChild?.textContent).toBe('Verbs: ');
    expect(domLang(title)).toBe('en');
    const spanish = title.querySelector('span')!;
    expect(spanish.getAttribute('lang')).toBe('es');
    expect(spanish.hasAttribute('dir')).toBe(false);
  });

  test('in an Arabic body, an Arabic span gets dir="rtl" and an English span only lang', () => {
    const dialog = openModal({
      title: 'Letters',
      lang: 'ar',
      content: [parseRichTextEntry("<span lang='ar'>ب</span> <span lang='en'>E</span>")],
    });
    const arabic = dialog.querySelector<HTMLElement>('div[lang="ar"] span[lang="ar"]')!;
    const english = dialog.querySelector<HTMLElement>('div[lang="ar"] span[lang="en"]')!;
    expect(arabic.getAttribute('dir')).toBe('rtl');
    expect(domDir(arabic)).toBe('rtl');
    expect(english.hasAttribute('dir')).toBe(false);
    expect(domDir(english)).toBe('ltr');
  });
});
