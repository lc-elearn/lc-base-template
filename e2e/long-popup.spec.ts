/**
 * long-popup.spec.ts — a popup taller than the window fits it and scrolls. The popup is
 * centred, so with no maximum height its title, close button and last lines fell off the
 * screen, out of reach (found 2026-12-22 on French's "Au lecteur" translation, 1084px
 * tall in a 900px window). The example's credits popup is the long one here: the windows
 * are shorter than it, which is the same case as a longer text in a taller window.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';

import {
  animationsInside,
  animationsSettled,
  exampleReady,
  expectNoAxeViolations,
} from './support';

const SHORT_WINDOWS = [
  { width: 375, height: 420 },
  { width: 1280, height: 400 },
] as const;
const TALL_WINDOW = { width: 1280, height: 900 } as const;
const LAST_LINE = '© University of Cambridge';

/** Opens the example's credits popup with the keyboard and returns it. */
async function openCredits(page: Page): Promise<Locator> {
  await page.goto('example.html');
  await exampleReady(page);
  await animationsSettled(page);
  await page.getByRole('contentinfo').getByRole('button', { name: 'Credits' }).press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Credits' });
  await expect(dialog).toBeVisible();
  await animationsInside(dialog);
  return dialog;
}

const titleOf = (dialog: Locator) => dialog.getByRole('heading', { name: 'Credits' });
const closeOf = (dialog: Locator) => dialog.getByRole('button', { name: 'Close' });
/** The scrolling part: a named group, and a tab stop, only while the popup is too long. */
const scrollerOf = (dialog: Locator) => dialog.getByRole('group', { name: 'Credits' });

async function expectChromeInReach(dialog: Locator): Promise<void> {
  await expect(titleOf(dialog)).toBeInViewport({ ratio: 1 });
  await expect(closeOf(dialog)).toBeInViewport({ ratio: 1 });
}

for (const viewport of SHORT_WINDOWS) {
  test.describe(`a popup longer than a ${viewport.width} × ${viewport.height} window`, () => {
    test.use({ viewport });

    test('fits the window, with its title and close button in reach', async ({ page }) => {
      const dialog = await openCredits(page);
      const box = await dialog.boundingBox();
      expect(box?.y).toBeGreaterThanOrEqual(0);
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(viewport.height);
      await expectChromeInReach(dialog);
      await expect(dialog.getByText(LAST_LINE)).not.toBeInViewport();
      await expectNoAxeViolations(page);
    });

    test('scrolls from the keyboard to its last line, then closes', async ({ page }) => {
      const dialog = await openCredits(page);
      // Focus starts on the text, so the arrow, Page and End keys scroll it at once.
      await expect(scrollerOf(dialog)).toBeFocused();
      await page.keyboard.press('End');
      await expect(dialog.getByText(LAST_LINE)).toBeInViewport({ ratio: 1 });
      await expectChromeInReach(dialog);
      await closeOf(dialog).click();
      await expect(dialog).toBeHidden();
    });
  });
}

test.describe('a popup that fits', () => {
  test.use({ viewport: TALL_WINDOW });

  test('adds no tab stop and starts on its close button', async ({ page }) => {
    const dialog = await openCredits(page);
    await expect(dialog.getByText(LAST_LINE)).toBeInViewport({ ratio: 1 });
    await expect(scrollerOf(dialog)).toHaveCount(0);
    await expect(closeOf(dialog)).toBeFocused();
  });

  test('starts to scroll when the window shrinks, and stops when it grows back', async ({
    page,
  }) => {
    const dialog = await openCredits(page);
    await page.setViewportSize(SHORT_WINDOWS[1]);
    await expect(scrollerOf(dialog)).toBeVisible();
    await expectChromeInReach(dialog);
    await page.setViewportSize(TALL_WINDOW);
    await expect(scrollerOf(dialog)).toHaveCount(0);
  });
});
