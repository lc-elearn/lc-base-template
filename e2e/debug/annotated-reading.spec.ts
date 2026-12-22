/**
 * annotated-reading.spec.ts — what only a real browser can show about `annotated-reading` (E69,
 * spec §9): layout at each width, the sticky and scrolling text, hints, hover cards at the
 * edges, stanzas level with their translation, and axe in every view.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';

import { expectNoAxeViolations, watchForProblems } from '../support';
import { card, openShowcase } from './debug-support';

const WIDE = { width: 1280, height: 900 };
/** Too short for the poem, so its column scrolls. */
const SHORT = { width: 1280, height: 480 };
const PHONE = { width: 375, height: 800 };

const column = (exercise: Locator): Locator => exercise.locator('.annotated-reading-text');
const hints = (exercise: Locator): Locator => exercise.getByRole('button', { name: 'Hint' });
const boxOf = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (box === null) throw new Error('no box');
  return box;
};

async function open(page: Page, viewport: { width: number; height: number }): Promise<Locator> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize(viewport);
  await openShowcase(page);
  const exercise = card(page, 'annotated-reading');
  await exercise.scrollIntoViewIfNeeded();
  return exercise;
}

test('answers survive a change of view, and Check, Show answers and Reset work', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  const exercise = await open(page, WIDE);
  await exercise.getByRole('radio', { name: 'Beber agua' }).click();
  await exercise.getByRole('tab', { name: 'Glossary' }).click();
  await expect(exercise.getByRole('radio', { name: 'Beber agua' })).toBeHidden();
  await exercise.getByRole('tab', { name: 'Comprehension' }).click();
  await expect(exercise.getByRole('radio', { name: 'Beber agua' })).toBeChecked();

  await exercise.getByRole('button', { name: 'Check', exact: true }).click();
  await expect(exercise.getByRole('status')).toHaveText('0 correct out of 6');
  await expect(exercise.getByText('They will hang their nests')).toBeVisible();
  await exercise.getByRole('button', { name: 'Show answers' }).click();
  await expect(exercise.getByRole('radio', { checked: true })).toHaveCount(6);
  // By keyboard: Show answers hides an explanation above Reset, and WebKit on CI moved the page
  // by that height just as a click landed, so the click missed the button.
  await exercise.getByRole('button', { name: 'Reset', exact: true }).press('Enter');
  await expect(exercise.getByRole('radio', { checked: true })).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('side by side: a hint scrolls the column, not the page', async ({ page }) => {
  const exercise = await open(page, SHORT);
  const last = hints(exercise).last();
  await last.scrollIntoViewIfNeeded();
  const before = await boxOf(last);
  await last.click();
  await expect(exercise.locator('mark').first()).toHaveText('cuyas gotas mirábamos temblar');
  const mark = await boxOf(exercise.locator('mark').first());
  const text = await boxOf(column(exercise));
  expect(mark.y).toBeGreaterThanOrEqual(text.y);
  expect(mark.y + mark.height).toBeLessThanOrEqual(text.y + text.height);
  // Seen on screen, not as scrollY: a card above may still settle, and the browser then
  // changes scrollY to keep the view where it is. 1px is the button's own press.
  expect(Math.abs((await boxOf(last)).y - before.y)).toBeLessThanOrEqual(1);
  // Quoted for a screen reader only.
  expect((await boxOf(exercise.locator('blockquote'))).width).toBeLessThanOrEqual(1);
});

test('a hint may light two stanzas', async ({ page }) => {
  const exercise = await open(page, WIDE);
  await hints(exercise).nth(1).click();
  await expect(exercise.locator('mark')).toHaveText([
    'Volverán las oscuras ',
    'golondrinas',
    'Volverán las tupidas ',
    'madreselvas',
  ]);
});

test('stacked: a hint quotes its lines under the question, and the page stays put', async ({
  page,
}) => {
  const exercise = await open(page, PHONE);
  const first = hints(exercise).first();
  await first.scrollIntoViewIfNeeded();
  const before = await boxOf(first);
  await first.click();
  const quote = exercise.locator('blockquote');
  await expect(quote).toContainText('en tu balcón sus nidos a colgar,');
  expect((await boxOf(quote)).width).toBeGreaterThan(100);
  expect(Math.abs((await boxOf(first)).y - before.y)).toBeLessThanOrEqual(1);
});

test('the text stays in view beside the last question, and the keyboard can scroll it', async ({
  page,
}) => {
  const exercise = await open(page, SHORT);
  await exercise.getByRole('radiogroup').last().scrollIntoViewIfNeeded();
  const text = await boxOf(column(exercise));
  const header = await boxOf(page.locator('header').first());
  expect(text.y).toBeGreaterThanOrEqual(header.y + header.height);
  expect(text.y + text.height).toBeLessThanOrEqual(SHORT.height);
  const group = exercise.getByRole('group', { name: 'Text', exact: true });
  await group.focus();
  await page.keyboard.press('End');
  await expect.poll(() => group.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
});

test('a text that fits is not a tab stop', async ({ page }) => {
  await open(page, WIDE);
  const minimal = card(page, 'annotated-reading-minimal');
  await expect(column(minimal)).not.toHaveAttribute('tabindex');
  await expect(minimal.getByRole('tab')).toHaveCount(0);
  await expect(minimal.getByRole('button', { name: /annotations/ })).toHaveCount(0);
});

test('notes show and hide, and hidden ones are not in the tab order', async ({ page }) => {
  const exercise = await open(page, WIDE);
  const notes = column(exercise).getByRole('button', { name: /^\[\d\]$/ });
  await expect(notes).toHaveCount(0);
  await exercise.getByRole('button', { name: 'Show annotations' }).click();
  await expect(notes).toHaveCount(2);
  await notes.first().click();
  await expect(page.getByRole('dialog', { name: 'Note 1' })).toBeVisible();
  await page.keyboard.press('Escape');
  await exercise.getByRole('button', { name: 'Hide annotations' }).click();
  await expect(notes).toHaveCount(0);
});

test('each stanza starts level with its translation', async ({ page }) => {
  const exercise = await open(page, SHORT);
  await exercise.getByRole('tab', { name: 'Translation' }).click();
  const panel = exercise.getByRole('tabpanel', { name: 'Translation' });
  for (const [spanish, english] of [
    ['Volverán las oscuras', 'The dark swallows will return to'],
    ['Pero aquellas que', 'But those that slowed'],
    ['Volverán las tupidas', 'The thick honeysuckle'],
    ['Pero aquellas, cuajadas', 'But those, all hung'],
    ['Gustavo Adolfo', 'Translation written'],
  ]) {
    const left = column(exercise).locator('p').filter({ hasText: spanish });
    const right = panel.locator('p').filter({ hasText: new RegExp(`^${english.slice(0, 12)}`) });
    const [a, b] = [await boxOf(left), await boxOf(right.last())];
    expect(Math.abs(a.y - b.y), spanish).toBeLessThanOrEqual(1);
  }
  const scrolls = await column(exercise).evaluate((e) => getComputedStyle(e).overflowY);
  expect(scrolls).toBe('visible');
});

test('every hover card is fully inside the column', async ({ page }) => {
  const exercise = await open(page, SHORT);
  const words = column(exercise).locator('.hover-term');
  for (const word of await words.all()) {
    // The worst place: the word on the column's last visible line.
    await word.evaluate((element) => element.scrollIntoView({ block: 'end', behavior: 'instant' }));
    await word.click();
    const hoverCard = await boxOf(column(exercise).locator('.hover-card'));
    const text = await boxOf(column(exercise));
    expect(hoverCard.x).toBeGreaterThanOrEqual(text.x);
    expect(hoverCard.x + hoverCard.width).toBeLessThanOrEqual(text.x + text.width);
    expect(hoverCard.y).toBeGreaterThanOrEqual(text.y);
    expect(hoverCard.y + hoverCard.height).toBeLessThanOrEqual(text.y + text.height);
    await page.keyboard.press('Escape');
  }
});

test('a hover card in a two-line text is not cut off, and the text does not start to scroll', async ({
  page,
}) => {
  const exercise = await open(page, WIDE);
  const text = column(exercise);
  await text.locator('p').evaluateAll((entries) => {
    entries.slice(1).forEach((entry) => ((entry as HTMLElement).style.display = 'none'));
  });
  await expect(text).toHaveAttribute('data-fits', '');
  await text.locator('.hover-term').first().click();
  await expect(text.locator('.hover-card')).toBeVisible();
  const { overflow, isWhole } = await text.locator('.hover-card').evaluate((element) => {
    const box = element.getBoundingClientRect();
    const last = document.elementFromPoint(box.left + box.width / 2, box.bottom - 3);
    const around = element.closest('.annotated-reading-text') as HTMLElement;
    return { overflow: getComputedStyle(around).overflowY, isWhole: element.contains(last) };
  });
  expect(overflow).toBe('visible');
  expect(isWhole).toBe(true);
});

test('the Hint button that is on looks different from the others', async ({ page }) => {
  const exercise = await open(page, WIDE);
  const ground = (index: number) =>
    hints(exercise)
      .nth(index)
      .evaluate((element) => getComputedStyle(element).backgroundColor);
  await hints(exercise).first().click();
  await page.mouse.move(0, 0);
  await expect.poll(async () => (await ground(0)) === (await ground(1))).toBe(false);
});

test('the questions are set in the same type as radio-quiz', async ({ page }) => {
  const exercise = await open(page, WIDE);
  const typeOf = (root: Locator) =>
    root.evaluate((element) =>
      ['[role="status"]', '[role="radiogroup"]', '[role="radio"]'].map((selector) => {
        const { fontSize, lineHeight } = getComputedStyle(
          element.querySelector(selector) as Element,
        );
        return [selector, fontSize, lineHeight];
      }),
    );
  expect(await typeOf(exercise)).toEqual(await typeOf(card(page, 'radio-quiz')));
});

for (const width of [320, 375, 768, 1024, 1440]) {
  test(`no sideways scroll at ${width}px, in any view`, async ({ page }) => {
    const exercise = await open(page, { width, height: 900 });
    for (const name of ['Comprehension', 'Glossary', 'Translation']) {
      await exercise.getByRole('tab', { name }).click();
      const { scroll, client } = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      }));
      expect(scroll, name).toBeLessThanOrEqual(client);
    }
  });
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`axe finds nothing in any view, with a hint on (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    const exercise = await open(page, SHORT);
    await exercise.getByRole('button', { name: 'Show annotations' }).click();
    await hints(exercise).first().click();
    await expectNoAxeViolations(page, '#annotated-reading');
    for (const name of ['Glossary', 'Translation']) {
      await exercise.getByRole('tab', { name }).click();
      await expectNoAxeViolations(page, '#annotated-reading');
    }
  });
}
