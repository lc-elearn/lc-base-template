/**
 * rtl-gate.test-helpers.ts — synthetic lessons for the right-to-left gate's tests (RTL PR 5,
 * CP2; plan `docs/process/2026-12-13-rtl-pr5-plan.md`, "Lesson builders").
 *
 * Every exercise is built from the engine's own showcase fixture, so each one is valid for
 * its engine (the LTR tests prove it against the full engine schemas). Driven by
 * `EXERCISE_TYPE_KEYS`, so a new engine joins every case without an edit here.
 */
import { EXERCISE_TYPE_KEYS, type ExerciseType } from '@/config/exercise-types';
import { SHOWCASE_FIXTURES } from '@/showcase/fixtures';
import type { LoFileTree } from './assemble-lo';

/** The lesson folder every synthetic lesson pretends to be. */
export const SLUG = 'lo-90-rtl-gate';

type ExerciseFile = Record<string, unknown>;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The showcase fixture's config for `type`, checked to be an object of that type. */
export function fixtureConfig(type: ExerciseType): ExerciseFile {
  const fixture = SHOWCASE_FIXTURES.find((candidate) => candidate.type === type);
  if (fixture === undefined) throw new Error(`no showcase fixture for ${type}`);
  const { config } = fixture;
  if (!isPlainObject(config) || config.type !== type) {
    throw new Error(`the ${type} showcase fixture's config is not a ${type} exercise`);
  }
  return config;
}

/** A lesson's exercise file: the fixture with the title an LO requires. */
export function exerciseFile(type: ExerciseType, title: string): ExerciseFile {
  return { ...fixtureConfig(type), title };
}

/** The render-mirror ref for the exercise at 1-based `index`. */
export function ref(index: number, type: string): string {
  return `${String(index).padStart(2, '0')}-${type}`;
}

/** The author-facing path the loader names for `exerciseRef`. */
export function exercisePath(exerciseRef: string): string {
  return `lo-config/${SLUG}/exercises/${exerciseRef}/exercise.json`;
}

/** A one-block intro section, so a lesson is valid even with no exercises. */
const INTRO = { id: 'introduction', label: 'Introduction', blocks: ['01-text'] };
const BLOCKS = {
  '01-text': { type: 'text', title: 'About', content: { text: ['A synthetic lesson.'] } },
};

/** A lesson whose exercises section holds `entries` (refs or sets) over `exercises`. */
export function lesson(
  exercises: Readonly<Record<string, unknown>>,
  entries: readonly unknown[],
): LoFileTree {
  const sections = [INTRO, { id: 'exercises', label: 'Exercises', exercises: entries }];
  return {
    manifest: { title: 'Synthetic lesson', sections: entries.length > 0 ? sections : [INTRO] },
    blocks: BLOCKS,
    exercises,
  };
}

/** Every engine as a plain exercise, in `EXERCISE_TYPE_KEYS` order. */
export function plainLesson(): LoFileTree {
  const refs = EXERCISE_TYPE_KEYS.map((type, index) => ref(index + 1, type));
  const files = Object.fromEntries(
    EXERCISE_TYPE_KEYS.map((type, index) => [refs[index], exerciseFile(type, `${type} exercise`)]),
  );
  return lesson(files, refs);
}

/** One engine as a two-tab set: one engine, so the set needs no instructions. */
export function setLesson(type: ExerciseType): LoFileTree {
  const first = ref(1, type);
  const second = ref(2, type);
  return lesson(
    {
      [first]: exerciseFile(type, `${type} A`),
      [second]: exerciseFile(type, `${type} B`),
    },
    [{ title: `${type} set`, tabs: [{ exercise: first }, { exercise: second }] }],
  );
}

/** Every engine as one tab of a single mixed set, with the instructions it then needs. */
export function mixedSetLesson(): LoFileTree {
  const refs = EXERCISE_TYPE_KEYS.map((type, index) => ref(index + 1, type));
  const files = Object.fromEntries(
    EXERCISE_TYPE_KEYS.map((type, index) => [refs[index], exerciseFile(type, `${type} tab`)]),
  );
  return lesson(files, [
    {
      title: 'Every engine',
      instructions: 'Try each tab.',
      tabs: refs.map((exercise) => ({ exercise })),
    },
  ]);
}

/** A lesson with blocks and no exercises at all. */
export function blocksOnlyLesson(): LoFileTree {
  return lesson({}, []);
}
