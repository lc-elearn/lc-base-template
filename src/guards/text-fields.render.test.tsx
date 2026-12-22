// @vitest-environment happy-dom
/**
 * text-fields.render.test.tsx — render agreement (RTL PR 3, Checkpoint 3, decision R2):
 * the text-field map says what language each field renders in; this test renders the
 * real views and checks it, field by field.
 *
 * ONE PROBE PER FIELD. A unique sentinel (`qzx` + a counter: ASCII letters, no markup)
 * goes into that one field of a real fixture (the engine's showcase fixture, the block's
 * fixture, the example lesson's block, or the example lesson assembled into its page);
 * every other value keeps its fixture text, so identical visible strings elsewhere stay
 * on the page and only the sentinel can answer for the field. Every occurrence is
 * located: text nodes, attributes and input values, in `document.body`, so portals
 * count. Its language is the nearest `lang` up the DOM (`<html lang="en">` when none),
 * compared by primary subtag. Occurrences are gathered in EVERY state (as mounted, the
 * field's own action, then each generic state), not only until the sentinel first shows.
 *
 * WHAT COUNTS (Codex review of Checkpoint 3)
 *   - The inventory is `textFieldInventory()` (text-fields.ts), derived from the map
 *     alone; every probe takes its rule from it, so a probe cannot disagree with the map.
 *     A classified field no probe renders must be in RENDER_UNVERIFIED with a reason, or
 *     the test fails (`renderCoverageGaps`).
 *   - rendered without discrepancy: an occurrence in the map's language, none elsewhere.
 *   - rendered with a documented discrepancy: as above, plus occurrences elsewhere that
 *     an allowance in RENDER_DISCREPANCIES covers by sink AND exact surrounding text, so
 *     an allowance never hides a second wrong occurrence; a stale allowance fails.
 *   - unverified: no occurrence; listed in RENDER_UNVERIFIED with its reason.
 * Set RENDER_AGREEMENT_REPORT to a file path to write the counts and lists as JSON.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { act, type ComponentType, type ReactElement, Suspense, useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import App from '@/App';
import CourseHome from '@/components/home/CourseHome';
import { EXERCISE_REGISTRY, type ExerciseComponentProps } from '@/exercises/lazy-registry';
import AnnotatedReadingExercise from '@/exercises/annotated-reading/AnnotatedReadingExercise';
import { ShowcasePopups } from '@/showcase/ShowcasePopups';
import ConjugationExercise from '@/exercises/conjugation/ConjugationExercise';
import DictationExercise from '@/exercises/dictation/DictationExercise';
import DragFillGapsExercise from '@/exercises/drag-fill-gaps/DragFillGapsExercise';
import FlashcardsExercise from '@/exercises/flashcards/FlashcardsExercise';
import InlineChoiceExercise from '@/exercises/inline-choice/InlineChoiceExercise';
import InlineTypedGapExercise from '@/exercises/inline-gap/InlineTypedGapExercise';
import LineMatchExercise from '@/exercises/line-match/LineMatchExercise';
import MemoryMatchExercise from '@/exercises/memory-match/MemoryMatchExercise';
import PhraseReorderExercise from '@/exercises/phrase-reorder/PhraseReorderExercise';
import RadioQuizExercise from '@/exercises/radio-quiz/RadioQuizExercise';
import ReadingExercise from '@/exercises/reading/ReadingExercise';
import SelectExercise from '@/exercises/select/SelectExercise';
import TypedTransformExercise from '@/exercises/typed-transform/TypedTransformExercise';
import WordOrderExercise from '@/exercises/word-order/WordOrderExercise';
import WordSpotExercise from '@/exercises/word-spot/WordSpotExercise';
import { TARGET_LANG } from '@/lib/lang';
import { BLOCK_RENDERERS } from '@/lo/blocks/block-renderers';
import { LoBlock } from '@/lo/LoBlock';
import { HoverProvider, type HoverContent } from '@/lo/rich-text/hover/hover-context';
import { HoverTerm } from '@/lo/rich-text/hover/HoverTerm';
import { useModal, type ModalContent } from '@/lo/rich-text/modal/modal-context';
import { ModalProvider } from '@/lo/rich-text/modal/ModalProvider';
import { parseRichText } from '@/lo/rich-text/parse-rich-text';
import { parseRichTextEntry } from '@/lo/rich-text/parse-rich-text-entry';
import { SHOWCASE_FIXTURES } from '@/showcase/fixtures';
import { BLOCK_FIXTURES } from '@/ui-showcase/block-fixtures';
import { loadLo } from '@/lo/load-lo-disk';
import {
  BLOCK_FIELDS,
  EXERCISE_FIELDS,
  type FieldRule,
  RENDER_UNVERIFIED,
  renderCoverageGaps,
  textFieldInventory,
} from './text-fields';
import {
  type Allowance,
  buttonNamed,
  copy,
  GENERIC_STATES,
  judge,
  type Loose,
  mount,
  observe,
  type Occurrence,
  primary,
  putFor,
  seedRandom,
  unmountAll,
  withField,
} from './text-fields.render.test-helpers';

const ENGINES: Readonly<Record<string, ComponentType<ExerciseComponentProps>>> = {
  select: SelectExercise,
  'inline-choice': InlineChoiceExercise,
  'radio-quiz': RadioQuizExercise,
  'inline-gap': InlineTypedGapExercise,
  'typed-transform': TypedTransformExercise,
  dictation: DictationExercise,
  'word-order': WordOrderExercise,
  'phrase-reorder': PhraseReorderExercise,
  'drag-fill-gaps': DragFillGapsExercise,
  'line-match': LineMatchExercise,
  'memory-match': MemoryMatchExercise,
  'word-spot': WordSpotExercise,
  flashcards: FlashcardsExercise,
  conjugation: ConjugationExercise,
  reading: ReadingExercise,
  'annotated-reading': AnnotatedReadingExercise,
};

/**
 * Occurrences whose language differs from the map's, found by this test and kept as
 * they render (Codex: report, do not silently change rendering). Probe field → the
 * occurrences allowed, each by sink, its whole text (`{s}` is the field's value) and the
 * language it was observed in, so nothing else that differs can shelter under it. Each is a course-language string
 * inside English chrome; the follow-ups are in TODO E67.
 */
export const RENDER_DISCREPANCIES: Readonly<Record<string, readonly Allowance[]>> = {
  // "Word {label}: select to connect", an English aria-label (LineMatchExercise.tsx:494).
  'exercise:line-match:content.items[].label': [
    { sink: '@aria-label', context: /^Word \{s\} [^:]+: select to connect$/, lang: 'en' },
  ],
  // "Conjugated form for {person}", an English sr-only label (ConjugationExercise.tsx:190).
  'exercise:conjugation:content.rows[].person': [
    { sink: 'text', context: /^Conjugated form for \{s\} \S+$/, lang: 'en' },
  ],
  // "Listen: {term}", the speaker's English title and aria-label (VocabularyRow.tsx:129).
  'block:vocabulary:content.items[].term': [
    { sink: '@aria-label', context: /^Listen: \{s\} [^:]+$/, lang: 'en' },
    { sink: '@title', context: /^Listen: \{s\} [^:]+$/, lang: 'en' },
  ],
  // "Extra information about {title}", the dialog's English sr-only description, which
  // ignores modal.lang (ModalProvider.tsx:96).
  'modal.json:title [lang es]': [
    { sink: 'text', context: /^Extra information about \{s\}$/, lang: 'en' },
  ],
};

afterEach(unmountAll);

const INVENTORY = textFieldInventory();

/** The language a rule's field renders in, for the template's own course. */
function expectedLang(rule: FieldRule): string {
  return rule.language === 'course' ? primary(TARGET_LANG) : 'en';
}

const MEDIA_SEED = {
  image: {
    kind: 'figure',
    src: 'images/placeholders/figure.svg',
    alt: 'A figure',
    caption: 'A caption',
  },
  audio: { src: 'audio/showcase-demo/clip.mp3', label: 'A clip' },
  transcript: ['A transcript.'],
};
const LISTEN_ALONG_SEED = (() => {
  const content = BLOCK_FIXTURES.find((f) => f.config.type === 'listen-along')?.config.content;
  const list = copy((content ?? {}) as Record<string, unknown>);
  delete list.instructions;
  return list;
})();

/**
 * Fixture changes a field needs before its sentinel can go in: a parent object the
 * fixture leaves out, or a value it must not hold at the same time. Field → change.
 */
const SEEDS: Readonly<Record<string, (config: Loose) => void>> = {
  // E68 P3: captions, which the fixtures do not carry.
  'block:prose:content.caption': (c) => {
    c.content.caption = 'x';
  },
  'block:grammar:content.caption': (c) => {
    c.content.caption = 'x';
  },
  'block:intro:content.caption': (c) => {
    c.content.caption = 'x';
  },
  'block:intro:content.image.caption': (c) => {
    c.content.image = { src: 'images/placeholders/figure.svg', alt: 'x', caption: 'x' };
  },
  'block:intro:content.image.alt': (c) => {
    c.content.image = { src: 'images/placeholders/figure.svg', alt: 'x' };
  },
  'exercise:inline-gap:content.listenDescriptionText': (c) => {
    c.content.soundFile = 'audio/showcase-demo/clip.mp3';
  },
  'exercise:dictation:content.columns.prompt': (c) => {
    c.content.columns = { prompt: 'Prompt', answer: 'Answer' };
  },
  'exercise:dictation:content.columns.answer': (c) => {
    c.content.columns = { prompt: 'Prompt', answer: 'Answer' };
  },
  'exercise:line-match:content.items[].prompt': (c) => {
    for (const item of c.content.items) delete item.image;
  },
};
for (const sub of ['image.alt', 'image.caption', 'audio.label', 'transcript[]']) {
  (SEEDS as Record<string, (c: Loose) => void>)[`block:tabs:content.tabs[].media.${sub}`] = (c) => {
    for (const tab of c.content.tabs) tab.media = copy(MEDIA_SEED);
  };
}
for (const sub of ['audio.label', 'caption', 'headings[]', 'rows[].cells[]']) {
  (SEEDS as Record<string, (c: Loose) => void>)[`block:tabs:content.tabs[].listenAlong.${sub}`] = (
    c,
  ) => {
    for (const tab of c.content.tabs) tab.listenAlong = copy(LISTEN_ALONG_SEED);
  };
}

/** A put that keeps a radio-quiz option's leading `*` (the answer mark) in front. */
const starred =
  (sentinel: string) =>
  (old: unknown): string =>
    typeof old === 'string' && old.startsWith('*')
      ? `*${sentinel} ${old.slice(1)}`
      : `${sentinel} ${String(old)}`;

/** Fields whose sentinel must go in a particular way. Field → put for the sentinel. */
const PUTS: Readonly<Record<string, (sentinel: string) => (old: unknown) => string>> = {
  'exercise:radio-quiz:content.questions[].options[]': starred,
  'exercise:annotated-reading:content.questions[].options[]': starred,
  // A hint must be a quotation, so the sentinel is the whole hint and the text holds it once.
  'exercise:annotated-reading:content.questions[].hint[]': (sentinel) => () => sentinel,
};

/** Changes after the sentinel is in: a reading answer must still equal its option. */
const AFTER_PUT: Readonly<Record<string, (config: Loose, sentinel: string) => void>> = {
  'exercise:annotated-reading:content.questions[].hint[]': (c, sentinel) => {
    c.content.text = [`${sentinel} texto`];
  },
  'exercise:reading:content.questions[].options[]': (c, sentinel) => {
    for (const question of c.content.questions) {
      if (question.type === 'radio') question.answer = `${sentinel} ${question.answer}`;
    }
  },
};

/** Click the radio whose text is `text`, then Check: a wrong answer shows feedback. */
function answerWrongly(text: string | undefined): void {
  const radio = [...document.querySelectorAll<HTMLElement>('[role="radio"]')].find(
    (candidate) => (candidate.textContent ?? '').trim() === text,
  );
  if (radio !== undefined) act(() => radio.click());
  const check = buttonNamed(/^check/i);
  if (check !== undefined) act(() => check.click());
}

/**
 * Answer every inline-choice blank wrongly, then Check. Items and their pills are
 * shuffled and every item offers the same options, so a pill's text alone cannot say
 * which item it answers: each radio group is matched to its item by the sentence text
 * before the blank, and a pill other than that item's answer is chosen. Shuffle-proof, so
 * the probe does not depend on the random order (Codex review: probe order).
 */
function answerBlanksWrongly(items: readonly { text: string }[]): void {
  const parsed = items.map((item) => ({
    before: item.text.split('[')[0]?.trim() ?? '',
    answer: /\[([^\]]+)\]/
      .exec(item.text)?.[1]
      ?.split('|')
      .find((o) => o.startsWith('*'))
      ?.slice(1),
  }));
  for (const group of document.querySelectorAll<HTMLElement>('[role="radiogroup"]')) {
    let around: HTMLElement | null = group.parentElement;
    const ownerOf = (element: HTMLElement) =>
      parsed.filter(
        (item) => item.before !== '' && (element.textContent ?? '').includes(item.before),
      );
    while (around !== null && ownerOf(around).length === 0) around = around.parentElement;
    const owners = around === null ? [] : ownerOf(around);
    if (owners.length !== 1) continue;
    const wrong = [...group.querySelectorAll<HTMLElement>('[role="radio"]')].find(
      (radio) => (radio.textContent ?? '').trim() !== owners[0]?.answer,
    );
    if (wrong !== undefined) act(() => wrong.click());
  }
  const check = buttonNamed(/^check/i);
  if (check !== undefined) act(() => check.click());
}

/** States a field needs that the generic ones cannot reach: a wrong answer. */
const ACTIONS: Readonly<Record<string, (config: Loose) => void>> = {
  'exercise:annotated-reading:content.questions[].explanation': (c) =>
    answerWrongly(c.content.questions[0].options.find((o: string) => !o.startsWith('*'))),
  'exercise:annotated-reading:content.questions[].hint[]': () => {
    const hint = buttonNamed(/^hint$/i);
    if (hint !== undefined) act(() => hint.click());
  },
  'exercise:radio-quiz:content.questions[].explanation': (c) =>
    answerWrongly(c.content.questions[0].options.find((o: string) => !o.startsWith('*'))),
  'exercise:inline-choice:content.items[].explanation': (c) => answerBlanksWrongly(c.content.items),
  'exercise:reading:content.questions[].explanation': (c) => {
    const question = c.content.questions[0];
    answerWrongly(question.options.find((o: string) => o !== question.answer));
  },
};

/** The fixture with its seed applied, if the field has one. */
function seeded(field: string, config: unknown): unknown {
  const out = copy(config) as Loose;
  SEEDS[field]?.(out);
  return out;
}

interface Probe {
  /** `kind:type:path`, plus ` [variant]` when one field is probed in several contexts. */
  readonly field: string;
  readonly render: (sentinel: string) => ReactElement | undefined;
  /** The language expected, when it is not the rule's own (a popup's context). */
  readonly expected?: string;
  /** The rule, for the negative tests only; every real probe takes the map's. */
  readonly rule?: FieldRule;
}

/** A probe's field without its variant: one classified field may have several probes. */
const baseOf = (field: string): string => field.replace(/ \[.*\]$/, '');

/** The map's rule for a probe: a probe of a field the map lacks is a test error. */
function ruleOf(probe: Probe): FieldRule {
  const found = probe.rule ?? INVENTORY.get(baseOf(probe.field));
  if (found === undefined) throw new Error(`${probe.field}: not a classified text field`);
  return found;
}

const exerciseFixture = (type: string): unknown =>
  SHOWCASE_FIXTURES.find((fixture) => fixture.type === type)?.config;

/** The example lesson's first block of each type, read from disk (no copy kept here). */
const EXAMPLE_BLOCKS_DIR = path.resolve(
  import.meta.dirname,
  '../../lo-config/lo-00-example/blocks',
);
const exampleBlocks: Readonly<Record<string, unknown>> = Object.fromEntries(
  readdirSync(EXAMPLE_BLOCKS_DIR)
    .map(
      (folder) =>
        JSON.parse(readFileSync(path.join(EXAMPLE_BLOCKS_DIR, folder, 'block.json'), 'utf-8')) as {
          type: string;
          content: unknown;
        },
    )
    .reverse()
    .map((config) => [config.type, config.content]),
);

const blockContent = (type: string): unknown =>
  BLOCK_FIXTURES.find((fixture) => fixture.config.type === type)?.config.content ??
  exampleBlocks[type];

const isText = (rule: FieldRule): boolean =>
  rule.language === 'course' || rule.language === 'english';

/** Opens modal `m` from a button, inside an optional language context. */
function ModalOpener() {
  const { open } = useModal();
  return (
    <button type="button" onClick={() => open('m')}>
      open
    </button>
  );
}

function openModalProbe(modal: Omit<ModalContent, 'id'>, outerLang?: string): ReactElement {
  return (
    <ModalProvider modals={{ m: { id: 'm', ...modal } }}>
      <div {...(outerLang === undefined ? {} : { lang: outerLang })}>
        <ModalOpener />
      </div>
    </ModalProvider>
  );
}

function hoverProbe(card: Omit<HoverContent, 'id'>, outerLang?: string): ReactElement {
  return (
    <HoverProvider hovers={{ h: { id: 'h', ...card } }}>
      <p {...(outerLang === undefined ? {} : { lang: outerLang })}>
        <HoverTerm target="h" defaultOpen>
          term
        </HoverTerm>
      </p>
    </HoverProvider>
  );
}

const paragraph = (text: string) => [parseRichTextEntry(text)];
const inline = (text: string) => [parseRichText(text)];

/** Popups, the block envelope and labels: fields no engine or block view renders. */
const OTHER_PROBES: readonly Probe[] = [
  {
    field: 'exercise:*:labels.*',
    render: (s) => {
      const config = withField(exerciseFixture('radio-quiz'), 'labels.check', () => s);
      return <RadioQuizExercise config={config} />;
    },
  },
  {
    field: 'block:*:title',
    render: (s) => (
      <ModalProvider modals={{}}>
        <HoverProvider hovers={{}}>
          <LoBlock
            id="b"
            config={{
              type: 'prose',
              presentation: 'card',
              defaultOpen: false,
              title: s,
              content: { text: ['p'] },
            }}
          />
        </HoverProvider>
      </ModalProvider>
    ),
  },
  {
    field: 'block:*:content.instructions',
    render: (s) => (
      <ModalProvider modals={{}}>
        <HoverProvider hovers={{}}>
          <LoBlock
            id="b"
            config={{
              type: 'prose',
              presentation: 'plain',
              defaultOpen: false,
              content: { instructions: s, text: ['p'] },
            }}
          />
        </HoverProvider>
      </ModalProvider>
    ),
  },
  ...(['prompt', 'explanation'] as const).map(
    (key): Probe => ({
      field: `exercise:annotated-reading:content.questions[].${key} [questionsLang fr]`,
      expected: 'fr',
      render: (s) => {
        const config = copy(exerciseFixture('annotated-reading')) as Loose;
        config.content.questionsLang = 'fr';
        config.content.questions[0][key] = s;
        pendingAction = () =>
          answerWrongly(
            config.content.questions[0].options.find((o: string) => !o.startsWith('*')),
          );
        return (
          <ShowcasePopups>
            <AnnotatedReadingExercise config={config} />
          </ShowcasePopups>
        );
      },
    }),
  ),
  // A modal opens in a portal: its own lang, else English, wherever it is opened from.
  {
    field: 'modal.json:title [lang es]',
    expected: 'es',
    render: (s) => openModalProbe({ title: s, lang: 'es', content: paragraph('x') }),
  },
  {
    field: 'modal.json:title [no lang, opened from lang ar]',
    expected: 'en',
    render: (s) => openModalProbe({ title: s, content: paragraph('x') }, 'ar'),
  },
  {
    field: 'modal.json:content[] [lang es]',
    expected: 'es',
    render: (s) => openModalProbe({ title: 'T', lang: 'es', content: paragraph(s) }),
  },
  {
    field: 'modal.json:content[] [no lang, opened from lang ar]',
    expected: 'en',
    render: (s) => openModalProbe({ title: 'T', content: paragraph(s) }, 'ar'),
  },
  // A hover card renders inline: its own lang, else the language around its term.
  {
    field: 'hover.json:title [lang es]',
    expected: 'es',
    render: (s) => hoverProbe({ title: s, lang: 'es', content: inline('x') }),
  },
  {
    field: 'hover.json:title [no lang, term in lang ar]',
    expected: 'ar',
    render: (s) => hoverProbe({ title: s, content: inline('x') }, 'ar'),
  },
  {
    field: 'hover.json:title [no lang, term in English]',
    expected: 'en',
    render: (s) => hoverProbe({ title: s, content: inline('x') }),
  },
  {
    field: 'hover.json:content[] [lang es]',
    expected: 'es',
    render: (s) => hoverProbe({ lang: 'es', content: inline(s) }),
  },
  {
    field: 'hover.json:content[] [no lang, term in lang ar]',
    expected: 'ar',
    render: (s) => hoverProbe({ content: inline(s) }, 'ar'),
  },
  {
    field: 'hover.json:content[] [no lang, term in English]',
    expected: 'en',
    render: (s) => hoverProbe({ content: inline(s) }),
  },
];

/**
 * The lesson page shell, probed on the example lesson assembled exactly as the build
 * assembles it (`loadLo`, the Node reader) and rendered through `App`, the page the
 * prerender and the browser both render. Field → how the sentinel goes into the
 * assembled lesson. The example lesson holds one exercise set, so its fields are reached.
 */
const EXAMPLE_LO = loadLo('lo-00-example');

const MEDIA_FIELDS = ['image.alt', 'image.caption', 'audio.label', 'transcript[]'] as const;

const PAGE_EDITS: Readonly<Record<string, (lo: Loose, s: string) => void>> = {
  'lo.json:title': (lo, s) => {
    lo.title = s;
  },
  'lo.json:hero.alt': (lo, s) => {
    lo.hero = { ...lo.hero, alt: s };
  },
  'lo.json:sections[].label': (lo, s) => {
    for (const section of lo.sections) section.label = `${s} ${String(section.label)}`;
  },
  'lo.json:sections[].navLabel': (lo, s) => {
    for (const section of lo.sections) section.navLabel = s;
  },
  'exercise:*:title': (lo, s) => {
    for (const entry of lo.sections.flatMap((section: Loose) => section.exercises)) {
      for (const config of entry.kind === 'set'
        ? entry.tabs.map((t: Loose) => t.config)
        : [entry.config]) {
        config.title = s;
      }
    }
  },
  'exercise:*:content.instructions': (lo, s) => {
    for (const entry of lo.sections.flatMap((section: Loose) => section.exercises)) {
      if (entry.kind !== 'set') entry.config.content.instructions = s;
    }
  },
  'lo.json:sections[].exercises[].title': (lo, s) => {
    for (const entry of lo.sections.flatMap((section: Loose) => section.exercises)) {
      if (entry.kind === 'set') entry.title = s;
    }
  },
  'lo.json:sections[].exercises[].instructions': (lo, s) => {
    for (const entry of lo.sections.flatMap((section: Loose) => section.exercises)) {
      if (entry.kind === 'set') entry.instructions = s;
    }
  },
  ...Object.fromEntries(
    MEDIA_FIELDS.map((sub) => [
      `lo.json:sections[].exercises[].tabs[].media.${sub}`,
      (lo: Loose, s: string) => {
        for (const entry of lo.sections.flatMap((section: Loose) => section.exercises)) {
          if (entry.kind !== 'set') continue;
          const media = withField(MEDIA_SEED, sub, putFor(s)) as Loose;
          // The assembled lesson holds the transcript parsed, as the load parses it.
          media.transcript = media.transcript.map((text: string) => parseRichTextEntry(text));
          for (const tab of entry.tabs) tab.media = media;
        }
      },
    ]),
  ),
};

const PAGE_PROBES: readonly Probe[] = [
  ...Object.entries(PAGE_EDITS).map(
    ([field, edit]): Probe => ({
      field,
      render: (s) => {
        const lo = copy(EXAMPLE_LO) as Loose;
        edit(lo, s);
        return <App lo={lo} />;
      },
    }),
  ),
  // The course home's lesson card: the other view of a lesson's title and description.
  ...(['title', 'description'] as const).map(
    (key): Probe => ({
      field: `lo.json:${key} [course home card]`,
      render: (s) => (
        <CourseHome
          lessons={[{ folder: 'lo-00-example', slug: 'example', title: 'T', [key]: s }]}
        />
      ),
    }),
  ),
];

const PROBES: readonly Probe[] = [
  ...OTHER_PROBES,
  ...Object.entries(EXERCISE_FIELDS).flatMap(([type, rules]) =>
    rules.filter(isText).map(
      (rule): Probe => ({
        field: `exercise:${type}:${rule.path}`,
        render: (sentinel) => {
          const field = `exercise:${type}:${rule.path}`;
          const put = PUTS[field]?.(sentinel) ?? putFor(sentinel);
          const config = withField(seeded(field, exerciseFixture(type)), rule.path, put) as
            | Loose
            | undefined;
          if (config !== undefined) AFTER_PUT[field]?.(config, sentinel);
          pendingAction = config === undefined ? undefined : () => ACTIONS[field]?.(config);
          const Engine = ENGINES[type];
          return config === undefined || Engine === undefined ? undefined : (
            <ShowcasePopups>
              <Engine config={config} />
            </ShowcasePopups>
          );
        },
      }),
    ),
  ),
  ...Object.entries(BLOCK_FIELDS).flatMap(([type, rules]) =>
    rules.filter(isText).map(
      (rule): Probe => ({
        field: `block:${type}:${rule.path}`,
        render: (sentinel) => {
          const field = `block:${type}:${rule.path}`;
          const block = withField(
            seeded(field, { content: blockContent(type) }),
            rule.path,
            putFor(sentinel),
          ) as { content: unknown } | undefined;
          const Block = BLOCK_RENDERERS[type];
          return block === undefined || Block === undefined ? undefined : (
            <ModalProvider modals={{}}>
              <HoverProvider hovers={{}}>
                <Block content={block.content} presentation="plain" />
              </HoverProvider>
            </ModalProvider>
          );
        },
      }),
    ),
  ),
  ...PAGE_PROBES,
];

interface Outcome {
  readonly field: string;
  readonly expected: string;
  readonly found: readonly Occurrence[];
  readonly allowed: readonly Occurrence[];
  readonly unexplained: readonly Occurrence[];
  readonly stale: readonly string[];
  readonly error?: string;
}

let counter = 0;
/** The field-specific action for the probe being rendered, run after mounting. */
let pendingAction: (() => void) | undefined;

/** One probe, with Math.random seeded for it and restored however it ends. */
function runProbe(probe: Probe, states: readonly (() => void)[] = GENERIC_STATES): Outcome {
  const restoreRandom = seedRandom();
  try {
    return probeOnce(probe, states);
  } finally {
    restoreRandom();
  }
}

function probeOnce(probe: Probe, states: readonly (() => void)[]): Outcome {
  counter += 1;
  const sentinel = `qzx${String(counter).padStart(4, '0')}`;
  const expected = probe.expected ?? expectedLang(ruleOf(probe));
  const empty = { allowed: [], unexplained: [], stale: [] };
  let error: string | undefined;
  let found: Occurrence[] = [];
  try {
    const element = probe.render(sentinel);
    if (element === undefined) {
      return {
        field: probe.field,
        expected,
        found: [],
        ...empty,
        error: 'fixture cannot carry the field',
      };
    }
    mount(element);
    const action = pendingAction;
    pendingAction = undefined;
    found = observe(sentinel, [...(action === undefined ? [] : [action]), ...states]);
  } catch (caught) {
    error = (caught as Error).message.slice(0, 400);
  }
  // An engine that rejects its config prints the config back in an English error:
  // that is not a rendering of the field, so a probe that ends there finds nothing.
  const refusal =
    [...document.querySelectorAll('.text-destructive')].find((element) =>
      /^Invalid\b/.test((element.textContent ?? '').trim()),
    ) ?? null;
  if (refusal !== null) {
    error = `the view refused the config: ${(refusal.textContent ?? '').slice(0, 200)}`;
    found = [];
  }
  if (process.env.RENDER_AGREEMENT_DUMP === probe.field) {
    writeFileSync(
      `${process.env.RENDER_AGREEMENT_REPORT ?? '/dev/null'}.dump.html`,
      document.body.innerHTML,
    );
  }
  unmountAll();
  const verdict = judge(found, expected, RENDER_DISCREPANCIES[probe.field] ?? []);
  return {
    field: probe.field,
    expected,
    found,
    allowed: verdict.allowed,
    unexplained: verdict.unexplained,
    stale: verdict.stale.map((a) => `${a.sink} ${String(a.context)}`),
    ...(error === undefined ? {} : { error }),
  };
}

/** The real Math.random, captured before any probe seeds it (the restore tests read it). */
const REAL_RANDOM = Math.random;

/**
 * Resolve every lazily loaded engine once, inside act, before any probe runs. The page
 * probes mount `ExerciseHost`, whose engines come from `lazy()` (lazy-registry.ts); a
 * first render suspends, and the import resolving later, outside act, is what React
 * warns about once the act environment is on. Resolved here, every later render of an
 * engine is synchronous, inside its probe's act.
 */
async function resolveLazyEngines(): Promise<void> {
  const PENDING = 'lazy-engines-pending';
  await act(async () => {
    mount(
      <ShowcasePopups>
        <Suspense fallback={<i data-testid={PENDING} />}>
          {Object.entries(EXERCISE_REGISTRY).map(([type, Engine]) =>
            Engine === undefined ? null : <Engine key={type} config={exerciseFixture(type)} />,
          )}
        </Suspense>
      </ShowcasePopups>,
    );
  });
  for (
    let tries = 0;
    tries < 100 && document.querySelector(`[data-testid="${PENDING}"]`);
    tries += 1
  ) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
  }
  const pending = document.querySelector(`[data-testid="${PENDING}"]`) !== null;
  unmountAll();
  if (pending) throw new Error('the lazy engines did not resolve');
}

await resolveLazyEngines();

describe('render agreement — each mapped field renders in the map’s language', () => {
  const outcomes = PROBES.map((probe) => runProbe(probe));
  const fields = [...INVENTORY.keys()].sort();
  const agrees = (o: Outcome): boolean =>
    o.found.some((occurrence) => occurrence.lang === o.expected) &&
    o.unexplained.length === 0 &&
    o.stale.length === 0;
  const probesOf = (field: string) => outcomes.filter((o) => baseOf(o.field) === field);
  const rendered = fields.filter((field) => {
    const probes = probesOf(field);
    return probes.length > 0 && probes.every(agrees);
  });
  const withDiscrepancy = rendered.filter((field) =>
    probesOf(field).some((o) => o.allowed.length > 0),
  );
  const clean = rendered.filter((field) => !withDiscrepancy.includes(field));
  const unverified = fields.filter((field) => !rendered.includes(field));

  if (process.env.RENDER_AGREEMENT_REPORT) {
    writeFileSync(
      process.env.RENDER_AGREEMENT_REPORT,
      JSON.stringify(
        {
          classifiedTextFields: fields.length,
          renderedWithoutDiscrepancy: clean,
          renderedWithDocumentedDiscrepancy: withDiscrepancy,
          unverified: Object.fromEntries(
            unverified.map((f) => [f, RENDER_UNVERIFIED[f] ?? '(no reason)']),
          ),
          probes: outcomes.length,
          outcomes,
        },
        null,
        2,
      ),
    );
  }

  it('accounts for every classified text field, from the map, and for nothing else', () => {
    const probed = PROBES.map((probe) => baseOf(probe.field));
    expect(renderCoverageGaps(fields, probed, Object.keys(RENDER_UNVERIFIED))).toEqual({
      missing: [],
      unknown: [],
    });
    expect(clean.length + withDiscrepancy.length + unverified.length).toBe(fields.length);
  });

  it('finds every documented discrepancy, exactly, and no other', () => {
    const wrong = outcomes
      .filter((o) => o.found.length > 0 && !agrees(o))
      .map((o) => ({
        field: o.field,
        expected: o.expected,
        unexplained: o.unexplained,
        stale: o.stale,
      }));
    expect(wrong).toEqual([]);
  });

  it('lists every field it could not render, with a reason, and nothing it rendered', () => {
    expect(unverified).toEqual(Object.keys(RENDER_UNVERIFIED).sort());
  });
});

describe('probe isolation: a probe’s verdict does not depend on which probes ran before it', () => {
  // Codex review of the Checkpoint 3 corrections: run after the page probes, the
  // inline-choice explanation probe once found nothing. The cause: inline-choice shuffles
  // its items with Math.random, so earlier probes changed which item came first, and the
  // action answered "the first item" with a pill that could be right for the item shown.
  // Now every probe starts from the same random sequence (seedRandom) and the action
  // answers every blank wrongly by its own sentence (answerBlanksWrongly).
  const signature = (o: Outcome): string =>
    JSON.stringify({
      field: o.field,
      // Digits are masked: line-match, memory-match and others seed their shuffle from
      // React's useId (exercise-scaffold.ts), whose counter counts every earlier mount,
      // so "Picture 2 (star)" may be "Picture 1 (star)" in another order. That moves
      // items, not languages; every sink, language and text must still match.
      found: o.found.map((x) => `${x.sink}|${x.lang}|${x.context.replace(/\d+/g, '#')}`).sort(),
      allowed: o.allowed.length,
      unexplained: o.unexplained.length,
      stale: o.stale,
      error: o.error ?? '',
    });
  const verdicts = (probes: readonly Probe[]) =>
    new Map(probes.map((probe) => [probe.field, signature(runProbe(probe))]));
  const pageFirst = verdicts([
    ...PAGE_PROBES,
    ...PROBES.filter((probe) => !PAGE_PROBES.includes(probe)),
  ]);
  const asListed = verdicts(PROBES);
  const reversed = verdicts([...PROBES].reverse());

  it('agrees for the inline-choice explanation whether page probes run first or not', () => {
    const field = 'exercise:inline-choice:content.items[].explanation';
    const found = JSON.parse(pageFirst.get(field) ?? '{}').found as string[];
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((occurrence) => occurrence.startsWith('text|en|'))).toBe(true);
    expect(pageFirst.get(field)).toBe(asListed.get(field));
    expect(reversed.get(field)).toBe(asListed.get(field));
  });

  it('agrees for every probe, listed, with page probes first, and reversed', () => {
    const differing = PROBES.map((probe) => probe.field).filter(
      (field) =>
        pageFirst.get(field) !== asListed.get(field) || reversed.get(field) !== asListed.get(field),
    );
    expect(differing).toEqual([]);
  });

  it('renders the inline-choice explanation alone', () => {
    const probe = PROBES.find(
      (p) => p.field === 'exercise:inline-choice:content.items[].explanation',
    );
    expect(probe).toBeDefined();
    const alone = probe === undefined ? undefined : runProbe(probe);
    expect(alone?.found.length).toBeGreaterThan(0);
    expect(alone?.unexplained).toEqual([]);
  });
});

describe('probe isolation: the seeded Math.random is restored after every probe', () => {
  const original = REAL_RANDOM;

  it('after a probe that renders', () => {
    runProbe({ field: 'lo.json:title', render: () => <p>x</p> });
    expect(Math.random).toBe(original);
  });

  it('after a probe whose fixture cannot carry the field (early return)', () => {
    runProbe({ field: 'lo.json:title', render: () => undefined });
    expect(Math.random).toBe(original);
  });

  it('after a probe whose render throws', () => {
    runProbe({
      field: 'lo.json:title',
      render: () => {
        throw new Error('boom');
      },
    });
    expect(Math.random).toBe(original);
  });
});

describe('the agreement check cannot be fooled', () => {
  it('reports a course field mapped as English, while the same words sit in an English field', () => {
    // Each card's native holds the same visible text as its target; only the sentinel
    // tells the two fields apart.
    const fixture = copy(exerciseFixture('flashcards')) as {
      content: { cards: { target: string; native: string }[] };
    };
    for (const card of fixture.content.cards) card.native = card.target;
    const wrongRule: FieldRule = {
      path: 'content.cards[].target',
      language: 'english',
      format: 'plain',
      source: '',
    };
    const render = (s: string) => (
      <FlashcardsExercise
        config={withField(fixture, 'content.cards[].target', (old) => `${s} ${String(old)}`)}
      />
    );
    const outcome = runProbe({ field: 'negative:flashcards', rule: wrongRule, render });
    expect(outcome.found.length, JSON.stringify(outcome)).toBeGreaterThan(0);
    expect(outcome.unexplained.map((o) => o.sink)).toContain('text');
    const right = runProbe({
      field: 'negative:flashcards (right map)',
      rule: { ...wrongRule, language: 'course' },
      render,
    });
    expect(right.unexplained).toEqual([]);
  });

  it('checks every state: a field right as mounted and wrong after Check is caught', () => {
    // The course's own language, not a fixed one: this suite also runs in every course repo.
    const courseLang = primary(TARGET_LANG);
    function Flips({ s }: { s: string }) {
      const [checked, setChecked] = useState(false);
      return (
        <div>
          <p lang={courseLang}>{s}</p>
          <button type="button" onClick={() => setChecked(true)}>
            Check
          </button>
          {checked ? <p>Expected: {s}</p> : null}
        </div>
      );
    }
    const rule: FieldRule = { path: 'x', language: 'course', format: 'plain', source: '' };
    const outcome = runProbe({ field: 'negative:states', rule, render: (s) => <Flips s={s} /> });
    expect(outcome.found.map((o) => o.lang).sort()).toEqual(['en', courseLang].sort());
    expect(outcome.unexplained).toHaveLength(1);
  });

  it('lets an allowance cover only its own observed language: the same text in Persian fails', () => {
    const allowance: Allowance = {
      sink: '@aria-label',
      context: /^Word \{s\}: select$/,
      lang: 'en',
    };
    const english: Occurrence = { sink: '@aria-label', lang: 'en', context: 'Word {s}: select' };
    const persian: Occurrence = { ...english, lang: 'fa' };
    const shown: Occurrence = { sink: 'text', lang: 'es', context: '{s}' };
    expect(judge([shown, english], 'es', [allowance]).unexplained).toEqual([]);
    const verdict = judge([shown, persian], 'es', [allowance]);
    expect(verdict.unexplained).toEqual([persian]);
    expect(verdict.allowed).toEqual([]);
    expect(verdict.stale).toEqual([allowance]);
  });

  it('requires English on every documented discrepancy: all four describe English text', () => {
    const langs = Object.values(RENDER_DISCREPANCIES).flatMap((list) => list.map((a) => a.lang));
    expect(langs.length).toBeGreaterThan(0);
    expect(new Set(langs)).toEqual(new Set(['en']));
  });

  it('lets an allowance cover only its own sink and text', () => {
    const allowance: Allowance = {
      sink: '@aria-label',
      context: /^Word \{s\}: select$/,
      lang: 'en',
    };
    const found: Occurrence[] = [
      { sink: 'text', lang: 'es', context: '{s}' },
      { sink: '@aria-label', lang: 'en', context: 'Word {s}: select' },
      { sink: '@aria-label', lang: 'en', context: 'Drag {s}' },
      { sink: '@title', lang: 'en', context: 'Word {s}: select' },
    ];
    const verdict = judge(found, 'es', [allowance]);
    expect(verdict.allowed).toHaveLength(1);
    expect(verdict.unexplained.map((o) => `${o.sink} ${o.context}`)).toEqual([
      '@aria-label Drag {s}',
      '@title Word {s}: select',
    ]);
    expect(judge(found.slice(0, 1), 'es', [allowance]).stale).toEqual([allowance]);
  });
});
