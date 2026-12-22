/**
 * AnnotatedReadingExercise.tsx — a text beside its questions, glossary and translation (E69, spec
 * docs/specs/2026-12-22-annotated-reading-design.md). The questions are `radio-quiz`'s own
 * (lib/ChoiceQuestions); this file adds what surrounds them: the views, the notes switch and
 * one hint at a time. Every view stays mounted, so answers survive a change of view.
 */
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ExerciseOptionsSchema } from '@/config/lo-schema';
import { resolveLabel } from '@/config/ui-strings';
import type { ExerciseComponentProps } from '@/exercises/lazy-registry';
import { ChoiceQuestions } from '@/exercises/lib/ChoiceQuestions';
import { prefersReducedMotion } from '@/lib/prefers-reduced-motion';
import { AnnotatedReadingFrame, type AnnotatedReadingView } from './AnnotatedReadingFrame';
import { AnnotatedText } from './AnnotatedText';
import { GlossaryView } from './GlossaryView';
import { HintControl } from './HintControl';
import { TranslationView } from './TranslationView';
import {
  AnnotatedReadingExerciseConfigSchema,
  type AnnotatedReadingExerciseConfig,
} from './annotated-reading-schema';
import { collectGlossary, hasNotes } from './annotated-text';
import { hintRanges } from './hint-ranges';
import { useIsScrollable } from './useIsScrollable';

/** Space kept above the first highlighted line. */
const HINT_MARGIN_PX = 24;

/** Bring the first highlight into view by scrolling the column only, never the page. */
function scrollToMark(column: HTMLElement | null): void {
  const mark = column?.querySelector('mark');
  if (!column || !mark) return;
  const offset = mark.getBoundingClientRect().top - column.getBoundingClientRect().top;
  column.scrollTo({
    top: column.scrollTop + offset - HINT_MARGIN_PX,
    behavior: prefersReducedMotion() ? 'instant' : 'smooth',
  });
}

function AnnotatedReading({ config }: { config: AnnotatedReadingExerciseConfig }) {
  const { labels, content } = config;
  const { text, source, questions, questionsLang, translation } = content;
  const uid = useId();
  const columnRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<AnnotatedReadingView>('comprehension');
  const [showNotes, setShowNotes] = useState(false);
  const [hintIndex, setHintIndex] = useState<number | null>(null);
  const isScrollable = useIsScrollable(columnRef, `${view} ${showNotes}`);

  useEffect(() => {
    if (hintIndex !== null) scrollToMark(columnRef.current);
  }, [hintIndex]);

  const glossary = collectGlossary(text);
  const hint = hintIndex === null ? undefined : questions[hintIndex].hint;

  const renderHint = (index: number, promptId: string) => {
    const snippets = questions[index].hint;
    if (snippets === undefined) return undefined;
    const isOn = hintIndex === index;
    const quoteId = `${uid}-hint-${index}`;
    return {
      describedBy: isOn ? quoteId : undefined,
      content: (
        <HintControl
          label={resolveLabel('annotatedHint', labels)}
          snippets={snippets}
          isOn={isOn}
          onToggle={() => setHintIndex(isOn ? null : index)}
          promptId={promptId}
          quoteId={quoteId}
        />
      ),
    };
  };

  const questionList = (
    <div className="flex flex-col gap-4">
      <ChoiceQuestions
        questions={questions}
        options={ExerciseOptionsSchema.parse(config.options ?? {})}
        labels={labels}
        questionLang={questionsLang}
        explanationLang={questionsLang}
        alwaysStacked
        renderExtra={renderHint}
        onReset={() => setHintIndex(null)}
      />
    </div>
  );

  const textSide = (
    <>
      {hasNotes(text, source) ? (
        <div className="annotated-reading-notes">
          <Button type="button" variant="outline" onClick={() => setShowNotes(!showNotes)}>
            {resolveLabel(showNotes ? 'annotatedHideNotes' : 'annotatedShowNotes', labels)}
          </Button>
        </div>
      ) : null}
      <div
        ref={columnRef}
        className="annotated-reading-text"
        // A named, focusable group only while it scrolls (axe scrollable-region-focusable).
        // `group`, not `region`: see TableView in RichTextEntries.tsx.
        {...(isScrollable
          ? { role: 'group', tabIndex: 0, 'aria-label': resolveLabel('annotatedText', labels) }
          : {})}
        data-fits={isScrollable === false ? '' : undefined}
      >
        <AnnotatedText
          text={text}
          source={source}
          showNotes={showNotes}
          ranges={hint === undefined ? [] : hintRanges(text, hint)}
        />
      </div>
    </>
  );

  const views: { id: AnnotatedReadingView; label: string; className: string; body: ReactNode }[] = [
    {
      id: 'comprehension',
      label: resolveLabel('annotatedComprehension', labels),
      className: '',
      body: questionList,
    },
    ...(glossary.length === 0
      ? []
      : [
          {
            id: 'glossary' as const,
            label: resolveLabel('annotatedGlossary', labels),
            className: '',
            body: <GlossaryView words={glossary} />,
          },
        ]),
    ...(translation === undefined
      ? []
      : [
          {
            id: 'translation' as const,
            label: resolveLabel('annotatedTranslation', labels),
            className: ' annotated-reading-translation',
            body: <TranslationView modal={translation.modal} />,
          },
        ]),
  ];

  if (views.length === 1) {
    return (
      <AnnotatedReadingFrame view="comprehension" entryCount={text.length}>
        {textSide}
        <div className="annotated-reading-panel">{questionList}</div>
      </AnnotatedReadingFrame>
    );
  }

  const changeView = (next: AnnotatedReadingView) => {
    setView(next);
    setHintIndex(null);
  };

  return (
    <AnnotatedReadingFrame view={view} entryCount={text.length}>
      {/* `contents`: the tabs' root wraps the grid's items without being one itself. */}
      <Tabs
        className="contents"
        value={view}
        onValueChange={(next) => changeView(next as AnnotatedReadingView)}
      >
        {textSide}
        <div className="annotated-reading-views">
          <TabsList className="max-w-full flex-wrap group-data-horizontal/tabs:h-auto">
            {views.map(({ id, label }) => (
              // Full-strength text: the stock 60% is 3.9:1 on the list's grey.
              <TabsTrigger key={id} value={id} className="text-foreground dark:text-foreground">
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {views.map(({ id, className, body }) => (
          // The panel's own text-sm would shrink the questions. Not text-base, which also sets a
          // line height radio-quiz does not have.
          <TabsContent
            key={id}
            value={id}
            keepMounted
            className={`annotated-reading-panel text-[1rem]${className}`}
          >
            {body}
          </TabsContent>
        ))}
      </Tabs>
    </AnnotatedReadingFrame>
  );
}

export default function AnnotatedReadingExercise({ config }: ExerciseComponentProps) {
  const parsed = AnnotatedReadingExerciseConfigSchema.safeParse(config);
  if (!parsed.success) {
    return (
      <p className="text-sm text-destructive">
        Invalid <code>annotated-reading</code> config:{' '}
        {parsed.error.issues[0]?.message ?? 'parse error'}
      </p>
    );
  }
  return <AnnotatedReading config={parsed.data} />;
}
