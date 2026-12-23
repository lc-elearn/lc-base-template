/**
 * ExerciseFooter.tsx — the shared action-button row for the exercise engines
 * (spec §5, §8). Three buttons: Check (validate, shown whenever `onCheck` is given;
 * memory-match self-checks and passes none, maintainer 2026-10-12), Reset (shown once
 * there's something to reset), Show-answers (shown only after a wrong Check — the
 * caller decides via `showAnswers`, per the §5.3 reveal gate).
 *
 * Layout (ported from french-lo-1): the row is right-aligned and reads, left to
 * right, Show-answers · Reset · Check, so the primary validate action sits far
 * right. `justify-end` keeps Check pinned right even when the other two are
 * hidden. Each button carries a lucide glyph and a distinct on-token colour:
 * Check = solid green (success/validate), Reset = soft crest (destructive/clear),
 * Show-answers = soft blue (primary/reveal). This mirrors the green tick / red
 * cross verdict icons the blank-grading rows already use (ResultSlot).
 *
 * Extracted from the inlined footer the select engine carried while it was the
 * only engine; engine #2 (inline-choice) renders the exact same shape, so it now
 * lives here. The footer owns ONLY chrome (buttons + labels); each engine keeps
 * its own status line and computes the booleans it passes in.
 *
 * A button pressed from the keyboard that then goes away (Show answers, Reset) or is
 * disabled (a completed Check) hands focus to the row: `useKeptFocus`.
 *
 * All button text resolves through resolveLabel(key, labels) so a per-exercise
 * `labels` override wins over the global ui-strings default (§9).
 *
 * Spec: docs/specs/2026-06-19-exercise-engines-design.md §5, §8.
 */
import { CircleCheck, Eye, RotateCcw } from 'lucide-react';

import { FOCUS_OUTLINE } from '@/components/shell/focus-outline';
import { Button } from '@/components/ui/button';
import { resolveLabel, type UiStringsOverride } from '@/config/ui-strings';
import { EXERCISE_BUTTONS } from './exercise-buttons';
import { useKeptFocus } from './useKeptFocus';

interface ExerciseFooterProps {
  /** Check handler (grade the current answers). Omit it for an engine that grades
   *  itself as it goes (memory-match): the row then has no Check. */
  onCheck?: () => void;
  /** Disable Check while there's nothing gradeable yet. */
  checkDisabled?: boolean;
  /** Reset handler (clear input + scoring back to baseline). */
  onReset: () => void;
  /** Whether the Reset button is shown. */
  showReset: boolean;
  /** Show-answers handler (reveal the correct options). */
  onShowAnswers: () => void;
  /** Whether the Show-answers button is shown (the §5.3 reveal gate). */
  showAnswers: boolean;
  /** Per-exercise chrome overrides; falls back to the global ui-strings. */
  labels?: UiStringsOverride;
}

export function ExerciseFooter({
  onCheck,
  checkDisabled = false,
  onReset,
  showReset,
  onShowAnswers,
  showAnswers,
  labels,
}: ExerciseFooterProps) {
  const { rowRef, keepFocus } = useKeptFocus<HTMLDivElement>();
  return (
    <div
      ref={rowRef}
      role="group"
      aria-label={resolveLabel('exerciseActions', labels)}
      className={`flex flex-wrap items-center justify-end gap-2 border-t border-border/60 pt-4 ${FOCUS_OUTLINE}`}
    >
      {showAnswers ? (
        <Button {...EXERCISE_BUTTONS.showAnswer} onClick={keepFocus(onShowAnswers)}>
          <Eye />
          {resolveLabel('showAnswer', labels)}
        </Button>
      ) : null}
      {showReset ? (
        <Button {...EXERCISE_BUTTONS.reset} onClick={keepFocus(onReset)}>
          <RotateCcw />
          {resolveLabel('reset', labels)}
        </Button>
      ) : null}
      {onCheck ? (
        <Button {...EXERCISE_BUTTONS.check} onClick={keepFocus(onCheck)} disabled={checkDisabled}>
          <CircleCheck />
          {resolveLabel('check', labels)}
        </Button>
      ) : null}
    </div>
  );
}
