/**
 * accordion-clip.spec.ts — `.details-inner` clips the open and close animation without being
 * a scroll container (E69): `overflow: hidden` would make it one, and nothing sticky inside
 * an exercise could then follow the window.
 */
import { expect, test } from '@playwright/test';

import { EXERCISE_HEADINGS, exampleReady, openExercise } from './support';

const STICKY_TOP = 100;

test.beforeEach(async ({ page }) => {
  await page.goto('example.html');
  await exampleReady(page);
});

test('a sticky element in an open accordion follows the window', async ({ page }) => {
  const details = await openExercise(page, EXERCISE_HEADINGS.radioQuiz);
  const top = await details.locator('.details-inner').evaluate(async (inner, stickyTop) => {
    const tall = document.createElement('div');
    tall.style.height = '3000px';
    const sticky = document.createElement('div');
    sticky.style.cssText = `position:sticky;top:${stickyTop}px;height:20px`;
    tall.append(sticky);
    inner.prepend(tall);
    const start = tall.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: start + 800, behavior: 'instant' });
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    return sticky.getBoundingClientRect().top;
  }, STICKY_TOP);
  expect(Math.round(top)).toBe(STICKY_TOP);
});

test('a half-open panel clips, and the panel closes and reopens in full', async ({ page }) => {
  const details = await openExercise(page, EXERCISE_HEADINGS.radioQuiz);
  const inner = details.locator('.details-inner');
  // The height the opening animation passes through, held still: the animation itself is too
  // short to catch reliably.
  const half = await inner.evaluate((element) => {
    const full = element.scrollHeight;
    element.style.height = `${full / 2}px`;
    element.scrollIntoView({ block: 'center', behavior: 'instant' });
    const box = element.getBoundingClientRect();
    const below = document.elementFromPoint(box.left + box.width / 2, box.bottom + 4);
    const result = {
      isShort: box.height < full,
      leaks: below !== null && element.contains(below),
    };
    element.style.height = '';
    return result;
  });
  expect(half).toEqual({ isShort: true, leaks: false });

  await expect(details).toHaveAttribute('open', '');
  await details.locator('summary').click();
  await expect(details).not.toHaveAttribute('open');
  await openExercise(page, EXERCISE_HEADINGS.radioQuiz);
  const sizes = await inner.evaluate((element) => [element.clientHeight, element.scrollHeight]);
  expect(sizes[0]).toBe(sizes[1]);
  expect(sizes[0]).toBeGreaterThan(100);
});
