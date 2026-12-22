/**
 * instructions.ts — the per-exercise instruction copy and its resolver.
 *
 * Every exercise shows a short info box telling the learner WHAT to do and WHICH
 * buttons to use (Check / Reset / Show answers). The copy is model-driven:
 *
 *   - Each engine `type` has built-in default copy in EXERCISE_INSTRUCTIONS.
 *   - An author may override it per exercise via `content.instructions`.
 *     - `''` (empty) or explicit `null` → render nothing (suppress the box).
 *     - a non-empty string → use it, followed by the type's BUTTON_HELP unless the
 *       text already names a button in bold (template issue 184).
 *     - absent / `undefined` → fall back to the type default.
 *
 * EXERCISE_INSTRUCTIONS is an exhaustive Record over EXERCISE_TYPE_KEYS, so adding
 * a new engine without writing its default copy is a compile error, not a silently
 * blank box.
 *
 * Button-reference caveat (spec §4): copy names only the buttons an engine actually
 * shows. Standard engines list Check / Reset / Show answers; `memory-match`
 * self-checks as cards are flipped, so its copy names Show answers (after two misses)
 * and Reset, never Check. The two flip
 * engines (memory-match, flashcards) also name the card's own "Tap to flip" corner,
 * which renders with its pointer glyph (maintainer, 2026-10-12).
 *
 * The button names are wrapped in `**…**` markers so the presentational component
 * (ExerciseInstructions) can bold them; the resolver returns the raw string and
 * never touches markup.
 *
 * Spec: docs/process/2026-07-02-instructions-box-handover.md §2, §3, §6.
 */
import { z } from 'zod';
import { type ExerciseType } from '@/config/exercise-types';

/**
 * What each engine asks the learner to do, without its buttons. `**word**` marks a
 * button name for bolding at render time.
 */
const EXERCISE_TASKS: Record<ExerciseType, string> = {
  select: 'Choose the correct option for each gap from the drop-down menus.',
  'inline-choice': 'Pick the correct option for each gap.',
  'radio-quiz': 'Select one answer for each question.',
  'inline-gap': 'Type your answer into each gap; press Enter to jump to the next one.',
  'typed-transform': 'Rewrite each sentence in the box as instructed.',
  dictation: '**Play** the audio and type what you hear.',
  'word-order': 'Drag or click the words to arrange them into the correct sentence.',
  'phrase-reorder': 'Put the phrases in the correct order.',
  'drag-fill-gaps': 'Drag each word into the gap where it belongs.',
  'line-match': 'Match each item on the left with its pair on the right.',
  'memory-match':
    '**Tap to flip** two cards at a time (or click them) to find the matching pairs. Matched pairs stay face up.',
  'word-spot': 'Click every part of the text that matches the target.',
  flashcards: 'Read the card, then **Tap to flip** it over (or click it).',
  conjugation: 'Type the correct verb form for each person; press Enter to jump to the next one.',
  reading: 'Read the passage, then answer each question below it.',
  'annotated-reading': 'Read the text, then answer the questions.',
};

/**
 * The sentence naming each engine's own buttons and what they do. It ends every default
 * copy, and is added to an author's own `content.instructions` when that text names no
 * button (template issue 184): German wrote its own text for 76 of 80 exercises, and
 * every one of them had lost it. Exhaustive over EXERCISE_TYPE_KEYS by construction.
 */
export const BUTTON_HELP: Record<ExerciseType, string> = {
  select:
    'Select **Check** to mark your answers, **Reset** to start over, or **Show answers** to reveal the correct choices.',
  'inline-choice':
    'Select **Check** to mark your answers, **Reset** to clear them, or **Show answers** to reveal the correct choices.',
  'radio-quiz':
    'Choose **Check** to mark your answers, **Reset** to clear them, or **Show answers** to reveal the correct choices.',
  'inline-gap':
    'Select **Check** to mark your answers, **Reset** to clear them, or **Show answers** to reveal the correct answers.',
  'typed-transform':
    'Select **Check** to mark your answers, **Reset** to clear them, or **Show answers** to reveal the correct answers.',
  dictation:
    'Select **Check** to mark your answers, **Reset** to clear them, or **Show answers** to reveal the correct text.',
  'word-order':
    'Select **Check** to mark your answer, **Reset** to start over, or **Show answers** to reveal the correct order.',
  'phrase-reorder':
    'Select **Check** to mark your answer, **Reset** to start over, or **Show answers** to reveal the correct order.',
  'drag-fill-gaps':
    'Select **Check** to mark your answers, **Reset** to return the words, or **Show answers** to reveal the correct placement.',
  'line-match':
    'Select **Check** to mark your matches, **Reset** to clear them, or **Show answers** to reveal the correct pairs.',
  'memory-match':
    'After two misses you can select **Show answers** to see every pair; select **Reset** to shuffle and start again.',
  'word-spot':
    'Select **Check** to mark your selection, **Reset** to clear it, or **Show answers** to reveal the correct parts.',
  flashcards:
    'Rate yourself: **Again** if you missed it (the card comes back later) or **Got it** if you knew it. Each circle shows how you rated a card. Switch the direction above the card to change which language shows first, and select **Reset** to start the round again.',
  conjugation:
    'Select **Check** to mark your answers, **Reset** to clear them, or **Show answers** to reveal the correct forms.',
  reading:
    'Select **Check** to mark your answers, **Reset** to clear them, or **Show answers** to reveal the correct choices.',
  'annotated-reading':
    'Choose **Check** to mark your answers, **Reset** to clear them, or **Show answers** to reveal the correct choices.',
};

/**
 * Default instruction copy for every engine type: its task, then its button help.
 * Exhaustive over EXERCISE_TYPE_KEYS by construction.
 */
export const EXERCISE_INSTRUCTIONS = Object.fromEntries(
  Object.entries(EXERCISE_TASKS).map(([type, task]) => [
    type,
    `${task} ${BUTTON_HELP[type as ExerciseType]}`,
  ]),
) as Record<ExerciseType, string>;

/**
 * The button names whose presence in bold (`**Check**`, any case) means an author's text
 * already explains the buttons, so no help is added. "Tap to flip" is left out: it names
 * the card's corner, not a button that marks or clears anything.
 */
const BUTTON_NAMES = new Set([
  'check',
  'reset',
  'show answers',
  'again',
  'got it',
  'clear saved progress',
]);

/** Whether `text` names one of the exercise buttons in bold. */
function namesAButton(text: string): boolean {
  return text
    .split('**')
    .some((segment, index) => index % 2 === 1 && BUTTON_NAMES.has(segment.trim().toLowerCase()));
}

/** An author's own text, followed by the button help when it names no button itself. */
function withButtonHelp(text: string, type: ExerciseType, savesProgress = false): string {
  if (namesAButton(text)) return text;
  const help = `${text} ${BUTTON_HELP[type]}`;
  return savesProgress ? `${help} ${SAVED_PROGRESS_INSTRUCTIONS}` : help;
}

/**
 * Added to the default copy of an exercise that saves progress (`options.srs`, only
 * flashcards today; maintainer, 2026-10-12): what is remembered, that Reset keeps it,
 * and how to forget it.
 */
export const SAVED_PROGRESS_INSTRUCTIONS =
  'This deck saves your progress in this browser: the cards you found hard come first next time, even after **Reset**. Select **Clear saved progress** to forget it and start fresh.';

/**
 * Whether an unknown exercise config saves progress: a flashcards deck with
 * `options.srs === true`. The type is checked too, because the LO envelope keeps options
 * it does not know (for the engine that owns them). The Node reader refuses a stray `srs`
 * on any other exercise at load (TODO E59), but the browser reader checks no engine
 * options, and only a deck saves anything.
 */
export function savesProgress(config: unknown): boolean {
  if (typeof config !== 'object' || config === null) return false;
  if ((config as { type?: unknown }).type !== 'flashcards') return false;
  const options = (config as { options?: unknown }).options;
  if (typeof options !== 'object' || options === null) return false;
  return (options as { srs?: unknown }).srs === true;
}

/**
 * Resolve the instruction text for an exercise.
 *
 * @param type     the engine type (selects the default copy).
 * @param override the author's `content.instructions`, if any.
 * @param context  `savesProgress` adds SAVED_PROGRESS_INSTRUCTIONS to the default;
 *                 `useDefault: false` drops the default copy, leaving only an author's
 *                 own text (an exercise in a set's tab, E57 S3).
 * @returns the text to show, or `null` to suppress the box entirely.
 */
export function resolveInstructions(
  type: ExerciseType,
  override?: string | null,
  context: { savesProgress?: boolean; useDefault?: boolean } = {},
): string | null {
  if (override === '' || override === null) return null;
  if (typeof override === 'string' && override.trim() !== '') {
    // In a set's tab the box above the tabs already explains the buttons (E57 S3).
    if (context.useDefault === false) return override;
    return withButtonHelp(override, type, context.savesProgress);
  }
  if (context.useDefault === false) return null;
  const copy = EXERCISE_INSTRUCTIONS[type];
  return context.savesProgress ? `${copy} ${SAVED_PROGRESS_INSTRUCTIONS}` : copy;
}

/**
 * The box above an exercise set's tabs (E57, spec S2): the set's own text, or, when every
 * tab uses one engine, that engine's default copy. Tabs of different engines share no
 * default, so this returns `null` and the loader refuses the set.
 *
 * `savesProgress` adds SAVED_PROGRESS_INSTRUCTIONS to the default, as above a standalone
 * deck: a tab shows no box of its own (S3), so this box is the only place to say it.
 */
export function resolveSetInstructions(
  instructions: string | undefined,
  types: readonly ExerciseType[],
  context: { savesProgress?: boolean } = {},
): string | null {
  const [first, ...rest] = types;
  const oneEngine = first !== undefined && rest.every((type) => type === first);
  if (instructions !== undefined) {
    // Tabs of different engines share no button help, so their set text stands alone.
    return oneEngine ? withButtonHelp(instructions, first, context.savesProgress) : instructions;
  }
  if (!oneEngine) return null;
  const copy = EXERCISE_INSTRUCTIONS[first];
  return context.savesProgress ? `${copy} ${SAVED_PROGRESS_INSTRUCTIONS}` : copy;
}

/**
 * Shared Zod fragment for the optional per-exercise `instructions` override.
 * Spread into each engine's `content` schema (dictation and typed-transform through
 * `text-entry-schema.ts`) so every engine stays consistent. `''` is
 * intentionally allowed — it means "suppress the box" (handled by the resolver).
 */
export const instructionsField = { instructions: z.string().optional() };
