/**
 * profile-rtl-ar.test.ts — the Arabic profile holds exactly what RTL PR 6's plan says
 * (§3.6): one lesson, one text block, no exercise, and two Arabic language spans, one of
 * them inside an English span.
 *
 * The guards do not need these counts (nothing generic depends on them); the mutation
 * matrix does. Its span removal proves nothing unless both spans, and only they, are
 * there, so a change to this lesson has to be made here too, on purpose.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { languageRuns } from '../guards/text-language';
import { walkCourse } from '../guards/text-walk';
import { langInfo } from '../lib/lang-dir';
import { parseRichText } from '../lo/rich-text/parse-rich-text';
import type { RichTextNode } from '../lo/rich-text/rich-text-nodes';
import { filesUnder } from './profile-copy-plan';
import { listCheckoutFiles } from './profile-run';
import { profileById } from './profiles';

const PROFILE = profileById('rtl-ar');
const REPO_ROOT = path.resolve(import.meta.dirname, '../..');
const ROOT = path.join(REPO_ROOT, PROFILE.dir);
const LESSON = 'lo-config/lo-00-example';
const BLOCK = `${LESSON}/blocks/00-intro/block.json`;

const read = (file: string) => JSON.parse(readFileSync(path.join(ROOT, file), 'utf8'));

/** Each language span in a parsed text, as the languages around it, outermost first. */
function spanPaths(nodes: readonly RichTextNode[], around: readonly string[] = []): string[] {
  return nodes.flatMap((node) => {
    const inside = node.kind === 'lang' ? [...around, node.lang] : around;
    const own = node.kind === 'lang' ? [inside.join(' > ')] : [];
    return 'children' in node ? [...own, ...spanPaths(node.children, inside)] : own;
  });
}

describe('profiles/rtl-ar', () => {
  it('is three files: no media, exercise, popup or public folder', () => {
    // As the stage tool lists them: what git ignores (a .DS_Store) is never staged.
    expect(filesUnder(listCheckoutFiles(REPO_ROOT), PROFILE.dir)).toEqual(
      ['course.json', BLOCK, `${LESSON}/lo.json`].sort(),
    );
  });

  it('is an Arabic course whose titles mark their Arabic as segments', () => {
    const course = read('course.json');
    expect(course.languageCode).toBe(PROFILE.languageCode);
    const titles = [
      course.courseTitle,
      course.landingCopy.heading,
      course.landingCopy.subheading,
      read(`${LESSON}/lo.json`).title,
    ];
    for (const title of titles) {
      expect(title.map((segment: { lang?: string }) => segment.lang)).toEqual([undefined, 'ar']);
    }
  });

  it('has one lesson, with one section, one text block and the shared placeholder image', () => {
    const lesson = read(`${LESSON}/lo.json`);
    expect(lesson.sections).toHaveLength(1);
    expect(lesson.sections[0].blocks).toEqual(['00-intro']);
    expect(lesson.sections[0].exercises).toBeUndefined();
    expect(lesson.image).toBe('images/lo-placeholder.svg');
    expect(read(BLOCK).content.text).toHaveLength(1);
  });

  it('holds exactly two Arabic spans, one top-level and one inside an English span', () => {
    expect(spanPaths(parseRichText(read(BLOCK).content.text[0]))).toEqual(['ar', 'en', 'en > ar']);
  });

  it('reads both spans as explicit Arabic, the innermost language winning, right to left', () => {
    const { runs, unknownLangs } = languageRuns(walkCourse(ROOT), PROFILE.languageCode);
    expect(unknownLangs).toEqual([]);
    const arabic = runs.filter((run) => run.from?.spanLang === 'ar');
    expect(arabic.map((run) => [run.leaf.file, run.context])).toEqual([
      [BLOCK, { lang: 'ar', source: 'explicit' }],
      [BLOCK, { lang: 'ar', source: 'explicit' }],
    ]);
    expect(langInfo('ar').dir).toBe(PROFILE.direction);
  });
});
