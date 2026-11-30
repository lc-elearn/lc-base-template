/**
 * control-glyphs.ts — the icon a bold control name carries in course text.
 *
 * When instructions name a control in bold (**Check**, <strong>Semantic</strong>), the
 * name shows that control's own lucide glyph in its identity colour, so the words read
 * as the actual button. One list for every place that does it: the exercise instruction
 * box (ExerciseInstructions) and lesson rich text (RichText), so the two never drift
 * (template issue 184, item 3; maintainer, 2026-11-30).
 *
 * The colours mirror the controls: success / destructive / primary for the exercise
 * footer, --primary for the rest. "Hide {language}" matches any language, because the
 * vocabulary names the button after the course's languages (ui-strings `vocabularyHide`).
 * The glyphs are decorative (aria-hidden): the bold words already name the control.
 */
import type { ComponentType } from 'react';
import {
  ArrowDownAZ,
  CircleCheck,
  Eye,
  EyeOff,
  Layers,
  RotateCcw,
  SplinePointer,
  Volume2,
} from 'lucide-react';

/** A control's inline glyph and its identity colour. */
export interface ControlGlyphSpec {
  Icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>;
  color: string;
}

const GLYPHS: Record<string, ControlGlyphSpec> = {
  check: { Icon: CircleCheck, color: 'text-success' },
  reset: { Icon: RotateCcw, color: 'text-destructive' },
  'show answers': { Icon: Eye, color: 'text-primary' },
  'tap to flip': { Icon: SplinePointer, color: 'text-primary' },
  listen: { Icon: Volume2, color: 'text-primary' },
  play: { Icon: Volume2, color: 'text-primary' },
  semantic: { Icon: Layers, color: 'text-primary' },
  alphabetical: { Icon: ArrowDownAZ, color: 'text-primary' },
};

const HIDE: ControlGlyphSpec = { Icon: EyeOff, color: 'text-primary' };

/** The glyph for a bold control name (any case, trimmed), or `undefined` for prose. */
export function controlGlyph(name: string): ControlGlyphSpec | undefined {
  const key = name.trim().toLowerCase();
  if (key.startsWith('hide ')) return HIDE;
  return GLYPHS[key];
}
