/**
 * long-popup-hover.spec.ts — a hover card inside a popup that scrolls. A scrolling box
 * clips what leaves it sideways, so the card keeps to the popup's width there; in a popup
 * that fits, it may still reach past the edge. The showcase's rich-text popup is the one
 * page with a hover term in a popup, so this needs a `DEBUG=1` build.
 */
import { expect, test } from '@playwright/test';

import { animationsInside } from '../support';
import { openShowcase } from './debug-support';

for (const viewport of [
  { width: 375, height: 420 },
  { width: 1280, height: 400 },
]) {
  test(`a hover card stays inside a scrolling popup at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openShowcase(page);
    await page.getByRole('button', { name: 'Open the same content as a popup' }).click();
    const dialog = page.getByRole('dialog', { name: 'Rich text in a popup' });
    await animationsInside(dialog);
    const scroller = dialog.getByRole('group', { name: 'Rich text in a popup' });
    await expect(scroller).toBeVisible();

    await dialog.getByRole('button', { name: 'hover term' }).click();
    const card = dialog.locator('.hover-card');
    await expect(card).toBeVisible();

    const cardBox = await card.boundingBox();
    const scrollerBox = await scroller.boundingBox();
    expect(cardBox?.x).toBeGreaterThanOrEqual(scrollerBox?.x ?? Infinity);
    expect((cardBox?.x ?? 0) + (cardBox?.width ?? Infinity)).toBeLessThanOrEqual(
      (scrollerBox?.x ?? 0) + (scrollerBox?.width ?? 0),
    );
    const sideways = await scroller.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(sideways).toBe(0);
  });
}
