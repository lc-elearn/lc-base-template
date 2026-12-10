/**
 * lang-span.spec.ts — RTL PR 2's language markup in real browsers (debug build only):
 * the rich-text language span on the exercise showcase. Attributes and hydration only;
 * no layout is asserted here (fonts are PR 8).
 */
import { expect, test } from '@playwright/test';
import { expectNoAxeViolations, watchForProblems } from '../support';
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
