// @vitest-environment happy-dom
/**
 * AnnotatedReadingExercise.test.tsx — which buttons show, languages, hints and notes. Layout,
 * scrolling and focus are in e2e/debug/annotated-reading.spec.ts.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { HoverProvider } from '@/lo/rich-text/hover/hover-context';
import { ModalProvider } from '@/lo/rich-text/modal/ModalProvider';
import { parseRichText } from '@/lo/rich-text/parse-rich-text';
import { parseRichTextEntry } from '@/lo/rich-text/parse-rich-text-entry';
import AnnotatedReadingExercise from './AnnotatedReadingExercise';

const NOTE = '<a class="modal-link" href="#content" data-modal-target="n1">[1]</a>';
const WORD = '<span class="hover-term" data-hover-target="w">palabra</span>';
const plain = { text: ['Uno dos', 'Tres'], questions: [{ prompt: '¿A?', options: ['*a', 'b'] }] };
const full = {
  text: [`Uno ${WORD}${NOTE} dos`, 'Tres cuatro'],
  questionsLang: 'en',
  questions: [
    { prompt: 'A?', options: ['*a', 'b'], hint: ['palabra dos', 'Tres'] },
    { prompt: 'B?', options: ['*c', 'd'], hint: ['cuatro'] },
    { prompt: 'C?', options: ['*e', 'f'] },
  ],
  translation: { modal: 't' },
};
const modals = {
  n1: { id: 'n1', title: 'Note 1', content: [parseRichTextEntry('A note.')] },
  t: {
    id: 't',
    title: 'My translation',
    lang: 'en',
    content: ['One', 'Three'].map((e) => parseRichTextEntry(e)),
  },
};
const hovers = { w: { id: 'w', lang: 'en', content: [parseRichText('a word')] } };

let root: Root;
let host: HTMLElement;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function show(content: object): void {
  act(() =>
    root.render(
      <ModalProvider modals={modals}>
        <HoverProvider hovers={hovers}>
          <AnnotatedReadingExercise config={{ type: 'annotated-reading', content }} />
        </HoverProvider>
      </ModalProvider>,
    ),
  );
}
const named = (name: string): HTMLElement[] =>
  [...host.querySelectorAll<HTMLElement>('button')].filter((b) => b.textContent?.trim() === name);
const press = (name: string, index = 0): void => act(() => named(name)[index].click());
const marks = (): string[] => [...host.querySelectorAll('mark')].map((m) => m.textContent ?? '');

test('a plain text with questions has no view, note or hint buttons', () => {
  show(plain);
  expect(host.querySelector('[role="tablist"]')).toBeNull();
  expect(named('Show annotations')).toHaveLength(0);
  expect(named('Hint')).toHaveLength(0);
  expect(host.querySelectorAll('[role="radiogroup"]')).toHaveLength(1);
});

test('all three views are in the page, only the questions shown', () => {
  show(full);
  const tabs = [...host.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent);
  expect(tabs).toEqual(['Comprehension', 'Glossary', 'Translation']);
  const panels = [...host.querySelectorAll<HTMLElement>('[role="tabpanel"]')];
  expect(panels.map((panel) => panel.hidden)).toEqual([false, true, true]);
  expect(panels[1].textContent).toBe('palabraa word');
  expect(panels[2].textContent).toBe('My translationOneThree');
});

test('questions take the author’s language, the glossary word the course’s', () => {
  show(full);
  const langOf = (text: string) =>
    [...host.querySelectorAll('[lang]')].find((e) => e.textContent === text)?.getAttribute('lang');
  expect(langOf('A?')).toBe('en');
  expect(langOf('a word')).toBe('en');
});

test('a hint marks its lines, quotes them, and gives way to another', () => {
  show(full);
  press('Hint');
  expect(marks()).toEqual(['palabra', ' dos', 'Tres']);
  expect(named('Hint').map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
  const quote = host.querySelector('blockquote');
  expect(quote?.textContent).toContain('palabra dos');
  expect(host.querySelector('[role="radiogroup"]')?.getAttribute('aria-describedby')).toBe(
    quote?.id,
  );
  press('Hint', 1);
  expect(marks()).toEqual(['cuatro']);
  press('Hint', 1);
  expect(marks()).toEqual([]);
});

test('a hint clears on Reset and on a change of view', () => {
  show(full);
  act(() => host.querySelector<HTMLElement>('[role="radio"]')?.click());
  press('Hint');
  press('Reset');
  expect(marks()).toEqual([]);
  press('Hint');
  act(() => host.querySelectorAll<HTMLElement>('[role="tab"]')[1].click());
  expect(marks()).toEqual([]);
});

test('notes start hidden and are not in the page until shown', () => {
  show(full);
  expect(named('[1]')).toHaveLength(0);
  press('Show annotations');
  expect(named('[1]')).toHaveLength(1);
  press('Hide annotations');
  expect(named('[1]')).toHaveLength(0);
});

test('a note in the source line alone still has its button', () => {
  show({ ...plain, source: `Paris ${NOTE}` });
  press('Show annotations');
  expect(named('[1]')).toHaveLength(1);
});

test('a bad config says what is wrong', () => {
  show({ text: [] });
  expect(host.textContent).toContain('Invalid annotated-reading config');
});
