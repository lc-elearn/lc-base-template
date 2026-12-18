/**
 * LineMatchExercise.test.tsx — the desktop pairing stage's layout (maintainer,
 * 2026-10-07: full width, balanced). Connector geometry is measured in the browser and
 * cannot be seen from a static render; these pin the grid that produces it.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';

import LineMatchExercise from './LineMatchExercise';
import { lineMatchFixtures } from './line-match.fixture';

const html = renderToStaticMarkup(<LineMatchExercise config={lineMatchFixtures[0].config} />);
const items = (lineMatchFixtures[0].config as { content: { items: unknown[] } }).content.items;

describe('LineMatchExercise desktop stage', () => {
  // Two equal halves with a 6rem gutter the connector lines run through.
  test('pictures and words get equal columns, a 6rem gap apart', () => {
    expect(html).toContain('grid grid-cols-2 gap-x-24 gap-y-3');
  });

  // One shared row per pair: a word card is as tall as the picture beside it, so both
  // columns end together (they used to stop at about half the picture column's height).
  test('both lists share the stage rows through subgrid', () => {
    expect(html).toContain(`grid-template-rows:repeat(${items.length}, auto)`);
    expect(html.match(/<ol class="row-span-full grid grid-rows-subgrid">/g)).toHaveLength(2);
  });

  test('every card fills its row', () => {
    const buttons = html.match(/<button[^>]*aria-label="(Picture|Word) [^"]*"[^>]*>/g) ?? [];
    expect(buttons.length).toBe(items.length * 2);
    for (const button of buttons) expect(button).toMatch(/class="[^"]*\bh-full\b/);
  });
});

describe('LineMatchExercise text prompts', () => {
  const textFixture = lineMatchFixtures.find((fixture) => fixture.id === 'line-match-words');
  const textHtml = renderToStaticMarkup(
    <LineMatchExercise config={textFixture?.config as never} />,
  );

  test('a text-prompt fixture exists for the showcase', () => {
    expect(textFixture).toBeDefined();
  });

  test('shows each prompt as text and no picture', () => {
    expect(textHtml).not.toContain('<img');
    expect(textHtml).toContain('>marriage<');
  });

  test('names each source card by its prompt, not as a picture', () => {
    expect(textHtml).toMatch(/aria-label="Item \d: marriage: select to connect"/);
    expect(textHtml).not.toMatch(/aria-label="Picture /);
  });

  test('labels each mobile dropdown with its prompt', () => {
    expect(textHtml).toContain('Word matching: marriage');
  });
});

// RTL PR 4 (T3–T5, spec §6.5): the cards' text and the connector dot use start and end,
// so they follow the column's direction once a later PR gives it one. In LTR, start is
// left: nothing moves.
describe('LineMatchExercise logical sides', () => {
  const textFixture = lineMatchFixtures.find((fixture) => fixture.id === 'line-match-words');
  const textHtml = renderToStaticMarkup(
    <LineMatchExercise config={textFixture?.config as never} />,
  );
  const sourceCount = (textHtml.match(/aria-label="Item \d+: /g) ?? []).length;

  test('a text prompt aligns to its start edge', () => {
    expect(textHtml).toContain('<span class="min-w-0 text-start font-semibold text-foreground">');
  });

  test('every source card pushes its dot to the end edge', () => {
    expect(sourceCount).toBeGreaterThan(0);
    expect(textHtml.match(/<span class="ms-auto">/g)).toHaveLength(sourceCount);
    expect(html.match(/<span class="ms-auto">/g)).toHaveLength(items.length);
  });

  test('every word card aligns its text to the start edge', () => {
    const words = html.match(/<button[^>]*aria-label="Word [^"]*"[^>]*>/g) ?? [];
    expect(words).toHaveLength(items.length);
    for (const word of words) expect(word).toMatch(/class="[^"]*\btext-start\b/);
  });
});

// Validate run, 2026-12-10: an empty mobile dropdown showed nothing at all. Its value was
// '' (base-ui counts that as chosen) and the renderer returned null for it, so the
// "Choose the matching word" placeholder never appeared. The select exercise's pattern
// (issue fixed 9 Dec): no answer is null, and the renderer draws the muted placeholder.
describe('LineMatchExercise mobile dropdown', () => {
  test('an empty dropdown shows its placeholder', () => {
    const triggers = html.match(/<button[^>]*data-slot="select-trigger"[\s\S]*?<\/button>/g) ?? [];
    expect(triggers.length).toBe(items.length);
    for (const trigger of triggers) {
      expect(trigger).toMatch(
        /<span data-select-placeholder=""[^>]*>Choose the matching word<\/span>/,
      );
    }
  });
});
