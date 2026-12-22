/**
 * ChoiceQuestions.tsx — a list of multiple-choice questions with its state, progress circles
 * and footer: the body of `radio-quiz`, shared with `annotated-reading` (E69). Moved out of
 * RadioQuizExercise.tsx unchanged (RadioQuizExercise.markup.test.tsx proves it); that file's
 * header still explains the shuffle, the explanations and the layout. It renders a fragment, so
 * the engine owns the wrapper around it.
 */
import { useId, type ReactNode } from 'react';

import type { ExerciseOptions } from '@/config/lo-schema';
import type { UiStringsOverride } from '@/config/ui-strings';
import { fillRadioAnswers, gradeRadioQuiz } from '@/exercises/radio-quiz/radio-quiz-grading';
import {
  parseStarredOptions,
  type RadioQuizQuestion,
} from '@/exercises/radio-quiz/radio-quiz-schema';
import { TARGET_LANG } from '@/lib/lang';
import { ChoicePillGroup } from './ChoicePillGroup';
import { ExerciseFooter } from './ExerciseFooter';
import { ItemExplanation } from './ItemExplanation';
import { ProgressMeter } from './ProgressMeter';
import { ResultSlot } from './ResultSlot';
import { useExerciseScaffold } from './exercise-scaffold';
import { hasLongOption } from './long-options';
import { canRevealAnswers } from './reveal';
import {
  commitCheck,
  commitCheckPress,
  commitReveal,
  countOwnCorrect,
  getInitialScoringState,
  type ScoringState,
} from './scoring';
import { mulberry32, shuffle } from './shuffle';

/** One question after option-shuffle: the labels to render + where the winner landed. */
interface PreparedQuestion {
  prompt: string;
  explanation?: string;
  /** Display labels (the `*` already stripped), in render order. */
  options: string[];
  /** Index of the correct option WITHIN `options` (after any shuffle). */
  winnerIndex: number;
}

interface ChoiceState extends ScoringState {
  /** questionIndex → selected option index (within the prepared/display order). */
  values: Record<number, number>;
  /** The questions to render after option-shuffle (re-derived on reset). */
  preparedQuestions: PreparedQuestion[];
  /** RNG seed; bumped on reset so an `options.shuffle` exercise re-shuffles. */
  seed: number;
}

/** What an engine adds under a question's answers, and the id that describes the group. */
export interface QuestionExtra {
  readonly content: ReactNode;
  readonly describedBy?: string;
}

interface ChoiceQuestionsProps {
  questions: readonly RadioQuizQuestion[];
  options: ExerciseOptions;
  labels?: UiStringsOverride;
  /** The language of prompts and options; the course's by default. */
  questionLang?: string;
  /** The language of explanations; the page's by default. */
  explanationLang?: string;
  /** Always a vertical list, for a narrow column; otherwise only when an answer is long. */
  alwaysStacked?: boolean;
  /** Content under question `index`; `promptId` is the id its prompt then carries. */
  renderExtra?: (index: number, promptId: string) => QuestionExtra | undefined;
  onReset?: () => void;
}

/**
 * Prepare one question for render: strip the `*`, then (if shuffling) reorder the
 * options with the injected RNG while tracking where the winner moves to.
 */
const prepareQuestion = (
  question: RadioQuizQuestion,
  doShuffle: boolean,
  rng: () => number,
): PreparedQuestion => {
  const { labels, winnerIndex } = parseStarredOptions(question.options);
  const { prompt, explanation } = question;
  if (!doShuffle) return { prompt, explanation, options: labels, winnerIndex };

  // Carry a `win` flag through the shuffle so the winner is found at its new index.
  const shuffled = shuffle(
    labels.map((label, index) => ({ label, win: index === winnerIndex })),
    rng,
  );
  return {
    prompt,
    explanation,
    options: shuffled.map((entry) => entry.label),
    winnerIndex: shuffled.findIndex((entry) => entry.win),
  };
};

const buildState = (
  questions: readonly RadioQuizQuestion[],
  options: ExerciseOptions,
  seed: number,
): ChoiceState => {
  // One RNG stream for the whole exercise: each question consumes draws in order, so
  // a given seed reproduces the same layout (and Reset's seed+1 gives a fresh one).
  const rng = mulberry32(seed);
  return {
    ...getInitialScoringState(),
    values: {},
    preparedQuestions: questions.map((question) => prepareQuestion(question, options.shuffle, rng)),
    seed,
  };
};

export function ChoiceQuestions({
  questions,
  options,
  labels,
  questionLang = TARGET_LANG,
  explanationLang,
  alwaysStacked = false,
  renderExtra,
  onReset,
}: ChoiceQuestionsProps) {
  const uid = useId();
  const { state, dispatch, reset } = useExerciseScaffold<ChoiceState>((seed) =>
    buildState(questions, options, seed),
  );

  const handleChoiceChange = (questionIndex: number, optionIndex: number) => {
    dispatch((prev) => {
      const values = { ...prev.values, [questionIndex]: optionIndex };
      if (!prev.hasChecked) return { values };
      // A changed answer after checking clears that question's old verdict (and, by
      // derivation, its explanation).
      const checkedResults = { ...prev.checkedResults };
      delete checkedResults[questionIndex];
      return { values, ...commitCheck(checkedResults) };
    });
  };

  const handleCheck = () => {
    dispatch(
      commitCheckPress(state.failedChecks, gradeRadioQuiz(state.preparedQuestions, state.values)),
    );
  };

  const handleShowAnswers = () => {
    const { values, checkedResults } = fillRadioAnswers(state.preparedQuestions);
    dispatch({ values, ...commitReveal(state, checkedResults) });
  };

  const handleReset = () => {
    reset();
    onReset?.();
  };

  const nToSolve = state.preparedQuestions.length;
  // One long answer stacks every question, so the exercise never mixes rows and lists.
  const stacked =
    alwaysStacked || hasLongOption(state.preparedQuestions.map((question) => question.options));

  const cards = state.preparedQuestions.map((question, questionIndex) => {
    const result = state.checkedResults[questionIndex];
    const verdict = typeof result === 'boolean' ? result : undefined;
    const groupId = `${uid}-q-${questionIndex}`;
    // Explanation shows after a Check ONLY when this question is wrong (derived, no
    // extra state) — Show-answers marks everything correct, so it hides there.
    const showExplanation = result === false && Boolean(question.explanation);
    const explanationId = `${groupId}-explanation`;
    const promptId = `${groupId}-prompt`;
    const extra = renderExtra?.(questionIndex, promptId);
    const describedBy = [extra?.describedBy, showExplanation ? explanationId : undefined]
      .filter((id) => id !== undefined)
      .join(' ');

    return (
      <div
        key={groupId}
        className="rounded-lg border border-border/70 bg-card px-4 py-3 leading-relaxed"
      >
        <div className="grid grid-cols-[minmax(0,1fr)_2.5rem] items-start gap-2">
          <div className="min-w-0">
            <div
              className="text-base text-foreground"
              lang={questionLang}
              id={extra === undefined ? undefined : promptId}
            >
              {question.prompt}
            </div>
            <div className="mt-2">
              <ChoicePillGroup
                contentLang={questionLang}
                groupId={groupId}
                groupLabel={`Choose answer for question ${questionIndex + 1}`}
                onSelect={(optionIndex) => handleChoiceChange(questionIndex, optionIndex)}
                options={question.options}
                selectedIndex={state.values[questionIndex] ?? -1}
                stacked={stacked}
                describedBy={describedBy === '' ? undefined : describedBy}
                stacksWhenNarrow
                verdict={verdict}
              />
            </div>
            {extra?.content}
            <ItemExplanation
              id={explanationId}
              isShown={showExplanation}
              text={question.explanation}
              lang={explanationLang}
            />
          </div>
          <ResultSlot hasResult={verdict !== undefined} isCorrect={verdict === true} />
        </div>
      </div>
    );
  });

  const hasSelections = Object.keys(state.values).length > 0;
  const canReveal = canRevealAnswers({
    allowShowAnswers: options.allowShowAnswers,
    failedTries: state.failedChecks,
    showAnswersAfter: options.showAnswersAfter,
    total: nToSolve,
    nCorrect: state.nCorrect,
  });

  return (
    <>
      <div className="space-y-3">{cards}</div>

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
    </>
  );
}
