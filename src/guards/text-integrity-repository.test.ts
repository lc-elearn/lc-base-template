/**
 * text-integrity-repository.test.ts — guard i's repository check as a module (RTL PR 6
 * plan, §4.4). What it must report for the repo itself and for each language policy is
 * asserted where it always was, in `text-integrity.test.ts`; here, the module's own
 * contract: both halves, their order, their wording, and what it leaves to the sweep.
 *
 * The bad strings are spelt with `\u` escapes, as in that file.
 */
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  block,
  courseJson,
  LO,
  loJson,
  removeCourses,
  writeCourse,
} from './text-course.test-helpers';
import { repositoryProblems } from './text-integrity-repository';
import { sweepCourse } from './text-sweep';

const REPO_ROOT = path.resolve(import.meta.dirname, '../..');
const ACUTE = '\u0301';
const FARSI_YEH = '\u06CC';
const BLOCK = `${LO}/blocks/00-prose/block.json`;

const course = (languageCode: string, text: string) =>
  writeCourse({
    'course.json': courseJson(languageCode),
    [`${LO}/lo.json`]: loJson(['00-prose']),
    ...block('00-prose', 'prose', { text: [text] }),
  });

describe('repositoryProblems — guard i over any course root', () => {
  afterEach(removeCourses);

  it('reports nothing for a valid course, nor for this repo', () => {
    expect(repositoryProblems(course('ar', 'Read <span lang="ar">كت</span>.'))).toEqual([]);
    expect(repositoryProblems(REPO_ROOT)).toEqual([]);
  });

  it('reports a generic problem at its file, with the detail findTextProblems gives', () => {
    expect(repositoryProblems(course('es', `cafe${ACUTE}`))).toEqual([
      expect.stringMatching(new RegExp(`^${BLOCK} → not-nfc: .+`)),
    ]);
  });

  it('reports a language problem at its file and pointer, worded as the sweep words it', () => {
    const root = course('ar', `Read <span lang="ar">${FARSI_YEH}</span>.`);
    const [problem, ...others] = sweepCourse(root);
    expect(others).toEqual([]);
    expect(problem.kind).toBe('wrong-letter');
    expect(repositoryProblems(root)).toEqual([
      `${BLOCK}/content/text/0 → wrong-letter: ${problem.detail}`,
    ]);
  });

  it('lists the generic problems before the language ones', () => {
    const root = course('ar', `cafe${ACUTE} <span lang="ar">${FARSI_YEH}</span>`);
    expect(repositoryProblems(root).map((line) => line.split(' → ')[1].split(':')[0])).toEqual([
      'not-nfc',
      'wrong-letter',
    ]);
  });

  it("leaves the sweep's other kinds to the sweep", () => {
    const root = course('es', 'a\u202Eb');
    expect(sweepCourse(root).map((problem) => problem.kind)).toEqual(['bidi-control']);
    expect(repositoryProblems(root)).toEqual([]);
  });
});
