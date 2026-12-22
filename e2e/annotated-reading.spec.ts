/**
 * annotated-reading.spec.ts — the type in a real lesson (E69): the text is in the static page, and
 * sticks inside an accordion. The rest is in e2e/debug/annotated-reading.spec.ts.
 */
import { expect, test } from '@playwright/test';

import {
  EXERCISE_HEADINGS,
  exampleReady,
  expectNoAxeViolations,
  openExercise,
  watchForProblems,
} from './support';

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the whole text is on the page, with the message beside it', async ({ page }) => {
    await page.goto('example.html');
    const details = page.locator('details', {
      has: page.locator(EXERCISE_HEADINGS.annotatedReading),
    });
    await details.locator('summary').click();
    await expect(details.getByText('en mi pupila tu pupila azul')).toBeVisible();
    await expect(details.getByText('Poesía… eres tú')).toBeVisible();
    await expect(details.getByText('This exercise needs JavaScript to run.')).toBeVisible();
    await expect(details.getByText('[1]')).toHaveCount(0);
  });
});

test('hydrates cleanly and sticks inside the accordion', async ({ page }) => {
  const problems = watchForProblems(page);
  await page.setViewportSize({ width: 1280, height: 420 });
  await page.goto('example.html');
  await exampleReady(page);
  const exercise = await openExercise(page, EXERCISE_HEADINGS.annotatedReading);
  await exercise.getByRole('button', { name: 'Hint' }).first().click();
  await exercise.getByRole('radiogroup').last().scrollIntoViewIfNeeded();
  const text = await exercise.locator('.annotated-reading-text').boundingBox();
  const header = await page.locator('.site-header').boundingBox();
  if (text === null || header === null) throw new Error('the text or the header has no box');
  expect(text.y).toBeGreaterThanOrEqual(header.y + header.height);
  await expectNoAxeViolations(page);
  expect(problems).toEqual([]);
});
