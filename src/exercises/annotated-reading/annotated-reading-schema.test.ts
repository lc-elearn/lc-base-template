/** annotated-reading-schema.test.ts — the config of spec §3 and its refusals. */
import { describe, expect, test } from 'vitest';
import { AnnotatedReadingExerciseConfigSchema } from './annotated-reading-schema';

const question = {
  prompt: 'How do we feed our ‘aimable remorse’?',
  options: ['*Like beggars who feed their vermin', 'Like vermin that feed off religious folk'],
};
const content = {
  instructions: 'Read the poem, then answer the questions.',
  text: [
    'La sottise, l’erreur, le péché, <span class="hover-term" data-hover-target="la-lesine">la lésine</span><a class="modal-link" href="#content" data-modal-target="au-lecteur-note-1">[1]</a>,<br>Occupent nos esprits et travaillent nos corps,<br>Et nous alimentons nos aimables remords,<br>Comme les mendiants nourrissent leur vermine.',
  ],
  source: '<em>Les Fleurs du mal</em>, 1857.',
  questionsLang: 'en',
  questions: [
    {
      ...question,
      hint: [
        'Et nous alimentons nos aimables remords,<br>Comme les mendiants nourrissent leur vermine.',
      ],
    },
  ],
  translation: { modal: 'au-lecteur-translation' },
};
const parse = (changes: object) =>
  AnnotatedReadingExerciseConfigSchema.safeParse({
    type: 'annotated-reading',
    content: { ...content, ...changes },
  });
const messages = (changes: object): string =>
  parse(changes)
    .error?.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('\n') ?? '';

test('accepts the spec’s example, and the smallest exercise', () => {
  expect(messages({})).toBe('');
  const minimal = { type: 'annotated-reading', content: { text: ['Uno.'], questions: [question] } };
  expect(AnnotatedReadingExerciseConfigSchema.safeParse(minimal).success).toBe(true);
});

describe('refuses, naming the place', () => {
  test.each([
    ['no text', { text: [] }, /content\.text/],
    ['a heading in the text', { text: ['<h3>Uno</h3>'] }, /content\.text\.0/],
    [
      'audio in the text',
      { text: ['Uno <span data-audio="audio/a.mp3"></span>'] },
      /content\.text\.0/,
    ],
    ['no questions', { questions: [] }, /content\.questions/],
    ['an unknown key', { footnote: 'x' }, /footnote/],
    ['a misspelt hint', { questions: [{ ...question, hints: ['x'] }] }, /hints/],
    ['audio on a question', { questions: [{ ...question, audio: 'a.mp3' }] }, /audio/],
    ['two right answers', { questions: [{ ...question, options: ['*a', '*b'] }] }, /exactly one/],
    [
      'two answers alike',
      { questions: [{ ...question, options: ['*a', 'a'] }] },
      /question 1 offers/,
    ],
    ['an unknown language', { questionsLang: 'zz-nope' }, /content\.questionsLang/],
    ['a translation with no popup', { translation: {} }, /content\.translation\.modal/],
  ])('%s', (_name, changes, expected) => {
    expect(messages(changes)).toMatch(expected);
  });

  test('a hint that is not in the text, naming question and snippet', () => {
    const text = messages({
      questions: [question, { ...question, hint: ['nos aimables remord s'] }],
    });
    expect(text).toMatch(/content\.questions\.1\.hint\.0: question 2.*“nos aimables remord s”/);
  });

  test('a hint that is there twice, asking for more of the line', () => {
    const text = messages({ questions: [{ ...question, hint: ['nos'] }] });
    expect(text).toMatch(/question 1.*“nos”.*3 times.*quote more of the line/);
  });
});
