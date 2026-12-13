/**
 * rtl-gate.test.ts — the right-to-left gate in `assembleLo` (RTL spec §5.5; plan
 * `docs/process/2026-12-13-rtl-pr5-plan.md`, tests M, S, O, X, L and H).
 *
 * The policy is passed explicitly here, and only here: `{ dir, supported }` with a
 * simulated list is test data. Production callers pass none and get the course's real
 * `TARGET_DIR` and the shipped, empty `RTL_SUPPORTED` (the wiring tests prove that).
 */
import { describe, expect, test, vi } from 'vitest';
import { z } from 'zod';
import { EXERCISE_TYPE_KEYS, RTL_SUPPORTED, type ExerciseType } from '@/config/exercise-types';
import { LoExerciseConfigSchema } from '@/config/lo-schema';
import { exerciseConfigSchema } from '@/exercises/exercise-schemas';
import { assembleLo, type LoFileTree } from './assemble-lo';
import { rtlGateMessage, type RtlPolicy } from './rtl-gate';
import {
  SLUG,
  blocksOnlyLesson,
  exerciseFile,
  exercisePath,
  lesson,
  mixedSetLesson,
  plainLesson,
  ref,
  setLesson,
} from './rtl-gate.test-helpers';

const RTL: RtlPolicy = { dir: 'rtl', supported: RTL_SUPPORTED };
const LTR: RtlPolicy = { dir: 'ltr', supported: RTL_SUPPORTED };
const SIMULATED: RtlPolicy = { dir: 'rtl', supported: ['line-match'] };

/** The gate's message, written out in full so the test pins every word of it. */
function gateMessage(exerciseRef: string, type: ExerciseType): string {
  return (
    `${exercisePath(exerciseRef)}: the "${type}" engine is not available in right-to-left ` +
    'courses. Supported engines: docs/process/RIGHT-TO-LEFT.md#supported-engines'
  );
}

/** The message `run` throws; fails the test if it does not throw. */
function thrown(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error('expected a throw, and nothing was thrown');
}

/** What `parseFile` throws for `raw` under `schema`: today's diagnostic, exactly. */
function parseDiagnostic(schema: z.ZodType, raw: unknown, exerciseRef: string): string {
  const result = schema.safeParse(raw);
  if (result.success) throw new Error('expected the fixture to be invalid');
  return `${exercisePath(exerciseRef)} is invalid:\n${z.prettifyError(result.error)}`;
}

describe('M: every engine is refused in an RTL course while the list is empty', () => {
  const plainRefs = EXERCISE_TYPE_KEYS.map((type, index) => ref(index + 1, type));

  test.each(EXERCISE_TYPE_KEYS)('M1: %s as a plain exercise names its own file', (type) => {
    const index = EXERCISE_TYPE_KEYS.indexOf(type);
    const exerciseRef = plainRefs[index] ?? '';
    const tree = lesson({ [exerciseRef]: exerciseFile(type, `${type} exercise`) }, [exerciseRef]);
    expect(thrown(() => assembleLo(SLUG, tree, exerciseConfigSchema, RTL))).toBe(
      gateMessage(exerciseRef, type),
    );
  });

  test('M1: the whole plain lesson stops at its first exercise', () => {
    const first = EXERCISE_TYPE_KEYS[0];
    expect(thrown(() => assembleLo(SLUG, plainLesson(), exerciseConfigSchema, RTL))).toBe(
      gateMessage(ref(1, first), first),
    );
  });

  test.each(EXERCISE_TYPE_KEYS)('M2: %s in a two-tab set names the first tab', (type) => {
    expect(thrown(() => assembleLo(SLUG, setLesson(type), exerciseConfigSchema, RTL))).toBe(
      gateMessage(ref(1, type), type),
    );
  });

  test('M3: the mixed set of every engine names its first tab', () => {
    const first = EXERCISE_TYPE_KEYS[0];
    expect(thrown(() => assembleLo(SLUG, mixedSetLesson(), exerciseConfigSchema, RTL))).toBe(
      gateMessage(ref(1, first), first),
    );
  });

  test('M4: the same lessons load in an LTR course, through every engine schema', () => {
    const trees: readonly LoFileTree[] = [
      plainLesson(),
      mixedSetLesson(),
      ...EXERCISE_TYPE_KEYS.map((type) => setLesson(type)),
    ];
    for (const tree of trees) {
      expect(() => assembleLo(SLUG, tree, exerciseConfigSchema, LTR)).not.toThrow();
    }
  });

  test('M5: an RTL lesson with blocks and no exercises loads', () => {
    const lo = assembleLo(SLUG, blocksOnlyLesson(), exerciseConfigSchema, RTL);
    expect(lo.sections.map((section) => section.id)).toEqual(['introduction']);
  });
});

describe('S: a simulated supported engine (test-only list)', () => {
  const lineMatch = ref(1, 'line-match');
  const select = ref(2, 'select');

  test('S1: a supported first tab passes, and the unsupported second tab is named', () => {
    const tree = lesson(
      {
        [lineMatch]: exerciseFile('line-match', 'Match'),
        [select]: exerciseFile('select', 'Choose'),
      },
      [
        {
          title: 'Two engines',
          instructions: 'Do both.',
          tabs: [{ exercise: lineMatch }, { exercise: select }],
        },
      ],
    );
    expect(thrown(() => assembleLo(SLUG, tree, exerciseConfigSchema, SIMULATED))).toBe(
      gateMessage(select, 'select'),
    );
  });

  test('S2: a supported engine still goes through its own schema', () => {
    const raw = { type: 'line-match', title: 'Match', content: { pairs: 'not a list' } };
    const tree = lesson({ [lineMatch]: raw }, [lineMatch]);
    expect(thrown(() => assembleLo(SLUG, tree, exerciseConfigSchema, SIMULATED))).toBe(
      parseDiagnostic(exerciseConfigSchema('line-match'), raw, lineMatch),
    );
  });

  test('S3: a valid supported engine loads', () => {
    const tree = lesson({ [lineMatch]: exerciseFile('line-match', 'Match') }, [lineMatch]);
    const lo = assembleLo(SLUG, tree, exerciseConfigSchema, SIMULATED);
    expect(lo.sections[1]?.exercises).toHaveLength(1);
  });
});

describe('O: the gate runs after the envelope and before the engine schema', () => {
  const select = ref(1, 'select');
  const raw = { type: 'select', title: 'Choose', content: { items: 'not a list' } };
  const tree = lesson({ [select]: raw }, [select]);

  test('O1: in RTL, the gate answers and the engine schema is never asked', () => {
    const lookup = vi.fn(exerciseConfigSchema);
    expect(thrown(() => assembleLo(SLUG, tree, lookup, RTL))).toBe(gateMessage(select, 'select'));
    expect(lookup).not.toHaveBeenCalled();
  });

  test('O2: in LTR, the same file fails on its engine schema, exactly as before', () => {
    const lookup = vi.fn(exerciseConfigSchema);
    expect(thrown(() => assembleLo(SLUG, tree, lookup, LTR))).toBe(
      parseDiagnostic(exerciseConfigSchema('select'), raw, select),
    );
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(lookup).toHaveBeenCalledWith('select');
  });
});

describe('X: malformed input keeps its own diagnostic in an RTL course', () => {
  const select = ref(1, 'select');
  const malformed: readonly (readonly [string, unknown])[] = [
    ['an unknown type', { type: 'selct', title: 'Choose', content: {} }],
    ['a missing title', { type: 'select', content: { items: [] } }],
    ['a file that is not an object', 'oops'],
  ];

  test.each(malformed)('X1: %s', (_name, raw) => {
    const lookup = vi.fn(exerciseConfigSchema);
    const tree = lesson({ [select]: raw }, [select]);
    expect(thrown(() => assembleLo(SLUG, tree, lookup, RTL))).toBe(
      parseDiagnostic(LoExerciseConfigSchema, raw, select),
    );
    expect(lookup).not.toHaveBeenCalled();
  });

  test('X1: a missing file', () => {
    const lookup = vi.fn(exerciseConfigSchema);
    expect(thrown(() => assembleLo(SLUG, lesson({}, [select]), lookup, RTL))).toBe(
      `${exercisePath(select)} is missing — a section references "${select}" but no such file`,
    );
    expect(lookup).not.toHaveBeenCalled();
  });
});

describe('L: language markup inside a lesson cannot change the course direction', () => {
  const select = ref(1, 'select');

  test('L1: English segments and spans in an RTL course are still refused', () => {
    const raw = {
      ...exerciseFile('select', 'unused'),
      title: [{ text: 'Choose', lang: 'en' }],
      content: { items: [{ text: '<span lang="en">Pick</span> [*one|two]' }] },
    };
    const tree = lesson({ [select]: raw }, [select]);
    expect(thrown(() => assembleLo(SLUG, tree, undefined, RTL))).toBe(
      gateMessage(select, 'select'),
    );
  });

  test('L2: Arabic segments, spans, a modal and a hover card in an LTR course load', () => {
    const raw = {
      ...exerciseFile('select', 'unused'),
      title: [{ text: 'اختر', lang: 'ar' }],
      content: { items: [{ text: '<span lang="ar">كتاب</span> [*one|two]' }] },
    };
    const tree = lesson({ [select]: raw }, [select]);
    const withOverlays: LoFileTree = {
      ...tree,
      manifest: { ...(tree.manifest as object), modals: ['note'], hovers: ['word'] },
      modals: { note: { title: 'Note', content: ['كتاب'], lang: 'ar' } },
      hovers: { word: { content: ['كتاب'], lang: 'ar' } },
    };
    const lo = assembleLo(SLUG, withOverlays, undefined, LTR);
    expect(lo.sections[1]?.exercises).toHaveLength(1);
  });
});

describe('H: rtlGateMessage', () => {
  const file = exercisePath(ref(1, 'select'));

  test('H1: names the engine, the file and the doc when the engine is not listed', () => {
    expect(rtlGateMessage('select', file, RTL)).toBe(gateMessage(ref(1, 'select'), 'select'));
  });

  test('H1: says nothing for a listed engine', () => {
    expect(rtlGateMessage('select', file, { dir: 'rtl', supported: ['select'] })).toBeNull();
  });

  test('H1: says nothing in an LTR course, whatever the list', () => {
    expect(rtlGateMessage('select', file, LTR)).toBeNull();
  });
});
