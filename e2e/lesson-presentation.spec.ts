/**
 * lesson-presentation.spec.ts — E68's presentation changes, in a real browser on the
 * example lesson: captions (an intro image's figcaption, a text block's credit line), the
 * one-line hover card with its arrow, and the information icon before a popup link.
 * Layout and paint cannot be read from markup, so they are asserted here; the rules
 * themselves are pinned in unit tests. axe runs with a card open, in light and dark.
 *
 * (The header's 768px behaviour for a menu of more than five sections is covered by unit
 * tests only: the example has five sections, and adding a sixth would change what it shows.)
 */
import { expect, test, type Page } from '@playwright/test';

import {
  animationsInside,
  animationsSettled,
  exampleReady,
  expectNoAxeViolations,
  watchForProblems,
} from './support';

async function openExample(page: Page): Promise<void> {
  await page.goto('example.html');
  await exampleReady(page);
  await animationsSettled(page);
}

/** Opens the one-line hover card ("la lésine") by clicking its term, which pins it. */
async function openGlossCard(page: Page) {
  const term = page.getByRole('button', { name: 'la lésine' });
  await term.click();
  const card = page.locator('.hover-card-inline');
  await expect(card).toBeVisible();
  return { term, card };
}

test('an intro image shows its caption in a figcaption under the picture', async ({ page }) => {
  const problems = watchForProblems(page);
  await openExample(page);
  const figure = page.locator('figure', { has: page.locator('figcaption') }).first();
  const caption = figure.locator('figcaption');
  await expect(caption).toBeVisible();
  await expect(caption).toContainText('Placeholder caption for the illustration');
  await expect(caption.locator('em')).toHaveText('an emphasised word');
  const image = await figure.locator('img').boundingBox();
  const text = await caption.boundingBox();
  expect(text?.y).toBeGreaterThanOrEqual((image?.y ?? 0) + (image?.height ?? 0) - 1);
  expect(problems).toEqual([]);
});

test('a text block caption follows its paragraphs, with emphasis and a link', async ({ page }) => {
  await openExample(page);
  const caption = page.locator('p', { hasText: 'Placeholder credit' });
  await expect(caption).toBeVisible();
  await expect(caption.locator('em')).toHaveText('A placeholder poem');
  await expect(caption.getByRole('link', { name: /A\. Translator/ })).toHaveAttribute(
    'href',
    'https://example.org/translation',
  );
  const paragraph = page.locator('p', { hasText: 'Placeholder vocabulary introduction' });
  const after = await caption.boundingBox();
  const before = await paragraph.boundingBox();
  expect(after?.y).toBeGreaterThan((before?.y ?? 0) + (before?.height ?? 0) - 1);
});

test('a one-line hover card lays its title and line on one row, under an arrow', async ({
  page,
}) => {
  await openExample(page);
  const { term, card } = await openGlossCard(page);

  const title = await card.locator('.hover-card-title').boundingBox();
  const line = await card.locator('.hover-card-line').boundingBox();
  // Same row: their vertical extents overlap, and the line is to the right of the title.
  expect(Math.abs((title?.y ?? 0) - (line?.y ?? 0))).toBeLessThan(6);
  expect(line?.x).toBeGreaterThan((title?.x ?? 0) + (title?.width ?? 0) - 1);

  // The arrow is drawn (a pseudo-element), and the card clears the term by more than the
  // arrow's tip, so the tip does not cover the term's dotted underline.
  const arrow = await card.evaluate((el) => getComputedStyle(el, '::before').content);
  expect(arrow).not.toBe('none');
  const termBox = await term.boundingBox();
  const cardBox = await card.boundingBox();
  expect((cardBox?.y ?? 0) - ((termBox?.y ?? 0) + (termBox?.height ?? 0))).toBeGreaterThanOrEqual(
    7,
  );
});

test('a popup link starts with an information icon and keeps its name', async ({ page }) => {
  await openExample(page);
  const details = page.locator('details', { hasText: 'Placeholder grammar note' }).first();
  await details.locator(':scope > summary').click();
  await expect(details).toHaveAttribute('open', '');
  await animationsInside(details);

  const link = details.locator('.modal-link', { hasText: 'open the example popup' });
  await expect(link).toBeVisible();
  // The icon is first, decorative, and not part of the accessible name.
  const first = link.locator(':scope > *').first();
  await expect(first).toHaveJSProperty('tagName', 'svg');
  await expect(first).toHaveAttribute('aria-hidden', 'true');
  await expect(details.getByRole('button', { name: 'open the example popup' })).toBeVisible();
});

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`${colorScheme} mode`, () => {
    test.use({ colorScheme });

    test('the page with a hover card open has no axe violations', async ({ page }) => {
      await openExample(page);
      if (colorScheme === 'dark') await expect(page.locator('html')).toHaveClass(/\bdark\b/);
      await openGlossCard(page);
      await expectNoAxeViolations(page);
    });
  });
}
