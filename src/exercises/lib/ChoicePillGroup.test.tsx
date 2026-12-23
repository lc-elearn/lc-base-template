/**
 * ChoicePillGroup.test.tsx — the segmented control's two layouts (TODO §D13,
 * 2026-10-08). At 320 and 375px a row of three pills was wider than a question's
 * column, so each pill wrapped INSIDE itself ("En / bicicleta"). A block-level group
 * (radio-quiz, reading) stacks its pills into a vertical list while its column is
 * narrow, and is the connected row again from 30rem. inline-choice's group sits inside
 * a sentence, so it never stacks.
 *
 * A container query, not a viewport one (as reading.css): an exercise can sit in an
 * accordion or a tab panel. The rules live in the lazy `choice-pill-group.css`, so the
 * main sheet does not grow.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { ChoicePillGroup } from './ChoicePillGroup';

/** A left and top hairline, outside the pill: overflow-hidden clips them at the group's edge. */
const PILL_SEPARATOR = 'shadow-[-1px_-1px_0_var(--border)]';

const props = {
  options: ['En bicicleta', 'En coche', 'En autobús'],
  selectedIndex: -1,
  groupId: 'g',
  groupLabel: 'Choose answer for question 1',
  onSelect: () => undefined,
};

/** The radiogroup's class list. */
function groupClasses(html: string): string[] {
  return (/<(?:div|span)[^>]*class="([^"]*)"[^>]*role="radiogroup"/.exec(html)?.[1] ?? '').split(
    ' ',
  );
}

const css = readFileSync(path.join(import.meta.dirname, 'choice-pill-group.css'), 'utf8');
const rule = (selector: string, source: string): string => {
  const escaped = selector.replace(/[.:()>*]/g, (char) => `\\${char}`);
  return new RegExp(`${escaped}\\s*\\{([^}]*)\\}`).exec(source)?.[1] ?? '';
};
const wide =
  /@container choice-pills \(width >= 30rem\)\s*\{([\s\S]*?)\n {2}\}/.exec(css)?.[1] ?? '';

describe('ChoicePillGroup layout', () => {
  test('is one connected inline row by default, at every width', () => {
    const html = renderToStaticMarkup(<ChoicePillGroup {...props} />);

    expect(groupClasses(html)).toContain('inline-flex');
    expect(html).not.toContain('choice-pills');
  });

  // 2026-11-25: inline-choice's row, with long options at 320/375px, was wider than
  // its sentence column. It ran past the card and under the row's tick/cross, and
  // pills wrapped inside themselves. Now the row wraps its pills onto further lines
  // instead, and never grows wider than its line.
  test('the inline row wraps its pills onto further lines, never wider than its line', () => {
    const html = renderToStaticMarkup(<ChoicePillGroup {...props} />);

    expect(groupClasses(html)).toEqual(expect.arrayContaining(['flex-wrap', 'max-w-full']));
    // divide-x draws no line between wrapped lines; each pill draws its own instead.
    expect(groupClasses(html)).not.toContain('divide-x');
  });

  test('each pill of the inline row draws its separators and fills its line', () => {
    const html = renderToStaticMarkup(<ChoicePillGroup {...props} />);
    const pills = [...html.matchAll(/<button[^>]*class="([^"]*)"/g)].map((match) =>
      match[1].split(' '),
    );

    expect(pills).toHaveLength(3);
    for (const pill of pills) {
      expect(pill).toEqual(
        expect.arrayContaining([PILL_SEPARATOR, 'grow', 'justify-center', 'hyphens-auto']),
      );
    }
  });

  test('a stacking group keeps its separators in CSS, not on its pills', () => {
    const html = renderToStaticMarkup(<ChoicePillGroup {...props} stacksWhenNarrow />);

    expect(html).not.toContain(PILL_SEPARATOR);
  });

  test('stacksWhenNarrow: the group sits in a container and owns its layout in CSS', () => {
    const html = renderToStaticMarkup(<ChoicePillGroup {...props} stacksWhenNarrow />);
    const classes = groupClasses(html);

    expect(html).toMatch(/^<div class="choice-pills"><div[^>]*role="radiogroup"/);
    expect(classes).toContain('choice-pills-group');
    // No layout utility may fight the stylesheet (utilities beat @layer components).
    expect(classes).not.toContain('inline-flex');
    expect(classes).not.toContain('divide-x');
  });

  test('choice-pill-group.css: a vertical list while narrow', () => {
    expect(rule('.choice-pills', css)).toContain('container: choice-pills / inline-size;');
    expect(rule('.choice-pills-group', css)).toContain('display: flex;');
    expect(rule('.choice-pills-group', css)).toContain('flex-direction: column;');
    expect(rule('.choice-pills-group > :not(:last-child)', css)).toContain(
      'border-block-end: 1px solid var(--border);',
    );
  });

  test('choice-pill-group.css: the connected row from 30rem', () => {
    expect(rule('.choice-pills-group', wide)).toContain('display: inline-flex;');
    expect(rule('.choice-pills-group', wide)).toContain('flex-direction: row;');
    const separator = rule('.choice-pills-group > :not(:last-child)', wide);
    expect(separator).toContain('border-block-end: 0;');
    expect(separator).toContain('border-inline-end: 1px solid var(--border);');
  });

  // 2026-11-18, Russian lesson 1 reading: sentence-length answers squeezed into a row
  // each wrapped onto two lines inside its segment. A stacked group is a list at every
  // width; the container query below never turns it back into a row.
  test('stacked: the group is a vertical list at every width', () => {
    const html = renderToStaticMarkup(<ChoicePillGroup {...props} stacked stacksWhenNarrow />);

    expect(groupClasses(html)).toEqual(
      expect.arrayContaining(['choice-pills-group', 'choice-pills-stacked']),
    );
  });

  test('not stacked: no stacked modifier', () => {
    const html = renderToStaticMarkup(<ChoicePillGroup {...props} stacksWhenNarrow />);

    expect(groupClasses(html)).not.toContain('choice-pills-stacked');
  });

  test('choice-pill-group.css: the stacked list outranks the row, outside the container query', () => {
    const outside = css.replace(wide, '');
    const list = rule('.choice-pills-group.choice-pills-stacked', outside);
    expect(list).toContain('display: flex;');
    expect(list).toContain('flex-direction: column;');
    const separator = rule('.choice-pills-group.choice-pills-stacked > :not(:last-child)', outside);
    expect(separator).toContain('border-block-end: 1px solid var(--border);');
    expect(separator).toContain('border-inline-end: 0;');
  });
});

// 2026-11-24: a note shown under the item after a wrong Check (ItemExplanation) is
// tied to the group, so a screen reader reads it on entering the group.
describe('ChoicePillGroup description', () => {
  test('describedBy becomes the radiogroup aria-describedby', () => {
    const html = renderToStaticMarkup(<ChoicePillGroup {...props} describedBy="q1-explanation" />);

    expect(html).toMatch(
      /role="radiogroup"[^>]*aria-describedby="q1-explanation"|aria-describedby="q1-explanation"[^>]*role="radiogroup"/,
    );
  });

  test('without describedBy the group has no aria-describedby', () => {
    expect(renderToStaticMarkup(<ChoicePillGroup {...props} />)).not.toContain('aria-describedby');
  });
});

// W3C Nu (validate run, 2026-12-10): inline-choice puts the row group inside a sentence's
// <span>, and a <div> there is invalid ("Element div not allowed as child of element
// span"). The row is inline-flex already, so it is a <span>; the stacking group, which
// only block-level engines use, stays a <div>.
describe('the element each layout renders', () => {
  test('the row group is a span, so it can sit inside a sentence', () => {
    const html = renderToStaticMarkup(<ChoicePillGroup {...props} />);
    expect(html).toMatch(/^<span[^>]*role="radiogroup"/);
  });

  test('the stacking group stays a div', () => {
    const html = renderToStaticMarkup(<ChoicePillGroup {...props} stacksWhenNarrow />);
    expect(html).toMatch(/<div[^>]*role="radiogroup"/);
  });
});

// 2026-12-23: a <button> centres its text, so a stacked answer on two lines looked
// centred under one-line answers at the start edge.
describe('ChoicePillGroup text alignment', () => {
  const pill = (html: string) => /<button[^>]*class="([^"]*)"/.exec(html)?.[1].split(' ') ?? [];

  test('a stacking pill starts every line at the start edge', () => {
    expect(pill(renderToStaticMarkup(<ChoicePillGroup {...props} stacksWhenNarrow />))).toContain(
      'text-start',
    );
  });

  test('a pill in a sentence stays centred', () => {
    expect(pill(renderToStaticMarkup(<ChoicePillGroup {...props} />))).not.toContain('text-start');
  });
});
