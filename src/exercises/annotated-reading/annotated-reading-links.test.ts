/** annotated-reading-links.test.ts — what an exercise's text points at must exist (spec §7). */
import { expect, test } from 'vitest';
import { parseRichTextEntry } from '@/lo/rich-text/parse-rich-text-entry';
import { annotatedReadingLinkProblem } from './annotated-reading-links';

const modal = (id: string, ...content: string[]) => ({
  id,
  title: id,
  content: content.map((entry) => parseRichTextEntry(entry)),
});
const popups = {
  modals: { n1: modal('n1', 'Note.'), t: modal('t', 'One.', 'Two.') },
  hovers: {
    w: { id: 'w', content: [[{ kind: 'text' as const, value: 'word' }]] },
    p: { id: 'p', path: 'a/b.json', content: [] },
  },
};
const link = (id: string) =>
  `<a class="modal-link" href="#content" data-modal-target="${id}">[1]</a>`;
const hover = (id: string) => `<span class="hover-term" data-hover-target="${id}">palabra</span>`;
const problem = (changes: object) =>
  annotatedReadingLinkProblem(
    {
      type: 'annotated-reading',
      content: {
        text: [`Uno ${link('n1')} ${hover('w')}`, 'Dos'],
        questions: [{ prompt: '¿?', options: ['*a', 'b'] }],
        translation: { modal: 't' },
        ...changes,
      },
    },
    popups,
  );

test('accepts declared links, and a translation with one entry per stanza', () => {
  expect(problem({})).toBeUndefined();
});

test('accepts one entry more, for a credit line', () => {
  expect(problem({ text: ['Uno'] })).toBeUndefined();
});

test.each([
  ['an undeclared popup in the text', { text: [link('x'), 'Dos'] }, /popup "x"/],
  ['an undeclared popup in the source', { source: link('x') }, /popup "x"/],
  ['an undeclared hover card', { text: [hover('x'), 'Dos'] }, /hover card "x"/],
  ['a hover card with only a path', { text: [hover('p'), 'Dos'] }, /"p".*no definition/],
  ['an undeclared translation', { translation: { modal: 'x' } }, /translation.*"x"/],
  ['too few entries', { text: ['1', '2', '3'] }, /2 entries.*3 or 4/],
])('refuses %s', (_name, changes, expected) => {
  expect(problem(changes)).toMatch(expected);
});

test('refuses too many entries, and anything but paragraphs', () => {
  const withT = (...content: string[]) =>
    annotatedReadingLinkProblem(
      {
        type: 'annotated-reading',
        content: {
          text: ['Uno'],
          questions: [{ prompt: '¿?', options: ['*a', 'b'] }],
          translation: { modal: 't' },
        },
      },
      { ...popups, modals: { t: modal('t', ...content) } },
    );
  expect(withT('1', '2', '3')).toMatch(/3 entries.*1 or 2/);
  expect(withT('<ul><li>1</li></ul>')).toMatch(/only paragraphs/);
});
