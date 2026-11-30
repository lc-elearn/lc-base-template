/**
 * Tests for ExerciseInstructions (handover spec §3). Rendered to static markup via
 * react-dom/server so no DOM is needed under `bun test`.
 */
import { describe, expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ExerciseInstructions } from './ExerciseInstructions';

describe('ExerciseInstructions', () => {
  test('renders the text inside a role="note" box', () => {
    const html = renderToStaticMarkup(<ExerciseInstructions text="Type your answer." />);
    expect(html).toContain('role="note"');
    expect(html).toContain('Type your answer.');
  });

  test('bolds button names marked with ** **', () => {
    const html = renderToStaticMarkup(
      <ExerciseInstructions text="Select **Check** to mark, **Reset** to clear." />,
    );
    expect(html).toContain('<strong');
    expect(html).toContain('>Check</strong>');
    expect(html).toContain('>Reset</strong>');
    // The ** markers themselves must not leak into the output.
    expect(html).not.toContain('**');
  });

  // Template issue 184: on a phone "Show" ended one line and "answers" began the next.
  test('keeps each bold button name, with its glyph, on one line', () => {
    const html = renderToStaticMarkup(
      <ExerciseInstructions text="Select **Show answers** or **Got it**." />,
    );
    expect(html.match(/<strong class="[^"]*whitespace-nowrap/g)).toHaveLength(2);
  });

  // TODO §E21: the pointer goes with the cards' corners once three are turned.
  test('fades the Tap to flip pointer while the corners leave, keeping the words', () => {
    const html = renderToStaticMarkup(
      <ExerciseInstructions text="**Tap to flip** it." flipGlyph="leaving" />,
    );
    expect(html).toMatch(
      /<strong[^>]*><svg[^>]*lucide-spline-pointer[^>]*flip-cue-glyph-leaving[^>]*>[\s\S]*?<\/svg>Tap to flip<\/strong>/,
    );
  });

  test('drops the Tap to flip pointer once the corners are gone, keeping the words', () => {
    const html = renderToStaticMarkup(
      <ExerciseInstructions text="**Tap to flip** it, then **Reset**." flipGlyph="gone" />,
    );
    expect(html).not.toContain('lucide-spline-pointer');
    expect(html).toContain('>Tap to flip</strong>');
    // Other controls keep their glyphs.
    expect(html).toContain('text-destructive');
  });

  test('prefixes known button names with their coloured control glyph', () => {
    const html = renderToStaticMarkup(
      <ExerciseInstructions text="Select **Check**, **Reset**, or **Show answers**." />,
    );
    // One svg per matched button name (three), each in its identity colour.
    expect((html.match(/<svg/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(html).toContain('text-success');
    expect(html).toContain('text-destructive');
    expect(html).toContain('text-primary');
  });

  // Maintainer, 2026-10-12: the flip reference carries the corner's pointer, plain (a
  // tinted box around it read as a stray green square), in --primary like Show answers.
  test("prefixes Tap to flip with the flip cue's pointer, no box", () => {
    const html = renderToStaticMarkup(<ExerciseInstructions text="**Tap to flip** it." />);
    expect(html).toMatch(
      /<strong[^>]*><svg[^>]*lucide-spline-pointer[^>]*text-primary[^>]*>[\s\S]*?<\/svg>Tap to flip<\/strong>/,
    );
    expect(html).not.toContain('style=');
  });

  // Maintainer, 2026-11-30: an instruction that says to listen shows the speaker.
  test('prefixes Listen and Play with a speaker glyph', () => {
    const html = renderToStaticMarkup(
      <ExerciseInstructions text="**Listen** first, then **Play** it again." />,
    );
    for (const name of ['Listen', 'Play']) {
      expect(html).toMatch(
        new RegExp(
          `<strong[^>]*><svg[^>]*lucide-volume-2[^>]*text-primary[^>]*>[\\s\\S]*?</svg>${name}</strong>`,
        ),
      );
    }
  });

  test("names the vocabulary's buttons with their glyphs too", () => {
    const html = renderToStaticMarkup(<ExerciseInstructions text="Use **Alphabetical**." />);
    expect(html).toMatch(/lucide-arrow-down-a-?z/);
  });

  test('bolds an unknown button name without a glyph', () => {
    const html = renderToStaticMarkup(<ExerciseInstructions text="Press **Submit** now." />);
    expect(html).toContain('>Submit</strong>');
    // Only the Alert header Info glyph is present — no button glyph inside the strong.
    expect((html.match(/<svg/g) ?? []).length).toBe(1);
  });

  test('renders nothing when text is null', () => {
    expect(renderToStaticMarkup(<ExerciseInstructions text={null} />)).toBe('');
  });

  test('renders nothing when text is empty or whitespace-only', () => {
    expect(renderToStaticMarkup(<ExerciseInstructions text="" />)).toBe('');
    expect(renderToStaticMarkup(<ExerciseInstructions text="   " />)).toBe('');
  });

  test('is not tagged with a lang attribute (author chrome, §3)', () => {
    const html = renderToStaticMarkup(<ExerciseInstructions text="Do the task." />);
    expect(html).not.toContain('lang=');
  });
});
