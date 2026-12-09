import { expect, test } from 'vitest';
import {
  languageName,
  NATIVE_LANG,
  NATIVE_LANGUAGE_NAME,
  TARGET_DIR,
  TARGET_LANG,
  TARGET_LANGUAGE_NAME,
  TARGET_SCRIPT,
} from './lang';
import { langInfo } from './lang-dir';
import { courseConfig } from '../config/course.config';

test('TARGET_LANG mirrors the course languageCode', () => {
  expect(TARGET_LANG).toBe(courseConfig.languageCode);
});

test('TARGET_LANG is a non-empty language code', () => {
  expect(TARGET_LANG.length).toBeGreaterThanOrEqual(2);
});

// E63: the vocabulary block's "Hide {language}" and flashcards' face labels share one
// way of naming a language, in English (the UI language).
test('languageName gives the English name of a language code', () => {
  expect(languageName('ru')).toBe('Russian');
  expect(languageName('es')).toBe('Spanish');
  expect(languageName('en')).toBe('English');
});

test('languageName falls back to the code itself when Intl cannot name it', () => {
  expect(languageName('1x')).toBe('1x');
});

test('the course and learner language names follow the codes', () => {
  expect(TARGET_LANGUAGE_NAME).toBe(languageName(TARGET_LANG));
  expect(NATIVE_LANG).toBe('en');
  expect(NATIVE_LANGUAGE_NAME).toBe('English');
});

// RTL spec §4.1: the course language's direction and script come from the generated
// language map. Course repos sync this test, so it holds for any course language.
test('TARGET_DIR and TARGET_SCRIPT come from the language map', () => {
  expect(TARGET_DIR).toBe(langInfo(TARGET_LANG).dir);
  expect(TARGET_SCRIPT).toBe(langInfo(TARGET_LANG).script);
  expect(['ltr', 'rtl']).toContain(TARGET_DIR);
  expect(TARGET_SCRIPT).toMatch(/^[A-Z][a-z]{3}$/);
});
