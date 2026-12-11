/**
 * exercise-sets.test.ts — the showcase's two set cards (E57): one engine with its default
 * copy above the tabs, and every engine in a tab.
 */
import { expect, test } from 'vitest';
import { EXERCISE_TYPE_KEYS } from '@/config/exercise-types';
import { EXERCISE_INSTRUCTIONS } from '@/exercises/lib/instructions';
import { SHOWCASE_SETS } from './exercise-sets';

const byId = (id: string) => SHOWCASE_SETS.find((set) => set.id === id);

test('the one-engine set shows that engine default copy above two tabs', () => {
  const set = byId('exercise-set');

  expect(set?.tabs).toHaveLength(2);
  expect(set?.instructions).toBe(EXERCISE_INSTRUCTIONS.select);
});

test('the every-engine set has one tab per engine, in registry order', () => {
  expect(byId('exercise-set-every-engine')?.tabs.map((tab) => tab.type)).toEqual([
    ...EXERCISE_TYPE_KEYS,
  ]);
});

test('the mixed-language set has segmented titles in its heading and both tabs', () => {
  const set = byId('exercise-set-mixed-lang');

  expect(set?.title).toEqual([{ text: 'Exercise set — ' }, { text: 'مجموعة تمارين', lang: 'ar' }]);
  expect(set?.tabs.map((tab) => tab.label)).toEqual([
    [{ text: 'Part 1 ' }, { text: 'الجزء', lang: 'ar' }],
    [{ text: 'Part 2 ' }, { text: 'الجزء', lang: 'ar' }],
  ]);
});
