/**
 * ControlGlyph — a control's inline glyph beside its bold name, decorative
 * (aria-hidden). The names and glyphs live in `control-glyphs.ts`.
 */
import type { ControlGlyphSpec } from './control-glyphs';

/** The glyph itself, sized and nudged to sit on the text's baseline. */
export function ControlGlyph({
  glyph,
  className = '',
}: {
  glyph: ControlGlyphSpec;
  className?: string;
}) {
  return (
    <glyph.Icon
      aria-hidden="true"
      className={`mr-1 inline size-4 align-[-0.2em] ${glyph.color}${className}`}
    />
  );
}
