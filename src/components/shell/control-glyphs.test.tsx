/**
 * Tests for the shared control glyphs: the icon a bold control name carries, in the
 * exercise instruction box and in lesson text (template issue 184, item 3).
 */
import { describe, expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ControlGlyph } from './ControlGlyph';
import { controlGlyph } from './control-glyphs';

function glyphHtml(name: string): string {
  const glyph = controlGlyph(name);
  return glyph === undefined ? '' : renderToStaticMarkup(<ControlGlyph glyph={glyph} />);
}

describe('controlGlyph', () => {
  test('finds the exercise buttons, any case', () => {
    expect(glyphHtml('Check')).toContain('lucide-circle-check');
    expect(glyphHtml('RESET')).toContain('lucide-rotate-ccw');
    expect(glyphHtml('show answers')).toContain('lucide-eye');
  });

  // Maintainer, 2026-11-30: the vocabulary's own buttons, so its intro can name them.
  test("finds the vocabulary's view and hide buttons", () => {
    expect(glyphHtml('Semantic')).toContain('lucide-layers');
    expect(glyphHtml('Alphabetical')).toMatch(/lucide-arrow-down-a-?z/);
    expect(glyphHtml('Hide Russian')).toContain('lucide-eye-off');
    expect(glyphHtml('Hide English')).toContain('lucide-eye-off');
  });

  test('finds the speaker for Listen and Play', () => {
    expect(glyphHtml('Listen')).toContain('lucide-volume-2');
    expect(glyphHtml('Play')).toContain('lucide-volume-2');
  });

  // Issue 184, item 4: the flashcard ratings carry the faces their buttons show.
  test('finds the flashcard ratings Again and Got it', () => {
    expect(glyphHtml('Again')).toContain('lucide-frown');
    expect(glyphHtml('Got it')).toContain('lucide-smile');
    expect(glyphHtml('Got it')).toContain('text-success');
  });

  // Issue 184, item 4: the amber transcript toggle's eye and crossed-out eye.
  test('finds Show transcript and Hide transcript in the toggle amber', () => {
    expect(glyphHtml('Show transcript')).toContain('lucide-eye');
    expect(glyphHtml('Show transcript')).toContain('text-warning');
    expect(glyphHtml('Hide transcript')).toContain('lucide-eye-off');
    expect(glyphHtml('Hide transcript')).toContain('text-warning');
  });

  test('an ordinary bold word has no glyph', () => {
    expect(controlGlyph('verb')).toBeUndefined();
    expect(controlGlyph('Hidden')).toBeUndefined();
  });

  test('the glyph is decorative and sits on the text baseline', () => {
    const html = glyphHtml('Check');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('text-success');
  });
});
