/**
 * SelectExercise.tsx — engine #1 of 12 (spec §2, §8). The learner fills dropdown
 * blanks `[a|*b|c]` in a sentence (`*` marks the correct option). Scoring family:
 * blank-grading (spec §7).
 *
 * Ported from french-lo-1's SelectExercise.jsx, typed and trimmed to the template's
 * current foundation:
 *   - layoutMode 'rows' (one sentence per row) and 'inline-passage' (sentences flow
 *     as a passage with inline dropdowns) — the two modes the showcase proves (§3).
 *   - shared behavior wired from Phase A/B helpers: prepareChoiceItems (shuffle/sample,
 *     §5.2/§6), scoring (getInitialScoringState/commitCheck, §7), canRevealAnswers
 *     (show-answers gate, §5.3). Reset is always present and re-shuffles when on.
 *   - shared shell pieces: ExerciseFooter (Check/Reset/Show-answers row) and
 *     ResultSlot (far-right tick/cross). The status line (n/total · "Correct!")
 *     stays local — it's engine-specific copy, not shared chrome.
 *   - all chrome text via resolveLabel(key, config.labels) (ui-strings §9).
 *
 * Render shape: the items are walked ONCE during render to build per-blank metadata
 * (`blanksMeta`) + the rendered nodes. french kept that metadata in refs and wrote
 * them during render; here it is a plain render-local value, and the grading
 * handlers close over it — no ref-during-render (react-hooks/refs).
 *
 * Deliberately NOT ported yet (YAGNI; see select-schema.ts): the audio subsystem,
 * rich-HTML content (no DOMPurify), the third inline-choices variant, passage
 * accents.
 *
 * Spec: docs/specs/2026-06-19-exercise-engines-design.md §2, §5, §7, §8.
 */
import { useId, type ReactNode } from 'react';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ExerciseOptionsSchema, type ExerciseOptions } from '@/config/lo-schema';
import { resolveLabel, type UiStringsOverride } from '@/config/ui-strings';
import { canRevealAnswers } from '@/exercises/lib/reveal';
import {
  commitCheck,
  commitCheckPress,
  commitReveal,
  countOwnCorrect,
  getInitialScoringState,
  type ScoringState,
} from '@/exercises/lib/scoring';
import { mulberry32 } from '@/exercises/lib/shuffle';
import {
  parseChoiceBlank,
  parseSentence,
  type ChoiceMeta,
  type ChoiceSegment,
  type TextSegment,
} from '@/exercises/lib/parsing';
import {
  prepareChoiceItems,
  type PrepareChoiceOptions,
} from '@/exercises/lib/prepare-choice-items';
import { ExerciseFooter } from '@/exercises/lib/ExerciseFooter';
import { ResultSlot } from '@/exercises/lib/ResultSlot';
import { useExerciseScaffold } from '@/exercises/lib/exercise-scaffold';
import { ProgressMeter } from '@/exercises/lib/ProgressMeter';
import type { ExerciseComponentProps } from '@/exercises/lazy-registry';
import { TARGET_LANG } from '@/lib/lang';
import { SelectExerciseConfigSchema, type SelectItem as SelectItemContent } from './select-schema';
import { fillSelectAnswers, gradeSelect } from './select-grading';

interface SelectState extends ScoringState {
  /** blankIndex → selected option index (as a string, base-ui's value type). */
  values: Record<number, string>;
  /** The items to render after shuffle/sample (re-derived on reset). */
  preparedItems: SelectItemContent[];
  /** RNG seed; bumped on reset so an `options.shuffle` exercise re-shuffles. */
  seed: number;
}

const buildState = (
  items: readonly SelectItemContent[],
  options: PrepareChoiceOptions,
  seed: number,
): SelectState => ({
  ...getInitialScoringState(),
  values: {},
  preparedItems: prepareChoiceItems(items, options, mulberry32(seed)),
  seed,
});

/**
 * Holds the shown value and, invisibly in the same grid cell, every option and the
 * placeholder. The cell is as wide as the widest of them, so the closed box fits its
 * longest option before and after a choice and does not jump when one is made
 * (2026-12-09, the Russian course's set expressions). Hidden copies are `aria-hidden`
 * and `invisible`: never read, never clicked, only measured. At phone width the box
 * caps at its line (`max-w-full`) and the text wraps instead of overflowing.
 */
function SelectSizer({
  options,
  placeholder,
  children,
}: {
  options: readonly string[];
  placeholder: string;
  children: ReactNode;
}) {
  return (
    <span className="grid min-w-0 flex-1 text-start *:col-start-1 *:row-start-1">
      {children}
      <span
        data-select-sizer=""
        aria-hidden="true"
        className="invisible grid *:col-start-1 *:row-start-1"
      >
        <span>{placeholder}</span>
        {options.map((option, index) => (
          // Options repeat across blanks, never within one: the index keeps keys unique.
          <span key={index} lang={TARGET_LANG}>
            {option}
          </span>
        ))}
      </span>
    </span>
  );
}

export default function SelectExercise({ config }: ExerciseComponentProps) {
  const uid = useId();

  const parsed = SelectExerciseConfigSchema.safeParse(config);
  const items: readonly SelectItemContent[] = parsed.success ? parsed.data.content.items : [];
  const labels: UiStringsOverride | undefined = parsed.success ? parsed.data.labels : undefined;
  const options: ExerciseOptions = ExerciseOptionsSchema.parse(
    parsed.success ? (parsed.data.options ?? {}) : {},
  );

  // Shared scaffold: seeds from a stable per-instance useId (so the two showcase
  // cards shuffle differently), wires the merge reducer, and gives reset() which
  // rebuilds with seed + 1 for a fresh order.
  const { state, dispatch, reset } = useExerciseScaffold<SelectState>((seed) =>
    buildState(items, options, seed),
  );

  const handleSelectChange = (blankIndex: number, value: string) => {
    dispatch((prev) => {
      const values = { ...prev.values, [blankIndex]: value };
      if (!prev.hasChecked) return { values };
      // A changed answer after checking clears that blank's old verdict.
      const checkedResults = { ...prev.checkedResults };
      delete checkedResults[blankIndex];
      return { values, ...commitCheck(checkedResults) };
    });
  };

  const handleReset = reset;

  if (!parsed.success) {
    return (
      <p className="text-sm text-destructive">
        Invalid <code>select</code> config: {parsed.error.issues[0]?.message ?? 'parse error'}
      </p>
    );
  }

  const placeholder = resolveLabel('selectPlaceholder', labels);

  const renderBlank = (blankIndex: number, blanksMeta: ChoiceMeta[]): ReactNode => {
    const meta = blanksMeta[blankIndex];
    const value = state.values[blankIndex] ?? '';
    const selectId = `${uid}-blank-${blankIndex}`;

    return (
      <span className="mx-1 inline-flex max-w-full align-middle" key={selectId}>
        <label className="sr-only" htmlFor={selectId}>{`Answer for blank ${blankIndex + 1}`}</label>
        {/* No answer is `null`, not '': base-ui shows a placeholder only for null. */}
        <Select
          value={value === '' ? null : value}
          onValueChange={(next) => handleSelectChange(blankIndex, next ?? '')}
        >
          <SelectTrigger
            id={selectId}
            className="max-w-full min-w-32 cursor-pointer gap-3 py-1.5 leading-snug data-[size=default]:h-auto data-[size=default]:min-h-8 pr-2.5 pl-3 whitespace-normal hover:border-primary/60 hover:bg-muted/60 hover:[&_svg]:text-foreground hover:[&_[data-select-placeholder]]:text-foreground data-popup-open:[&_[data-select-placeholder]]:text-foreground"
          >
            <SelectSizer options={meta?.options ?? []} placeholder={placeholder}>
              <SelectValue>
                {(v) =>
                  v == null || v === '' ? (
                    // Muted at rest; full colour on the hovered or open trigger, whose darker
                    // background in dark mode leaves muted text below 4.5:1 (axe, WebKit).
                    <span data-select-placeholder="" className="text-muted-foreground">
                      {placeholder}
                    </span>
                  ) : (
                    <span lang={TARGET_LANG}>{meta?.options[Number(v)] ?? null}</span>
                  )
                }
              </SelectValue>
            </SelectSizer>
          </SelectTrigger>
          {/* As wide as its longest option, never narrower than the box, never wider
              than the screen. */}
          <SelectContent
            lang={TARGET_LANG}
            className="w-max max-w-(--available-width) min-w-(--anchor-width)"
          >
            {meta?.options.map((option, optionIndex) => (
              <SelectItem
                key={`${selectId}-${optionIndex}`}
                value={String(optionIndex)}
                className="py-1.5 pl-3"
              >
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </span>
    );
  };

  // Per-row verdict → a result slot at the far right of each line. The slot's grid
  // column is ALWAYS reserved (fixed width), so toggling the tick/cross on Check or
  // Show-answers never shifts the sentence. One icon per row: correct only when
  // every blank in that row is correct (matches french-lo-1).
  const renderResultSlot = (rowBlankIndices: number[]): ReactNode => {
    const results = rowBlankIndices.map((idx) => state.checkedResults[idx]);
    const attempted = rowBlankIndices.some((idx) => {
      const v = state.values[idx];
      return v !== undefined && v !== '';
    });
    const fullyChecked = rowBlankIndices.length > 0 && results.every((r) => typeof r === 'boolean');
    const hasResult = state.hasChecked && attempted && fullyChecked;
    const isCorrect = hasResult && results.every((r) => r === true);

    return <ResultSlot hasResult={hasResult} isCorrect={isCorrect} />;
  };

  // Walk the items once: parseSentence fills `blanksMeta` (winner/options per blank)
  // as it goes, then we map each segment to text or a <Select>.
  const blanksMeta: ChoiceMeta[] = [];
  const isPassage = parsed.data.content.layoutMode === 'inline-passage';
  const lines: ReactNode[] = [];
  let blankCursor = 0;

  for (let i = 0; i < state.preparedItems.length; i += 1) {
    const { segments, nextBlankIndex } = parseSentence<ChoiceMeta, ChoiceSegment>(
      state.preparedItems[i].text,
      { startBlankIndex: blankCursor, blanksMeta, parseBlank: parseChoiceBlank },
    );
    blankCursor = nextBlankIndex;

    const rowBlankIndices = segments
      .filter((segment): segment is ChoiceSegment => segment.type === 'choice')
      .map((segment) => segment.blankIndex);

    const nodes = segments.map((segment) =>
      segment.type === 'choice' ? (
        renderBlank(segment.blankIndex, blanksMeta)
      ) : (
        <span key={(segment as TextSegment).key} lang={TARGET_LANG}>
          {(segment as TextSegment).value}
        </span>
      ),
    );

    // sentence + a fixed-width result column → tick/cross sits far right, no jiggle.
    const grid = (
      <div className="grid grid-cols-[minmax(0,1fr)_2.5rem] items-center gap-2">
        <span className="min-w-0">{nodes}</span>
        {renderResultSlot(rowBlankIndices)}
      </div>
    );

    lines.push(
      isPassage ? (
        <div key={`line-${i}`} className="leading-loose text-foreground">
          {grid}
        </div>
      ) : (
        <div
          key={`row-${i}`}
          className="rounded-lg border border-border/70 bg-card px-4 py-3 leading-relaxed"
        >
          {grid}
        </div>
      ),
    );
  }

  const nToSolve = blankCursor;

  const handleCheck = () => {
    dispatch(commitCheckPress(state.failedChecks, gradeSelect(blanksMeta, state.values, nToSolve)));
  };

  const handleShowAnswers = () => {
    const { values, checkedResults } = fillSelectAnswers(blanksMeta, nToSolve);
    dispatch({ values, ...commitReveal(state, checkedResults) });
  };

  const hasSelections = Object.keys(state.values).length > 0;
  const canReveal = canRevealAnswers({
    allowShowAnswers: options.allowShowAnswers,
    failedTries: state.failedChecks,
    showAnswersAfter: options.showAnswersAfter,
    total: nToSolve,
    nCorrect: state.nCorrect,
  });

  return (
    // Rows and passage both span the column, as every engine does (ExerciseHost).
    <div className="flex flex-col gap-4">
      {isPassage ? (
        <div className="rounded-xl border border-border/70 bg-card p-5 shadow-sm">
          <div className="space-y-2">{lines}</div>
        </div>
      ) : (
        <div className="space-y-3">{lines}</div>
      )}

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

      {parsed.data.content.footnote ? (
        <p className="text-sm text-muted-foreground" lang={TARGET_LANG}>
          {parsed.data.content.footnote}
        </p>
      ) : null}
    </div>
  );
}
