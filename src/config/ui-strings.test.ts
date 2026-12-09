import { test, expect } from 'vitest';
import {
  fillLabel,
  uiStrings,
  UiStringsSchema,
  UiStringsOverrideSchema,
  resolveLabel,
} from './ui-strings';

// Importing uiStrings runs the Layer-1 parse at load — see course.config.test.ts.
test('ui-strings: global map validates and loads at import', () => {
  expect(uiStrings.check).toBe('Check');
  expect(Object.values(uiStrings).every((v) => v.length > 0)).toBe(true);
});

// Guard: Layer 1 requires EVERY key — a missing key fails the build.
test('ui-strings: missing required key throws (no half-translated chrome)', () => {
  const incomplete = { check: 'Check' };
  expect(() => UiStringsSchema.parse(incomplete)).toThrow();
});

// Guard: a typo key is rejected, not silently stripped (strict survives partial).
test('ui-strings: override rejects unknown key (typo chekc)', () => {
  expect(() => UiStringsOverrideSchema.parse({ chekc: 'Check' })).toThrow();
});

// Layer 2 is partial: a valid subset passes.
test('ui-strings: override accepts a valid partial subset', () => {
  expect(() => UiStringsOverrideSchema.parse({ showAnswer: 'See answer' })).not.toThrow();
});

// Resolution: override wins; otherwise global default.
test('ui-strings: resolveLabel — override wins, else global fallback', () => {
  expect(resolveLabel('showAnswer', { showAnswer: 'See answer' })).toBe('See answer');
  expect(resolveLabel('showAnswer')).toBe('Show answers');
  expect(resolveLabel('check', {})).toBe('Check');
});

// The media transcript toggle's two labels (tabs spec 2a §4).
test('ui-strings: transcript toggle labels exist', () => {
  expect(resolveLabel('showTranscript')).toBe('Show transcript');
  expect(resolveLabel('hideTranscript')).toBe('Hide transcript');
});

// The progress line (ProgressMeter, 2026-10-09) is a template: a rewording that drops
// a placeholder would show a count with no number, so both are required.
test('progressCorrect: the default names both counts', () => {
  expect(uiStrings.progressCorrect).toContain('{correct}');
  expect(uiStrings.progressCorrect).toContain('{total}');
});

test('progressCorrect: an override missing a placeholder is rejected', () => {
  expect(UiStringsOverrideSchema.safeParse({ progressCorrect: '{correct} right' }).success).toBe(
    false,
  );
  expect(
    UiStringsOverrideSchema.safeParse({ progressCorrect: '{correct} de {total}' }).success,
  ).toBe(true);
});

// TODO §E54: a revealed answer lists the other accepted ones under this label.
test('ui-strings: alsoAccepted labels the other accepted answers, and can be reworded', () => {
  expect(resolveLabel('alsoAccepted')).toBe('Also accepted:');
  expect(resolveLabel('alsoAccepted', { alsoAccepted: 'Or:' })).toBe('Or:');
  expect(UiStringsOverrideSchema.safeParse({ alsoAccepted: 'Or:' }).success).toBe(true);
});

// The footer's Credits button (E56, spec 2026-11-11-footer-credits-design §5).
test('ui-strings: the footer credits label exists', () => {
  expect(resolveLabel('credits')).toBe('Credits');
});

// E63 (spec §4–5, W10): the vocabulary block's chrome. The view buttons keep today's
// words, so a course that changes nothing sees no change.
test('ui-strings: the vocabulary block labels exist, view buttons as today', () => {
  expect(resolveLabel('vocabularyViews')).toBe('Choose a view');
  expect(resolveLabel('vocabularySemantic')).toBe('Semantic');
  expect(resolveLabel('vocabularyAlphabetical')).toBe('Alphabetical');
  expect(resolveLabel('vocabularySelfTest')).toBe('Test yourself');
  expect(resolveLabel('vocabularyHide')).toBe('Hide {language}');
  expect(resolveLabel('vocabularyReveal')).toBe('Reveal');
  expect(resolveLabel('vocabularyRevealWord')).toBe('Reveal {language}, word {number}');
  expect(resolveLabel('vocabularyListenWord')).toBe('Listen: word {number}');
  expect(resolveLabel('vocabularyListen')).toBe('Listen: {term}');
  expect(resolveLabel('listenAlongRow')).toBe('Play: {row}');
});

test('ui-strings: a block can rename the view buttons', () => {
  expect(resolveLabel('vocabularySemantic', { vocabularySemantic: 'By topic' })).toBe('By topic');
});

// A rewording that drops a placeholder would name no language or no word.
test.each([
  ['vocabularyHide', 'Hide it'],
  ['vocabularyRevealWord', 'Reveal {language}'],
  ['vocabularyRevealWord', 'Reveal word {number}'],
  ['vocabularyListenWord', 'Listen'],
  ['vocabularyListen', 'Listen'],
  ['listenAlongRow', 'Play'],
])('ui-strings: %s without its placeholders is rejected (%s)', (key, value) => {
  expect(UiStringsOverrideSchema.safeParse({ [key]: value }).success).toBe(false);
});

test('ui-strings: a rewording that keeps its placeholders is accepted', () => {
  expect(
    UiStringsOverrideSchema.safeParse({
      vocabularyHide: 'Cover the {language}',
      vocabularyRevealWord: 'Show {language} word {number}',
      vocabularyListenWord: 'Hear word {number}',
    }).success,
  ).toBe(true);
});

test('fillLabel fills every named placeholder, and leaves others alone', () => {
  expect(fillLabel('Hide {language}', { language: 'Russian' })).toBe('Hide Russian');
  expect(fillLabel('Reveal {language}, word {number}', { language: 'Russian', number: 3 })).toBe(
    'Reveal Russian, word 3',
  );
  expect(fillLabel('{a} and {a}', { a: 'x' })).toBe('x and x');
  expect(fillLabel('Hide {language}', {})).toBe('Hide {language}');
});

test('fillLabel inserts a value literally, even one with $ replacement patterns', () => {
  expect(fillLabel('Hide {language}', { language: "$& $$ $'" })).toBe("Hide $& $$ $'");
});

// The select engine's closed box before an answer (2026-12-09).
test('ui-strings: the select placeholder exists and can be reworded', () => {
  expect(resolveLabel('selectPlaceholder')).toBe('Select answer');
  expect(resolveLabel('selectPlaceholder', { selectPlaceholder: 'Choose' })).toBe('Choose');
});
