/**
 * rtl-gate.wiring.test.ts — the gate's production wiring, through a synthetic course
 * (RTL PR 5, CP2; plan `docs/process/2026-12-13-rtl-pr5-plan.md`, tests W1–W4).
 *
 * Each case swaps the root `course.json` for one in `src/lo/fixtures/` and re-imports
 * the real modules, so `CourseConfigSchema`, `langInfo` and `TARGET_DIR` decide the
 * direction exactly as they do in a build. Both readers then load the real, unchanged
 * `lo-00-example`, passing no policy: the default must come from the course. Mocks and
 * module state are cleared after every case, so nothing leaks into other files.
 */
import { afterEach, describe, expect, test, vi } from 'vitest';
import courseAr from './fixtures/course-ar.json';
import courseEs from './fixtures/course-es.json';
import courseFa from './fixtures/course-fa.json';
import { loadLo as unmockedLoadLo } from './load-lo-disk';

const EXAMPLE = 'lo-00-example';
const FIRST_EXERCISE = `lo-config/${EXAMPLE}/exercises/01-select/exercise.json`;
const MESSAGE =
  `${FIRST_EXERCISE}: the "select" engine is not available in right-to-left courses. ` +
  'Supported engines: docs/process/RIGHT-TO-LEFT.md#supported-engines';

/** The real modules, re-imported with `course` in place of the root course.json. */
async function withCourse(course: unknown) {
  vi.resetModules();
  vi.doMock('../../course.json', () => ({ default: course }));
  const { courseConfig } = await import('@/config/course.config');
  const { TARGET_LANG, TARGET_DIR } = await import('@/lib/lang');
  const glob = await import('./load-lo-glob');
  const disk = await import('./load-lo-disk');
  return { courseConfig, TARGET_LANG, TARGET_DIR, glob, disk };
}

afterEach(() => {
  vi.doUnmock('../../course.json');
  vi.doUnmock('@/lib/lang');
  vi.resetModules();
});

describe('W: the readers take the direction from the course', () => {
  test.each([
    ['W1', 'ar', courseAr],
    ['W2', 'fa', courseFa],
  ])(
    '%s: a synthetic %s course refuses the example through both readers',
    async (_id, code, course) => {
      const { courseConfig, TARGET_LANG, TARGET_DIR, glob, disk } = await withCourse(course);
      expect(courseConfig.languageCode).toBe(code);
      expect(TARGET_LANG).toBe(code);
      expect(TARGET_DIR).toBe('rtl');
      expect(() => glob.loadLo(EXAMPLE)).toThrowError(new Error(MESSAGE));
      expect(() => disk.loadLo(EXAMPLE)).toThrowError(new Error(MESSAGE));
    },
  );

  test('W3: a synthetic es course (the LTR control) loads the example as today', async () => {
    const { courseConfig, TARGET_LANG, TARGET_DIR, glob, disk } = await withCourse(courseEs);
    expect(courseConfig.languageCode).toBe('es');
    expect(TARGET_LANG).toBe('es');
    expect(TARGET_DIR).toBe('ltr');
    const fromDisk = disk.loadLo(EXAMPLE);
    expect(glob.loadLo(EXAMPLE)).toEqual(fromDisk);
    expect(fromDisk).toEqual(unmockedLoadLo(EXAMPLE));
  });

  test('W4 (supplementary): TARGET_DIR alone set to rtl refuses the example', async () => {
    vi.resetModules();
    vi.doMock('@/lib/lang', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@/lib/lang')>()),
      TARGET_DIR: 'rtl',
    }));
    const disk = await import('./load-lo-disk');
    expect(() => disk.loadLo(EXAMPLE)).toThrowError(new Error(MESSAGE));
  });
});
