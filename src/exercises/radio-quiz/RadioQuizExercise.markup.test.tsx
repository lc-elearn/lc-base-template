/**
 * RadioQuizExercise.markup.test.tsx — the engine's exact markup, recorded before its question
 * list moved to lib/ChoiceQuestions (E69). The maintainer's rule: nothing about the questions
 * changes. Updated 2026-12-23 for the footer row's name and focus outline, and `text-start` on
 * each pill (a wrapped answer starts at the start edge). Generated ids are masked; unshuffled, since the shuffle is seeded from an id.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import RadioQuizExercise from './RadioQuizExercise';
import { radioQuizFixtures } from './radio-quiz.fixture';

const maskIds = (html: string): string => html.replace(/_[rR]_[0-9a-zA-Z]*_/g, 'ID');

test('the unshuffled fixture renders exactly as recorded', async () => {
  const config = { ...(radioQuizFixtures[0].config as object), options: { shuffle: false } };
  const html = maskIds(renderToStaticMarkup(<RadioQuizExercise config={config} />));
  await expect(html).toMatchFileSnapshot('./radio-quiz-markup.html');
});
