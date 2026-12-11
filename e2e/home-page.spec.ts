/**
 * home-page.spec.ts — what index.html is (TODO §E55): the landing page, or, with
 * `home: "lesson"` in course.json, the course's one lesson. Reads the course's own
 * course.json, so a course runs the half that applies to it; the template, which keeps
 * "landing", runs the first half in CI. The second half is run by setting "lesson" and
 * building (docs/process/2026-11-10-standalone-lesson-plan.md, Task 7).
 */
import { expect, test } from '@playwright/test';

import { readFileSync } from 'node:fs';

import { COURSE_JSON_PATH, readCourseHome } from '../src/config/course-json-disk';
import { frontPageLesson } from '../src/lo/course-lessons';
import { listLoSlugs } from '../src/lo/lo-folders';
import { loSlugsByFolder, sortLoFolders } from '../src/lo/lo-slug';
import { watchForProblems } from './support';

const FOLDERS = sortLoFolders(listLoSlugs());
const FRONT_LESSON = frontPageLesson(FOLDERS, readCourseHome());

/** The landing heading's text, segments joined: the template's is "Bienvenido". */
function landingHeadingText(): string {
  const heading: unknown = JSON.parse(readFileSync(COURSE_JSON_PATH, 'utf8'))?.landingCopy?.heading;
  if (typeof heading === 'string') return heading;
  return Array.isArray(heading)
    ? heading.map((segment) => String(segment?.text ?? '')).join('')
    : '';
}

test.describe('home: "landing"', () => {
  test.skip(FRONT_LESSON !== undefined, 'this course opens on its lesson');

  test('index.html lists the lessons', async ({ page }) => {
    await page.goto('index.html');
    await expect(page.getByRole('heading', { level: 2, name: 'Lessons' })).toBeVisible();
    await expect(page.locator('nav[aria-label="Lessons"]')).toBeAttached();
  });

  // RTL spec §8.2 and WCAG 3.1.2: the template's Spanish heading is tagged, so a screen
  // reader speaks it as Spanish. A course with its own heading skips this.
  test("the template's Spanish landing heading is tagged es", async ({ page }) => {
    test.skip(landingHeadingText() !== 'Bienvenido', 'this course has its own landing heading');
    const problems = watchForProblems(page);
    await page.goto('index.html');
    const spanish = page.locator('h1 span[lang="es"]');
    await expect(spanish).toHaveText('Bienvenido');
    // Spanish runs left to right like the page, so the span needs no dir of its own.
    await expect(spanish).not.toHaveAttribute('dir', /.*/);
    // Hydrated with no mismatch: React reports one as a console error.
    await expect(page.getByRole('heading', { level: 2, name: 'Lessons' })).toBeVisible();
    expect(problems).toEqual([]);
  });
});

test.describe('home: "lesson"', () => {
  test.skip(FRONT_LESSON === undefined, 'this course opens on its list of lessons');
  const folder = FRONT_LESSON ?? '';
  const slug = loSlugsByFolder(FOLDERS).get(folder) ?? '';

  test('index.html is the lesson, with no landing page', async ({ page }) => {
    await page.goto('index.html');
    await expect(page.locator('#root')).toHaveAttribute('data-lo-folder', folder);
    await expect(page.getByRole('heading', { level: 2, name: 'Lessons' })).toHaveCount(0);
    await expect(page.locator('nav[aria-label="Lessons"]')).toHaveCount(0);
  });

  test("the lesson's own page is still built", async ({ page }) => {
    const response = await page.goto(`${slug}.html`);
    expect(response?.status()).toBe(200);
    await expect(page.locator('#root')).toHaveAttribute('data-lo-folder', folder);
  });

  test('the course link in the header opens the same lesson', async ({ page }) => {
    await page.goto(`${slug}.html`);
    await page.locator('a.site-header-brand').click();
    await expect(page).toHaveURL(/\/(index\.html)?$/);
    await expect(page.locator('#root')).toHaveAttribute('data-lo-folder', folder);
  });
});
