/**
 * profile-isolation-real.test.ts — the real-profile isolation checks, each passing and
 * failing (RTL PR 6 plan, §3.7). The builds they judge are real only in
 * `bun run profile:isolation`.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  alternatingVerdict,
  courseFindings,
  courseFragments,
  fileSetsVerdict,
  fragmentsIn,
  onlyIn,
  realMapVerdict,
  type CourseFindings,
  type CourseSource,
} from './profile-isolation-real';

const created: string[] = [];

function tree(files: Record<string, string>): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'isolation-real-'));
  created.push(dir);
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), text);
  }
  return dir;
}

const source = (files: Record<string, string>): CourseSource => ({
  dir: tree(files),
  files: Object.keys(files),
});

afterEach(() => {
  for (const dir of created.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('courseFragments — text only a course has', () => {
  it('splits strings at tags and at characters a build may write differently', () => {
    const course = source({
      'course.json': JSON.stringify({ title: 'A long title', n: 1, short: 'abc' }),
      'lo-config/a/block.json': JSON.stringify({
        text: ["Before the tag <span lang='ar'>السلام عليكم</span> and it's after"],
      }),
      'public/x.svg': 'not JSON at all',
    });
    expect(courseFragments(course)).toEqual(
      ['A long title', 'Before the tag', 'السلام عليكم', 's after']
        .filter((t) => t.length >= 8)
        .sort(),
    );
  });

  it('drops what the shared sources or the other course hold too', () => {
    expect(onlyIn(['Introduction', 'Greetings: hello'], ['docs: Introduction to it'])).toEqual([
      'Greetings: hello',
    ]);
  });
});

describe('fragmentsIn — a build searched for text', () => {
  it('finds a fragment raw in a page and escaped in a script', () => {
    const dist = tree({
      'index.html': '<p>السلام عليكم</p>',
      'assets/a.js': String.raw`"\u0627\u0644\u0633\u0644\u0627\u0645 \u0639\u0644\u064a\u0643\u0645"`,
      'assets/b.js': String.raw`"\u0627\u0644\u0633\u0644\u0627\u0645 \u0639\u0644\u064A\u0643\u0645"`,
      'assets/c.js': 'nothing',
    });
    expect(fragmentsIn(dist, ['السلام عليكم', 'not here'])).toEqual({
      'السلام عليكم': ['assets/a.js', 'assets/b.js', 'index.html'],
    });
  });
});

describe('courseFindings and fileSetsVerdict', () => {
  const spanish = () =>
    source({
      'course.json': '{"t":"Bienvenido a todos"}',
      'public/images/lo-00-example/hero.svg': 'hero',
    });
  const arabic = () => source({ 'course.json': '{"t":"السلام عليكم"}' });

  const findings = (dist: Record<string, string>) =>
    courseFindings({
      distDir: tree(dist),
      own: arabic(),
      other: spanish(),
      ownFragments: ['السلام عليكم'],
      otherFragments: ['Bienvenido a todos'],
      sharedPublic: ['logo.svg'],
    });

  const clean = () =>
    findings({ 'index.html': 'السلام عليكم', 'logo.svg': 'x', 'assets/a.js': '' });

  it('finds nothing wrong in a build of its own course', () => {
    const side = clean();
    expect(side).toEqual({
      ownFragments: 1,
      ownMissing: [],
      foreignText: {},
      foreignMedia: [],
      publicUnexpected: [],
      publicMissing: [],
    });
    expect(fileSetsVerdict({ ltr: side, rtl: side }).ok).toBe(true);
  });

  it.each<[string, () => CourseFindings, Partial<CourseFindings>]>([
    [
      "the other course's text",
      () =>
        findings({ 'index.html': 'السلام عليكم', 'logo.svg': 'x', 'a.html': 'Bienvenido a todos' }),
      { foreignText: { 'Bienvenido a todos': ['a.html'] } },
    ],
    [
      "the other course's lesson media",
      () =>
        findings({
          'index.html': 'السلام عليكم',
          'logo.svg': 'x',
          'images/lo-00-example/hero.svg': 'hero',
        }),
      {
        foreignMedia: ['images/lo-00-example/hero.svg'],
        publicUnexpected: ['images/lo-00-example/hero.svg'],
      },
    ],
    [
      'its own text missing',
      () => findings({ 'index.html': 'empty', 'logo.svg': 'x' }),
      { ownMissing: ['السلام عليكم'] },
    ],
    [
      'a shared public file missing',
      () => findings({ 'index.html': 'السلام عليكم' }),
      { publicMissing: ['logo.svg'] },
    ],
    ['nothing to tell the courses apart', () => ({ ...clean(), ownFragments: 0 }), {}],
  ])('fails, on either side, for %s', (_name, make, expected) => {
    const side = make();
    expect(side).toMatchObject(expected);
    expect(fileSetsVerdict({ ltr: side, rtl: clean() }).ok).toBe(false);
    expect(fileSetsVerdict({ ltr: clean(), rtl: side }).ok).toBe(false);
  });
});

describe('alternatingVerdict', () => {
  const es = new Map([['index.html', 'a']]);
  const ar = new Map([['index.html', 'b']]);
  const other = new Map([['index.html', 'c']]);
  const good = { ordinary: es, ltrBefore: es, rtl: ar, ltrAfter: new Map(es) };

  it('passes when the Arabic build between them changed neither Spanish one', () => {
    expect(alternatingVerdict(good).ok).toBe(true);
  });

  it.each([
    ['the Spanish build before differs', { ltrBefore: other }],
    ['the Spanish build after differs', { ltrAfter: other }],
    ['the Arabic build is empty', { rtl: new Map<string, string>() }],
    ['the Arabic build is the Spanish one', { rtl: es }],
    ['every build is empty', { ordinary: new Map(), ltrBefore: new Map(), ltrAfter: new Map() }],
  ])('fails when %s', (_name, change) => {
    expect(alternatingVerdict({ ...good, ...change }).ok).toBe(false);
  });
});

describe('realMapVerdict', () => {
  const map = (tags: Record<string, string>) =>
    JSON.stringify({ tags: Object.entries(tags).map(([tag, dir]) => ({ tag, dir })) });
  const root = map({ ar: 'rtl', en: 'ltr', es: 'ltr', 'es-MX': 'ltr' });
  const stage = map({ ar: 'rtl', en: 'ltr', es: 'ltr', 'ar-SY': 'rtl' });
  const good = {
    stageText: stage,
    regenerated: stage,
    rootBefore: root,
    rootAfter: root,
    stageContentTags: ['ar', 'ar-SY', 'en'],
    rootContentTags: ['es', 'es-MX'],
    languageCode: 'ar',
    direction: 'rtl',
  };

  it('passes a map of the stage’s own content, the root’s unchanged', () => {
    const verdict = realMapVerdict(good);
    expect(verdict.ok).toBe(true);
    expect(verdict.details).toMatchObject({ onlyInStage: ['ar-SY'], onlyInRoot: ['es-MX'] });
  });

  it.each([
    ['the stage map is not what its content generates', { regenerated: root }],
    ['the root map changed', { rootAfter: stage }],
    ['the course language resolves the other way', { direction: 'ltr' }],
    ['the stage content does not use the course language', { stageContentTags: ['ar-SY', 'en'] }],
    ['the stage map lacks a tag its content uses', { stageContentTags: ['ar', 'ar-SY', 'fa'] }],
    ['the stage map holds a tag from nowhere', { stageContentTags: ['ar', 'en'] }],
    ['the root map holds a tag from nowhere', { rootContentTags: ['es'] }],
  ])('fails when %s', (_name, change) => {
    expect(realMapVerdict({ ...good, ...change }).ok).toBe(false);
  });
});
