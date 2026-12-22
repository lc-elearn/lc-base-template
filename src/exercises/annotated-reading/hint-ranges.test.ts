/** hint-ranges.test.ts — a hint is a quotation, matched as the learner reads it (spec §4). */
import { describe, expect, test } from 'vitest';
import { parseRichText } from '@/lo/rich-text/parse-rich-text';
import { matchSnippet } from './hint-ranges';
import { readText } from './annotated-text';

const NOTE = '<a class="modal-link" href="#content" data-modal-target="n1">[1]</a>';
const WORD = '<span class="hover-term" data-hover-target="w">la lésine</span>';
const TEXT = [
  `La sottise, l’erreur, le péché, ${WORD}${NOTE},<br>Occupent nos <em>esprits</em> et nos corps,`,
  'Et le riche métal de notre volonté<br>Est tout vaporisé. Et le riche !',
].map((entry) => parseRichText(entry));

const match = (snippet: string) => matchSnippet(TEXT, parseRichText(snippet));
/** The words a match covers, read back out of the text. */
const quoted = (snippet: string): string | undefined => {
  const found = match(snippet);
  if (found.kind !== 'match') return undefined;
  const { entry, start, end } = found.range;
  return readText(TEXT[entry]).slice(start, end);
};

describe('matchSnippet', () => {
  test.each([
    ['part of a line', 'l’erreur, le péché', 'l’erreur, le péché'],
    ['a whole line', 'Et le riche métal de notre volonté', 'Et le riche métal de notre volonté'],
    ['across a line break', 'notre volonté<br>Est tout', 'notre volonté\nEst tout'],
    [
      'across a hover word and a note',
      'péché, la lésine,<br>Occupent',
      'péché, la lésine,\nOccupent',
    ],
    ['across emphasis', 'nos esprits et', 'nos esprits et'],
    ['runs of spaces as one', 'le   riche  métal', 'le riche métal'],
  ])('finds %s', (_name, snippet, expected) => {
    expect(quoted(snippet)).toBe(expected);
  });

  test.each([
    ['another accent', 'le peché'],
    ['another capital', 'la sottise'],
    ['other punctuation', "l'erreur"],
    ['words from two entries', 'nos corps, Et le riche métal'],
    ['nothing at all', ' '],
  ])('refuses %s', (_name, snippet) => {
    expect(match(snippet)).toEqual({ kind: 'none' });
  });

  test('counts a repeat over the whole text', () => {
    expect(match('Et le riche')).toEqual({ kind: 'many', count: 2 });
  });

  test('a no-break space in the text matches an ordinary one', () => {
    const text = [parseRichText('Quoi\u00a0! dit-il')];
    expect(matchSnippet(text, parseRichText('Quoi ! dit')).kind).toBe('match');
  });
});
