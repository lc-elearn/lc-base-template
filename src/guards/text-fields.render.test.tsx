// @vitest-environment happy-dom
/**
 * text-fields.render.test.tsx — render agreement (RTL PR 3, Checkpoint 3, decision R2):
 * the text-field map says what language each field renders in; this test renders the
 * real views and checks it, field by field.
 *
 * ONE PROBE PER FIELD. A unique sentinel (`qzx` + a counter: ASCII letters, no markup)
 * goes into that one field of a real fixture (the engine's showcase fixture, the block's
 * fixture or the example lesson's block); every other value keeps its fixture text, so
 * identical visible strings elsewhere stay on the page and only the sentinel can answer
 * for the field. Every occurrence is located: text nodes, attributes (`alt`,
 * `aria-label`, `title`, `placeholder`, …) and input values, in `document.body`, so
 * portals count. Its language is the nearest `lang` up the DOM (`<html lang="en">` when
 * none), compared by primary subtag.
 *
 * WHAT COUNTS
 *   - verified: at least one occurrence, and every occurrence in the map's language or
 *     listed, sink by sink, in `RENDER_DISCREPANCIES` below with what it is.
 *   - unverified: no occurrence after the generic states (Show answers, Check, open
 *     `<details>`): listed in `RENDER_UNVERIFIED` (text-fields.ts) with a reason.
 * A field in neither list fails, and so does a listed one that is now verified, so the
 * lists cannot go stale. Classified text fields and verified fields are counted apart;
 * set RENDER_AGREEMENT_REPORT to a file path to write the counts and lists as JSON.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { act, type ComponentType, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import type { ExerciseComponentProps } from '@/exercises/lazy-registry';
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
import { BLOCK_FIELDS, EXERCISE_FIELDS, type FieldRule, RENDER_UNVERIFIED } from './text-fields';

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
};

/**
 * Occurrences whose language differs from the map's, found by this test and kept as
 * they render (Codex: report, do not silently change rendering). Field → the sinks
 * (`text`, `@aria-label`, …) that differ, each a course-language string inside English
 * chrome, or the reverse. The packet lists them for review.
 */
export const RENDER_DISCREPANCIES: Readonly<Record<string, readonly string[]>> = {
  // "Word {label}: select to connect", an English aria-label (LineMatchExercise.tsx:494).
  'exercise:line-match:content.items[].label': ['@aria-label'],
  // "Conjugated form for {person}", an English sr-only label (ConjugationExercise.tsx:190).
  'exercise:conjugation:content.rows[].person': ['text'],
  // "Listen: {term}", the speaker's English title and aria-label (VocabularyRow.tsx:129).
  'block:vocabulary:content.items[].term': ['@aria-label', '@title'],
  // "Extra information about {title}", the dialog's English sr-only description, which
  // ignores modal.lang (ModalProvider.tsx:96).
  'modal.json:title [lang es]': ['text'],
};

let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
});

const primary = (lang: string): string => lang.toLowerCase().split('-')[0] ?? '';

/** The language a rule's field renders in, for the template's own course. */
function expectedLang(rule: FieldRule): string {
  return rule.language === 'course' ? primary(TARGET_LANG) : 'en';
}

/** The nearest `lang` up from an element; `<html lang="en">` when there is none. */
const langOf = (element: Element | null): string =>
  primary(element?.closest('[lang]')?.getAttribute('lang') ?? 'en');

interface Occurrence {
  readonly sink: string;
  readonly lang: string;
}

/** Every place `sentinel` appears in the document, with the language it is in. */
function occurrences(sentinel: string): Occurrence[] {
  const found: Occurrence[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    if (node.textContent?.includes(sentinel)) {
      found.push({ sink: 'text', lang: langOf(node.parentElement) });
    }
  }
  for (const element of document.body.querySelectorAll('*')) {
    for (const attribute of element.attributes) {
      if (attribute.value.includes(sentinel)) {
        found.push({ sink: `@${attribute.name}`, lang: langOf(element) });
      }
    }
    if ('value' in element && String(element.value).includes(sentinel)) {
      found.push({ sink: '@value', lang: langOf(element) });
    }
  }
  return found;
}

function mount(element: ReactElement): void {
  const container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  act(() => root?.render(element));
}

/** Type `value` into an input the way a learner would, so React sees the change. */
function typeInto(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  act(() => {
    setter?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

const buttonNamed = (name: RegExp): HTMLButtonElement | undefined =>
  [...document.querySelectorAll('button')].find((b) => name.test((b.textContent ?? '').trim()));

/**
 * The generic states a field may need, tried in turn until the sentinel shows: open
 * every disclosure; answer every typed blank wrongly and Check (AnswerFeedback shows
 * the expected answer); Show answers; flip a card.
 */
function revealStates(sentinel: string): void {
  const steps: (() => void)[] = [
    () => {
      // The popup probes' own opener (openModalProbe).
      const opener = buttonNamed(/^open$/);
      if (opener !== undefined) act(() => opener.click());
    },
    () => {
      for (const details of document.querySelectorAll('details')) details.open = true;
    },
    () => {
      for (const input of document.querySelectorAll<HTMLInputElement>(
        'input[type="text"], input:not([type])',
      )) {
        typeInto(input, 'zzz');
      }
      const check = buttonNamed(/^check/i);
      if (check !== undefined) act(() => check.click());
    },
    () => {
      const show = buttonNamed(/show answers?/i);
      if (show !== undefined) act(() => show.click());
    },
    () => {
      const card = document.querySelector<HTMLElement>('.flashcards-card, [data-flipped]');
      if (card !== null) act(() => card.click());
    },
  ];
  for (const step of steps) {
    if (occurrences(sentinel).length > 0) return;
    step();
  }
}

/** Fixture JSON, reached into by path in the seeds and actions below. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- test fixtures are untyped JSON reached into by path; each use is checked by the probe that renders it
type Loose = any;

/** A deep copy of `value`. */
const copy = <T,>(value: T): T => structuredClone(value);

/**
 * `config` with the field at `pattern` set from `put` in EVERY element of each array on
 * the way (an engine may shuffle or page its items, and only this field holds the
 * sentinel, so all copies answer for it), creating a missing key for an optional field.
 * Undefined when the path runs through an empty or missing array: the fixture cannot
 * carry the field.
 */
function withField(config: unknown, pattern: string, put: (old: unknown) => string): unknown {
  const parts = pattern
    .split('.')
    .flatMap((part) => (part.endsWith('[]') ? [part.slice(0, -2), '[]'] : [part]));
  let reached = false;
  const visit = (at: unknown, index: number): unknown => {
    const part = parts[index];
    if (part === undefined) return at;
    const last = index === parts.length - 1;
    if (part === '[]') {
      if (!Array.isArray(at) || at.length === 0) return at;
      return at.map((entry) => (last ? ((reached = true), put(entry)) : visit(entry, index + 1)));
    }
    const record = (at ?? {}) as Record<string, unknown>;
    if (last) {
      reached = true;
      return { ...record, [part]: put(record[part]) };
    }
    const next = parts[index + 1] === '[]' ? (record[part] ?? undefined) : (record[part] ?? {});
    return { ...record, [part]: visit(next, index + 1) };
  };
  const out = visit(copy(config), 0);
  return reached ? out : undefined;
}

/**
 * The sentinel goes in front, so a field keeps its syntax (`[blanks]`, a citation's
 * link). Rich text that starts with a tag (a list, a table, a player) is replaced, since
 * nothing may stand before a block entry.
 */
const putFor =
  (_rule: FieldRule, sentinel: string) =>
  (old: unknown): string =>
    typeof old === 'string' && old !== '' && !old.startsWith('<') ? `${sentinel} ${old}` : sentinel;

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
};

/** Changes after the sentinel is in: a reading answer must still equal its option. */
const AFTER_PUT: Readonly<Record<string, (config: Loose, sentinel: string) => void>> = {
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

/** The first option of a `[*right|wrong]` blank that is not the answer. */
const wrongInBlank = (text: string): string | undefined =>
  /\[([^\]]+)\]/
    .exec(text)?.[1]
    ?.split('|')
    .find((option) => !option.startsWith('*'));

/** States a field needs that the generic ones cannot reach: a wrong answer. */
const ACTIONS: Readonly<Record<string, (config: Loose) => void>> = {
  'exercise:radio-quiz:content.questions[].explanation': (c) =>
    answerWrongly(c.content.questions[0].options.find((o: string) => !o.startsWith('*'))),
  'exercise:inline-choice:content.items[].explanation': (c) =>
    answerWrongly(wrongInBlank(c.content.items[0].text)),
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
  readonly rule: FieldRule;
  readonly render: (sentinel: string) => ReactElement | undefined;
  /** The language expected, when it is not the rule's own (a popup's context). */
  readonly expected?: string;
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

const TEXT = (path: string): FieldRule => ({
  path,
  language: 'english',
  format: 'plain',
  source: '',
});
const TITLE = (path: string): FieldRule => ({
  path,
  language: 'title',
  format: 'title',
  source: '',
});
const POPUP = (path: string): FieldRule => ({
  path,
  language: 'popup',
  format: 'plain',
  source: '',
});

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
    rule: TEXT('labels.*'),
    render: (s) => {
      const config = withField(exerciseFixture('radio-quiz'), 'labels.check', () => s);
      return <RadioQuizExercise config={config} />;
    },
  },
  {
    field: 'block:*:title',
    rule: TITLE('title'),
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
    rule: TEXT('content.instructions'),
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
  // A modal opens in a portal: its own lang, else English, wherever it is opened from.
  {
    field: 'modal.json:title [lang es]',
    rule: POPUP('title'),
    expected: 'es',
    render: (s) => openModalProbe({ title: s, lang: 'es', content: paragraph('x') }),
  },
  {
    field: 'modal.json:title [no lang, opened from lang ar]',
    rule: POPUP('title'),
    expected: 'en',
    render: (s) => openModalProbe({ title: s, content: paragraph('x') }, 'ar'),
  },
  {
    field: 'modal.json:content[] [lang es]',
    rule: POPUP('content[]'),
    expected: 'es',
    render: (s) => openModalProbe({ title: 'T', lang: 'es', content: paragraph(s) }),
  },
  {
    field: 'modal.json:content[] [no lang, opened from lang ar]',
    rule: POPUP('content[]'),
    expected: 'en',
    render: (s) => openModalProbe({ title: 'T', content: paragraph(s) }, 'ar'),
  },
  // A hover card renders inline: its own lang, else the language around its term.
  {
    field: 'hover.json:title [lang es]',
    rule: POPUP('title'),
    expected: 'es',
    render: (s) => hoverProbe({ title: s, lang: 'es', content: inline('x') }),
  },
  {
    field: 'hover.json:title [no lang, term in lang ar]',
    rule: POPUP('title'),
    expected: 'ar',
    render: (s) => hoverProbe({ title: s, content: inline('x') }, 'ar'),
  },
  {
    field: 'hover.json:title [no lang, term in English]',
    rule: POPUP('title'),
    expected: 'en',
    render: (s) => hoverProbe({ title: s, content: inline('x') }),
  },
  {
    field: 'hover.json:content[] [lang es]',
    rule: POPUP('content[]'),
    expected: 'es',
    render: (s) => hoverProbe({ lang: 'es', content: inline(s) }),
  },
  {
    field: 'hover.json:content[] [no lang, term in lang ar]',
    rule: POPUP('content[]'),
    expected: 'ar',
    render: (s) => hoverProbe({ content: inline(s) }, 'ar'),
  },
  {
    field: 'hover.json:content[] [no lang, term in English]',
    rule: POPUP('content[]'),
    expected: 'en',
    render: (s) => hoverProbe({ content: inline(s) }),
  },
];

/**
 * Classified text fields no probe here renders: the lesson and course page shell. Each
 * is in RENDER_UNVERIFIED with its reason; counted as classified, never as verified.
 */
const UNPROBED: readonly string[] = [
  'exercise:*:title',
  'exercise:*:content.instructions',
  'block:*:labels.*',
  'course.json:courseTitle',
  'course.json:landingCopy.heading',
  'course.json:landingCopy.subheading',
  'lo.json:title',
  'lo.json:description',
  'lo.json:hero.alt',
  'lo.json:sections[].label',
  'lo.json:sections[].navLabel',
  'lo.json:sections[].exercises[].title',
  'lo.json:sections[].exercises[].instructions',
  'lo.json:sections[].exercises[].tabs[].media.*',
];

const PROBES: readonly Probe[] = [
  ...OTHER_PROBES,
  ...Object.entries(EXERCISE_FIELDS).flatMap(([type, rules]) =>
    rules.filter(isText).map(
      (rule): Probe => ({
        field: `exercise:${type}:${rule.path}`,
        rule,
        render: (sentinel) => {
          const field = `exercise:${type}:${rule.path}`;
          const put = PUTS[field]?.(sentinel) ?? putFor(rule, sentinel);
          const config = withField(seeded(field, exerciseFixture(type)), rule.path, put) as
            | Loose
            | undefined;
          if (config !== undefined) AFTER_PUT[field]?.(config, sentinel);
          pendingAction = config === undefined ? undefined : () => ACTIONS[field]?.(config);
          const Engine = ENGINES[type];
          return config === undefined || Engine === undefined ? undefined : (
            <Engine config={config} />
          );
        },
      }),
    ),
  ),
  ...Object.entries(BLOCK_FIELDS).flatMap(([type, rules]) =>
    rules.filter(isText).map(
      (rule): Probe => ({
        field: `block:${type}:${rule.path}`,
        rule,
        render: (sentinel) => {
          const field = `block:${type}:${rule.path}`;
          const block = withField(
            seeded(field, { content: blockContent(type) }),
            rule.path,
            putFor(rule, sentinel),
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
];

interface Outcome {
  readonly field: string;
  readonly expected: string;
  readonly found: readonly Occurrence[];
  readonly mismatched: readonly string[];
  readonly error?: string;
}

let counter = 0;
/** The field-specific action for the probe being rendered, run after mounting. */
let pendingAction: (() => void) | undefined;

function runProbe(probe: Probe): Outcome {
  counter += 1;
  const sentinel = `qzx${String(counter).padStart(4, '0')}`;
  const expected = probe.expected ?? expectedLang(probe.rule);
  let error: string | undefined;
  try {
    const element = probe.render(sentinel);
    if (element === undefined)
      return {
        field: probe.field,
        expected,
        found: [],
        mismatched: [],
        error: 'fixture cannot carry the field',
      };
    mount(element);
    if (occurrences(sentinel).length === 0) pendingAction?.();
    pendingAction = undefined;
    revealStates(sentinel);
  } catch (caught) {
    error = (caught as Error).message.slice(0, 400);
  }
  // An engine that rejects its config prints the config back in an English error:
  // that is not a rendering of the field, so a probe that ends there finds nothing.
  const refusal =
    [...document.querySelectorAll('.text-destructive')].find((element) =>
      /^Invalid\b/.test((element.textContent ?? '').trim()),
    ) ?? null;
  if (refusal !== null)
    error = `the view refused the config: ${(refusal.textContent ?? '').slice(0, 200)}`;
  const found = refusal === null ? occurrences(sentinel) : [];
  if (process.env.RENDER_AGREEMENT_DUMP === probe.field) {
    writeFileSync(
      `${process.env.RENDER_AGREEMENT_REPORT ?? '/dev/null'}.dump.html`,
      document.body.innerHTML,
    );
  }
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
  const mismatched = [
    ...new Set(found.filter((o) => o.lang !== expected).map((o) => o.sink)),
  ].sort();
  return {
    field: probe.field,
    expected,
    found,
    mismatched,
    ...(error === undefined ? {} : { error }),
  };
}

/** A probe's field without its variant: one classified field may have several probes. */
const baseOf = (field: string): string => field.replace(/ \[.*\]$/, '');

describe('render agreement — each mapped field renders in the map’s language', () => {
  const outcomes = PROBES.map(runProbe);
  const agrees = (o: Outcome): boolean =>
    o.found.some((occurrence) => occurrence.lang === o.expected) &&
    JSON.stringify(o.mismatched) ===
      JSON.stringify([...(RENDER_DISCREPANCIES[o.field] ?? [])].sort());
  const fields = [...new Set([...outcomes.map((o) => baseOf(o.field)), ...UNPROBED])].sort();
  const verifiedFields = fields.filter((field) => {
    const probes = outcomes.filter((o) => baseOf(o.field) === field);
    return probes.length > 0 && probes.every(agrees);
  });
  const unreached = [
    ...outcomes.filter((o) => o.found.length === 0).map((o) => o.field),
    ...UNPROBED,
  ].sort();

  if (process.env.RENDER_AGREEMENT_REPORT) {
    writeFileSync(
      process.env.RENDER_AGREEMENT_REPORT,
      JSON.stringify(
        {
          classifiedFields: fields.length,
          renderVerifiedFields: verifiedFields.length,
          probes: outcomes.length,
          unverified: Object.fromEntries(
            unreached.map((f) => [f, RENDER_UNVERIFIED[f] ?? '(no reason)']),
          ),
          discrepancies: RENDER_DISCREPANCIES,
          outcomes,
        },
        null,
        2,
      ),
    );
  }

  it('finds every mismatch listed, and no other', () => {
    const wrong = outcomes
      .filter((o) => o.found.length > 0)
      .filter((o) => !agrees(o))
      .map(
        (o) =>
          `${o.field}: expected ${o.expected}, differs at ${o.mismatched.join(', ') || '(none)'}`,
      );
    expect(wrong).toEqual([]);
  });

  it('lists every field it could not reach, with a reason, and nothing it reached', () => {
    expect(unreached).toEqual(Object.keys(RENDER_UNVERIFIED).sort());
  });

  it('counts classified and render-verified fields apart, and every classified field is one or the other', () => {
    expect(verifiedFields.length + unreached.length).toBe(fields.length);
    expect(verifiedFields.length).toBeGreaterThan(0);
  });
});

describe('the agreement check catches a wrong map entry even when text is duplicated', () => {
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
    const outcome = runProbe({
      field: 'negative:flashcards:content.cards[].target',
      rule: wrongRule,
      render: (s) => (
        <FlashcardsExercise
          config={withField(fixture, 'content.cards[].target', (old) => `${s} ${String(old)}`)}
        />
      ),
    });
    expect(outcome.found.length, JSON.stringify(outcome)).toBeGreaterThan(0);
    expect(outcome.mismatched, JSON.stringify(outcome)).toEqual(['text']);
    expect(outcome.mismatched).toEqual(['text']);
    const right = runProbe({
      field: 'negative:flashcards:content.cards[].target (right map)',
      rule: { ...wrongRule, language: 'course' },
      render: (s) => (
        <FlashcardsExercise
          config={withField(fixture, 'content.cards[].target', (old) => `${s} ${String(old)}`)}
        />
      ),
    });
    expect(right.mismatched).toEqual([]);
  });
});
