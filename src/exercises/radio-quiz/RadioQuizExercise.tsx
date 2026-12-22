/**
 * RadioQuizExercise.tsx — engine #3 of 12 (spec §2, §8). The learner answers
 * multiple-choice QUESTIONS: each question is a stem (`prompt`) with an `options[]`
 * radio-pill group, exactly one option correct. NOT blanks-in-a-sentence (that is
 * select #1 / inline-choice #2) — but the SAME scoring family, blank-grading (spec
 * §7): one gradeable "blank" per question, keyed by question index.
 *
 * Ported from french-lo-1's RadioQuiz.jsx, typed and trimmed to the template's
 * shared shell. Reused from the shell (no re-extraction):
 *   - ChoicePillGroup (role=radiogroup/radio pills, arrow-keys, roving tabIndex,
 *     state→token classes) — radio-quiz was the second consumer that made it shared.
 *   - scoring (getInitialScoringState/commitCheck, §7), canRevealAnswers (§5.3),
 *     ExerciseFooter (Check/Reset/Show-answers), shuffle/mulberry32 (§5.2),
 *     resolveLabel for all chrome text (ui-strings §9).
 *
 * Engine-specific bits:
 *   - Option order: when `options.shuffle` is on, each question's options are
 *     shuffled independently with a seeded mulberry32 (Reset bumps the seed → fresh
 *     order), tracking the `*` winner through the shuffle. This does NOT use
 *     prepareChoiceItems: that helper shuffles `[a|*b|c]` blanks INSIDE a `text`
 *     field and the items themselves; radio-quiz options are a plain array, a
 *     different shape, and question order is left as authored (only options shuffle).
 *   - Explanation reveal: a question's `explanation` shows after Check ONLY when that
 *     question is WRONG (matches french). It is DERIVED from checkedResults — no
 *     extra state field — so a re-answer (which clears that verdict) or Show-answers
 *     (which marks everything correct) hides it automatically. Rendered by the shared
 *     ItemExplanation (2026-11-24): page language, tied to the group by
 *     aria-describedby.
 *   - Layout: stem above, ChoicePillGroup below, and a fixed-width ResultSlot column
 *     on the right (`grid-cols-[minmax(0,1fr)_2.5rem]`), so the tick/cross never
 *     shifts the card — the same no-jiggle row as select/inline.
 *
 * Deliberately NOT ported yet (YAGNI; see radio-quiz-schema.ts): the audio subsystem
 * (per-question `audio` accepted but unrendered), rich-HTML content (no DOMPurify).
 * French's ProgressDots arrived later as the shared ProgressMeter (2026-10-09).
 *
 * Spec: docs/specs/2026-06-19-exercise-engines-design.md §2, §5, §7, §8.
 *
 * The question list, its state, progress and footer live in `lib/ChoiceQuestions.tsx`
 * since E69, shared with `annotated-reading`. This file reads the config and adds the
 * wrapper and the footnote.
 */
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
