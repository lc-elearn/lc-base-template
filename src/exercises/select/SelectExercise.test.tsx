/**
 * SelectExercise.test.tsx — width of the two layout modes. select is a full-width
 * engine, like every engine since 2026-10-08 (ExerciseHost): its rows and its inline passage both span
 * the column.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';

import SelectExercise from './SelectExercise';
import { selectFixtures } from './select.fixture';

const render = (id: string) => {
  const fixture = selectFixtures.find((f) => f.id === id);
  if (!fixture) throw new Error(`no fixture ${id}`);
  return renderToStaticMarkup(<SelectExercise config={fixture.config} />);
};

describe('SelectExercise width', () => {
  test('rows mode is not capped', () => {
    expect(render('select-rows')).toMatch(/^<div class="flex flex-col gap-4">/);
  });

  // Maintainer's call 2026-10-07: the passage card spans the column too.
  test('inline-passage mode is not capped either', () => {
    expect(render('select-inline')).toMatch(/^<div class="flex flex-col gap-4">/);
  });
});

// Russian set-expression lessons (2026-12-09): the closed box was narrower than its
// longest option and showed no placeholder.
describe('SelectExercise closed box', () => {
  const longOptions = ['como el perro y el gato', 'como uña y carne', 'sin preocupaciones'];

  test('an empty blank shows the muted "Select answer" placeholder', () => {
    const html = render('select-long');
    expect(html).toMatch(
      /<span[^>]*data-select-placeholder=""[^>]*class="[^"]*text-muted-foreground[^"]*"[^>]*>Select answer<\/span>/,
    );
  });

  // axe in dark mode (WebKit, CI): muted text on the hovered or open trigger's darker
  // background measured 4.38:1. There the placeholder takes the full text colour.
  test('the placeholder is full colour on a hovered or open box', () => {
    const html = render('select-long');
    expect(html).toContain('hover:[&amp;_[data-select-placeholder]]:text-foreground');
    expect(html).toContain('data-popup-open:[&amp;_[data-select-placeholder]]:text-foreground');
  });

  test('the placeholder can be reworded per exercise', () => {
    const fixture = selectFixtures.find((f) => f.id === 'select-long');
    const config = { ...(fixture?.config as object), labels: { selectPlaceholder: 'Elige' } };
    expect(renderToStaticMarkup(<SelectExercise config={config} />)).toContain('>Elige</span>');
  });

  test('the box reserves the width of every option, hidden from assistive tech', () => {
    const html = render('select-long');
    const sizer = html.match(/<span[^>]*data-select-sizer=""[^>]*>(.*?)<\/span><\/span>/);
    expect(sizer, 'a sizer inside the trigger').not.toBeNull();
    expect(sizer?.[0]).toContain('aria-hidden="true"');
    for (const option of longOptions) expect(sizer?.[0]).toContain(`>${option}</span>`);
  });
});

// RTL PR 4 (T6, spec §6.5): the sizer that widens the closed box aligns from its start
// edge. T7 stays physical on purpose: the trigger overrides shadcn SelectTrigger's
// physical padding, and a logical override would lose to it (plan, "The Select trap").
// T8, on SelectItem, renders only in the open popup and is pinned by guard j instead.
describe('SelectExercise logical sides', () => {
  const html = render('select-long');

  test('the sizing wrapper aligns from its start edge', () => {
    expect(html).toContain(
      '<span class="grid min-w-0 flex-1 text-start *:col-start-1 *:row-start-1">',
    );
  });

  test('the trigger keeps its physical padding override (T7, deliberate)', () => {
    expect(html).toMatch(/data-slot="select-trigger"[^>]*class="[^"]*\bpr-2\.5 pl-3\b/);
  });
});
