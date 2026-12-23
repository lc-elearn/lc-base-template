/**
 * exercise-footer-focus.spec.ts — after Show answers or Reset by keyboard, focus stays in
 * the exercise, in every engine with the shared footer (2026-12-23,
 * `src/exercises/lib/useKeptFocus.ts`). Both buttons remove themselves, and focus used to
 * drop to <body>. Driven on the showcase's "every engine in a tab" card; the course suite
 * has the mouse and Tab-order cases (`e2e/exercise-footer-focus.spec.ts`).
 *
 * Every answer is wrong on purpose, by its label: the engines grade only what is answered.
 * `Math.random` is pinned, so memory-match's deck never deals a pair side by side.
 */
import { expect, test, type Locator } from '@playwright/test';
import { exerciseFooter, expectFocusOnFooter } from '../support';
import { card, openShowcase } from './debug-support';

const SET = 'exercise-set-every-engine';
/** Show answers comes after the second failed try in the sequence engines and memory-match. */
const MAX_TRIES = 2;

type Answer = (panel: Locator) => Promise<void>;

const button = (panel: Locator, name: string | RegExp): Locator =>
  panel.getByRole('button', { name, exact: true });

const pick =
  (option: string): Answer =>
  (panel) =>
    panel.getByRole('radio', { name: option, exact: true }).click();
const typeNonsense: Answer = (panel) => panel.getByRole('textbox').first().fill('zzz');
/** Their Check is open from the start, on a sequence that is not in order. */
const leaveAsShuffled: Answer = () => Promise.resolve();

/** One wrong answer per engine, from its first showcase fixture. */
const WRONG_ANSWER: Readonly<Record<string, Answer>> = {
  // Two blanks, one answer: right for one at most, whatever order the items come in.
  select: async (panel) => {
    for (const index of [0, 1]) {
      await panel.getByRole('combobox').nth(index).click();
      await panel.page().getByRole('option', { name: 'eres', exact: true }).click();
    }
  },
  'inline-choice': async (panel) => {
    for (const index of [0, 1]) {
      await panel.getByRole('radio', { name: 'sois', exact: true }).nth(index).click();
    }
  },
  'radio-quiz': pick('¡Hola!'),
  reading: pick('En coche'),
  'annotated-reading': pick('Cantar al alba'),
  'inline-gap': typeNonsense,
  'typed-transform': typeNonsense,
  dictation: typeNonsense,
  conjugation: typeNonsense,
  'line-match': async (panel) => {
    await button(panel, /^Picture \d \(circle\)/).click();
    await button(panel, /^Word el cuadrado:/).click();
  },
  'word-order': leaveAsShuffled,
  'phrase-reorder': leaveAsShuffled,
  'drag-fill-gaps': async (panel) => {
    await button(panel, 'vive').click();
    await button(panel, 'Blank').first().click();
  },
};

/** Focus is on Check, or on the row when the Check disabled itself (line-match lets go of a wrong pair). */
async function expectFocusInFooter(panel: Locator): Promise<void> {
  await expect
    .poll(() => exerciseFooter(panel).evaluate((row) => row.contains(document.activeElement)))
    .toBe(true);
}

/** Answers wrong and Checks from the keyboard until Show answers is offered. */
async function failUntilReveal(panel: Locator, answer: Answer): Promise<void> {
  for (let tries = 0; tries < MAX_TRIES; tries += 1) {
    await answer(panel);
    await button(panel, 'Check').press('Enter');
    await expectFocusInFooter(panel);
    if (await button(panel, 'Show answers').isVisible()) return;
  }
}

/** memory-match has no Check: turn neighbouring cards, which the pinned deck never pairs. */
async function missPairsUntilReveal(panel: Locator): Promise<void> {
  const cards = panel.getByRole('list', { name: 'Memory match cards' }).getByRole('button');
  for (let tries = 0; tries < MAX_TRIES; tries += 1) {
    await cards.nth(tries * 2).click();
    await cards.nth(tries * 2 + 1).click();
  }
}

async function revealAndReset(panel: Locator): Promise<void> {
  await expect(button(panel, 'Show answers')).toBeVisible();
  await button(panel, 'Show answers').press('Enter');
  await expect(button(panel, 'Show answers')).toHaveCount(0);
  await expectFocusOnFooter(panel);

  await button(panel, 'Reset').press('Space');
  await expect(button(panel, 'Reset')).toHaveCount(0);
  await expectFocusOnFooter(panel);
}

// A button pressed while the page still scrolls smoothly to it can end off screen.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Math.random = () => 0;
  });
  await openShowcase(page);
});

/** Opens one engine's tab and returns its panel. */
async function openEngine(set: Locator, engine: string): Promise<Locator> {
  await set.getByRole('tab', { name: engine, exact: true }).click();
  return set.getByRole('tabpanel', { name: engine, exact: true });
}

for (const [engine, answer] of Object.entries(WRONG_ANSWER)) {
  test(`${engine}: Show answers and Reset keep keyboard focus`, async ({ page }) => {
    const panel = await openEngine(card(page, SET), engine);
    await failUntilReveal(panel, answer);
    await revealAndReset(panel);
  });
}

test('memory-match, with no Check: Show answers and Reset keep keyboard focus', async ({
  page,
}) => {
  const panel = await openEngine(card(page, SET), 'memory-match');
  await missPairsUntilReveal(panel);
  await revealAndReset(panel);
});

test('every engine with the shared footer is covered', async ({ page }) => {
  const rows = card(page, SET).locator(
    '[role="group"][aria-label="Exercise actions"]', // hidden tabs too, so not by role
  );
  await expect(rows).toHaveCount(Object.keys(WRONG_ANSWER).length + 1);
});
