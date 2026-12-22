/**
 * text-fields.ts — the text-field map: what language every authored string renders in
 * (RTL PR 3, plan revision 4, decision R1).
 *
 * Guard i reads raw JSON off disk, so it cannot ask a view which language a field takes.
 * This map says it, field by field, in the pattern of PR 2's title audit
 * (src/build/title-audit.ts): by file kind, then block or engine `type`, then field path.
 * Every entry names the view that renders the field (`source`), so a reviewer can check it.
 *
 * WHAT A RULE SAYS
 *   - `language`: `course` (rendered under `lang={TARGET_LANG}`), `english` (no `lang`,
 *     inherits `<html lang="en">`), `title` (the PR 2 title type: a plain string or
 *     segments), `popup` (a modal's or hover card's own `lang`, else as the popup's rules
 *     say), or `none` (not text: ids, refs, enums, paths). `none` only switches off the
 *     language rules and decoding: the generic rules 1–3 still sweep every string as
 *     before (text-integrity.ts, `collectStrings`).
 *   - `format`: `plain` (rendered as written; never decoded), `inline` (parseRichText),
 *     `entries` (parseRichTextEntry), `title` (string or segments).
 *
 * PATHS: dotted keys from the file's root; `[]` is any array index. A title rule at
 * `title` also covers its segments, `title[].text` (text) and `title[].lang` (not text).
 *
 * KEEPING IT COMPLETE (plan, "Keeping the map complete"): a string leaf no rule matches
 * is an `unclassified-field` problem (text-walk.ts); text-fields.test.ts checks every
 * engine and block type has rules, and that every showcase and block fixture classifies.
 * A new field or engine therefore fails until it is added here.
 *
 * Node only; relative imports only (AGENTS.md, hard constraint 1).
 */

export type FieldLanguage = 'course' | 'english' | 'title' | 'popup' | 'none';
export type FieldFormat = 'plain' | 'inline' | 'entries' | 'title';

export interface FieldRule {
  readonly path: string;
  readonly language: FieldLanguage;
  readonly format: FieldFormat;
  /** The view (or schema, for `none`) that decides it, `file:line` where one applies. */
  readonly source: string;
  /** Path of a string in the same file that names the language instead, if present (E69). */
  readonly langFrom?: string;
}

const rule = (
  path: string,
  language: FieldLanguage,
  format: FieldFormat,
  source: string,
): FieldRule => ({ path, language, format, source });

const none = (path: string, source: string): FieldRule => rule(path, 'none', 'plain', source);
const english = (path: string, source: string): FieldRule => rule(path, 'english', 'plain', source);
const course = (path: string, source: string): FieldRule => rule(path, 'course', 'plain', source);
const title = (path: string, source: string): FieldRule => rule(path, 'title', 'title', source);

/** Prefix every rule's path, for shapes reused under several keys (media, listen-along). */
const under = (prefix: string, rules: readonly FieldRule[]): FieldRule[] =>
  rules.map((entry) => ({ ...entry, path: `${prefix}.${entry.path}` }));

// ---- shared shapes ----------------------------------------------------------------

/** media-schema.ts, rendered by MediaPanel.tsx. */
const MEDIA: readonly FieldRule[] = [
  none('image.kind', 'media-schema.ts:39'),
  none('image.src', 'media-schema.ts:41 (asset)'),
  english('image.alt', 'MediaPanel.tsx:49'),
  english('image.caption', 'MediaPanel.tsx:126'),
  none('audio.src', 'media-schema.ts:51 (asset)'),
  english('audio.label', 'MediaPanel.tsx:94 (AudioClip listenText, no listenTextLang)'),
  rule('transcript[]', 'english', 'entries', 'MediaPanel.tsx:74'),
];

/** listen-along-schema.ts, rendered by ListenAlong.tsx: nothing sets `lang`. */
const LISTEN_ALONG: readonly FieldRule[] = [
  none('audio.src', 'listen-along-schema.ts:36 (asset)'),
  english('audio.label', 'ListenAlong.tsx:110'),
  english('caption', 'ListenAlong.tsx:107'),
  english('headings[]', 'ListenAlong.tsx:131'),
  english('rows[].cells[]', 'ListenAlong.tsx:59-63'),
];

/** Every block and exercise envelope: `labels` is English chrome, `options` switches. */
const ENVELOPE: readonly FieldRule[] = [
  none('type', 'lo-schema.ts (registry key)'),
  title('title', 'LoAccordion.tsx:170; lo-page-sections.tsx:47'),
  none('presentation', 'lo-schema.ts (enum)'),
  english('labels.*', 'ui-strings.ts:121 (UI chrome, no lang)'),
  none('options.*', 'lo-schema.ts (switches)'),
  english('content.instructions', 'InstructionsCallout / ExerciseInstructions.tsx:74'),
];

// The caption (E68, P3) is UI-language text in every text block, outside the grammar
// block's `lang` wrapper (TextBlock.tsx); a course-language word in it takes <span lang>.
const textBlock = (bodyLanguage: 'english' | 'course', source: string): FieldRule[] => [
  rule('content.text[]', bodyLanguage, 'entries', source),
  rule('content.caption', 'english', 'inline', 'TextBlock.tsx (caption <p>, outside the lang div)'),
];

/** Block content by `type` (BLOCK_RENDERERS). */
export const BLOCK_FIELDS: Readonly<Record<string, readonly FieldRule[]>> = {
  prose: textBlock('english', 'TextBlock.tsx:43,52'),
  intro: [
    ...textBlock('english', 'TextBlock.tsx:65-69'),
    none('content.image.src', 'outcomes-block-schema.ts:27 (asset)'),
    english('content.image.alt', 'TextBlock.tsx:88'),
    rule('content.image.caption', 'english', 'inline', 'TextBlock.tsx (figcaption)'),
  ],
  grammar: textBlock('course', 'TextBlock.tsx:102 (div lang={TARGET_LANG})'),
  vocabulary: [
    rule('content.summary.lead', 'english', 'inline', 'VocabularyBlock.tsx:78'),
    rule('content.summary.items[]', 'english', 'inline', 'VocabularyBlock.tsx:86'),
    none('content.topics[].id', 'vocabulary-block-schema.ts:87 (id)'),
    english('content.topics[].heading', 'VocabularySections.tsx:83'),
    course('content.items[].term', 'VocabularyRow.tsx:101-103'),
    english('content.items[].gloss', 'VocabularyRow.tsx:103,137'),
    none('content.items[].audio', 'vocabulary-block-schema.ts:41 (asset)'),
    none('content.items[].topic', 'vocabulary-block-schema.ts:47 (topic id)'),
    none('content.items[].topic[]', 'vocabulary-block-schema.ts:47 (topic id)'),
    none('content.items[].only', 'vocabulary-block-schema.ts:49 (enum)'),
  ],
  outcomes: [
    rule('content.lead', 'english', 'inline', 'OutcomesBlock.tsx:55'),
    rule('content.items[]', 'english', 'inline', 'OutcomesBlock.tsx:70'),
    none('content.image.src', 'outcomes-block-schema.ts:27 (asset)'),
    english('content.image.alt', 'OutcomesBlock.tsx:88'),
  ],
  tabs: [
    english('content.label', 'TabSet.tsx:141,158 (aria-label, built at :128)'),
    rule('content.intro[]', 'english', 'entries', 'TabsBlock.tsx:25'),
    english('content.tabs[].label', 'TabSet.tsx:145,152'),
    english('content.tabs[].instructions', 'TabsBlock.tsx:36'),
    rule('content.tabs[].text[]', 'english', 'entries', 'TabsBlock.tsx:42'),
    ...under('content.tabs[].media', MEDIA),
    ...under('content.tabs[].listenAlong', LISTEN_ALONG),
  ],
  sources: [
    english('content.groups[].heading', 'SourcesBlock.tsx:78'),
    none('content.groups[].items[].kind', 'sources-block-schema.ts:37 (enum)'),
    rule('content.groups[].items[].citation', 'english', 'inline', 'SourcesBlock.tsx:49'),
    rule('content.groups[].items[].note', 'english', 'inline', 'SourcesBlock.tsx:55'),
  ],
  'listen-along': under('content', LISTEN_ALONG),
};

const FOOTNOTE = course('content.footnote', 'every engine renders footnote under TARGET_LANG');

/** Exercise content by `type` (EXERCISE_CONFIG_SCHEMAS). */
export const EXERCISE_FIELDS: Readonly<Record<string, readonly FieldRule[]>> = {
  select: [
    course('content.items[].text', 'SelectExercise.tsx:260-262; options :212'),
    none('content.items[].audio', 'select-schema.ts:34 (asset)'),
    none('content.layoutMode', 'select-schema.ts:43 (enum)'),
    FOOTNOTE,
  ],
  'inline-choice': [
    course('content.items[].text', 'InlineChoiceExercise.tsx:156,215'),
    none('content.items[].audio', 'inline-choice-schema.ts:41 (asset)'),
    english('content.items[].explanation', 'ItemExplanation.tsx:12-14 (no lang)'),
    FOOTNOTE,
  ],
  'annotated-reading': [
    rule('content.text[]', 'course', 'inline', 'AnnotatedText.tsx (entry <p>)'),
    rule('content.source', 'english', 'inline', 'AnnotatedText.tsx (source <p>, no lang)'),
    none('content.questionsLang', 'annotated-reading-schema.ts (language code)'),
    ...[
      course('content.questions[].prompt', 'ChoiceQuestions.tsx (prompt)'),
      course('content.questions[].options[]', 'ChoiceQuestions.tsx (options)'),
      english('content.questions[].explanation', 'ItemExplanation.tsx'),
    ].map((field) => ({ ...field, langFrom: 'content.questionsLang' })),
    rule('content.questions[].hint[]', 'course', 'inline', 'HintControl.tsx (blockquote)'),
    none('content.translation.modal', 'annotated-reading-schema.ts (popup id)'),
  ],
  'radio-quiz': [
    course('content.questions[].prompt', 'ChoiceQuestions.tsx (prompt)'),
    course('content.questions[].options[]', 'ChoiceQuestions.tsx (options)'),
    english('content.questions[].explanation', 'ItemExplanation.tsx:12-14 (no lang)'),
    none('content.questions[].audio', 'radio-quiz-schema.ts:77 (asset)'),
    FOOTNOTE,
  ],
  'inline-gap': [
    course('content.items[].text', 'InlineTypedGapExercise.tsx:265-267; blanks :204-221'),
    course('content.items[].prompt', 'InlineTypedGapExercise.tsx:283'),
    none('content.items[].audio', 'inline-gap-schema.ts:42 (asset)'),
    course('content.listenDescriptionText', 'InlineTypedGapExercise.tsx:347'),
    none('content.soundFile', 'inline-gap-schema.ts:60 (asset)'),
    FOOTNOTE,
  ],
  'typed-transform': textEntry(),
  dictation: textEntry(),
  'word-order': [
    course('content.words[]', 'WordOrderExercise.tsx:284'),
    none('content.audio', 'word-order-schema.ts:28 (asset)'),
    FOOTNOTE,
  ],
  'phrase-reorder': [
    course('content.rows[].phrase', 'PhraseReorderExercise.tsx:299'),
    english('content.rows[].prompt', 'PhraseReorderExercise.tsx:290 (no lang)'),
    none('content.rows[].audio', 'phrase-reorder-schema.ts:29 (asset)'),
    FOOTNOTE,
  ],
  'drag-fill-gaps': [
    // The empty slot's aria-label sits inside the sentence's <p lang={TARGET_LANG}>, so
    // this one UI string renders in the course language (a rendering discrepancy,
    // reported in the Checkpoint 3 packet; the map follows the renderer).
    course('labels.blank', 'DragFillGapsExercise.tsx:338 (inside <p lang> :326)'),
    course('content.items[].text', 'DragFillGapsExercise.tsx:302,326'),
    none('content.items[].audio', 'drag-fill-gaps-schema.ts:41 (asset)'),
    FOOTNOTE,
  ],
  'line-match': [
    none('content.items[].id', 'line-match-schema.ts:40 (id)'),
    course('content.items[].label', 'LineMatchExercise.tsx:415,502'),
    none('content.items[].image', 'line-match-schema.ts:42 (asset)'),
    english('content.items[].prompt', 'LineMatchExercise.tsx:373'),
    none('content.items[].audio', 'line-match-schema.ts:47 (asset)'),
    english('content.items[].alt', 'LineMatchExercise.tsx:367'),
    english('content.items[].localLanguage', 'LineMatchExercise.tsx:367,408,457'),
    FOOTNOTE,
  ],
  'memory-match': [
    none('content.items[].id', 'memory-match-schema.ts:30 (id)'),
    course('content.items[].text', 'MemoryCard.tsx:73,84,99'),
    none('content.items[].image', 'memory-match-schema.ts:32 (asset)'),
    none('content.items[].audio', 'memory-match-schema.ts:33 (asset)'),
    english('content.items[].alt', 'MemoryCard.tsx:68'),
    english('content.items[].localLanguage', 'MemoryCard.tsx:106'),
    FOOTNOTE,
  ],
  'word-spot': [
    course('content.items[].text', 'WordSpotExercise.tsx:111'),
    none('content.items[].audio', 'word-spot-schema.ts:34 (asset)'),
    FOOTNOTE,
  ],
  flashcards: [
    course('content.cards[].target', 'FlashcardsExercise.tsx:200,229,251'),
    english('content.cards[].native', 'FlashcardsExercise.tsx:200 (faceLang undefined)'),
    none('content.cards[].image', 'flashcards-schema.ts:45 (asset)'),
    none('content.cards[].audio', 'flashcards-schema.ts:46 (asset)'),
    FOOTNOTE,
  ],
  conjugation: [
    course('content.verb', 'ConjugationExercise.tsx:221-222 (built at :161)'),
    course('content.tense', 'ConjugationExercise.tsx:221-222 (built at :161)'),
    course('content.prompt', 'ConjugationExercise.tsx:225'),
    none('content.answerMode', 'conjugation-schema.ts:65 (enum)'),
    course('content.rows[].person', 'ConjugationExercise.tsx:185'),
    course('content.rows[].answer', 'ConjugationExercise.tsx:194,205'),
    course('content.rows[].options[]', 'conjugation-schema.ts:50 (choice mode refused)'),
    FOOTNOTE,
  ],
  reading: [
    course('content.passage', 'ReadingExercise.tsx:218'),
    none('content.image.src', 'reading-schema.ts:87 (asset)'),
    english('content.image.alt', 'ReadingExercise.tsx:208'),
    none('content.questions[].type', 'reading-schema.ts:56,69 (literal)'),
    course('content.questions[].prompt', 'ReadingExercise.tsx:169'),
    course('content.questions[].options[]', 'ReadingExercise.tsx:174'),
    course('content.questions[].answer', 'ReadingExercise.tsx:174 (radio answer)'),
    course('content.questions[].explanation', 'ReadingExercise.tsx:186 (p lang=TARGET_LANG)'),
    course('content.trueLabel', 'ReadingExercise.tsx:100 (ChoicePillGroup contentLang)'),
    course('content.falseLabel', 'ReadingExercise.tsx:101 (ChoicePillGroup contentLang)'),
    FOOTNOTE,
  ],
};

/** typed-transform and dictation share TextEntryContentSchema (TextEntryRuntime.tsx). */
function textEntry(): FieldRule[] {
  return [
    course('content.rows[].prompt', 'TextEntryRuntime.tsx:181'),
    course('content.rows[].answer', 'TextEntryRuntime.tsx:190,204'),
    none('content.rows[].audio', 'text-entry-schema.ts:33 (asset)'),
    course('content.columns.prompt', 'TextEntryRuntime.tsx:236'),
    course('content.columns.answer', 'TextEntryRuntime.tsx:243'),
    FOOTNOTE,
  ];
}

const EXERCISE_SET: readonly FieldRule[] = [
  none('sections[].exercises[]', 'lo-schema.ts:304 (exercise ref)'),
  title('sections[].exercises[].title', 'lo-page-sections.tsx:41'),
  english('sections[].exercises[].instructions', 'ExerciseSet.tsx:54'),
  none('sections[].exercises[].tabs[].exercise', 'lo-schema.ts (exercise ref)'),
  ...under('sections[].exercises[].tabs[].media', MEDIA),
];

/** Files whose rules do not depend on a `type`. */
export const FILE_FIELDS: Readonly<Record<string, readonly FieldRule[]>> = {
  'course.json': [
    title('courseTitle', 'CourseHome.tsx:87'),
    title('landingCopy.heading', 'CourseHome.tsx:90'),
    title('landingCopy.subheading', 'CourseHome.tsx:94'),
    none('languageCode', 'course.config.ts:50'),
    none('basePath', 'course.config.ts:54'),
    none('home', 'course-home.ts:14 (enum)'),
    none('logo', 'course.config.ts:62 (asset)'),
    none('favicon', 'course.config.ts:63 (asset)'),
    none('progressIcon', 'course.config.ts:67 (asset)'),
  ],
  'lo.json': [
    title('title', 'LoHero.tsx:65; LoCard.tsx:78'),
    title('description', 'LoCard.tsx:85'),
    none('image', 'lo-schema.ts:405 (asset)'),
    none('hero.src', 'lo-schema.ts:378 (asset)'),
    english('hero.alt', 'LoHero.tsx:54'),
    none('sections[].id', 'lo-schema.ts:338 (id)'),
    title('sections[].label', 'PageLayout.tsx:150'),
    title('sections[].navLabel', 'Header.tsx:87'),
    none('sections[].blocks[]', 'lo-schema.ts:348 (block ref)'),
    ...EXERCISE_SET,
    none('modals[]', 'lo-schema.ts:424 (modal id)'),
    none('hovers[]', 'lo-schema.ts:431 (hover id)'),
    none('credits', 'lo-schema.ts:439 (modal id)'),
  ],
  'modal.json': [
    rule('title', 'popup', 'title', 'ModalProvider.tsx:62-66'),
    rule('content[]', 'popup', 'entries', 'ModalProvider.tsx:42-51'),
    none('lang', 'lo-schema.ts:243'),
  ],
  'hover.json': [
    rule('title', 'popup', 'title', 'HoverTerm.tsx:120-124'),
    rule('content[]', 'popup', 'inline', 'HoverTerm.tsx:139-142'),
    none('path', 'HoverTerm.tsx:127-136 (repo path)'),
    none('lang', 'lo-schema.ts:264'),
  ],
};

export type FileKind = 'course' | 'lo' | 'block' | 'exercise' | 'modal' | 'hover';

/** The file kind for a repo-relative path, or undefined when guard i does not sweep it. */
export function fileKindOf(file: string): FileKind | undefined {
  if (file === 'course.json') return 'course';
  if (/^lo-config\/[^/]+\/lo\.json$/.test(file)) return 'lo';
  if (/^lo-config\/[^/]+\/blocks\/[^/]+\/block\.json$/.test(file)) return 'block';
  if (/^lo-config\/[^/]+\/exercises\/[^/]+\/exercise\.json$/.test(file)) return 'exercise';
  if (/^lo-config\/[^/]+\/modals\/[^/]+\/modal\.json$/.test(file)) return 'modal';
  if (/^lo-config\/[^/]+\/hovers\/[^/]+\/hover\.json$/.test(file)) return 'hover';
  return undefined;
}

/**
 * Every rule for one file, by its kind and (for blocks and exercises) its `type`. A
 * type's own rules come first, so they win over the envelope's (`labels.blank` in
 * drag-fill-gaps over `labels.*`).
 */
export function rulesFor(kind: FileKind, type: unknown): readonly FieldRule[] | undefined {
  switch (kind) {
    case 'course':
      return FILE_FIELDS['course.json'];
    case 'lo':
      return FILE_FIELDS['lo.json'];
    case 'modal':
      return FILE_FIELDS['modal.json'];
    case 'hover':
      return FILE_FIELDS['hover.json'];
    case 'block':
      return typeof type === 'string' && Object.hasOwn(BLOCK_FIELDS, type)
        ? [...BLOCK_FIELDS[type], ...ENVELOPE, none('defaultOpen', 'lo-schema.ts (boolean)')]
        : undefined;
    case 'exercise':
      return typeof type === 'string' && Object.hasOwn(EXERCISE_FIELDS, type)
        ? [...EXERCISE_FIELDS[type], ...ENVELOPE]
        : undefined;
  }
}

/**
 * Every classified TEXT field (`language` other than `none`), keyed as the
 * render-agreement test names fields: `exercise:<type>:<path>`, `block:<type>:<path>`,
 * the shared envelope under `exercise:*:<path>` and `block:*:<path>`, and
 * `<file>:<path>` for course.json, lo.json, modal.json and hover.json. Derived from the
 * map alone, so the test's coverage cannot be built from its own probes (Codex review of
 * Checkpoint 3): a field the map gains is in this list at once.
 */
export function textFieldInventory(): ReadonlyMap<string, FieldRule> {
  const isText = (entry: FieldRule): boolean => entry.language !== 'none';
  const keyed = (prefix: string, rules: readonly FieldRule[]): [string, FieldRule][] =>
    rules.filter(isText).map((entry) => [`${prefix}:${entry.path}`, entry]);
  return new Map([
    ...keyed('exercise:*', ENVELOPE),
    ...keyed('block:*', ENVELOPE),
    ...Object.entries(EXERCISE_FIELDS).flatMap(([type, rules]) => keyed(`exercise:${type}`, rules)),
    ...Object.entries(BLOCK_FIELDS).flatMap(([type, rules]) => keyed(`block:${type}`, rules)),
    ...Object.entries(FILE_FIELDS).flatMap(([file, rules]) => keyed(file, rules)),
  ]);
}

/** What the render-agreement inventory and the test's coverage disagree on. */
export interface RenderCoverageGaps {
  /** Classified text fields no probe renders and no unverified entry explains. */
  readonly missing: readonly string[];
  /** Probed or unverified fields the map does not classify as text. */
  readonly unknown: readonly string[];
}

/**
 * The gaps between the classified text fields (`inventory`) and what the
 * render-agreement test covers: fields it probes (`probed`, variants stripped) and
 * fields it lists as unverified with a reason (`unverified`, RENDER_UNVERIFIED's keys).
 * Both lists empty means every classified field is accounted for, and nothing else is.
 */
export function renderCoverageGaps(
  inventory: Iterable<string>,
  probed: Iterable<string>,
  unverified: Iterable<string>,
): RenderCoverageGaps {
  const known = new Set(inventory);
  const covered = new Set([...probed, ...unverified]);
  return {
    missing: [...known].filter((field) => !covered.has(field)).sort(),
    unknown: [...covered].filter((field) => !known.has(field)).sort(),
  };
}

/** `content.cards[].target` for the JSON path `['content', 'cards', 3, 'target']`. */
export function patternOf(path: readonly (string | number)[]): string {
  return path.reduce<string>(
    (out, part) => (typeof part === 'number' ? `${out}[]` : out === '' ? part : `${out}.${part}`),
    '',
  );
}

/** A `*` in a rule matches one key; everything else matches exactly. */
function matches(rulePath: string, pattern: string): boolean {
  if (!rulePath.includes('*')) return rulePath === pattern;
  const escaped = rulePath.replace(/[.[\]]/g, (c) => `\\${c}`).replace(/\*/g, '[^.[\\]]+');
  return new RegExp(`^${escaped}$`).test(pattern);
}

/** The text part of a title segment, and its `lang` (not text). */
const SEGMENT_TEXT = /^(.*)\[\]\.text$/;
const SEGMENT_LANG = /^(.*)\[\]\.lang$/;

/**
 * The rule for one string leaf, or undefined when none matches (an unclassified field).
 * A title rule also matches its segments: `title[].text` takes the rule, and
 * `title[].lang` is not text.
 */
export function ruleFor(rules: readonly FieldRule[], pattern: string): FieldRule | undefined {
  const direct = rules.find((entry) => matches(entry.path, pattern));
  if (direct !== undefined) return direct;
  const text = SEGMENT_TEXT.exec(pattern)?.[1];
  const titled = (base: string | undefined) =>
    base === undefined
      ? undefined
      : rules.find((entry) => entry.format === 'title' && matches(entry.path, base));
  const segmentOf = titled(text);
  if (segmentOf !== undefined) return segmentOf;
  const langOf = titled(SEGMENT_LANG.exec(pattern)?.[1]);
  // A segment's lang: not text, but kept recognisable as part of a title (format `title`).
  return langOf === undefined
    ? undefined
    : rule(pattern, 'none', 'title', `${langOf.source} (segment lang)`);
}

/**
 * Classified text fields the render-agreement test (text-fields.render.test.tsx) does
 * not render, each with why. `kind:type:path` → reason. The test fails if a field here
 * renders, if a classified field is neither rendered nor here, or if a key here is not a
 * classified text field (`renderCoverageGaps`), so this stays exact. The lesson page
 * shell is rendered there through `App` on the example lesson.
 */
export const RENDER_UNVERIFIED: Readonly<Record<string, string>> = {
  'exercise:conjugation:content.rows[].options[]':
    'never rendered: the schema refuses choice mode and the typed view ignores options (conjugation-schema.ts:50)',
  'exercise:reading:content.questions[].answer':
    'not rendered as text: grading maps it to the option it equals (reading-grading.ts:58), which the options probe covers',
  'exercise:dictation:content.columns.prompt':
    'not rendered by dictation: its prompt column is the audio column, headed by the engine; the typed-transform probe covers the field',
  'block:*:labels.*':
    'no block reads labels through one key every block has; each block names its own',
  // The course shell reads course.json through course.config at module load, so a
  // sentinel needs a module mock of the course configuration, which this test does not
  // add; TitleText rendering is PR 2's lang and hydration tests.
  'course.json:courseTitle':
    'course shell (CourseHome, Header, prerender head) reads course.config at module load; no probe without a module mock',
  'course.json:landingCopy.heading':
    'course shell (CourseHome) reads course.config at module load; no probe without a module mock',
  'course.json:landingCopy.subheading':
    'course shell (CourseHome) reads course.config at module load; no probe without a module mock',
};
