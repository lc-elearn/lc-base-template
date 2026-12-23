/**
 * exercise-footer-focus.spec.ts — where focus goes when a footer button removes itself
 * (2026-12-23, `src/exercises/lib/useKeptFocus.ts`), on radio-quiz in a real lesson: by
 * keyboard the footer row takes it and Tab carries on from there; by mouse nothing
 * changes. `e2e/debug/exercise-footer-focus.spec.ts` drives every engine.
 */
import { expect, test, type Locator } from '@playwright/test';

import {
  EXERCISE_HEADINGS,
  exampleReady,
  exerciseFooter,
  expectFocusOnFooter,
  openExercise,
} from './support';

// The page scrolls smoothly otherwise, and a scroll position read on the way means nothing.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

let quiz: Locator;
const button = (name: string): Locator => quiz.getByRole('button', { name, exact: true });

test.beforeEach(async ({ page }) => {
  await page.goto('example.html');
  await exampleReady(page);
  quiz = await openExercise(page, EXERCISE_HEADINGS.radioQuiz);
  await quiz.getByRole('radio', { name: '¡Hola!', exact: true }).click();
  await button('Check').press('Enter');
});

test('by keyboard: the row takes focus, does not scroll, and Tab goes on to Reset', async ({
  page,
}) => {
  await button('Show answers').press('Enter');
  await expectFocusOnFooter(quiz);

  // Enter again does nothing: a held key must not reset the answers just shown.
  await page.keyboard.press('Enter');
  await expect(button('Reset')).toBeVisible();

  await page.keyboard.press('Tab');
  await expect(button('Reset')).toBeFocused();
  await expect(exerciseFooter(quiz)).not.toHaveAttribute('tabindex');

  const before = await page.evaluate(() => window.scrollY);
  await page.keyboard.press('Enter');
  await expect(button('Check')).toBeDisabled();
  await expectFocusOnFooter(quiz);
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
});

test('by mouse: neither button moves focus to the row', async () => {
  for (const name of ['Show answers', 'Reset']) {
    await button(name).click();
    await expect(button(name)).toHaveCount(0);
    await expect(exerciseFooter(quiz)).not.toBeFocused();
    await expect(exerciseFooter(quiz)).not.toHaveAttribute('tabindex');
  }
});
