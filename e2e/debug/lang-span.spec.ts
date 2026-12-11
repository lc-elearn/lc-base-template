/**
 * lang-span.spec.ts — RTL PR 2's language markup in real browsers (debug build only):
 * the rich-text language span on the exercise showcase, and an exercise set whose heading
 * and tab labels mix English and Arabic. Attributes, names and hydration, plus issue 193's
 * check that selecting a tab moves none: the plain-text `data-label` must reserve the same
 * bold width as the label with its span. No font is chosen by `:lang()` yet (fonts are
 * PR 8, which re-runs this).
 */
import { expect, test } from '@playwright/test';
import { animationsSettled, expectNoAxeViolations, watchForProblems } from '../support';
import { openShowcase } from './debug-support';

test.describe('language spans on the exercise showcase (debug build only)', () => {
  test('the span carries lang and dir, nests, and hydrates cleanly', async ({ page }) => {
    const problems = watchForProblems(page);
    await openShowcase(page);
    const outer = page.locator('#rich-text span[lang="ar"]', { hasText: 'مرحبا بكم' });
    await expect(outer).toHaveAttribute('dir', 'rtl');
    await expect(outer.locator('span[lang="en"]')).toHaveAttribute('dir', 'ltr');
    await expectNoAxeViolations(page, '#rich-text');
    expect(problems).toEqual([]);
  });
});

const SET = '#exercise-set-mixed-lang';
const HEADING = 'exercise-set-mixed-lang-heading';
const NAME = 'Exercise set — مجموعة تمارين';

test.describe('a mixed-language exercise set tab row (debug build only)', () => {
  test('wide: named by the heading, spans in tabs, no shift when selected', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const problems = watchForProblems(page);
    await openShowcase(page);
    const set = page.locator(SET);
    await set.scrollIntoViewIfNeeded();
    const tablist = set.getByRole('tablist');
    await expect(tablist).toHaveAttribute('aria-labelledby', HEADING);
    await expect(tablist).toHaveAccessibleName(NAME);
    const tabs = tablist.getByRole('tab');
    await expect(tabs.first().locator('span[lang="ar"]')).toHaveAttribute('dir', 'rtl');
    await expect(tabs.first().locator('[data-label]')).toHaveAttribute(
      'data-label',
      'Part 1 الجزء',
    );

    // Issue 193's measurement (e2e/tab-set.spec.ts): boxes relative to the row, to the pixel.
    const boxesOf = () =>
      tabs.evaluateAll((all) =>
        all.map((tab) => {
          const row = tab.closest('[role="tablist"]')?.getBoundingClientRect();
          const { x, y, width, height } = tab.getBoundingClientRect();
          return { x: x - (row?.x ?? 0), y: y - (row?.y ?? 0), width, height };
        }),
      );
    // WHY THIS WAIT (Firefox only; observed 2026-12-11, review packet 2). With no click,
    // the idle tab measures 53px and the selected one 52px for a while after the page is
    // ready, then both settle at 52px: after about 7.8s when the test runs alone, sooner
    // inside the full suite. No animation is running by then and no web font is loading
    // (every `document.fonts` face stays `unloaded`); Chromium never shows it. The cause
    // is unproven. Because it happens without a click, it is not selection shift, so the
    // row is measured only once its boxes have been identical for STABLE_READS reads in a
    // row, a quarter second apart, with both tabs (the same label shape, "Part N الجزء")
    // one height. The movement check below keeps the same tolerance as
    // e2e/tab-set.spec.ts.
    const STABLE_READS = 4;
    let previous = '';
    let stableReads = 0;
    await expect
      .poll(
        async () => {
          const boxes = await boxesOf();
          const current = JSON.stringify(boxes);
          stableReads = current === previous ? stableReads + 1 : 1;
          previous = current;
          const oneHeight = new Set(boxes.map((box) => box.height)).size === 1;
          return oneHeight && stableReads >= STABLE_READS;
        },
        { intervals: [250], timeout: 20_000 },
      )
      .toBe(true);
    await animationsSettled(page);
    const before = await boxesOf();
    for (const tab of await tabs.all()) {
      await tab.click();
      await expect(tab).toHaveAttribute('aria-selected', 'true');
      await animationsSettled(page);
      const after = await boxesOf();
      after.forEach((box, index) => {
        for (const side of ['x', 'y', 'width', 'height'] as const) {
          expect(box[side], `tab ${index + 1} ${side}`).toBeCloseTo(before[index]?.[side] ?? 0, 0);
        }
      });
    }
    await expectNoAxeViolations(page, SET);
    expect(problems).toEqual([]);
  });

  test('narrow: named by the heading; choosing part 2 updates value, spans and panel', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await openShowcase(page);
    // The set's own trigger, not its exercises' answer dropdowns.
    const trigger = page.locator(SET).getByRole('combobox', { name: NAME });
    await trigger.scrollIntoViewIfNeeded();
    await expect(trigger).toHaveAttribute('aria-labelledby', HEADING);
    await expect(trigger).toHaveAccessibleName(NAME);
    await expect(trigger.locator('span[lang="ar"]')).toHaveAttribute('dir', 'rtl');
    const panels = page.locator(SET).locator('[role="tabpanel"]');
    await expect(panels.nth(0)).toBeVisible();
    await expect(panels.nth(1)).toBeHidden();

    // Choose the second part: the value, its language markup and the panel all follow.
    await trigger.click();
    const options = page.getByRole('option');
    await expect(options.first().locator('span[lang="ar"]')).toBeVisible();
    await options.nth(1).click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    const value = trigger.locator('[data-slot="select-value"]');
    await expect(value).toHaveText('Part 2 الجزء');
    // One inline run inside the flex value box (Codex review, finding 2).
    await expect(value.locator(':scope > span > span[lang="ar"]')).toHaveAttribute('dir', 'rtl');
    await expect(panels.nth(1)).toBeVisible();
    await expect(panels.nth(0)).toBeHidden();
    await expectNoAxeViolations(page, SET);
  });
});

// Codex review, finding 3: the "Jump to card" menu renders the set's title with its
// language markup, checked in the opened menu.
test('the jump menu shows the mixed-language set title with its span', async ({ page }) => {
  await openShowcase(page);
  await page.getByRole('button', { name: 'Jump to card' }).click();
  const item = page.getByRole('menuitem', { name: NAME });
  await expect(item).toBeVisible();
  await expect(item).toHaveAttribute('href', SET);
  const arabic = item.locator('span[lang="ar"]');
  await expect(arabic).toHaveAttribute('dir', 'rtl');
  await expect(arabic).toHaveText('مجموعة تمارين');
  await expect(item).toHaveText(NAME);
});
