# Annotated reading (E69) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development
> (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use
> checkbox (`- [ ]`) syntax for tracking.

**Goal:** a sixteenth exercise type, `annotated-reading`: a text on the left, and on the right
its multiple-choice questions, glossary and translation, with hints that highlight the text.

**Architecture:** the question list moves out of `RadioQuizExercise.tsx` into a shared
`ChoiceQuestions.tsx`, unchanged. A pure matcher turns quoted hints into ranges, used by the
schema and the view. The text itself is drawn by one component, both in the static page
(through a new per-type static part in `ExerciseHost`) and in the lazily loaded engine.

**Tech Stack:** React 19, Zod 4, Base UI Tabs, Tailwind v4 with `@layer components`, container
queries, CSS subgrid, Vitest, Playwright.

**Spec:** [`docs/specs/2026-12-22-annotated-reading-design.md`](../specs/2026-12-22-annotated-reading-design.md)

**Working copy:** a new branch `feat/annotated-reading`, cut from the commit that holds this
plan. Ask the maintainer before every push, pull request and merge.

## The rule that outranks the others

The multiple-choice questions stay **exactly as they are today**: the same answer lists, ticks,
progress circles, Reset, Check and Show answers. Only their position changes. Task 3 proves it.
If a `radio-quiz` test needs an edit to pass, the change is wrong: stop.

## Decisions the maintainer must make

- **M1, the JavaScript budget.** The cap on `main-*.js` is 141 kB (`docs/TOOLING.md`, "Bundle
  budget"). A trial build of this plan's code came out **1.94 kB over it**:

  | Asset, gzipped                  | Before    | With this plan | Cap    |
  | ------------------------------- | --------- | -------------- | ------ |
  | `main-*.js`                     | 140.90 kB | 142.94 kB      | 141 kB |
  | `main-*.css`                    | 18.98 kB  | 19.56 kB       | 25 kB  |
  | `AnnotatedReadingExercise-*.js` | none      | 2.96 kB        | none   |

  The type has to add something there: its text must be in the page before the engine loads.
  Recommended: raise the cap to 144 kB, with this as the reason. The other way is to find 2 kB to
  remove first, in its own pull request. Tasks 1 to 6 do not depend on the answer; Task 7 does.

## What was tested while planning

A throwaway page outside the repository, 2026-12-22, in Chromium 153 and WebKit 26.6. Firefox
did not start for this first trial.

| Question                                            | Result                                        |
| --------------------------------------------------- | --------------------------------------------- |
| Sticky column inside `overflow: hidden`             | Fails: it scrolled away (top at −722px)       |
| Sticky column inside `overflow: clip`               | Works: held at 80px, as set                   |
| `scrollHeight` and clipping at an animated height   | Unchanged with `clip`                         |
| Hover card on the last line of a scrolling column   | Cut off by about 100px when it opens below    |
| The same card opened above the word and moved left  | Fully inside the column                       |
| Stanzas level with their translation, using subgrid | Level in every row, whichever side was longer |

The code in this plan was then tried in a throwaway copy of the repository:

- **Sticky text in the accordion** (Task 1): passes in Chromium, Firefox and WebKit.
- **Hover cards** (Task 2): pass in Chromium and WebKit; in Firefox one of the two tests passed and
  the other timed out opening the page.
- **Showcase spec** (Task 10): all 16 tests pass in Chromium.
- **Question markup** (Task 3): identical before and after the move.
- **Still to prove:** the showcase spec in Firefox (many tests timed out opening the page on an
  overloaded machine) and in WebKit (not run); and, after their last fixes, the second test in
  Task 1, the lesson spec in Task 11 and the type-check.

## Deviations from the spec, decided while planning

- **D1, hover cards.** A card stays where it is in the markup. `HoverTerm` learns to keep it
  inside whatever clips it, and opens it above the word when there is no room below. This also
  applies to existing lessons: a card on the last line of an accordion, cut off today, opens
  upwards. The alternative, the browser's top layer, detaches the card from its word on scroll.
- **D2, the scrolling column is a `group`, not a `region`.** The spec says "labelled region". A
  region is a landmark and needs a unique name; the repo already met this with tables
  (`RichTextEntries.tsx`). It needs one more label, `annotatedText`.
- **D3, the translation's title is a paragraph, not a heading.** The exercise sits under an
  `h3` in a lesson and an `h2` in the showcase, so no fixed level is right in both. The panel
  is already named by its tab.
- **D4, the highlight has a line under it as well as a tint.** A tint that keeps hover words at
  4.5:1 differs from the page by only about 1.1:1, too faint alone.
- **D5, `ChoiceQuestions` imports grading and `parseStarredOptions` from `radio-quiz/`.** Moving
  those files would mean editing their tests, which would weaken the proof in Task 3.
- **D6, a glossary entry takes its card's language.** With no `lang` on the card, that is the
  course language, exactly as the card itself behaves. Authors put `"lang": "en"` on a card
  whose definition is English.

Record D1–D6 in the spec's header when the build is done (Task 12).

## Files

| File                                                                                                        | Role                                            |
| ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Modify `src/components/shell/shell.css`                                                                     | the accordion clips without being a scroller    |
| Create `src/lo/rich-text/hover/hover-card-placement.ts` (+ test)                                            | where a card goes                               |
| Modify `src/lo/rich-text/hover/HoverTerm.tsx`, `rich-text.css`                                              | use it; the card above its word                 |
| Create `src/exercises/lib/ChoiceQuestions.tsx`                                                              | question list, state, progress, footer          |
| Modify `src/exercises/radio-quiz/RadioQuizExercise.tsx`                                                     | render through it                               |
| Modify `src/exercises/lib/ItemExplanation.tsx`                                                              | optional language                               |
| Create `src/exercises/annotated-reading/annotated-text.ts` (+ test)                                         | notes, plain text, glossary words, marked nodes |
| Create `src/exercises/annotated-reading/hint-ranges.ts` (+ test)                                            | the matcher                                     |
| Modify `src/lo/rich-text/rich-text-nodes.ts`, `RichText.tsx`                                                | marked text                                     |
| Create `src/exercises/annotated-reading/annotated-reading-schema.ts`                                        | the config (+ test)                             |
| Create `src/exercises/annotated-reading/annotated-reading-links.ts`                                         | the link checks (+ test)                        |
| Create `src/exercises/exercise-links.ts`                                                                    | link checks by type                             |
| Modify `src/lo/assemble-lo.ts`, `load-lo-disk.ts`                                                           | run them                                        |
| Create `src/exercises/annotated-reading/AnnotatedText.tsx`                                                  | the text and its source line                    |
| Create `src/exercises/annotated-reading/AnnotatedReadingFrame.tsx`                                          | the grid both versions share                    |
| Create `src/exercises/annotated-reading/AnnotatedReadingStatic.tsx`                                         | the static part (+ test)                        |
| Create `src/exercises/annotated-reading/annotated-reading.css`                                              | layout, highlight (+ css test)                  |
| Create `src/exercises/static-parts.ts`                                                                      | static part by type                             |
| Modify `src/exercises/lib/ExerciseHost.tsx`                                                                 | show it                                         |
| Create `src/exercises/annotated-reading/useIsScrollable.ts`                                                 | does the column scroll                          |
| Create `src/exercises/annotated-reading/GlossaryView.tsx`, `TranslationView.tsx`, `HintControl.tsx`         | the panel's parts                               |
| Create `src/exercises/annotated-reading/AnnotatedReadingExercise.tsx`                                       | the view (+ test)                               |
| Create `src/exercises/annotated-reading/annotated-reading.fixture.ts`                                       | two showcase cards and their popups             |
| Create `src/showcase/ShowcasePopups.tsx`                                                                    | popup and hover providers for fixtures          |
| Create `e2e/accordion-clip.spec.ts`, `e2e/annotated-reading.spec.ts`, `e2e/debug/annotated-reading.spec.ts` | browser tests                                   |
| Create `lo-config/lo-00-example/` exercise, two popups, one hover card                                      | the real-lesson example                         |

## Before you start

- [ ] Read `AGENTS.md` and the spec.
- [ ] `git switch -c feat/annotated-reading`, then `bun install`.
- [ ] Run `uptime`. If the load is far above the number of cores, browser tests will time out
      for no fault of the code. Use fewer workers and a longer limit:
      `bunx playwright test <spec> --workers=2 --timeout=90000`.
- [ ] Every browser test below runs against a build: `bun run build` first, or
      `DEBUG=1 bun run build` for the ones in `e2e/debug/`.

---

### Task 1: Prove a sticky column works inside the accordion

**Files:** modify `src/components/shell/shell.css`; test `e2e/accordion-clip.spec.ts`

- [ ] **Step 1: write the failing test**

```ts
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
```

- [ ] **Step 2: see it fail**

Run: `bun run build && bunx playwright test e2e/accordion-clip.spec.ts`
Expected: the first test fails in all three browsers with a negative number instead of 100;
the second passes.

- [ ] **Step 3: change the rule** in `src/components/shell/shell.css`

```css
/* `clip`, not `hidden` (E69): `hidden` makes this the scroll container of anything sticky
     inside, so a text column could not follow the window. `hidden` stays as the fallback. */
.details-inner {
  overflow: hidden;
  overflow: clip;
  min-height: 0;
}
```

If stylelint refuses the repeated property, use one `overflow: clip` line: every browser in the
build's target has it. In `LoAccordion.tsx`, change the comment at line 185 from
"overflow-hidden" to "overflow: clip".

- [ ] **Step 4: see it pass**, with the accordion's own tests unedited

Run: `bun run test -- src/components/shell && bun run build && bunx playwright test e2e/accordion-clip.spec.ts e2e/exercise-flows.spec.ts`
Expected: all pass in Chromium, Firefox and WebKit. **If Firefox fails the first test, stop**
and tell the maintainer: the layout depends on it.

- [ ] **Step 5: commit** `git add -A src/components/shell e2e/accordion-clip.spec.ts && git commit -m "fix(shell): clip the accordion without making it a scroll container (E69)"`

---

### Task 2: Prove hover cards are not cut off

**Files:** create `src/lo/rich-text/hover/hover-card-placement.ts` and its test; modify
`HoverTerm.tsx`, `rich-text.css`, `src/lo/rich-text/hover-card-css.test.ts`; test
`e2e/hover-card-room.spec.ts`

- [ ] **Step 1: write the failing unit test** `hover-card-placement.test.ts`

```ts
/** hover-card-placement.test.ts — where a hover card goes so that nothing cuts it off (E69). */
import { describe, expect, test } from 'vitest';
import { placeCard, type Box } from './hover-card-placement';

const room: Box = { left: 0, top: 0, right: 400, bottom: 300 };
const term: Box = { left: 40, top: 100, right: 90, bottom: 120 };
const card = (left: number, top: number, width = 200, height = 60): Box => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
});

describe('placeCard', () => {
  test('leaves a card that fits where it is', () => {
    expect(placeCard(card(40, 132), term, room)).toEqual({ shift: 0, isAbove: false });
  });

  test('moves a card left by what would overflow, keeping the 16px gap', () => {
    expect(placeCard(card(250, 132), term, room).shift).toBe(66);
  });

  test('never moves it past the start edge', () => {
    expect(placeCard(card(40, 132, 500), term, room).shift).toBe(24);
  });

  test('opens above when there is no room below', () => {
    const low: Box = { left: 40, top: 250, right: 90, bottom: 270 };
    expect(placeCard(card(40, 282), low, room).isAbove).toBe(true);
  });

  test('stays below when there is no room above either', () => {
    const tight: Box = { ...room, bottom: 160 };
    expect(placeCard(card(40, 132, 200, 100), term, tight).isAbove).toBe(false);
  });
});
```

- [ ] **Step 2: see it fail** — `bun run test -- src/lo/rich-text/hover/hover-card-placement.test.ts`;
      expected: cannot resolve `./hover-card-placement`.

- [ ] **Step 3: write** `hover-card-placement.ts`

```ts
/**
 * hover-card-placement.ts — where an open hover card goes (E69). It hangs under its term; it
 * moves left when it would pass the end edge, and opens above when it would be cut off
 * below. "Room" is what the reader can see: the window, less anything around the card that
 * clips (a scrolling text column, an accordion). `placeCard` is pure; `visibleRoom` reads
 * the page.
 */
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface CardPlacement {
  /** How far to move the card left, in px. */
  readonly shift: number;
  readonly isAbove: boolean;
}

/** The card keeps this far from the side edges. */
const EDGE_GAP_PX = 16;

/** Place `card`, measured in its default position under `term`, inside `room`. */
export function placeCard(card: Box, term: Box, room: Box): CardPlacement {
  const overflow = card.right - (room.right - EDGE_GAP_PX);
  const slack = card.left - (room.left + EDGE_GAP_PX);
  const gap = card.top - term.bottom;
  const topIfAbove = term.top - gap - (card.bottom - card.top);
  return {
    shift: Math.min(Math.max(overflow, 0), Math.max(slack, 0)),
    isAbove: card.bottom > room.bottom && topIfAbove >= room.top,
  };
}

const SCROLLS = /auto|scroll/;

/**
 * The part of the page a card in `element` can show in. Any ancestor that clips limits its
 * height; only one that scrolls limits its width, so a card in an ordinary accordion moves
 * sideways exactly as it did before.
 */
export function visibleRoom(element: Element): Box {
  // The layout viewport, not innerWidth: a phone zoomed out to show an overflow reports the
  // zoomed width there, and the card would be nudged short of the edge.
  const { clientWidth, clientHeight } = document.documentElement;
  let room: Box = { left: 0, top: 0, right: clientWidth, bottom: clientHeight };
  for (
    let parent = element.parentElement;
    parent !== null && parent !== document.body;
    parent = parent.parentElement
  ) {
    const { overflowX, overflowY } = getComputedStyle(parent);
    if (overflowY === 'visible' || overflowY === '') continue;
    const box = parent.getBoundingClientRect();
    const top = box.top + parent.clientTop;
    const left = box.left + parent.clientLeft;
    room = {
      ...room,
      top: Math.max(room.top, top),
      bottom: Math.min(room.bottom, top + parent.clientHeight),
      ...(SCROLLS.test(overflowX)
        ? {
            left: Math.max(room.left, left),
            right: Math.min(room.right, left + parent.clientWidth),
          }
        : {}),
    };
  }
  return room;
}
```

- [ ] **Step 4: use it in `HoverTerm.tsx`.** Delete `EDGE_GAP_PX` there, import both functions,
      and replace the body of the first `useLayoutEffect`:

```tsx
// Keep the card in sight: move it left, or open it above (hover-card-placement.ts).
useLayoutEffect(() => {
  const element = cardRef.current;
  const term = element?.previousElementSibling;
  if (!state.isOpen || !element || !term) return;
  element.style.insetInlineStart = '';
  element.style.removeProperty('--hover-card-shift');
  delete element.dataset.above;
  const { shift, isAbove } = placeCard(
    element.getBoundingClientRect(),
    term.getBoundingClientRect(),
    visibleRoom(element),
  );
  // Moved by its offset, not a transform: a transformed box still widens the page's
  // scroll area on a phone by its untransformed position.
  if (shift > 0) {
    element.style.insetInlineStart = `-${shift}px`;
    // The arrow keeps pointing at the term: it moves right by as much as the card moved left.
    element.style.setProperty('--hover-card-shift', `${shift}px`);
  }
  if (isAbove) element.dataset.above = '';
}, [state.isOpen]);
```

- [ ] **Step 5: pin the CSS first.** Add to `src/lo/rich-text/hover-card-css.test.ts`, and see
      both fail:

```ts
// E69: a card with no room below opens above, its arrow on the lower edge.
test('a card above its term swaps the offset and the arrow to its lower edge', () => {
  const above = ruleFor('.hover-card[data-above]');
  expect(above).toContain('inset-block: auto calc(100% + 0.75rem);');
  expect(ruleFor('.hover-card[data-above]::before')).toContain('inset-block: auto -0.3125rem;');
});

test('a narrow column can cap the card with --hover-card-room', () => {
  expect(ruleFor('.hover-card')).toContain('var(--hover-card-room, calc(100vw - 2rem))');
});
```

- [ ] **Step 6: write the CSS** in `rich-text.css`. In `.hover-card`, the width line becomes:

```css
max-inline-size: min(26rem, var(--hover-card-room, calc(100vw - 2rem)));
```

After the `.hover-card::before` rule add:

```css
/* No room below (HoverTerm sets data-above): the card and its arrow swap sides. */
.hover-card[data-above] {
  inset-block: auto calc(100% + 0.75rem);
}

.hover-card[data-above]::before {
  inset-block: auto -0.3125rem;
  border-block-start: 0;
  border-inline-start: 0;
  border-block-end: 1px solid var(--border);
  border-inline-end: 1px solid var(--border);
}
```

- [ ] **Step 7: prove it in the browsers** with `e2e/hover-card-room.spec.ts`. It puts the
      example lesson's own hover word in a small scrolling box.

```ts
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
```

Run: `bun run test -- src/lo/rich-text && bun run build && bunx playwright test e2e/hover-card-room.spec.ts e2e/lesson-presentation.spec.ts`
Expected: all pass in the three browsers, with the existing hover tests unedited. To see the
spec fail first, run it once against the build from Task 1.

- [ ] **Step 8: commit** `git add -A src/lo/rich-text e2e/hover-card-room.spec.ts && git commit -m "fix(rich-text): keep a hover card inside whatever clips it (E69)"`

---

### Task 3: Move the question list out of `radio-quiz`, changing nothing

**Files:** create `src/exercises/lib/ChoiceQuestions.tsx`,
`src/exercises/radio-quiz/RadioQuizExercise.markup.test.tsx`; modify `RadioQuizExercise.tsx`

- [ ] **Step 1: record today's markup before touching anything**

```tsx
/**
 * RadioQuizExercise.markup.test.tsx — the engine's exact markup, recorded before its question
 * list moved to lib/ChoiceQuestions (E69). The maintainer's rule: nothing about the questions
 * changes. Generated ids are masked; unshuffled, since the shuffle is seeded from an id.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import RadioQuizExercise from './RadioQuizExercise';
import { radioQuizFixtures } from './radio-quiz.fixture';

const maskIds = (html: string): string => html.replace(/_[rR]_[0-9a-zA-Z]*_/g, 'ID');

test('the unshuffled fixture renders exactly as recorded', async () => {
  const config = { ...(radioQuizFixtures[0].config as object), options: { shuffle: false } };
  const html = maskIds(renderToStaticMarkup(<RadioQuizExercise config={config} />));
  await expect(html).toMatchFileSnapshot('./__snapshots__/radio-quiz-markup.html');
});
```

- [ ] **Step 2: record it, on the old code** — `bun run test -- src/exercises/radio-quiz`.
      Expected: pass, one snapshot written. Add the file to `.prettierignore` so that formatting
      cannot alter it. Commit both now:
      `git add -A && git commit -m "test(radio-quiz): record the markup before the move (E69)"`.
      The snapshot must not change again in this task.

- [ ] **Step 3: create `ChoiceQuestions.tsx`.** The code is `RadioQuizExercise.tsx`'s, moved.
      Only the four optional props are new.

```tsx
/**
 * ChoiceQuestions.tsx — a list of multiple-choice questions with its state, progress circles
 * and footer: the body of `radio-quiz`, shared with `annotated-reading` (E69). Moved out of
 * RadioQuizExercise.tsx unchanged (RadioQuizExercise.markup.test.tsx proves it); that file's
 * header still explains the shuffle, the explanations and the layout. It renders a fragment, so
 * the engine owns the wrapper around it.
 */
import { useId, type ReactNode } from 'react';

import type { ExerciseOptions } from '@/config/lo-schema';
import type { UiStringsOverride } from '@/config/ui-strings';
import { fillRadioAnswers, gradeRadioQuiz } from '@/exercises/radio-quiz/radio-quiz-grading';
import {
  parseStarredOptions,
  type RadioQuizQuestion,
} from '@/exercises/radio-quiz/radio-quiz-schema';
import { TARGET_LANG } from '@/lib/lang';
import { ChoicePillGroup } from './ChoicePillGroup';
import { ExerciseFooter } from './ExerciseFooter';
import { ItemExplanation } from './ItemExplanation';
import { ProgressMeter } from './ProgressMeter';
import { ResultSlot } from './ResultSlot';
import { useExerciseScaffold } from './exercise-scaffold';
import { hasLongOption } from './long-options';
import { canRevealAnswers } from './reveal';
import {
  commitCheck,
  commitCheckPress,
  commitReveal,
  countOwnCorrect,
  getInitialScoringState,
  type ScoringState,
} from './scoring';
import { mulberry32, shuffle } from './shuffle';

/** One question after option-shuffle: the labels to render + where the winner landed. */
interface PreparedQuestion {
  prompt: string;
  explanation?: string;
  /** Display labels (the `*` already stripped), in render order. */
  options: string[];
  /** Index of the correct option WITHIN `options` (after any shuffle). */
  winnerIndex: number;
}

interface ChoiceState extends ScoringState {
  /** questionIndex → selected option index (within the prepared/display order). */
  values: Record<number, number>;
  /** The questions to render after option-shuffle (re-derived on reset). */
  preparedQuestions: PreparedQuestion[];
  /** RNG seed; bumped on reset so an `options.shuffle` exercise re-shuffles. */
  seed: number;
}

/** What an engine adds under a question's answers, and the id that describes the group. */
export interface QuestionExtra {
  readonly content: ReactNode;
  readonly describedBy?: string;
}

interface ChoiceQuestionsProps {
  questions: readonly RadioQuizQuestion[];
  options: ExerciseOptions;
  labels?: UiStringsOverride;
  /** The language of prompts and options; the course's by default. */
  questionLang?: string;
  /** The language of explanations; the page's by default. */
  explanationLang?: string;
  /** Always a vertical list, for a narrow column; otherwise only when an answer is long. */
  alwaysStacked?: boolean;
  /** Content under question `index`; `promptId` is the id its prompt then carries. */
  renderExtra?: (index: number, promptId: string) => QuestionExtra | undefined;
  onReset?: () => void;
}

/**
 * Prepare one question for render: strip the `*`, then (if shuffling) reorder the
 * options with the injected RNG while tracking where the winner moves to.
 */
const prepareQuestion = (
  question: RadioQuizQuestion,
  doShuffle: boolean,
  rng: () => number,
): PreparedQuestion => {
  const { labels, winnerIndex } = parseStarredOptions(question.options);
  const { prompt, explanation } = question;
  if (!doShuffle) return { prompt, explanation, options: labels, winnerIndex };

  // Carry a `win` flag through the shuffle so the winner is found at its new index.
  const shuffled = shuffle(
    labels.map((label, index) => ({ label, win: index === winnerIndex })),
    rng,
  );
  return {
    prompt,
    explanation,
    options: shuffled.map((entry) => entry.label),
    winnerIndex: shuffled.findIndex((entry) => entry.win),
  };
};

const buildState = (
  questions: readonly RadioQuizQuestion[],
  options: ExerciseOptions,
  seed: number,
): ChoiceState => {
  // One RNG stream for the whole exercise: each question consumes draws in order, so
  // a given seed reproduces the same layout (and Reset's seed+1 gives a fresh one).
  const rng = mulberry32(seed);
  return {
    ...getInitialScoringState(),
    values: {},
    preparedQuestions: questions.map((question) => prepareQuestion(question, options.shuffle, rng)),
    seed,
  };
};

export function ChoiceQuestions({
  questions,
  options,
  labels,
  questionLang = TARGET_LANG,
  explanationLang,
  alwaysStacked = false,
  renderExtra,
  onReset,
}: ChoiceQuestionsProps) {
  const uid = useId();
  const { state, dispatch, reset } = useExerciseScaffold<ChoiceState>((seed) =>
    buildState(questions, options, seed),
  );

  const handleChoiceChange = (questionIndex: number, optionIndex: number) => {
    dispatch((prev) => {
      const values = { ...prev.values, [questionIndex]: optionIndex };
      if (!prev.hasChecked) return { values };
      // A changed answer after checking clears that question's old verdict (and, by
      // derivation, its explanation).
      const checkedResults = { ...prev.checkedResults };
      delete checkedResults[questionIndex];
      return { values, ...commitCheck(checkedResults) };
    });
  };

  const handleCheck = () => {
    dispatch(
      commitCheckPress(state.failedChecks, gradeRadioQuiz(state.preparedQuestions, state.values)),
    );
  };

  const handleShowAnswers = () => {
    const { values, checkedResults } = fillRadioAnswers(state.preparedQuestions);
    dispatch({ values, ...commitReveal(state, checkedResults) });
  };

  const handleReset = () => {
    reset();
    onReset?.();
  };

  const nToSolve = state.preparedQuestions.length;
  // One long answer stacks every question, so the exercise never mixes rows and lists.
  const stacked =
    alwaysStacked || hasLongOption(state.preparedQuestions.map((question) => question.options));

  const cards = state.preparedQuestions.map((question, questionIndex) => {
    const result = state.checkedResults[questionIndex];
    const verdict = typeof result === 'boolean' ? result : undefined;
    const groupId = `${uid}-q-${questionIndex}`;
    // Explanation shows after a Check ONLY when this question is wrong (derived, no
    // extra state) — Show-answers marks everything correct, so it hides there.
    const showExplanation = result === false && Boolean(question.explanation);
    const explanationId = `${groupId}-explanation`;
    const promptId = `${groupId}-prompt`;
    const extra = renderExtra?.(questionIndex, promptId);
    const describedBy = [extra?.describedBy, showExplanation ? explanationId : undefined]
      .filter((id) => id !== undefined)
      .join(' ');

    return (
      <div
        key={groupId}
        className="rounded-lg border border-border/70 bg-card px-4 py-3 leading-relaxed"
      >
        <div className="grid grid-cols-[minmax(0,1fr)_2.5rem] items-start gap-2">
          <div className="min-w-0">
            <div
              className="text-base text-foreground"
              lang={questionLang}
              id={extra === undefined ? undefined : promptId}
            >
              {question.prompt}
            </div>
            <div className="mt-2">
              <ChoicePillGroup
                contentLang={questionLang}
                groupId={groupId}
                groupLabel={`Choose answer for question ${questionIndex + 1}`}
                onSelect={(optionIndex) => handleChoiceChange(questionIndex, optionIndex)}
                options={question.options}
                selectedIndex={state.values[questionIndex] ?? -1}
                stacked={stacked}
                describedBy={describedBy === '' ? undefined : describedBy}
                stacksWhenNarrow
                verdict={verdict}
              />
            </div>
            {extra?.content}
            <ItemExplanation
              id={explanationId}
              isShown={showExplanation}
              text={question.explanation}
              lang={explanationLang}
            />
          </div>
          <ResultSlot hasResult={verdict !== undefined} isCorrect={verdict === true} />
        </div>
      </div>
    );
  });

  const hasSelections = Object.keys(state.values).length > 0;
  const canReveal = canRevealAnswers({
    allowShowAnswers: options.allowShowAnswers,
    failedTries: state.failedChecks,
    showAnswersAfter: options.showAnswersAfter,
    total: nToSolve,
    nCorrect: state.nCorrect,
  });

  return (
    <>
      <div className="space-y-3">{cards}</div>

      <ProgressMeter correct={countOwnCorrect(state)} total={nToSolve} labels={labels} />

      <ExerciseFooter
        onCheck={handleCheck}
        checkDisabled={!hasSelections}
        onReset={handleReset}
        showReset={hasSelections || state.hasChecked}
        onShowAnswers={handleShowAnswers}
        showAnswers={canReveal}
        labels={labels}
      />
    </>
  );
}
```

- [ ] **Step 4: give `ItemExplanation` its optional language.** First add this to
      `ItemExplanation.test.tsx` as a new test (leave the others alone) and see it fail:

```tsx
test('carries a language only when the engine gives one (E69)', () => {
  const withLang = renderToStaticMarkup(<ItemExplanation id="x" isShown text="note" lang="fr" />);
  const without = renderToStaticMarkup(<ItemExplanation id="x" isShown text="note" />);
  expect(withLang).toContain('lang="fr"');
  expect(without).not.toContain('lang=');
});
```

Then add `lang?: string` to its props, `lang` to the parameters and `lang={lang}` to the `<p>`.
End the header comment with: "`annotated-reading` may state a language for its questions, and
then passes it here."

- [ ] **Step 5: reduce `RadioQuizExercise.tsx`.** Keep its header, adding: "The question list,
      its state, progress and footer live in `lib/ChoiceQuestions.tsx` since E69." The code
      becomes:

```tsx
import { ExerciseOptionsSchema } from '@/config/lo-schema';
import { ChoiceQuestions } from '@/exercises/lib/ChoiceQuestions';
import type { ExerciseComponentProps } from '@/exercises/lazy-registry';
import { TARGET_LANG } from '@/lib/lang';
import { RadioQuizExerciseConfigSchema } from './radio-quiz-schema';

export default function RadioQuizExercise({ config }: ExerciseComponentProps) {
  const parsed = RadioQuizExerciseConfigSchema.safeParse(config);
  if (!parsed.success) {
    return (
      <p className="text-sm text-destructive">
        Invalid <code>radio-quiz</code> config: {parsed.error.issues[0]?.message ?? 'parse error'}
      </p>
    );
  }

  const { content, labels, options } = parsed.data;
  return (
    <div className="flex flex-col gap-4">
      <ChoiceQuestions
        questions={content.questions}
        options={ExerciseOptionsSchema.parse(options ?? {})}
        labels={labels}
      />

      {content.footnote ? (
        <p className="text-sm text-muted-foreground" lang={TARGET_LANG}>
          {content.footnote}
        </p>
      ) : null}
    </div>
  );
}
```

- [ ] **Step 6: prove nothing changed**

Run: `bun run test -- src/exercises src/guards && bun run build && bunx playwright test e2e/exercise-flows.spec.ts e2e/choice-keyboard.spec.ts`
Expected: all pass. Then:
`git diff --stat HEAD -- src/exercises/radio-quiz ':!src/exercises/radio-quiz/RadioQuizExercise.tsx' e2e`
must print nothing: no test, snapshot or browser spec was edited. If guard i's source notes name
`RadioQuizExercise.tsx:211` and `:216`, point them at `ChoiceQuestions.tsx (prompt)` and
`(options)`.

- [ ] **Step 7: commit** `git add -A && git commit -m "refactor(radio-quiz): move the question list to lib/ChoiceQuestions (E69)"`

---

### Task 4: The hint matcher and the highlight

**Files:** create `annotated-text.ts`, `hint-ranges.ts` and their tests in
`src/exercises/annotated-reading/`; modify `rich-text-nodes.ts`, `RichText.tsx` and its test,
every file in `src/styles/` that defines `--hover-term`, and `token-contrast.test.ts`

- [ ] **Step 1: write the failing matcher tests** `hint-ranges.test.ts`

```ts
/** hint-ranges.test.ts — a hint is a quotation, matched as the learner reads it (spec §4). */
import { describe, expect, test } from 'vitest';
import { parseRichText } from '@/lo/rich-text/parse-rich-text';
import { matchSnippet } from './hint-ranges';
import { readText } from './annotated-text';

const NOTE = '<a class="modal-link" href="#content" data-modal-target="n1">[1]</a>';
const WORD = '<span class="hover-term" data-hover-target="w">la lésine</span>';
const TEXT = [
  `La sottise, l’erreur, le péché, ${WORD}${NOTE},<br>Occupent nos <em>esprits</em> et nos corps,`,
  'Et le riche métal de notre volonté<br>Est tout vaporisé. Et le riche !',
].map((entry) => parseRichText(entry));

const match = (snippet: string) => matchSnippet(TEXT, parseRichText(snippet));
/** The words a match covers, read back out of the text. */
const quoted = (snippet: string): string | undefined => {
  const found = match(snippet);
  if (found.kind !== 'match') return undefined;
  const { entry, start, end } = found.range;
  return readText(TEXT[entry]).slice(start, end);
};

describe('matchSnippet', () => {
  test.each([
    ['part of a line', 'l’erreur, le péché', 'l’erreur, le péché'],
    ['a whole line', 'Et le riche métal de notre volonté', 'Et le riche métal de notre volonté'],
    ['across a line break', 'notre volonté<br>Est tout', 'notre volonté\nEst tout'],
    [
      'across a hover word and a note',
      'péché, la lésine,<br>Occupent',
      'péché, la lésine,\nOccupent',
    ],
    ['across emphasis', 'nos esprits et', 'nos esprits et'],
    ['runs of spaces as one', 'le   riche  métal', 'le riche métal'],
  ])('finds %s', (_name, snippet, expected) => {
    expect(quoted(snippet)).toBe(expected);
  });

  test.each([
    ['another accent', 'le peché'],
    ['another capital', 'la sottise'],
    ['other punctuation', "l'erreur"],
    ['words from two entries', 'nos corps, Et le riche métal'],
    ['nothing at all', ' '],
  ])('refuses %s', (_name, snippet) => {
    expect(match(snippet)).toEqual({ kind: 'none' });
  });

  test('counts a repeat over the whole text', () => {
    expect(match('Et le riche')).toEqual({ kind: 'many', count: 2 });
  });

  test('a no-break space in the text matches an ordinary one', () => {
    const text = [parseRichText('Quoi\u00a0! dit-il')];
    expect(matchSnippet(text, parseRichText('Quoi ! dit')).kind).toBe('match');
  });
});
```

- [ ] **Step 2: write the failing node tests** `annotated-text.test.ts`

```ts
/** annotated-text.test.ts — notes, glossary words and highlights over parsed text (E69). */
import { expect, test } from 'vitest';
import { parseRichText } from '@/lo/rich-text/parse-rich-text';
import { collectGlossary, hasNotes, presentEntry, readText } from './annotated-text';

const link = (label: string) =>
  `<a class="modal-link" href="#content" data-modal-target="n1">${label}</a>`;
const word = (id: string, label: string) =>
  `<span class="hover-term" data-hover-target="${id}">${label}</span>`;

test('only a popup link that is a number in brackets is a note', () => {
  expect(hasNotes([parseRichText(`a ${link('[12]')}`)])).toBe(true);
  expect(hasNotes([parseRichText(`a ${link('see [12]')}`)])).toBe(false);
});

test('reads text without notes, a break as a new line', () => {
  expect(readText(parseRichText(`uno${link('[1]')}<br><em>dos</em>`))).toBe('uno\ndos');
});

test('hides a note without moving the nodes after it', () => {
  const nodes = parseRichText(`uno${link('[1]')} dos`);
  const hidden = presentEntry(nodes, [], false);
  expect(hidden).toHaveLength(nodes.length);
  expect(JSON.stringify(hidden)).not.toContain('modalLink');
  expect(presentEntry(nodes, [], true)).toEqual(nodes);
});

test('marks a range across a hover word, splitting it by node', () => {
  const nodes = parseRichText(`uno ${word('w', 'dos')} tres`);
  const marked = presentEntry(nodes, [{ entry: 0, start: 2, end: 9 }], false);
  expect(marked).toMatchObject([
    { kind: 'text', marked: [[2, 4]] },
    { kind: 'hoverTerm', children: [{ marked: [[0, 3]] }] },
    { kind: 'text', marked: [[0, 2]] },
  ]);
});

test('joins ranges that overlap, so no word is marked twice', () => {
  const ranges = [
    { entry: 0, start: 4, end: 8 },
    { entry: 0, start: 0, end: 5 },
  ];
  expect(presentEntry(parseRichText('uno dos tres'), ranges, false)).toMatchObject([
    { marked: [[0, 8]] },
  ]);
});

test('lists each hover word once, in order of first use', () => {
  const text = [
    parseRichText(`${word('b', 'be')} ${word('a', 'a')}`),
    parseRichText(word('b', 'B')),
  ];
  expect(collectGlossary(text)).toEqual([
    { target: 'b', word: 'be' },
    { target: 'a', word: 'a' },
  ]);
});
```

Run: `bun run test -- src/exercises/annotated-reading`. Expected: both files fail on the
missing modules.

- [ ] **Step 3: let a text node carry marks.** In `rich-text-nodes.ts`:

```ts
/** Plain text, with entities already decoded. */
export interface TextNode {
  readonly kind: 'text';
  readonly value: string;
  /**
   * Parts of `value` to highlight, as [start, end) offsets in order. Never authored or parsed:
   * `annotated-reading` adds them while a hint is on (E69).
   */
  readonly marked?: readonly (readonly [number, number])[];
}
```

In `RichText.tsx`, the `text` case becomes `return node.marked === undefined ? node.value :
markedText(node.value, node.marked);`, with this above `RichTextNodeView`:

```tsx
/** `value` with each marked part in a `<mark>` (a hint in annotated-reading, E69). */
function markedText(value: string, marked: readonly (readonly [number, number])[]): ReactNode {
  return marked.map(([start, end], index) => (
    <Fragment key={start}>
      {value.slice(index === 0 ? 0 : marked[index - 1][1], start)}
      <mark className="hint-mark">{value.slice(start, end)}</mark>
      {index === marked.length - 1 ? value.slice(end) : null}
    </Fragment>
  ));
}
```

Import `Fragment` and `type ReactNode` from `react`. First add this to `RichText.test.tsx` and
see it fail:

```tsx
test('a text node with marks wraps exactly those parts in <mark>', () => {
  const html = render([
    {
      kind: 'text',
      value: 'uno dos tres',
      marked: [
        [0, 3],
        [8, 12],
      ],
    },
  ]);
  expect(html).toBe('<mark class="hint-mark">uno</mark> dos <mark class="hint-mark">tres</mark>');
});
```

- [ ] **Step 4: write `annotated-text.ts`**

```ts
/**
 * annotated-text.ts — what `annotated-reading` needs to know about its parsed text (E69): which
 * popup links are notes, the text as the learner reads it, the glossary words, and the nodes
 * to draw with notes hidden and hints marked. Pure. In the main bundle, through the static
 * part, so it stays small; the matcher is apart, in hint-ranges.ts.
 */
import { isParentNode, type RichTextNode, type TextNode } from '@/lo/rich-text/rich-text-nodes';

export type TextEntry = readonly RichTextNode[];

/** Row 1 of the Translation view's shared rows is the translation's title. */
const FIRST_ENTRY_ROW = 2;
/** The grid row of entry `index`, of the text or of its translation. */
export const entryRow = (index: number): number => index + FIRST_ENTRY_ROW;

/** Part of one entry, as [start, end) offsets into its `readText`. */
export interface HintRange {
  readonly entry: number;
  readonly start: number;
  readonly end: number;
}

const NOTE_LABEL = /^\[\d+\]$/;
/** Stands in for a hidden note, so the nodes after it keep their index and their state. */
const HIDDEN_NOTE: TextNode = { kind: 'text', value: '' };

/** A numbered note: a popup link whose whole label is a number in square brackets. */
function isNote(node: RichTextNode): boolean {
  return node.kind === 'modalLink' && NOTE_LABEL.test(readText(node.children).trim());
}

/** The words of `nodes` as read: no tags, no notes, `<br>` as "\n", any space as " ". */
export function readText(nodes: TextEntry): string {
  return nodes
    .map((node) => {
      if (node.kind === 'text') return node.value.replace(/\s/g, ' ');
      if (node.kind === 'break') return '\n';
      return isParentNode(node) && !isNote(node) ? readText(node.children) : '';
    })
    .join('');
}

const someNode = (nodes: TextEntry, test: (node: RichTextNode) => boolean): boolean =>
  nodes.some((node) => test(node) || (isParentNode(node) && someNode(node.children, test)));

/** Whether any entry has a numbered note. */
export const hasNotes = (text: readonly TextEntry[]): boolean =>
  text.some((nodes) => someNode(nodes, isNote));

export interface GlossaryWord {
  /** The hover card's id. */
  readonly target: string;
  /** The word as it stands in the text, for a card with no title. */
  readonly word: string;
}

/** Every hover word in the text, once each, in order of first use. */
export function collectGlossary(text: readonly TextEntry[]): readonly GlossaryWord[] {
  const visit = (nodes: TextEntry): GlossaryWord[] =>
    nodes.flatMap((node) => {
      if (node.kind === 'hoverTerm')
        return [{ target: node.target, word: readText(node.children) }];
      return isParentNode(node) ? visit(node.children) : [];
    });
  const words = text.flatMap(visit);
  return words.filter(
    ({ target }, index) => words.findIndex((other) => other.target === target) === index,
  );
}

/** Ranges in order, with overlapping ones joined. */
function joined(ranges: readonly HintRange[]): readonly HintRange[] {
  return [...ranges]
    .sort((a, b) => a.start - b.start)
    .reduce<readonly HintRange[]>((done, range) => {
      const last = done.at(-1);
      if (last === undefined || range.start > last.end) return [...done, range];
      return [...done.slice(0, -1), { ...last, end: Math.max(last.end, range.end) }];
    }, []);
}

/** One entry ready to draw: notes shown or hidden, `ranges` marked. */
export function presentEntry(
  nodes: TextEntry,
  ranges: readonly HintRange[],
  showNotes: boolean,
): TextEntry {
  const marks = joined(ranges);
  let at = 0;
  const visit = (list: TextEntry): TextEntry =>
    list.map((node): RichTextNode => {
      if (isNote(node)) return showNotes ? node : HIDDEN_NOTE;
      if (node.kind === 'break') {
        at += 1;
        return node;
      }
      if (node.kind === 'text') {
        const from = at;
        at += node.value.length;
        const marked = marks
          .map(
            ({ start, end }) => [Math.max(start, from) - from, Math.min(end, at) - from] as const,
          )
          .filter(([start, end]) => start < end);
        return marked.length === 0 ? node : { ...node, marked };
      }
      return isParentNode(node) ? { ...node, children: visit(node.children) } : node;
    });
  return visit(nodes);
}
```

- [ ] **Step 5: write `hint-ranges.ts`**

```ts
/**
 * hint-ranges.ts — find a quoted hint in the text (spec §4). Used by the schema, so a hint that
 * is missing or ambiguous fails the build, and by the view, so both agree on what is
 * highlighted. Runs of spaces count as one and spaces beside a line break do not count;
 * everything else must match exactly.
 */
import { readText, type HintRange, type TextEntry } from './annotated-text';

export type HintMatch =
  | { readonly kind: 'match'; readonly range: HintRange }
  | { readonly kind: 'none' }
  | { readonly kind: 'many'; readonly count: number };

/** `raw` with its spacing folded, and where each kept character stood in `raw`. */
function fold(raw: string): { text: string; at: readonly number[] } {
  const kept: { char: string; at: number }[] = [];
  const dropSpace = () => {
    if (kept.at(-1)?.char === ' ') kept.pop();
  };
  Array.from({ length: raw.length }, (_, at) => at).forEach((at) => {
    const char = raw[at];
    if (char === '\n') dropSpace();
    const last = kept.at(-1)?.char;
    if (char === ' ' && (last === undefined || last === ' ' || last === '\n')) return;
    kept.push({ char, at });
  });
  dropSpace();
  return { text: kept.map(({ char }) => char).join(''), at: kept.map(({ at }) => at) };
}

/** Every place `needle` starts in `text`, overlapping ones included. */
function startsOf(text: string, needle: string): readonly number[] {
  const starts: number[] = [];
  for (let at = text.indexOf(needle); at !== -1; at = text.indexOf(needle, at + 1)) starts.push(at);
  return starts;
}

/** Where `snippet` stands in `text`: once, nowhere, or in several places. */
export function matchSnippet(text: readonly TextEntry[], snippet: TextEntry): HintMatch {
  const needle = fold(readText(snippet)).text.replace(/^\n+|\n+$/g, '');
  if (needle === '') return { kind: 'none' };
  const found = text.flatMap((nodes, entry) => {
    const folded = fold(readText(nodes));
    return startsOf(folded.text, needle).map((start) => ({
      entry,
      start: folded.at[start],
      end: folded.at[start + needle.length - 1] + 1,
    }));
  });
  const [range] = found;
  if (range === undefined) return { kind: 'none' };
  return found.length === 1 ? { kind: 'match', range } : { kind: 'many', count: found.length };
}

/** The ranges of a question's snippets. The schema has checked that each occurs once. */
export function hintRanges(
  text: readonly TextEntry[],
  hint: readonly TextEntry[],
): readonly HintRange[] {
  return hint.flatMap((snippet) => {
    const match = matchSnippet(text, snippet);
    return match.kind === 'match' ? [match.range] : [];
  });
}
```

Run: `bun run test -- src/exercises/annotated-reading src/lo/rich-text`. Expected: pass.

- [ ] **Step 6: test the highlight colour first.** Add to `token-contrast.test.ts`:

```ts
// E69: a hint's highlight. Body text, a hover word and emphasis must all stay readable on it,
// and its line must stand out from the page, since the tint alone is faint.
describe('the hint highlight, in every token file', () => {
  for (const file of TOKEN_FILES) {
    for (const block of ['root', 'dark'] as const) {
      const ratio = (on: string, ground: string): number => {
        const tokens = readTokenBlock(palette, read(file), block);
        return contrastRatio(toHex(resolveToken(on, tokens)), toHex(resolveToken(ground, tokens)));
      };
      for (const on of ['--foreground', '--hover-term', '--emphasis']) {
        it(`${file} ${block}: ${on} clears AA on --hint-mark`, () => {
          expect(ratio(on, '--hint-mark')).toBeGreaterThanOrEqual(AA_TEXT);
        });
      }
      it(`${file} ${block}: the line under it clears 3:1 on --card`, () => {
        expect(ratio('--hint-mark-line', '--card')).toBeGreaterThanOrEqual(3);
      });
    }
  }
});
```

Expected: fails with `--hint-mark` unknown.

- [ ] **Step 7: add the tokens.** In `tokens.css` and every `tokens-variant-*.css`, after
      `--hover-term` in the light block:

```css
/* A hint's highlight in a text (E69): hover words 5.7:1 and emphasis 5.1:1 on it. */
--hint-mark: color-mix(in oklab, var(--cam-blue) 30%, var(--white));
--hint-mark-line: var(--cam-dark-blue);
```

and in the dark block:

```css
/* A hint's highlight, dark theme: hover words 5.0:1 and emphasis 6.1:1 on it. */
--hint-mark: color-mix(in oklab, var(--amber-deep) 45%, var(--slate-4));
--hint-mark-line: var(--cam-blue);
```

Run: `bun run test -- src/styles src/guards src/sandbox`. Expected: pass. These tints were measured
in every token file while planning; the 3:1 line was not, so if a preset fails it, use that
preset's `--ring`.

- [ ] **Step 8: commit** `git add -A && git commit -m "feat(annotated-reading): hint matcher and highlight (E69)"`

---

### Task 5: The schema

**Files:** create `annotated-reading-schema.ts` and its test; modify `radio-quiz-schema.ts`
(exports only)

- [ ] **Step 1: write the failing test**

```ts
/** annotated-reading-schema.test.ts — the config of spec §3 and its refusals. */
import { describe, expect, test } from 'vitest';
import { AnnotatedReadingExerciseConfigSchema } from './annotated-reading-schema';

const question = {
  prompt: 'How do we feed our ‘aimable remorse’?',
  options: ['*Like beggars who feed their vermin', 'Like vermin that feed off religious folk'],
};
const content = {
  instructions: 'Read the poem, then answer the questions.',
  text: [
    'La sottise, l’erreur, le péché, <span class="hover-term" data-hover-target="la-lesine">la lésine</span><a class="modal-link" href="#content" data-modal-target="au-lecteur-note-1">[1]</a>,<br>Occupent nos esprits et travaillent nos corps,<br>Et nous alimentons nos aimables remords,<br>Comme les mendiants nourrissent leur vermine.',
  ],
  source: '<em>Les Fleurs du mal</em>, 1857.',
  questionsLang: 'en',
  questions: [
    {
      ...question,
      hint: [
        'Et nous alimentons nos aimables remords,<br>Comme les mendiants nourrissent leur vermine.',
      ],
    },
  ],
  translation: { modal: 'au-lecteur-translation' },
};
const parse = (changes: object) =>
  AnnotatedReadingExerciseConfigSchema.safeParse({
    type: 'annotated-reading',
    content: { ...content, ...changes },
  });
const messages = (changes: object): string =>
  parse(changes)
    .error?.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('\n') ?? '';

test('accepts the spec’s example, and the smallest exercise', () => {
  expect(messages({})).toBe('');
  const minimal = { type: 'annotated-reading', content: { text: ['Uno.'], questions: [question] } };
  expect(AnnotatedReadingExerciseConfigSchema.safeParse(minimal).success).toBe(true);
});

describe('refuses, naming the place', () => {
  test.each([
    ['no text', { text: [] }, /content\.text/],
    ['a heading in the text', { text: ['<h3>Uno</h3>'] }, /content\.text\.0/],
    [
      'audio in the text',
      { text: ['Uno <span data-audio="audio/a.mp3"></span>'] },
      /content\.text\.0/,
    ],
    ['no questions', { questions: [] }, /content\.questions/],
    ['an unknown key', { footnote: 'x' }, /footnote/],
    ['a misspelt hint', { questions: [{ ...question, hints: ['x'] }] }, /hints/],
    ['audio on a question', { questions: [{ ...question, audio: 'a.mp3' }] }, /audio/],
    ['two right answers', { questions: [{ ...question, options: ['*a', '*b'] }] }, /exactly one/],
    [
      'two answers alike',
      { questions: [{ ...question, options: ['*a', 'a'] }] },
      /question 1 offers/,
    ],
    ['an unknown language', { questionsLang: 'zz-nope' }, /content\.questionsLang/],
    ['a translation with no popup', { translation: {} }, /content\.translation\.modal/],
  ])('%s', (_name, changes, expected) => {
    expect(messages(changes)).toMatch(expected);
  });

  test('a hint that is not in the text, naming question and snippet', () => {
    const text = messages({
      questions: [question, { ...question, hint: ['nos aimables remord s'] }],
    });
    expect(text).toMatch(/content\.questions\.1\.hint\.0: question 2.*“nos aimables remord s”/);
  });

  test('a hint that is there twice, asking for more of the line', () => {
    const text = messages({ questions: [{ ...question, hint: ['nos'] }] });
    expect(text).toMatch(/question 1.*“nos”.*3 times.*quote more of the line/);
  });
});
```

In the "audio in the text" row, use whatever markup `parse-rich-text.test.ts` uses for an inline
speaker, so the test fails for the audio and not for the tag. Run it: expected, missing module.

- [ ] **Step 2: share two checks from `radio-quiz-schema.ts`.** Add `export` to `countStarred`,
      and move the body of the `superRefine` loop into an exported function that the
      `superRefine` then calls:

```ts
/** What is wrong with question `index`'s options as the learner sees them (TODO §E42). */
export function optionProblems(options: readonly string[], index: number): string[] {
  return choiceLabelProblems(
    `question ${index + 1}`,
    options.map((option) => ({
      label: option.startsWith(STAR) ? option.slice(STAR.length) : option,
      marked: option.startsWith(STAR),
    })),
  );
}
```

- [ ] **Step 3: write the schema**

```ts
/**
 * annotated-reading-schema.ts — the `content` of an `annotated-reading` exercise (spec §3, §4).
 * Every object is strict, so a misspelt `hint` fails the build instead of vanishing. Rich
 * text comes out parsed. The parser throws, and an error thrown inside a Zod transform would
 * lose the file's name, so each one becomes an issue at its own field.
 *
 * What a link points AT is checked by the loader (annotated-reading-links.ts), which knows the
 * lesson's popups and hover cards.
 */
import { z } from 'zod';
import { ExerciseConfigSchema } from '@/config/lo-schema';
import { instructionsField } from '@/exercises/lib/instructions';
import {
  countStarred,
  optionProblems,
  RadioQuizQuestionSchema,
} from '@/exercises/radio-quiz/radio-quiz-schema';
import { langInfo } from '@/lib/lang-dir';
import { parseRichText } from '@/lo/rich-text/parse-rich-text';
import { collectAudioPaths } from '@/lo/rich-text/rich-text-nodes';
import { readText } from './annotated-text';
import { matchSnippet } from './hint-ranges';

/** Run `read`, turning what it throws into an issue at this field. */
function orIssue<T>(read: () => T, ctx: z.RefinementCtx): T {
  try {
    return read();
  } catch (error) {
    ctx.addIssue({ code: 'custom', message: (error as Error).message });
    return z.NEVER;
  }
}

const inlineText = z
  .string()
  .min(1)
  .transform((html, ctx) =>
    orIssue(() => {
      const nodes = parseRichText(html);
      if (collectAudioPaths(nodes).length > 0) {
        throw new Error('annotated-reading text cannot hold audio');
      }
      return nodes;
    }, ctx),
  );

const { prompt, options, explanation } = RadioQuizQuestionSchema.shape;

/** `radio-quiz`'s question without the `audio` it never plays, plus a hint. */
const QuestionSchema = z
  .strictObject({ prompt, options, explanation, hint: z.array(inlineText).min(1).optional() })
  .refine((question) => countStarred(question.options) === 1, {
    message: 'Each question must mark exactly one option correct with a leading "*".',
    path: ['options'],
  });

const langCode = z
  .string()
  .min(1)
  .superRefine((tag, ctx) => {
    orIssue(() => langInfo(tag), ctx);
  });

export const AnnotatedReadingContentSchema = z
  .strictObject({
    ...instructionsField,
    text: z.array(inlineText).min(1),
    source: inlineText.optional(),
    questionsLang: langCode.optional(),
    questions: z.array(QuestionSchema).min(1),
    translation: z.strictObject({ modal: z.string().min(1) }).optional(),
  })
  .superRefine((content, ctx) => {
    content.questions.forEach((question, index) => {
      for (const message of optionProblems(question.options, index)) {
        ctx.addIssue({ code: 'custom', message, path: ['questions', index, 'options'] });
      }
      (question.hint ?? []).forEach((snippet, at) => {
        const match = matchSnippet(content.text, snippet);
        if (match.kind === 'match') return;
        const quote = `question ${index + 1}: the hint “${readText(snippet).replaceAll('\n', ' / ')}”`;
        ctx.addIssue({
          code: 'custom',
          path: ['questions', index, 'hint', at],
          message:
            match.kind === 'none'
              ? `${quote} is not in any one entry of the text — copy it exactly, without note numbers`
              : `${quote} is in the text ${match.count} times — quote more of the line`,
        });
      });
    });
  });
export type AnnotatedReadingContent = z.infer<typeof AnnotatedReadingContentSchema>;

export const AnnotatedReadingExerciseConfigSchema = ExerciseConfigSchema.extend({
  type: z.literal('annotated-reading'),
  content: AnnotatedReadingContentSchema,
});
export type AnnotatedReadingExerciseConfig = z.infer<typeof AnnotatedReadingExerciseConfigSchema>;
```

- [ ] **Step 4: see it pass** — `bun run test -- src/exercises/annotated-reading src/exercises/radio-quiz`
      — and **commit** `git add -A && git commit -m "feat(annotated-reading): config schema with checked hints (E69)"`

---

### Task 6: The loader's link checks

**Files:** create `annotated-reading-links.ts` and its test; modify `assemble-lo.ts` and its test

- [ ] **Step 1: write the failing test** `annotated-reading-links.test.ts`

```ts
/** annotated-reading-links.test.ts — what an exercise's text points at must exist (spec §7). */
import { expect, test } from 'vitest';
import { parseRichTextEntry } from '@/lo/rich-text/parse-rich-text-entry';
import { annotatedReadingLinkProblem } from './annotated-reading-links';

const modal = (id: string, ...content: string[]) => ({
  id,
  title: id,
  content: content.map((entry) => parseRichTextEntry(entry)),
});
const popups = {
  modals: { n1: modal('n1', 'Note.'), t: modal('t', 'One.', 'Two.') },
  hovers: {
    w: { id: 'w', content: [[{ kind: 'text' as const, value: 'word' }]] },
    p: { id: 'p', path: 'a/b.json', content: [] },
  },
};
const link = (id: string) =>
  `<a class="modal-link" href="#content" data-modal-target="${id}">[1]</a>`;
const hover = (id: string) => `<span class="hover-term" data-hover-target="${id}">palabra</span>`;
const problem = (changes: object) =>
  annotatedReadingLinkProblem(
    {
      type: 'annotated-reading',
      content: {
        text: [`Uno ${link('n1')} ${hover('w')}`, 'Dos'],
        questions: [{ prompt: '¿?', options: ['*a', 'b'] }],
        translation: { modal: 't' },
        ...changes,
      },
    },
    popups,
  );

test('accepts declared links, and a translation with one entry per stanza', () => {
  expect(problem({})).toBeUndefined();
});

test('accepts one entry more, for a credit line', () => {
  expect(problem({ text: ['Uno'] })).toBeUndefined();
});

test.each([
  ['an undeclared popup in the text', { text: [link('x'), 'Dos'] }, /popup "x"/],
  ['an undeclared popup in the source', { source: link('x') }, /popup "x"/],
  ['an undeclared hover card', { text: [hover('x'), 'Dos'] }, /hover card "x"/],
  ['a hover card with only a path', { text: [hover('p'), 'Dos'] }, /"p".*no definition/],
  ['an undeclared translation', { translation: { modal: 'x' } }, /translation.*"x"/],
  ['too few entries', { text: ['1', '2', '3'] }, /2 entries.*3 or 4/],
])('refuses %s', (_name, changes, expected) => {
  expect(problem(changes)).toMatch(expected);
});

test('refuses too many entries, and anything but paragraphs', () => {
  const withT = (...content: string[]) =>
    annotatedReadingLinkProblem(
      {
        type: 'annotated-reading',
        content: {
          text: ['Uno'],
          questions: [{ prompt: '¿?', options: ['*a', 'b'] }],
          translation: { modal: 't' },
        },
      },
      { ...popups, modals: { t: modal('t', ...content) } },
    );
  expect(withT('1', '2', '3')).toMatch(/3 entries.*1 or 2/);
  expect(withT('<ul><li>1</li></ul>')).toMatch(/only paragraphs/);
});
```

- [ ] **Step 2: write `annotated-reading-links.ts`**

```ts
/**
 * annotated-reading-links.ts — checks what an `annotated-reading` exercise points at: its notes,
 * popup links, hover words and translation (spec §7). Run by the Node reader only, through
 * exercise-links.ts, so none of it reaches the browser.
 */
import type { ExercisePopups } from '@/lo/assemble-lo';
import {
  collectHoverTargets,
  collectModalTargets,
  type RichTextNode,
} from '@/lo/rich-text/rich-text-nodes';
import {
  AnnotatedReadingExerciseConfigSchema,
  type AnnotatedReadingContent,
} from './annotated-reading-schema';

function translationProblem(
  { text, translation }: AnnotatedReadingContent,
  { modals }: ExercisePopups,
): string | undefined {
  if (translation === undefined) return undefined;
  const modal = modals[translation.modal];
  if (modal === undefined) {
    return `its translation names popup "${translation.modal}", which lo.json does not declare`;
  }
  if (modal.content.some((entry) => entry.kind !== 'paragraph')) {
    return `its translation, popup "${modal.id}", may hold only paragraphs: one per entry of the text`;
  }
  const count = modal.content.length;
  if (count !== text.length && count !== text.length + 1) {
    return `its translation, popup "${modal.id}", has ${count} entries; the text needs ${text.length} or ${text.length + 1} (the last a credit line)`;
  }
  return undefined;
}

/** The first thing wrong with what the exercise links to, or undefined. */
export function annotatedReadingLinkProblem(
  config: unknown,
  popups: ExercisePopups,
): string | undefined {
  const { content } = AnnotatedReadingExerciseConfigSchema.parse(config);
  const inText = content.text.flat();
  const all: readonly RichTextNode[] = [...inText, ...(content.source ?? [])];

  const modal = collectModalTargets(all).find((id) => !(id in popups.modals));
  if (modal !== undefined) return `it links to popup "${modal}", which lo.json does not declare`;
  const hover = collectHoverTargets(all).find((id) => !(id in popups.hovers));
  if (hover !== undefined) return `it uses hover card "${hover}", which lo.json does not declare`;
  const empty = collectHoverTargets(inText).find((id) => popups.hovers[id].content.length === 0);
  if (empty !== undefined) {
    return `hover card "${empty}" has no definition to list in the glossary: give it a content line`;
  }
  return translationProblem(content, popups);
}
```

- [ ] **Step 3: write the failing loader test**, added to `src/lo/assemble-lo.test.ts`. Build
      the tree with that file's own helper for a lesson with one exercise:

```ts
test('an exercise link problem stops the load, naming the file (E69)', () => {
  const tree = {
    manifest: {
      title: 'T',
      sections: [{ id: 's', label: 'S', exercises: ['01-select'] }],
    },
    blocks: {},
    exercises: { '01-select': { type: 'select', title: 'E', content: {} } },
  };
  const check = () => 'it links to popup "x", which lo.json does not declare';
  expect(() => assembleLo('lo-01-a', tree, undefined, undefined, check)).toThrow(
    'lo-config/lo-01-a/exercises/01-select/exercise.json: it links to popup "x"',
  );
  expect(() => assembleLo('lo-01-a', tree)).not.toThrow();
});
```

- [ ] **Step 4: add the hook** in `assemble-lo.ts`, after `ExerciseSchemaLookup`:

```ts
/** The lesson's popups and hover cards, as an exercise's links see them. */
export interface ExercisePopups {
  readonly modals: Readonly<Record<string, ModalContent>>;
  readonly hovers: Readonly<Record<string, HoverContent>>;
}

/**
 * What is wrong with the popups an exercise points at, if anything: `exerciseLinkProblem` from
 * `src/exercises/exercise-links.ts`. Passed in for the same reason as `ExerciseSchemaLookup`.
 */
export type ExerciseLinkCheck = (
  config: LoExerciseConfig,
  popups: ExercisePopups,
) => string | undefined;
```

`assembleLo` takes a last parameter `exerciseLinks?: ExerciseLinkCheck` (add its `@param` line),
and `loadExercise` gains this before `return config;`:

```ts
const problem = exerciseLinks?.(config, { modals, hovers });
if (problem !== undefined) throw new Error(`${filePath}: ${problem}`);
```

`load-lo-disk.ts` starts passing it in Task 9, once the type exists.

- [ ] **Step 5: see it pass** — `bun run test -- src/exercises/annotated-reading src/lo` — and
      **commit** `git add -A && git commit -m "feat(loader): check the popups an exercise links to (E69)"`

---

### Task 7: The text without JavaScript

**Files:** create `AnnotatedText.tsx`, `AnnotatedReadingFrame.tsx`, `AnnotatedReadingStatic.tsx`
and its test, `annotated-reading.css` and its test, `src/exercises/static-parts.ts`; modify
`ExerciseHost.tsx`, `ui-strings.ts`

- [ ] **Step 1: write the failing tests.** `AnnotatedReadingStatic.test.tsx`:

```tsx
/** AnnotatedReadingStatic.test.tsx — the text is on the page before any JavaScript (spec §6). */
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { TARGET_LANG } from '@/lib/lang';
import { ModalProvider } from '@/lo/rich-text/modal/ModalProvider';
import { AnnotatedReadingStatic } from './AnnotatedReadingStatic';

const NOTE = '<a class="modal-link" href="#content" data-modal-target="n1">[1]</a>';
const render = (config: unknown, children: ReactNode = <p>message</p>) =>
  renderToStaticMarkup(
    <ModalProvider modals={{}}>
      <AnnotatedReadingStatic config={config}>{children}</AnnotatedReadingStatic>
    </ModalProvider>,
  );

test('holds the whole text, its source and the message, and no notes', () => {
  const html = render({
    content: { text: [`Uno${NOTE}<br>dos`, 'Tres'], source: '<em>Libro</em>' },
  });
  expect(html).toContain('Uno<br/>dos');
  expect(html).toContain('Tres');
  expect(html).toContain('<em>Libro</em>');
  expect(html).toContain('<p>message</p>');
  expect(html).not.toContain('[1]');
  expect(html.match(new RegExp(`lang="${TARGET_LANG}"`, 'g'))).toHaveLength(2);
});

test.each([
  [{}],
  [{ content: {} }],
  [{ content: { text: 'x' } }],
  [{ content: { text: ['<b>'] } }],
])('shows only the message when the text cannot be read: %j', (config) => {
  expect(render(config)).toBe('<p>message</p>');
});
```

`src/exercises/lib/ExerciseHost.static-part.test.tsx`:

```tsx
/** ExerciseHost.static-part.test.tsx — a type may show something before its engine (E69). */
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vitest';
import { ExerciseHost } from './ExerciseHost';

vi.mock('@/exercises/static-parts', () => ({
  getStaticPart: (type: string) =>
    type === 'reading'
      ? ({ children }: { children: ReactNode }) => <section>static {children}</section>
      : undefined,
}));

test('wraps the message in the type’s static part, and leaves other types alone', () => {
  const html = (type: 'reading' | 'select') =>
    renderToStaticMarkup(<ExerciseHost type={type} config={{ content: {} }} />);
  expect(html('reading')).toMatch(/<section>static <p[^>]*>This exercise needs JavaScript/);
  expect(html('select')).not.toContain('<section>');
});
```

`annotated-reading-css.test.ts`:

```ts
/** annotated-reading-css.test.ts — the layout rules the browser specs rely on (E69). */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';

const css = readFileSync(path.join(import.meta.dirname, 'annotated-reading.css'), 'utf8');

test('switches on the exercise’s own width, not the window’s', () => {
  expect(css).toMatch(/container: annotated-reading \/ inline-size;/);
  expect(css).toMatch(/@container annotated-reading \(width >= 48rem\)/);
});

test('a hidden panel stays hidden, whatever its layout', () => {
  expect(css).toContain('.annotated-reading-translation:not([hidden])');
});

test('the highlight is drawn from tokens', () => {
  expect(css).toMatch(/\.hint-mark\s*\{[^}]*var\(--hint-mark\)[^}]*var\(--hint-mark-line\)/);
});
```

- [ ] **Step 2: add the labels** to `UiStringsSchema` and `raw` in `ui-strings.ts`, under a
      comment "Annotated reading (E69)": `annotatedText: 'Text'`,
      `annotatedComprehension: 'Comprehension'`, `annotatedGlossary: 'Glossary'`,
      `annotatedTranslation: 'Translation'`, `annotatedHint: 'Hint'`,
      `annotatedShowNotes: 'Show annotations'`, `annotatedHideNotes: 'Hide annotations'`. Each is
      `z.string().min(1)` in the schema.

- [ ] **Step 3: write the shared pieces.** `AnnotatedText.tsx`:

```tsx
/**
 * AnnotatedText.tsx — the text of an `annotated-reading` exercise and its source line (E69), used
 * by the static page and by the engine. Each entry names its grid row, which only counts in
 * the Translation view, where entry N lines up with translation N; row 1 there is the title.
 */
import { LangProvider } from '@/components/lang/LangProvider';
import { TARGET_LANG } from '@/lib/lang';
import { RichText } from '@/lo/rich-text/RichText';
import { entryRow, presentEntry, type HintRange, type TextEntry } from './annotated-text';
import './annotated-reading.css';

interface AnnotatedTextProps {
  text: readonly TextEntry[];
  source?: TextEntry;
  showNotes?: boolean;
  ranges?: readonly HintRange[];
}

export function AnnotatedText({
  text,
  source,
  showNotes = false,
  ranges = [],
}: AnnotatedTextProps) {
  return (
    <>
      <LangProvider lang={TARGET_LANG}>
        {text.map((nodes, index) => (
          <p
            // Static authored config, never reordered — index keys are stable.
            key={index}
            className="rich-text-paragraph"
            lang={TARGET_LANG}
            style={{ gridRow: entryRow(index) }}
          >
            <RichText
              nodes={presentEntry(
                nodes,
                ranges.filter((range) => range.entry === index),
                showNotes,
              )}
            />
          </p>
        ))}
      </LangProvider>
      {source === undefined ? null : (
        <p
          className="rich-text-paragraph text-sm text-muted-foreground"
          style={{ gridRow: entryRow(text.length) }}
        >
          <RichText nodes={presentEntry(source, [], showNotes)} />
        </p>
      )}
    </>
  );
}
```

`AnnotatedReadingFrame.tsx`:

```tsx
/** AnnotatedReadingFrame.tsx — the grid the static page and the engine both draw in (E69). */
import type { CSSProperties, ReactNode } from 'react';
import './annotated-reading.css';

export type AnnotatedReadingView = 'comprehension' | 'glossary' | 'translation';

/** The title's row and the last row (the source line, and the translation's credit). */
const EXTRA_ROWS = 2;

interface AnnotatedReadingFrameProps {
  view: AnnotatedReadingView;
  entryCount: number;
  children: ReactNode;
}

export function AnnotatedReadingFrame({ view, entryCount, children }: AnnotatedReadingFrameProps) {
  const style = { '--annotated-reading-rows': entryCount + EXTRA_ROWS } as CSSProperties;
  return (
    <div className="annotated-reading">
      <div className="annotated-reading-grid" data-view={view} style={style}>
        {children}
      </div>
    </div>
  );
}
```

`AnnotatedReadingStatic.tsx`:

```tsx
/**
 * AnnotatedReadingStatic.tsx — the text of an `annotated-reading` exercise before its engine
 * loads, or with no JavaScript at all (spec §6), with `children` where the panel will be. The
 * same grid as the engine, with room kept for its buttons, so the text does not jump.
 *
 * In the main bundle: it reads the config by hand, not with the Zod schema. A config it cannot
 * read shows `children` alone; the build has refused it already, and the engine names the fault.
 */
import type { ReactNode } from 'react';
import { parseRichText } from '@/lo/rich-text/parse-rich-text';
import { AnnotatedReadingFrame } from './AnnotatedReadingFrame';
import { AnnotatedText } from './AnnotatedText';
import { collectGlossary, hasNotes, type TextEntry } from './annotated-text';

interface StaticContent {
  readonly text: readonly TextEntry[];
  readonly source?: TextEntry;
  readonly hasTranslation: boolean;
}

function readContent(config: unknown): StaticContent | undefined {
  const content = (config as { content?: Record<string, unknown> } | null)?.content;
  const { text, source, translation } = content ?? {};
  if (!Array.isArray(text) || text.length === 0) return undefined;
  try {
    return {
      text: text.map((entry) => parseRichText(String(entry))),
      ...(typeof source === 'string' ? { source: parseRichText(source) } : {}),
      hasTranslation: translation !== undefined,
    };
  } catch {
    return undefined;
  }
}

interface AnnotatedReadingStaticProps {
  config: unknown;
  children: ReactNode;
}

export function AnnotatedReadingStatic({ config, children }: AnnotatedReadingStaticProps) {
  const content = readContent(config);
  if (content === undefined) return <>{children}</>;
  const { text, source, hasTranslation } = content;
  return (
    <AnnotatedReadingFrame view="comprehension" entryCount={text.length}>
      {hasNotes(text) ? <div className="annotated-reading-notes" /> : null}
      <div className="annotated-reading-text">
        <AnnotatedText text={text} source={source} />
      </div>
      {hasTranslation || collectGlossary(text).length > 0 ? (
        <div className="annotated-reading-views" />
      ) : null}
      <div className="annotated-reading-panel">{children}</div>
    </AnnotatedReadingFrame>
  );
}
```

- [ ] **Step 4: write `annotated-reading.css`**

```css
/* annotated-reading.css — a text beside its questions, glossary and translation (E69).
   Stacked until the exercise itself is 48rem wide, then two equal columns. */
@layer components {
  .annotated-reading {
    container: annotated-reading / inline-size;
  }

  .annotated-reading-notes,
  .annotated-reading-views {
    min-block-size: 2rem;
    margin-block-end: 1rem;
  }

  .annotated-reading-text,
  .annotated-reading-panel {
    min-inline-size: 0;
  }

  .annotated-reading-text > *,
  .annotated-reading-translation > * {
    margin-block-end: 1rem;
  }

  .hint-mark {
    background-color: var(--hint-mark);
    color: inherit;
    box-shadow: 0 0.125rem 0 var(--hint-mark-line);
  }

  /* A link's own colour does not reach 4.5:1 on the dark tint; its underline stays. */
  :is(.modal-link, .rich-text-link) .hint-mark {
    color: var(--foreground);
  }

  .annotated-reading-glossary dt {
    font-weight: 700;
  }

  .annotated-reading-glossary dd {
    margin-block-end: 0.75rem;
  }

  @container annotated-reading (width >= 48rem) {
    .annotated-reading-grid {
      /* Clear of the sticky site header (4.5rem and its border), or the debug pages'. */
      --annotated-reading-top: calc(var(--debug-header-height, 4.5625rem) + 1rem);

      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      column-gap: 1.5rem;
      align-items: start;
    }

    .annotated-reading-notes {
      grid-area: 1 / 1;
    }

    .annotated-reading-views {
      grid-area: 1 / 2;
    }

    .annotated-reading-panel {
      grid-area: 2 / 2;
    }

    /* The text follows the window, and scrolls inside itself when it is taller. */
    .annotated-reading-text {
      /* A hover card fits in half the exercise, less the column's gap and padding. */
      --hover-card-room: calc(50cqi - 3.5rem);

      grid-area: 2 / 1;
      position: sticky;
      inset-block-start: var(--annotated-reading-top);
      max-block-size: calc(100dvh - var(--annotated-reading-top) - 1rem);
      overflow-y: auto;
      padding-inline: 0.25rem 0.75rem;
    }

    .annotated-reading-text:focus-visible {
      outline: 2px solid var(--ring);
      outline-offset: -2px;
    }

    /* Translation: neither column scrolls; both share the grid's rows, so a stanza and its
       translation start level however long either is. */
    [data-view='translation'] .annotated-reading-text,
    [data-view='translation'] .annotated-reading-translation:not([hidden]) {
      display: grid;
      grid-template-rows: subgrid;
      grid-row: 2 / span var(--annotated-reading-rows);
      align-self: stretch;
      align-items: start;
    }

    [data-view='translation'] .annotated-reading-text {
      position: static;
      max-block-size: none;
      overflow: visible;
    }
  }
}
```

- [ ] **Step 5: wire the host.** `src/exercises/static-parts.ts`:

```ts
/**
 * static-parts.ts — what a type shows before its engine loads and without JavaScript (E69). A
 * type with no entry shows ExerciseHost's bare message. In the main bundle and in the Bun
 * prerender: keep parts small, and never import an engine or its schema here.
 */
import type { ComponentType, ReactNode } from 'react';
import type { ExerciseType } from '@/config/exercise-types';

export interface StaticPartProps {
  config: unknown;
  /** The message or loading note to show where the interactive part will be. */
  children: ReactNode;
}

const STATIC_PARTS: Partial<Record<ExerciseType, ComponentType<StaticPartProps>>> = {};

export function getStaticPart(type: ExerciseType): ComponentType<StaticPartProps> | undefined {
  return STATIC_PARTS[type];
}
```

In `ExerciseHost.tsx`, import `getStaticPart`, and before the `return`:

```tsx
// Before the engine: the message alone, or inside the type's static part (E69). The same
// element is the server's markup, the first client render and the loading fallback.
const StaticPart = getStaticPart(type);
const beforeEngine = (message: ReactNode) =>
  StaticPart === undefined ? message : <StaticPart config={config}>{message}</StaticPart>;
```

The fallback becomes `fallback={beforeEngine(<p className="text-muted-foreground">Loading…</p>)}`
and the message
`beforeEngine(<p className="text-muted-foreground">This exercise needs JavaScript to run.</p>)`.

- [ ] **Step 6: see it pass** — `bun run test -- src/exercises src/config src/guards && bun run lint && bun run lint:css`.
      Expected: pass, with `ExerciseHost.test.tsx` unedited.

- [ ] **Step 7: check decision M1.** This task is where the main file starts to grow. If the
      maintainer has not decided M1 yet, stop and ask. Do not raise the cap yourself. The final
      sizes are measured in Task 12.

- [ ] **Step 8: commit** `git add -A && git commit -m "feat(exercises): a static part shown before the engine loads (E69)"`

---

### Task 8: The view

**Files:** create `useIsScrollable.ts`, `HintControl.tsx`, `GlossaryView.tsx`,
`TranslationView.tsx`, `AnnotatedReadingExercise.tsx` and its test

- [ ] **Step 1: write the failing test** `AnnotatedReadingExercise.test.tsx`

```tsx
// @vitest-environment happy-dom
/**
 * AnnotatedReadingExercise.test.tsx — which buttons show, languages, hints and notes. Layout,
 * scrolling and focus are in e2e/debug/annotated-reading.spec.ts.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { HoverProvider } from '@/lo/rich-text/hover/hover-context';
import { ModalProvider } from '@/lo/rich-text/modal/ModalProvider';
import { parseRichText } from '@/lo/rich-text/parse-rich-text';
import { parseRichTextEntry } from '@/lo/rich-text/parse-rich-text-entry';
import AnnotatedReadingExercise from './AnnotatedReadingExercise';

const NOTE = '<a class="modal-link" href="#content" data-modal-target="n1">[1]</a>';
const WORD = '<span class="hover-term" data-hover-target="w">palabra</span>';
const plain = { text: ['Uno dos', 'Tres'], questions: [{ prompt: '¿A?', options: ['*a', 'b'] }] };
const full = {
  text: [`Uno ${WORD}${NOTE} dos`, 'Tres cuatro'],
  questionsLang: 'en',
  questions: [
    { prompt: 'A?', options: ['*a', 'b'], hint: ['palabra dos', 'Tres'] },
    { prompt: 'B?', options: ['*c', 'd'], hint: ['cuatro'] },
    { prompt: 'C?', options: ['*e', 'f'] },
  ],
  translation: { modal: 't' },
};
const modals = {
  n1: { id: 'n1', title: 'Note 1', content: [parseRichTextEntry('A note.')] },
  t: {
    id: 't',
    title: 'My translation',
    lang: 'en',
    content: ['One', 'Three'].map((e) => parseRichTextEntry(e)),
  },
};
const hovers = { w: { id: 'w', lang: 'en', content: [parseRichText('a word')] } };

let root: Root;
let host: HTMLElement;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function show(content: object): void {
  act(() =>
    root.render(
      <ModalProvider modals={modals}>
        <HoverProvider hovers={hovers}>
          <AnnotatedReadingExercise config={{ type: 'annotated-reading', content }} />
        </HoverProvider>
      </ModalProvider>,
    ),
  );
}
const named = (name: string): HTMLElement[] =>
  [...host.querySelectorAll<HTMLElement>('button')].filter((b) => b.textContent?.trim() === name);
const press = (name: string, index = 0): void => act(() => named(name)[index].click());
const marks = (): string[] => [...host.querySelectorAll('mark')].map((m) => m.textContent ?? '');

test('a plain text with questions has no view, note or hint buttons', () => {
  show(plain);
  expect(host.querySelector('[role="tablist"]')).toBeNull();
  expect(named('Show annotations')).toHaveLength(0);
  expect(named('Hint')).toHaveLength(0);
  expect(host.querySelectorAll('[role="radiogroup"]')).toHaveLength(1);
});

test('all three views are in the page, only the questions shown', () => {
  show(full);
  const tabs = [...host.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent);
  expect(tabs).toEqual(['Comprehension', 'Glossary', 'Translation']);
  const panels = [...host.querySelectorAll<HTMLElement>('[role="tabpanel"]')];
  expect(panels.map((panel) => panel.hidden)).toEqual([false, true, true]);
  expect(panels[1].textContent).toBe('palabraa word');
  expect(panels[2].textContent).toBe('My translationOneThree');
});

test('questions take the author’s language, the glossary word the course’s', () => {
  show(full);
  const langOf = (text: string) =>
    [...host.querySelectorAll('[lang]')].find((e) => e.textContent === text)?.getAttribute('lang');
  expect(langOf('A?')).toBe('en');
  expect(langOf('a word')).toBe('en');
});

test('a hint marks its lines, quotes them, and gives way to another', () => {
  show(full);
  press('Hint');
  expect(marks()).toEqual(['palabra', ' dos', 'Tres']);
  expect(named('Hint').map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
  const quote = host.querySelector('blockquote');
  expect(quote?.textContent).toContain('palabra dos');
  expect(host.querySelector('[role="radiogroup"]')?.getAttribute('aria-describedby')).toBe(
    quote?.id,
  );
  press('Hint', 1);
  expect(marks()).toEqual(['cuatro']);
  press('Hint', 1);
  expect(marks()).toEqual([]);
});

test('a hint clears on Reset and on a change of view', () => {
  show(full);
  act(() => host.querySelector<HTMLElement>('[role="radio"]')?.click());
  press('Hint');
  press('Reset');
  expect(marks()).toEqual([]);
  press('Hint');
  act(() => host.querySelectorAll<HTMLElement>('[role="tab"]')[1].click());
  expect(marks()).toEqual([]);
});

test('notes start hidden and are not in the page until shown', () => {
  show(full);
  expect(named('[1]')).toHaveLength(0);
  press('Show annotations');
  expect(named('[1]')).toHaveLength(1);
  press('Hide annotations');
  expect(named('[1]')).toHaveLength(0);
});

test('a bad config says what is wrong', () => {
  show({ text: [] });
  expect(host.textContent).toContain('Invalid annotated-reading config');
});
```

- [ ] **Step 2: write `useIsScrollable.ts`**

```ts
/**
 * useIsScrollable.ts — whether an element has more content than it shows. A scrolling text column
 * must be reachable by keyboard; one that fits must not be an empty tab stop (E69).
 */
import { useEffect, useState, type RefObject } from 'react';

/** `contentKey` changes when the content may have, with no change of the element's size. */
export function useIsScrollable(ref: RefObject<HTMLElement | null>, contentKey: string): boolean {
  const [isScrollable, setIsScrollable] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (element === null || typeof ResizeObserver === 'undefined') return;
    // The observer also reports once on observing, which is the first measurement.
    const observer = new ResizeObserver(() => {
      const scrolls = getComputedStyle(element).overflowY === 'auto';
      setIsScrollable(scrolls && element.scrollHeight > element.clientHeight);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, contentKey]);
  return isScrollable;
}
```

- [ ] **Step 3: write the panel's parts.** `HintControl.tsx`:

```tsx
/**
 * HintControl.tsx — a question's Hint button and the lines it quotes (spec §5). The quote is in the
 * page at every width while the hint is on: seen when stacked, since the text may be off
 * screen, and for screen readers only when side by side. The live region is always there, so
 * the quote is announced as it arrives; it has no role, because the progress line is the
 * exercise's one `status`.
 */
import { Fragment } from 'react';
import { Button } from '@/components/ui/button';
import { TARGET_LANG } from '@/lib/lang';
import { readText, type TextEntry } from './annotated-text';

interface HintControlProps {
  label: string;
  snippets: readonly TextEntry[];
  isOn: boolean;
  onToggle: () => void;
  promptId: string;
  quoteId: string;
}

export function HintControl({
  label,
  snippets,
  isOn,
  onToggle,
  promptId,
  quoteId,
}: HintControlProps) {
  const lines = snippets.flatMap((snippet) => readText(snippet).split('\n'));
  return (
    <div className="mt-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-pressed={isOn}
        aria-describedby={promptId}
        onClick={onToggle}
      >
        {label}
      </Button>
      <div aria-live="polite">
        {isOn ? (
          <blockquote
            id={quoteId}
            lang={TARGET_LANG}
            className="mt-2 border-s-2 border-border ps-3 text-sm @3xl/annotated-reading:sr-only"
          >
            {lines.map((line, index) => (
              <Fragment key={index}>
                {index === 0 ? null : <br />}
                {line}
              </Fragment>
            ))}
          </blockquote>
        ) : null}
      </div>
    </div>
  );
}
```

`GlossaryView.tsx`:

```tsx
/**
 * GlossaryView.tsx — every hover word of the text at once (R3), read from the same cards. A card's
 * language is its own `lang`, else the course's, as on the card itself.
 */
import { LangProvider } from '@/components/lang/LangProvider';
import { TitleText } from '@/components/lang/TitleText';
import { TARGET_LANG } from '@/lib/lang';
import { useHoverCard } from '@/lo/rich-text/hover/hover-context';
import { RichText } from '@/lo/rich-text/RichText';
import type { GlossaryWord } from './annotated-text';

function GlossaryItem({ target, word }: GlossaryWord) {
  const card = useHoverCard(target);
  if (card === undefined) return null;
  const lang = card.lang ?? TARGET_LANG;
  return (
    <LangProvider lang={lang}>
      <dt lang={card.title === undefined ? TARGET_LANG : lang}>
        {card.title === undefined ? word : <CardTitle title={card.title} />}
      </dt>
      {card.content.map((nodes, index) => (
        <dd key={index} lang={lang}>
          <RichText nodes={nodes} />
        </dd>
      ))}
    </LangProvider>
  );
}

type CardTitleProps = { title: NonNullable<ReturnType<typeof useHoverCard>>['title'] & {} };

/** A plain title keeps its card's language; a segmented one marks its own. */
function CardTitle({ title }: CardTitleProps) {
  return typeof title === 'string' ? title : <TitleText value={title} />;
}

export function GlossaryView({ words }: { words: readonly GlossaryWord[] }) {
  return (
    <dl className="annotated-reading-glossary">
      {words.map((entry) => (
        <GlossaryItem key={entry.target} {...entry} />
      ))}
    </dl>
  );
}
```

`TranslationView.tsx`:

```tsx
/**
 * TranslationView.tsx — a popup's paragraphs as a view (R4), each on the grid row of the entry it
 * translates (AnnotatedText.tsx). The title is a paragraph: the exercise sits under different
 * heading levels, and its tab already names the panel.
 */
import type { ReactNode } from 'react';
import { LangProvider } from '@/components/lang/LangProvider';
import { TitleText } from '@/components/lang/TitleText';
import { useModal } from '@/lo/rich-text/modal/modal-context';
import { RichText } from '@/lo/rich-text/RichText';
import { entryRow } from './annotated-text';

export function TranslationView({ modal: id }: { modal: string }) {
  const modal = useModal().modals[id];
  // The loader refuses an undeclared popup and anything but paragraphs.
  if (modal === undefined) return null;
  const inModalLang = (children: ReactNode) =>
    modal.lang === undefined ? children : <LangProvider lang={modal.lang}>{children}</LangProvider>;
  return (
    <>
      <p
        className="font-semibold"
        lang={typeof modal.title === 'string' ? modal.lang : undefined}
        style={{ gridRow: 1 }}
      >
        {typeof modal.title === 'string' ? modal.title : <TitleText value={modal.title} />}
      </p>
      {inModalLang(
        modal.content.map((entry, index) =>
          entry.kind === 'paragraph' ? (
            <p
              key={index}
              className="rich-text-paragraph"
              lang={modal.lang}
              style={{ gridRow: entryRow(index) }}
            >
              <RichText nodes={entry.children} />
            </p>
          ) : null,
        ),
      )}
    </>
  );
}
```

- [ ] **Step 4: write `AnnotatedReadingExercise.tsx`**

```tsx
/**
 * AnnotatedReadingExercise.tsx — a text beside its questions, glossary and translation (E69, spec
 * docs/specs/2026-12-22-annotated-reading-design.md). The questions are `radio-quiz`'s own
 * (lib/ChoiceQuestions); this file adds what surrounds them: the views, the notes switch and
 * one hint at a time. Every view stays mounted, so answers survive a change of view.
 */
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ExerciseOptionsSchema } from '@/config/lo-schema';
import { resolveLabel } from '@/config/ui-strings';
import type { ExerciseComponentProps } from '@/exercises/lazy-registry';
import { ChoiceQuestions } from '@/exercises/lib/ChoiceQuestions';
import { prefersReducedMotion } from '@/lib/prefers-reduced-motion';
import { AnnotatedReadingFrame, type AnnotatedReadingView } from './AnnotatedReadingFrame';
import { AnnotatedText } from './AnnotatedText';
import { GlossaryView } from './GlossaryView';
import { HintControl } from './HintControl';
import { TranslationView } from './TranslationView';
import {
  AnnotatedReadingExerciseConfigSchema,
  type AnnotatedReadingExerciseConfig,
} from './annotated-reading-schema';
import { collectGlossary, hasNotes } from './annotated-text';
import { hintRanges } from './hint-ranges';
import { useIsScrollable } from './useIsScrollable';

/** Space kept above the first highlighted line. */
const HINT_MARGIN_PX = 24;

/** Bring the first highlight into view by scrolling the column only, never the page. */
function scrollToMark(column: HTMLElement | null): void {
  const mark = column?.querySelector('mark');
  if (!column || !mark) return;
  const offset = mark.getBoundingClientRect().top - column.getBoundingClientRect().top;
  column.scrollTo({
    top: column.scrollTop + offset - HINT_MARGIN_PX,
    behavior: prefersReducedMotion() ? 'instant' : 'smooth',
  });
}

function AnnotatedReading({ config }: { config: AnnotatedReadingExerciseConfig }) {
  const { labels, content } = config;
  const { text, source, questions, questionsLang, translation } = content;
  const uid = useId();
  const columnRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<AnnotatedReadingView>('comprehension');
  const [showNotes, setShowNotes] = useState(false);
  const [hintIndex, setHintIndex] = useState<number | null>(null);
  const isScrollable = useIsScrollable(columnRef, `${view} ${showNotes}`);

  useEffect(() => {
    if (hintIndex !== null) scrollToMark(columnRef.current);
  }, [hintIndex]);

  const glossary = collectGlossary(text);
  const hint = hintIndex === null ? undefined : questions[hintIndex].hint;

  const renderHint = (index: number, promptId: string) => {
    const snippets = questions[index].hint;
    if (snippets === undefined) return undefined;
    const isOn = hintIndex === index;
    const quoteId = `${uid}-hint-${index}`;
    return {
      describedBy: isOn ? quoteId : undefined,
      content: (
        <HintControl
          label={resolveLabel('annotatedHint', labels)}
          snippets={snippets}
          isOn={isOn}
          onToggle={() => setHintIndex(isOn ? null : index)}
          promptId={promptId}
          quoteId={quoteId}
        />
      ),
    };
  };

  const questionList = (
    <div className="flex flex-col gap-4">
      <ChoiceQuestions
        questions={questions}
        options={ExerciseOptionsSchema.parse(config.options ?? {})}
        labels={labels}
        questionLang={questionsLang}
        explanationLang={questionsLang}
        alwaysStacked
        renderExtra={renderHint}
        onReset={() => setHintIndex(null)}
      />
    </div>
  );

  const textSide = (
    <>
      {hasNotes(text) ? (
        <div className="annotated-reading-notes">
          <Button type="button" variant="outline" onClick={() => setShowNotes(!showNotes)}>
            {resolveLabel(showNotes ? 'annotatedHideNotes' : 'annotatedShowNotes', labels)}
          </Button>
        </div>
      ) : null}
      <div
        ref={columnRef}
        className="annotated-reading-text"
        // A named, focusable group only while it scrolls (axe scrollable-region-focusable).
        // `group`, not `region`: see TableView in RichTextEntries.tsx.
        {...(isScrollable
          ? { role: 'group', tabIndex: 0, 'aria-label': resolveLabel('annotatedText', labels) }
          : {})}
      >
        <AnnotatedText
          text={text}
          source={source}
          showNotes={showNotes}
          ranges={hint === undefined ? [] : hintRanges(text, hint)}
        />
      </div>
    </>
  );

  const views: { id: AnnotatedReadingView; label: string; className: string; body: ReactNode }[] = [
    {
      id: 'comprehension',
      label: resolveLabel('annotatedComprehension', labels),
      className: '',
      body: questionList,
    },
    ...(glossary.length === 0
      ? []
      : [
          {
            id: 'glossary' as const,
            label: resolveLabel('annotatedGlossary', labels),
            className: '',
            body: <GlossaryView words={glossary} />,
          },
        ]),
    ...(translation === undefined
      ? []
      : [
          {
            id: 'translation' as const,
            label: resolveLabel('annotatedTranslation', labels),
            className: ' annotated-reading-translation',
            body: <TranslationView modal={translation.modal} />,
          },
        ]),
  ];

  if (views.length === 1) {
    return (
      <AnnotatedReadingFrame view="comprehension" entryCount={text.length}>
        {textSide}
        <div className="annotated-reading-panel">{questionList}</div>
      </AnnotatedReadingFrame>
    );
  }

  const changeView = (next: AnnotatedReadingView) => {
    setView(next);
    setHintIndex(null);
  };

  return (
    <AnnotatedReadingFrame view={view} entryCount={text.length}>
      {/* `contents`: the tabs' root wraps the grid's items without being one itself. */}
      <Tabs
        className="contents"
        value={view}
        onValueChange={(next) => changeView(next as AnnotatedReadingView)}
      >
        {textSide}
        <div className="annotated-reading-views">
          <TabsList className="max-w-full flex-wrap group-data-horizontal/tabs:h-auto">
            {views.map(({ id, label }) => (
              // Full-strength text: the stock 60% is 3.9:1 on the list's grey.
              <TabsTrigger key={id} value={id} className="text-foreground dark:text-foreground">
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {views.map(({ id, className, body }) => (
          // text-base: the panel's own text-sm would shrink the questions.
          <TabsContent
            key={id}
            value={id}
            keepMounted
            className={`annotated-reading-panel text-base${className}`}
          >
            {body}
          </TabsContent>
        ))}
      </Tabs>
    </AnnotatedReadingFrame>
  );
}

export default function AnnotatedReadingExercise({ config }: ExerciseComponentProps) {
  const parsed = AnnotatedReadingExerciseConfigSchema.safeParse(config);
  if (!parsed.success) {
    return (
      <p className="text-sm text-destructive">
        Invalid <code>annotated-reading</code> config:{' '}
        {parsed.error.issues[0]?.message ?? 'parse error'}
      </p>
    );
  }
  return <AnnotatedReading config={parsed.data} />;
}
```

- [ ] **Step 5: see it pass** — `bun run test -- src/exercises/annotated-reading && bun run lint && bunx tsc -b`
      — and **commit** `git add -A && git commit -m "feat(annotated-reading): the text beside its views (E69)"`

---

### Task 9: Register the type and add the showcase cards

**Files:** create `annotated-reading.fixture.ts`, `src/showcase/ShowcasePopups.tsx`,
`src/exercises/exercise-links.ts`; modify the registries, guards and counts named below

- [ ] **Step 1: make the tests expect sixteen.** Add `'annotated-reading'` after `'reading'` in
      `src/config/exercise-types.test.ts`, change `toHaveCount(15)` to `16` in
      `e2e/debug/exercise-set-engines.spec.ts`, and "15" to "16" in the title of
      `semantic-dom.test.ts:426`. Run `bun run test -- src/config/exercise-types.test.ts`:
      expected, one key missing.

- [ ] **Step 2: register it**

| File                                     | Add                                                                                                                                                                                                    |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/config/exercise-types.ts`           | `'annotated-reading',` after `'reading'`. **Not** `RTL_SUPPORTED`.                                                                                                                                     |
| `src/exercises/lazy-registry.ts`         | `'annotated-reading': lazy(() => import('./annotated-reading/AnnotatedReadingExercise')),`                                                                                                             |
| `src/exercises/exercise-schemas.ts`      | `'annotated-reading': AnnotatedReadingExerciseConfigSchema,` and its import                                                                                                                            |
| `src/exercises/static-parts.ts`          | `'annotated-reading': AnnotatedReadingStatic,` and its import                                                                                                                                          |
| `src/exercises/lib/instructions.ts`      | `EXERCISE_TASKS`: `'Read the text, then answer the questions.'`; `BUTTON_HELP`: `'Choose **Check** to mark your answers, **Reset** to clear them, or **Show answers** to reveal the correct choices.'` |
| `src/lo/load-lo-disk.ts`                 | `return assembleLo(slug, tree, exerciseConfigSchema, undefined, exerciseLinkProblem);`                                                                                                                 |
| `src/showcase/fixtures.ts`               | `...annotatedReadingFixtures,` and its import                                                                                                                                                          |
| `src/guards/rendered-markup.tsx`         | `'annotated-reading': AnnotatedReadingExercise,` and its import                                                                                                                                        |
| `src/guards/text-fields.render.test.tsx` | the same line in its `ENGINES`                                                                                                                                                                         |

`src/exercises/exercise-links.ts`:

```ts
/**
 * exercise-links.ts — checks, by type, the popups and hover cards an exercise points at (E69).
 * Passed to `assembleLo` by the Node reader only, like exercise-schemas.ts, and for the same
 * reason. A type with no entry has no links to check.
 */
import type { ExerciseType } from '@/config/exercise-types';
import type { ExerciseLinkCheck } from '@/lo/assemble-lo';
import { annotatedReadingLinkProblem } from './annotated-reading/annotated-reading-links';

const LINK_CHECKS: Partial<Record<ExerciseType, ExerciseLinkCheck>> = {
  'annotated-reading': annotatedReadingLinkProblem,
};

export const exerciseLinkProblem: ExerciseLinkCheck = (config, popups) =>
  LINK_CHECKS[config.type]?.(config, popups);
```

- [ ] **Step 3: write the fixture.** The poem is Bécquer's _Rima LIII_ (published 1871, author
      died 1870). **Compare every line with a printed or Wikisource edition before committing**:
      it was written here from memory. The translation is the template's own.

```ts
/**
 * annotated-reading.fixture.ts — two showcase cards (E69): everything the type can do, and the
 * least it needs. The poem is Bécquer's Rima LIII (1871), out of copyright; the translation
 * was written for the template. The popups it points at are here too, since the showcase has no
 * lesson to declare them (ShowcasePopups.tsx).
 */
import type { z } from 'zod';
import type { HoverContent } from '@/lo/rich-text/hover/hover-context';
import type { ModalContent } from '@/lo/rich-text/modal/modal-context';
import { parseRichText } from '@/lo/rich-text/parse-rich-text';
import { parseRichTextEntry } from '@/lo/rich-text/parse-rich-text-entry';
import type { ShowcaseFixture } from '@/showcase/fixture-types';
import type { AnnotatedReadingExerciseConfigSchema } from './annotated-reading-schema';

type AnnotatedReadingConfigInput = z.input<typeof AnnotatedReadingExerciseConfigSchema>;

const note = (number: number) =>
  `<a class="modal-link" href="#content" data-modal-target="rima-note-${number}">[${number}]</a>`;
const word = (id: string, label: string) =>
  `<span class="hover-term" data-hover-target="${id}">${label}</span>`;

const full: AnnotatedReadingConfigInput = {
  type: 'annotated-reading',
  content: {
    text: [
      `Volverán las oscuras ${word('golondrina', 'golondrinas')}<br>en tu balcón sus nidos a colgar,${note(1)}<br>y otra vez con el ala a sus cristales<br>jugando llamarán.`,
      'Pero aquellas que el vuelo refrenaban<br>tu hermosura y mi dicha a contemplar,<br>aquellas que aprendieron nuestros nombres…<br>¡esas… no volverán!',
      `Volverán las tupidas ${word('madreselva', 'madreselvas')}<br>de tu jardín las ${word('tapia', 'tapias')} a escalar,<br>y otra vez a la tarde aún más hermosas<br>sus flores se abrirán.`,
      `Pero aquellas, cuajadas de ${word('rocio', 'rocío')}${note(2)}<br>cuyas gotas mirábamos temblar<br>y caer como lágrimas del día…<br>¡esas… no volverán!`,
    ],
    source: 'Gustavo Adolfo Bécquer, <em>Rimas</em>, 1871 (from Rima LIII).',
    questions: [
      {
        prompt: '¿Qué harán las golondrinas en el balcón?',
        options: ['*Colgar sus nidos', 'Cantar al alba', 'Beber agua'],
        explanation: 'They will hang their nests there again.',
        hint: ['Volverán las oscuras golondrinas<br>en tu balcón sus nidos a colgar,'],
      },
      {
        prompt: '¿Qué dos cosas vuelven cada año?',
        options: [
          '*Las golondrinas y las madreselvas',
          'Los nombres y las lágrimas',
          'La dicha y la hermosura',
        ],
        hint: ['Volverán las oscuras golondrinas', 'Volverán las tupidas madreselvas'],
      },
      {
        prompt: '¿Qué golondrinas no volverán?',
        options: [
          '*Las que aprendieron los nombres de los amantes',
          'Las que anidan en el jardín',
          'Las que llegan de noche',
        ],
        hint: ['aquellas que aprendieron nuestros nombres…'],
      },
      {
        prompt: '¿Qué escalan las madreselvas?',
        options: ['*Las tapias del jardín', 'Los cristales', 'El balcón'],
      },
      {
        prompt: '¿Con qué se comparan las gotas de rocío?',
        options: ['*Con lágrimas', 'Con cristales', 'Con estrellas'],
        hint: ['cuyas gotas mirábamos temblar<br>y caer como lágrimas del día…'],
      },
      {
        prompt: '¿Cuál es el tono del poema?',
        options: ['*Melancólico', 'Cómico', 'Festivo'],
        explanation: 'What was shared will not come back, though nature does.',
      },
    ],
    translation: { modal: 'rima-translation' },
  },
  options: { shuffle: true },
};

const minimal: AnnotatedReadingConfigInput = {
  type: 'annotated-reading',
  content: {
    text: ['¿Qué es poesía?, dices mientras clavas<br>en mi pupila tu pupila azul.'],
    questionsLang: 'en',
    questions: [
      { prompt: 'What colour are the eyes?', options: ['*Blue', 'Green', 'Brown'] },
      { prompt: 'What is being asked about?', options: ['*Poetry', 'Love', 'The sea'] },
    ],
  },
};

export const annotatedReadingFixtures: ShowcaseFixture[] = [
  {
    id: 'annotated-reading',
    title: 'annotated-reading — a poem with notes, glossary, translation and hints',
    type: 'annotated-reading',
    config: full,
  },
  {
    id: 'annotated-reading-minimal',
    title: 'annotated-reading — text and questions only',
    type: 'annotated-reading',
    config: minimal,
  },
];

const modal = (id: string, title: string, content: readonly string[]): ModalContent => ({
  id,
  title,
  lang: 'en',
  content: content.map((entry) => parseRichTextEntry(entry)),
});
const hover = (id: string, title: string, line: string): HoverContent => ({
  id,
  title: [{ text: title, lang: 'es' }],
  lang: 'en',
  content: [parseRichText(line)],
});

export const annotatedReadingModals: Readonly<Record<string, ModalContent>> = {
  'rima-note-1': modal('rima-note-1', 'Note 1', ['Swallows return to the same nest each spring.']),
  'rima-note-2': modal('rima-note-2', 'Note 2', ['<em>Cuajadas de</em>: covered all over with.']),
  'rima-translation': modal('rima-translation', 'The dark swallows will return', [
    'The dark swallows will return<br>to hang their nests upon your balcony,<br>and once again, in play, their wings<br>will tap against its panes.',
    'But those that slowed their flight<br>to gaze upon your beauty and my joy,<br>those that learned our names…<br>those… will not return!',
    'The thick honeysuckle will return<br>to climb your garden walls,<br>and once again at evening, lovelier still,<br>its flowers will open.',
    'But those, all hung with dew,<br>whose drops we watched as they trembled<br>and fell like tears of the day…<br>those… will not return!',
    'Translation written for this template.',
  ]),
};

export const annotatedReadingHovers: Readonly<Record<string, HoverContent>> = {
  golondrina: hover('golondrina', 'la golondrina', 'swallow (the bird)'),
  madreselva: hover('madreselva', 'la madreselva', 'honeysuckle'),
  tapia: hover('tapia', 'la tapia', 'garden wall'),
  rocio: hover('rocio', 'el rocío', 'dew'),
};
```

`src/showcase/ShowcasePopups.tsx`:

```tsx
/**
 * ShowcasePopups.tsx — the popups and hover cards the showcase fixtures point at (E69). A lesson
 * gets them from lo.json; a fixture has no lesson, so the showcase and the guards that render
 * fixtures wrap them in this.
 */
import type { ReactNode } from 'react';
import {
  annotatedReadingHovers,
  annotatedReadingModals,
} from '@/exercises/annotated-reading/annotated-reading.fixture';
import { HoverProvider } from '@/lo/rich-text/hover/hover-context';
import { ModalProvider } from '@/lo/rich-text/modal/ModalProvider';

export function ShowcasePopups({ children }: { children: ReactNode }) {
  return (
    <ModalProvider modals={annotatedReadingModals}>
      <HoverProvider hovers={annotatedReadingHovers}>{children}</HoverProvider>
    </ModalProvider>
  );
}
```

Wrap in `<ShowcasePopups>`: the contents of `<main>` in `Showcase.tsx`; `<Engine …/>` in
`renderGuardedFixtures()`; and in `text-fields.render.test.tsx` both `<Engine config={config} />` and the `<Suspense>` that `resolveLazyEngines()` mounts.

- [ ] **Step 4: check the fixture’s own links**, in `annotated-reading.fixture.test.ts`:

```ts
/** The fixtures pass the checks a lesson would get, though no loader reads them. */
import { expect, test } from 'vitest';
import {
  annotatedReadingFixtures,
  annotatedReadingHovers as hovers,
  annotatedReadingModals as modals,
} from './annotated-reading.fixture';
import { annotatedReadingLinkProblem } from './annotated-reading-links';

test.each(annotatedReadingFixtures.map((fixture) => [fixture.id, fixture.config]))(
  '%s links only to what exists',
  (_id, config) => {
    expect(annotatedReadingLinkProblem(config, { modals, hovers })).toBeUndefined();
  },
);
```

- [ ] **Step 5: teach guard i the fields.** First the failing test, in `text-language.test.ts`:

```ts
// E69: questionsLang moves an exercise's questions out of the course language.
it('reads annotated-reading questions in questionsLang, and the text in the course language', () => {
  const exercise = (questionsLang: object) => ({
    [`${LO}/exercises/01-a/exercise.json`]: {
      type: 'annotated-reading',
      content: {
        text: ['x'],
        questions: [{ prompt: FA_YEH, options: ['*x', 'y'] }],
        ...questionsLang,
      },
    },
  });
  expect(found(courseWith('ar', exercise({})))).toEqual([
    'wrong-letter exercises/01-a/exercise.json#/content/questions/0/prompt',
  ]);
  expect(found(courseWith('ar', exercise({ questionsLang: 'fa' })))).toEqual([]);
});
```

Then:

- `text-fields.ts`: `FieldRule` gains
  `/** Path of a string in the same file that names the language instead, if present (E69). */ readonly langFrom?: string;`
  and `EXERCISE_FIELDS` gains:

```ts
'annotated-reading': [
  rule('content.text[]', 'course', 'inline', 'AnnotatedText.tsx (entry <p>)'),
  rule('content.source', 'english', 'inline', 'AnnotatedText.tsx (source <p>, no lang)'),
  none('content.questionsLang', 'annotated-reading-schema.ts (language code)'),
  ...[
    course('content.questions[].prompt', 'ChoiceQuestions.tsx (prompt)'),
    course('content.questions[].options[]', 'ChoiceQuestions.tsx (options)'),
    english('content.questions[].explanation', 'ItemExplanation.tsx'),
  ].map((field) => ({ ...field, langFrom: 'content.questionsLang' })),
  rule('content.questions[].hint[]', 'course', 'inline', 'HintControl.tsx (blockquote)'),
  none('content.translation.modal', 'annotated-reading-schema.ts (popup id)'),
],
```

- `text-walk.ts`: `TextLeaf` gains
  `/** The language the rule's langFrom field names, if the file sets it. */ readonly fieldLang?: string;`.
  In `classifyFile`:

```ts
const fieldLang =
  rule?.langFrom === undefined
    ? undefined
    : stringLeaves(json).find(([at]) => patternOf(at) === rule.langFrom)?.[1];
```

and add `...(fieldLang === undefined ? {} : { fieldLang }),` to the returned leaf.

- `text-language.ts`: in `baseContexts`, straight after the `none` line:
  `if (leaf.fieldLang !== undefined) return [explicit(leaf.fieldLang)];`. In `unknownLangs`, add
  `const isFieldLang = leaf.pattern === 'content.questionsLang';` and include it in the test
  that skips other leaves.

- [ ] **Step 6: let the render-agreement test reach the fields**, in `text-fields.render.test.tsx`:

```ts
// PUTS
'exercise:annotated-reading:content.questions[].options[]': starred,
// A hint must be a quotation, so the sentinel is the whole hint and the text holds it once.
'exercise:annotated-reading:content.questions[].hint[]': (sentinel) => () => sentinel,
// AFTER_PUT
'exercise:annotated-reading:content.questions[].hint[]': (c, sentinel) => {
  c.content.text = [`${sentinel} texto`];
},
// ACTIONS
'exercise:annotated-reading:content.questions[].explanation': (c) =>
  answerWrongly(c.content.questions[0].options.find((o: string) => !o.startsWith('*'))),
'exercise:annotated-reading:content.questions[].hint[]': () => {
  const hint = buttonNamed(/^hint$/i);
  if (hint !== undefined) act(() => hint.click());
},
```

Add to `OTHER_PROBES`, so that a stated language is seen in the page:

```tsx
...(['prompt', 'explanation'] as const).map(
  (key): Probe => ({
    field: `exercise:annotated-reading:content.questions[].${key} [questionsLang fr]`,
    expected: 'fr',
    render: (s) => {
      const config = copy(exerciseFixture('annotated-reading')) as Loose;
      config.content.questionsLang = 'fr';
      config.content.questions[0][key] = s;
      pendingAction = () =>
        answerWrongly(config.content.questions[0].options.find((o: string) => !o.startsWith('*')));
      return (
        <ShowcasePopups>
          <AnnotatedReadingExercise config={config} />
        </ShowcasePopups>
      );
    },
  }),
),
```

- [ ] **Step 7: correct the counts** in comments: `rendered-markup.tsx` (15 engines → 16, 24
      fixtures → the new total, 26 documents likewise), `semantic-dom.ts:18`,
      `lo-schema.ts:33,50,166`, `assemble-lo.ts` ("fifteen schemas"), `block-renderers.ts:15`,
      `registry-completeness.ts:40`. Leave dated history alone.

- [ ] **Step 8: run everything that sweeps the types** — `bun run test && bun run lint && bunx tsc -b`.
      Expected: all pass. If guard e, h or i names something, add what it asks for; never relax it.

- [ ] **Step 9: commit** `git add -A && git commit -m "feat(annotated-reading): register the type and show it (E69)"`

---

### Task 10: Browser tests on the showcase

**Files:** create `e2e/debug/annotated-reading.spec.ts`

- [ ] **Step 1: write the spec**

```ts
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
const scrollY = (page: Page): Promise<number> => page.evaluate(() => window.scrollY);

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
  await exercise.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(exercise.getByRole('radio', { checked: true })).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('side by side: a hint scrolls the column, not the page', async ({ page }) => {
  const exercise = await open(page, SHORT);
  const last = hints(exercise).last();
  await last.scrollIntoViewIfNeeded();
  const before = await scrollY(page);
  await last.click();
  await expect(exercise.locator('mark').first()).toHaveText('cuyas gotas mirábamos temblar');
  const mark = await boxOf(exercise.locator('mark').first());
  const text = await boxOf(column(exercise));
  expect(mark.y).toBeGreaterThanOrEqual(text.y);
  expect(mark.y + mark.height).toBeLessThanOrEqual(text.y + text.height);
  expect(await scrollY(page)).toBe(before);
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
  await hints(exercise).first().scrollIntoViewIfNeeded();
  const before = await scrollY(page);
  await hints(exercise).first().click();
  const quote = exercise.locator('blockquote');
  await expect(quote).toContainText('en tu balcón sus nidos a colgar,');
  expect((await boxOf(quote)).width).toBeGreaterThan(100);
  expect(await scrollY(page)).toBe(before);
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
```

- [ ] **Step 2: run it** —
      `DEBUG=1 bun run build && DEBUG=1 bunx playwright test e2e/debug/annotated-reading.spec.ts e2e/debug/exercise-set-engines.spec.ts e2e/debug/debug-pages-narrow.spec.ts`.
      Expected: all pass in the three browsers. The code came first here, so prove the layout
      tests can fail: in the browser's inspector, or by a temporary edit, remove
      `position: sticky`, then `subgrid`, and see the matching test go red. If the dark theme
      follows a saved setting and not the system's, set it the way `lesson-presentation.spec.ts` does.

- [ ] **Step 3: look at it.** Open the showcase card at 1440, 768 and 375 px in light and dark, and
      compare the questions side by side with the `radio-quiz` card: they must look the same.

- [ ] **Step 4: commit** `git add -A && git commit -m "test(annotated-reading): browser tests on the showcase (E69)"`

---

### Task 11: One exercise in the example lesson

**Files:** create `exercises/05-annotated-reading/exercise.json`,
`modals/poesia-note-1/modal.json`, `modals/poesia-translation/modal.json`,
`hovers/clavar/hover.json` in `lo-config/lo-00-example/`; modify its `lo.json`,
`src/config/example-lo.test.ts`, `src/lo/load-lo.test.ts`, `e2e/support.ts`; create
`e2e/annotated-reading.spec.ts`

- [ ] **Step 1: write the failing tests.** Four existing tests pin what the example lesson holds;
      each gains the new entries and nothing else:
  - `src/lo/load-lo.test.ts`: the exercises end `'02-radio-quiz', '05-annotated-reading'`;
  - `src/lo/lo-page-sections.test.tsx`: the progress ids end `'lo-00-example/05-annotated-reading'`;
  - `src/guards/render-mirror.test.ts`: `'05-annotated-reading'` after `'04-inline-choice'`, and the
    two popups and one hover card in their lists, in folder order;
  - `src/config/example-lo.test.ts`: `'annotated-reading': AnnotatedReadingExerciseConfigSchema` in
    `EXERCISE_SCHEMA_BY_TYPE`.

    `e2e/support.ts`: add `annotatedReading: '#exercise-05-annotated-reading-heading'` to
    `EXERCISE_HEADINGS`. `e2e/annotated-reading.spec.ts`:

```ts
/**
 * annotated-reading.spec.ts — the type in a real lesson (E69): the text is in the static page, and
 * sticks inside an accordion. The rest is in e2e/debug/annotated-reading.spec.ts.
 */
import { expect, test } from '@playwright/test';

import {
  EXERCISE_HEADINGS,
  exampleReady,
  expectNoAxeViolations,
  openExercise,
  watchForProblems,
} from './support';

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the whole text is on the page, with the message beside it', async ({ page }) => {
    await page.goto('example.html');
    const details = page.locator('details', {
      has: page.locator(EXERCISE_HEADINGS.annotatedReading),
    });
    await details.locator('summary').click();
    await expect(details.getByText('en mi pupila tu pupila azul')).toBeVisible();
    await expect(details.getByText('Poesía… eres tú')).toBeVisible();
    await expect(details.getByText('This exercise needs JavaScript to run.')).toBeVisible();
    await expect(details.getByText('[1]')).toHaveCount(0);
  });
});

test('hydrates cleanly and sticks inside the accordion', async ({ page }) => {
  const problems = watchForProblems(page);
  await page.setViewportSize({ width: 1280, height: 420 });
  await page.goto('example.html');
  await exampleReady(page);
  const exercise = await openExercise(page, EXERCISE_HEADINGS.annotatedReading);
  await exercise.getByRole('button', { name: 'Hint' }).first().click();
  await exercise.getByRole('radiogroup').last().scrollIntoViewIfNeeded();
  const text = await exercise.locator('.annotated-reading-text').boundingBox();
  const header = await page.locator('.site-header').boundingBox();
  if (text === null || header === null) throw new Error('the text or the header has no box');
  expect(text.y).toBeGreaterThanOrEqual(header.y + header.height);
  await expectNoAxeViolations(page);
  expect(problems).toEqual([]);
});
```

- [ ] **Step 2: write the lesson files.** The poem is Bécquer's _Rima XXI_: check it against an
      edition, as in Task 9. `exercise.json`:

```json
{
  "type": "annotated-reading",
  "title": "Placeholder poem with its questions",
  "content": {
    "text": [
      "¿Qué es poesía?, dices mientras <span class=\"hover-term\" data-hover-target=\"clavar\">clavas</span><br>en mi pupila tu pupila azul.<br>¿Qué es poesía? ¿Y tú me lo preguntas?<br>Poesía… eres tú.<a class=\"modal-link\" href=\"#content\" data-modal-target=\"poesia-note-1\">[1]</a>"
    ],
    "source": "Gustavo Adolfo Bécquer, <em>Rimas</em>, 1871 (Rima XXI).",
    "questionsLang": "en",
    "questions": [
      {
        "prompt": "Who asks what poetry is?",
        "options": ["*The person the poem speaks to", "The poet", "A stranger"],
        "hint": ["¿Y tú me lo preguntas?"]
      },
      {
        "prompt": "What is the poet’s answer?",
        "options": ["*You are poetry", "Poetry is a blue eye", "Nobody knows"],
        "hint": ["Poesía… eres tú."],
        "explanation": "The last line answers the question directly."
      }
    ],
    "translation": { "modal": "poesia-translation" }
  },
  "options": { "shuffle": true }
}
```

`modals/poesia-note-1/modal.json`:

```json
{
  "title": "Note 1",
  "content": ["A placeholder note: one short paragraph about the last line."]
}
```

`modals/poesia-translation/modal.json`:

```json
{
  "title": "What is poetry?",
  "content": [
    "What is poetry?, you say, as you fix<br>your blue eye upon mine.<br>What is poetry? And you ask me that?<br>Poetry… is you.",
    "Translation written for this template."
  ]
}
```

`hovers/clavar/hover.json`:

```json
{
  "title": [{ "text": "clavar", "lang": "es" }],
  "lang": "en",
  "content": ["to fix (one’s eyes) on"]
}
```

In `lo.json`: append `"05-annotated-reading"` to the exercises section, `"poesia-note-1"` and
`"poesia-translation"` to `modals`, `"clavar"` to `hovers`.

- [ ] **Step 3: see the loader refuse a bad link once.** Change `poesia-note-1` in the exercise
      to `nope`, run `bun run build`, and expect it to stop with
      `lo-config/lo-00-example/exercises/05-annotated-reading/exercise.json: it links to popup "nope"`.
      Undo it.

- [ ] **Step 4: run** `bun run test && bun run build && bun run test:e2e`. Expected: all pass. An
      existing spec that counted things on the example page may need its number raised; change only
      the number, and say so in the commit.

- [ ] **Step 5: commit** `git add -A && git commit -m "feat(example): a short poem with its questions (E69)"`

---

### Task 12: Docs and the full check

- [ ] **`CONTRIBUTING.md`**, a short section "A text with its questions (`annotated-reading`)" beside
      the exercise options, linked to the spec for the full field list. It must say: a note is a
      popup link whose whole label is `[1]`; the glossary is built from the hover words, and an
      English definition needs `"lang": "en"` on its card; a hint is copied exactly from one
      stanza, without note numbers, and a repeated phrase needs more of its line; the translation
      is a popup with one paragraph per stanza and an optional credit; use it on its own, not as
      a tab of an exercise set; only text the course may publish.
- [ ] **`public/llms.txt`**: "Fifteen engines" → "Sixteen engines"; `annotated-reading` joins "Study
      and reading"; one sentence: its text is in the static page, its questions need JavaScript.
- [ ] **Counts:** `docs/ROADMAP.md:177`, `docs/process/RIGHT-TO-LEFT.md:76` (16 engines, and "nine
      would remain unsupported" → ten), `docs/TOOLING.md:396,655,1032,1193`,
      `.claude/skills/add-exercise-engine/SKILL.md` (`toHaveCount(16)`).
- [ ] **`docs/TOOLING.md`:** the measured bundle sizes and the outcome of decision M1; a paragraph on
      static parts and the loader's link checks.
- [ ] **`STRUCTURE.md`:** `bun run docs:tree`, then read the diff.
- [ ] **Spec header:** "built <date>", and D1–D6. **`docs/process/TODO.md` §E69:** what was built and
      what is next (the pull request, then the French template update).
- [ ] **Run the gate**, and the debug suite after it, since both use `dist/`:

```bash
bun run format && bun run lint && bun run lint:css && bun run test:coverage && bun run build && bun run test:e2e
```

```bash
DEBUG=1 bun run build && DEBUG=1 bun run test:e2e
```

- [ ] **Commit** `git add -A && git commit -m "docs: annotated-reading for authors, counts and budget (E69)"`
- [ ] **Stop.** Use the `before-pr` skill, report, and ask before pushing. The pull request closes
      issue 224.

## Where each part of the spec is done

| Spec                                               | Task          |
| -------------------------------------------------- | ------------- |
| R1, R2, R4, P3, P6, §5 Layout, Comprehension       | 7, 8, 10      |
| R3 glossary                                        | 4, 8          |
| R5, P2 annotations                                 | 4, 8, 10      |
| R6, §4 hints, §5 Hint for a screen reader          | 4, 5, 8, 10   |
| R7 questions unchanged                             | 3             |
| R8, §8 showcase and example lesson                 | 9, 11         |
| P1 name, §7 repo rules, counts, no `RTL_SUPPORTED` | 9, 12         |
| P4, §6 without JavaScript                          | 7, 11         |
| P5 `questionsLang`                                 | 5, 8, 9       |
| §3 config and refusals                             | 5             |
| §5 long texts, stacked                             | 1, 7, 8, 10   |
| §7 link checks                                     | 6, 9, 11      |
| §7 trap 1 (sticky), trap 2 (hover cards)           | 1, 2          |
| §7 trap 3 (long popups)                            | its own PR    |
| §9 tests                                           | each task; 10 |
| §10 the French course                              | not this work |
