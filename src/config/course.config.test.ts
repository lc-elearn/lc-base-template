import { readFileSync } from 'node:fs';
import { test, expect } from 'vitest';
import { CourseConfigSchema, courseConfig, parseCourseConfig } from './course.config';

/** The course's own values, as its author writes them (TODO §E45). */
const courseJson: unknown = JSON.parse(
  readFileSync(new URL('../../course.json', import.meta.url), 'utf8'),
);

// Importing courseConfig runs CourseConfigSchema.parse() at module load.
// If raw config is invalid, that parse throws here and this suite fails —
// which is the "config drift fails fast" guarantee, proven in CI/pre-commit.
test('course.config: validates and loads at import', () => {
  expect(courseConfig.courseTitle.length).toBeGreaterThan(0);
  expect(courseConfig.languageCode.length).toBeGreaterThanOrEqual(2);
});

// Decision B (2026-08-06): the `lo-NN-` folder ordinal is the ONLY source of course
// order. A `loOrder` list here would be a second source for the same fact, free to
// drift from the folders silently — so its absence is asserted, not assumed.
test('course.config: carries no LO order list — the folder ordinal is the order', () => {
  expect(courseConfig).not.toHaveProperty('loOrder');
});

test('course.config: optional subheading is a real string when present', () => {
  const { subheading } = courseConfig.landingCopy;
  if (subheading !== undefined) {
    expect(subheading.length).toBeGreaterThan(0);
  }
});

// The progress meter's icon (ProgressMeter, 2026-10-09): optional — a plain dot
// without it — and a real %BASE_URL%-relative path when present.
test('course.config: optional progressIcon is a relative asset path when present', () => {
  const { progressIcon } = courseConfig;
  if (progressIcon !== undefined) {
    expect(progressIcon.length).toBeGreaterThan(0);
    expect(progressIcon.startsWith('/')).toBe(false);
  }
});

// The rule itself, not just today's values: the shipped config has no progressIcon,
// so without these the `/`-prefix refinement never runs at all.
test('course.config schema: a progressIcon must not start with "/"', () => {
  const base = { ...courseConfig, progressIcon: undefined };

  expect(CourseConfigSchema.safeParse({ ...base, progressIcon: 'icons/dot.svg' }).success).toBe(
    true,
  );
  const rooted = CourseConfigSchema.safeParse({ ...base, progressIcon: '/icons/dot.svg' });
  if (rooted.success) throw new Error('expected a root-absolute icon to be rejected');
  expect(rooted.error.issues[0]?.message).toBe('relative to %BASE_URL%');
});

// TODO §E45: the rules stay here, in core; each course's values live in `course.json`
// at the repo root, which CODEOWNERS leaves to the course's author.
test('course.config: the course values come from course.json', () => {
  expect(courseConfig).toEqual(CourseConfigSchema.parse(courseJson));
});

test('course.config: a bad course.json stops the build, naming the file and the field', () => {
  const valid = CourseConfigSchema.parse(courseJson);
  expect(() => parseCourseConfig({ ...valid, courseTitle: '' })).toThrow(
    /course\.json is invalid[\s\S]*courseTitle/,
  );
});

test('course.config: a misspelt key in course.json is refused, not ignored', () => {
  const valid = CourseConfigSchema.parse(courseJson);
  expect(() => parseCourseConfig({ ...valid, courseTitel: 'Typo' })).toThrow(/courseTitel/);
});

// TODO §E55: which page the course opens on. Optional, so a course.json without it keeps
// its landing page.
test('course.config schema: home defaults to "landing" and accepts "lesson"', () => {
  const base = { ...courseConfig, home: undefined };

  expect(CourseConfigSchema.parse(base).home).toBe('landing');
  expect(CourseConfigSchema.parse({ ...base, home: 'lesson' }).home).toBe('lesson');
});

test('course.config schema: refuses another home, naming the field', () => {
  const base = { ...courseConfig, home: undefined };

  expect(() => parseCourseConfig({ ...base, home: 'single' })).toThrow(/home/);
});

// Found on the Greek course (27 Nov 2026): `grc` passed the old 2-character rule, but no
// engine ships collation data for it, so `Intl.Collator('grc')` fell back to each
// runtime's default locale. The Bun prerender and Chromium disagreed on that default,
// sorted the vocabulary differently, and hydration failed (React #418). So the code must
// be one the runtime can collate.
test('course.config schema: languageCode must be one Intl.Collator supports', () => {
  const base = { ...courseConfig };

  expect(CourseConfigSchema.safeParse({ ...base, languageCode: 'el' }).success).toBe(true);
  for (const code of ['grc', 'xx', 'not a tag']) {
    const result = CourseConfigSchema.safeParse({ ...base, languageCode: code });
    if (result.success) throw new Error(`expected "${code}" to be rejected`);
    expect(result.error.issues[0]?.message).toMatch(/no collation data/);
  }
});

test('course.config: the three landing fields take language segments', () => {
  const valid = CourseConfigSchema.parse(courseJson);
  const config = parseCourseConfig({
    ...valid,
    courseTitle: [{ text: 'Course ' }, { text: 'عربي', lang: 'ar' }],
    landingCopy: { heading: [{ text: 'Bienvenido', lang: 'es' }], subheading: 'Start' },
  });
  expect(config.courseTitle).toEqual([{ text: 'Course ' }, { text: 'عربي', lang: 'ar' }]);
  expect(config.landingCopy.heading).toEqual([{ text: 'Bienvenido', lang: 'es' }]);
});
