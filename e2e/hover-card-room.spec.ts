/**
 * hover-card-room.spec.ts — a hover card inside a scrolling column is never cut off (E69):
 * the paragraph that holds the example lesson's "la lésine" is made a small scroller, and the
 * card must lie inside it when the word is on its last visible line or at its end edge.
 */
import { expect, test } from '@playwright/test';

import { exampleReady } from './support';

for (const [where, padding] of [
  ['on the last visible line', '12rem 0 0 0'],
  ['at the end of a line', '0 0 8rem 13rem'],
] as const) {
  test(`the card of a word ${where} is fully visible`, async ({ page }) => {
    await page.goto('example.html');
    await exampleReady(page);
    const term = page.getByRole('button', { name: 'la lésine' });
    await term.evaluate((element, inner) => {
      const wrap = element.parentElement as HTMLElement;
      const box = document.createElement('div');
      box.style.cssText = 'width:22rem;height:14rem;overflow-y:auto;box-sizing:border-box';
      box.style.padding = inner;
      box.dataset.testid = 'scroller';
      wrap.replaceWith(box);
      box.append(wrap);
      box.scrollIntoView({ block: 'center', behavior: 'instant' });
    }, padding);
    await term.click();
    const cardBox = await page.locator('.hover-card').boundingBox();
    const scroller = await page.getByTestId('scroller').boundingBox();
    if (cardBox === null || scroller === null) throw new Error('the card or its box is missing');
    expect(cardBox.x).toBeGreaterThanOrEqual(scroller.x);
    expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(scroller.x + scroller.width);
    expect(cardBox.y).toBeGreaterThanOrEqual(scroller.y);
    expect(cardBox.y + cardBox.height).toBeLessThanOrEqual(scroller.y + scroller.height);
  });
}
