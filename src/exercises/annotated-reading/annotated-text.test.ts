/** annotated-text.test.ts — notes, glossary words and highlights over parsed text (E69). */
import { expect, test } from 'vitest';
import { parseRichText } from '@/lo/rich-text/parse-rich-text';
import { collectGlossary, hasNotes, presentEntry, readText } from './annotated-text';

const link = (label: string) =>
  `<a class="modal-link" href="#content" data-modal-target="n1">${label}</a>`;
const word = (id: string, label: string) =>
  `<span class="hover-term" data-hover-target="${id}">${label}</span>`;

test('only a popup link that is a number in brackets is a note', () => {
  expect(hasNotes([parseRichText(`a ${link('[12]')}`)])).toBe(true);
  expect(hasNotes([parseRichText(`a ${link('see [12]')}`)])).toBe(false);
  // A note may stand in the source line alone.
  expect(hasNotes([parseRichText('a')], parseRichText(`Paris ${link('[1]')}`))).toBe(true);
});

test('reads text without notes, a break as a new line', () => {
  expect(readText(parseRichText(`uno${link('[1]')}<br><em>dos</em>`))).toBe('uno\ndos');
});

test('hides a note without moving the nodes after it', () => {
  const nodes = parseRichText(`uno${link('[1]')} dos`);
  const hidden = presentEntry(nodes, [], false);
  expect(hidden).toHaveLength(nodes.length);
  expect(JSON.stringify(hidden)).not.toContain('modalLink');
  expect(presentEntry(nodes, [], true)).toEqual(nodes);
});

test('marks a range across a hover word, splitting it by node', () => {
  const nodes = parseRichText(`uno ${word('w', 'dos')} tres`);
  const marked = presentEntry(nodes, [{ entry: 0, start: 2, end: 9 }], false);
  expect(marked).toMatchObject([
    { kind: 'text', marked: [[2, 4]] },
    { kind: 'hoverTerm', children: [{ marked: [[0, 3]] }] },
    { kind: 'text', marked: [[0, 2]] },
  ]);
});

test('joins ranges that overlap, so no word is marked twice', () => {
  const ranges = [
    { entry: 0, start: 4, end: 8 },
    { entry: 0, start: 0, end: 5 },
  ];
  expect(presentEntry(parseRichText('uno dos tres'), ranges, false)).toMatchObject([
    { marked: [[0, 8]] },
  ]);
});

test('lists each hover word once, in order of first use', () => {
  const text = [
    parseRichText(`${word('b', 'be')} ${word('a', 'a')}`),
    parseRichText(word('b', 'B')),
  ];
  expect(collectGlossary(text)).toEqual([
    { target: 'b', word: 'be' },
    { target: 'a', word: 'a' },
  ]);
});
