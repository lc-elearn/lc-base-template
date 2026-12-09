/**
 * select-dropdown.spec.ts — the select engine's box (2026-12-09). In the Russian
 * course's set-expression lessons the closed box was a fixed width, too narrow for its
 * longest option ("как король с королевой" barely fitted, and was cut off in the open
 * list), and an unanswered box showed no placeholder. The box now reserves the width of
 * its longest option, and shows "Select answer" until one is chosen
 * (src/exercises/select/SelectExercise.tsx). Layout, so measured here.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';

import { card, openShowcase } from './debug-support';

const LONGEST = 'como el perro y el gato';
const WIDTHS = [1280, 320];

/** Elements whose text is cut off: wider content than box, or past the box's right edge. */
async function clipped(root: Locator, selector: string): Promise<string[]> {
  return root.evaluate((node, sel) => {
    const problems: string[] = [];
    node.querySelectorAll<HTMLElement>(sel).forEach((el) => {
      if (el.scrollWidth > el.clientWidth + 0.5) {
        problems.push(`"${el.textContent}" ${el.scrollWidth}px in ${el.clientWidth}px`);
      }
    });
    return problems;
  }, selector);
}

async function horizontalScroll(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

for (const width of WIDTHS) {
  test.describe(`select box at ${width}px`, () => {
    let exercise: Locator;
    let trigger: Locator;

    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openShowcase(page);
      exercise = card(page, 'select-long');
      await exercise.scrollIntoViewIfNeeded();
      trigger = exercise.getByRole('combobox');
    });

    test('an empty box shows a muted placeholder that is not an option', async ({ page }) => {
      const placeholder = trigger.locator('[data-select-placeholder]');
      await expect(placeholder).toHaveText('Select answer');
      await expect(placeholder).toBeVisible();
      await trigger.click();
      const listbox = page.getByRole('listbox');
      await expect(listbox).toBeVisible();
      await expect(listbox.getByRole('option', { name: 'Select answer' })).toHaveCount(0);
      await expect(listbox.getByRole('option')).toHaveCount(3);
    });

    test('the longest option is not clipped, closed or open', async ({ page }) => {
      const before = await trigger.boundingBox();
      await trigger.click();
      const listbox = page.getByRole('listbox');
      await expect(listbox).toBeVisible();
      expect(await clipped(listbox, '[role="option"], [role="option"] > *')).toEqual([]);
      await listbox.getByRole('option', { name: LONGEST, exact: true }).click();
      await expect(listbox).toHaveCount(0);

      const value = trigger.locator('[data-slot="select-value"]');
      await expect(value).toHaveText(LONGEST);
      expect(
        await clipped(trigger, '[data-slot="select-value"], [data-slot="select-value"] *'),
      ).toEqual([]);
      expect(await clipped(exercise, '[role="combobox"]')).toEqual([]);
      // The box was already that wide before the answer: choosing does not move the text.
      const after = await trigger.boundingBox();
      expect(Math.abs((after?.width ?? 0) - (before?.width ?? 0))).toBeLessThan(1);
      expect(await horizontalScroll(page), 'horizontal page scroll').toBeLessThanOrEqual(0);
    });
  });
}
