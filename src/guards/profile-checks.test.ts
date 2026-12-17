/**
 * profile-checks.test.ts — the per-profile checks over whole courses that are not this
 * repo's: which contexts accept them, and that every check can fail (RTL PR 6 plan, §4.1,
 * §4.2).
 *
 * The loaders, the renderer and `courseConfig` each resolve the course from their own
 * location, so a course in a temporary folder is put in their place for one test: its
 * `lo-config/` folder, its `course.json`, and the language map `bun run lang:map` would
 * generate for it. Everything after those three inputs is the real code.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectedLangMapText } from '../build/profile-isolation';
import { contextLabel, validationContext, type ValidationContext } from './profile-context';
import { block, courseJson, loJson, removeCourses, writeCourse } from './text-course.test-helpers';

const REPO_ROOT = path.resolve(import.meta.dirname, '../..');
const GENERIC = validationContext({});
const SPANISH = validationContext({ LC_PROFILE: 'ltr-es' });
const ARABIC = validationContext({ LC_PROFILE: 'rtl-ar' });

type Files = Record<string, unknown>;

/** A lesson of one section: its manifest, and one prose block unless `parts` says more. */
function lesson(folder: string, manifest: Files = {}, parts: Files = {}): Files {
  const own = block('00-text', 'prose', { text: ['Some text.'] });
  const files = { ...own, ...parts };
  return {
    [`lo-config/${folder}/lo.json`]: loJson(['00-text'], manifest),
    ...Object.fromEntries(
      Object.entries(files).map(([file, json]) => [
        file.replace('lo-config/lo-01-test/', `lo-config/${folder}/`),
        json,
      ]),
    ),
  };
}

/** Writes a course with its logo and favicon, the only files every course must have. */
function course(languageCode: string, lessons: Files, settings: Files = {}): string {
  return writeCourse({
    'course.json': { ...courseJson(languageCode), ...settings },
    'public/images/logo.svg': '<svg/>',
    'public/images/icon.svg': '<svg/>',
    'src/build/lang-baseline.json': JSON.parse(
      readFileSync(path.join(REPO_ROOT, 'src/build/lang-baseline.json'), 'utf8'),
    ),
    ...lessons,
  });
}

/** Loads the checks with `root` as the project they belong to. */
async function checksOver(root: string) {
  vi.resetModules();
  vi.doMock('../lo/lo-folders', () => ({
    LO_CONFIG_DIR: path.join(root, 'lo-config'),
    listLoSlugs: () =>
      readdirSync(path.join(root, 'lo-config'), { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort(),
  }));
  vi.doMock('../../course.json', () => ({
    default: JSON.parse(readFileSync(path.join(root, 'course.json'), 'utf8')),
  }));
  vi.doMock('../generated/lang-map.json', () => ({
    default: JSON.parse(expectedLangMapText(root)),
  }));
  return import('./profile-checks');
}

/** Every problem the context finds in the course, as `guard: problem`. */
async function problemsIn(root: string, context: ValidationContext): Promise<string[]> {
  const { assertOwnRoot, checksFor } = await checksOver(root);
  assertOwnRoot(root);
  return checksFor(context).flatMap((check) =>
    check.problems(root, context).map((problem) => `${check.guard}: ${problem}`),
  );
}

afterEach(() => {
  vi.doUnmock('../lo/lo-folders');
  vi.doUnmock('../../course.json');
  vi.doUnmock('../generated/lang-map.json');
  vi.resetModules();
  removeCourses();
});

const FRENCH = () =>
  course('fr', { ...lesson('lo-01-bonjour'), ...lesson('lo-02-au-cafe') }, { home: 'landing' });
const GERMAN = () => course('de', lesson('lo-01-hallo'), { home: 'lesson' });
const RUSSIAN = () => course('ru', lesson('lo-01-privet'));

describe('a course in another language', () => {
  it.each([
    ['French: two lessons, no lesson image, a landing page', FRENCH, 'fr'],
    ['German: one lesson, which is the front page', GERMAN, 'de'],
    ['Russian', RUSSIAN, 'ru'],
  ])('%s passes the generic context and fails an explicit one', async (_name, make, code) => {
    const root = make();
    expect(await problemsIn(root, GENERIC)).toEqual([]);
    expect(await problemsIn(root, SPANISH)).toEqual([
      `a: profile ltr-es: course.json languageCode is "${code}", expected "es"`,
    ]);
    expect(await problemsIn(root, ARABIC)).toContain(
      `a: profile rtl-ar: course.json languageCode is "${code}", expected "ar"`,
    );
  });

  it('may name assets on another server, which have no file here', async () => {
    const root = course('fr', lesson('lo-01-a', { image: 'https://example.org/card.webp' }), {
      logo: '//example.org/logo.svg',
    });
    expect(await problemsIn(root, GENERIC)).toEqual([]);
  });

  it("may keep hidden folders, such as an editor's, beside its parts", async () => {
    const root = course('fr', { ...lesson('lo-01-a'), 'lo-config/lo-01-a/.idea/x/y.json': {} });
    expect(await problemsIn(root, GENERIC)).toEqual([]);
  });

  it('names the context it ran in', () => {
    expect([GENERIC, SPANISH, ARABIC].map(contextLabel)).toEqual([
      'generic',
      'explicit ltr-es',
      'explicit rtl-ar',
    ]);
  });
});

describe('each check can fail', () => {
  it('a: invalid course settings stop the suite before any check', async () => {
    const root = course('fr', lesson('lo-01-a'), { home: 'nowhere' });
    await expect(checksOver(root)).rejects.toThrow('course.json is invalid');
  });

  it.each<[string, () => string, string]>([
    [
      'a and h: a lesson that does not load, named by file',
      () =>
        course(
          'fr',
          lesson(
            'lo-01-a',
            {},
            {
              'lo-config/lo-01-test/blocks/00-text/block.json': {
                type: 'prose',
                content: { text: ['x'] },
              },
            },
          ),
        ),
      'a: lo-config/lo-01-a/blocks/00-text/block.json is invalid:\n✖ A card block needs a title',
    ],
    [
      'b: a lesson folder with a bad name',
      () => course('fr', { ...lesson('lo-01-a'), ...lesson('second') }),
      'b: lo-config/second: ',
    ],
    [
      'b: a part nothing references',
      () => course('fr', lesson('lo-01-a', {}, block('01-spare', 'prose', { text: ['x'] }))),
      'b: lo-config/lo-01-a/blocks/01-spare/block.json: unreferenced',
    ],
    [
      'b: a folder of a kind no reader knows',
      () => course('fr', { ...lesson('lo-01-a'), 'lo-config/lo-01-a/block/01-x/block.json': {} }),
      'b: lo-config/lo-01-a/block/01-x: not in blocks, exercises, modals or hovers, so nothing reads it',
    ],
    [
      "d: a lesson's image",
      () => course('fr', lesson('lo-01-a', { image: 'images/gone.svg' })),
      'd: missing asset: lo-config/lo-01-a/lo.json → images/gone.svg',
    ],
    [
      'd: the logo',
      () => course('fr', lesson('lo-01-a'), { logo: 'images/gone.svg' }),
      'd: missing asset: src/config/course.config.ts → images/gone.svg',
    ],
    [
      "d: the progress meter's icon",
      () => course('fr', lesson('lo-01-a'), { progressIcon: 'icons/gone.svg' }),
      'd: missing asset: src/config/course.config.ts → icons/gone.svg',
    ],
    [
      'd: an asset under a key the collector does not know',
      () =>
        course(
          'fr',
          lesson(
            'lo-01-a',
            {},
            block('00-text', 'prose', { text: ['x'], poster: 'images/lo-01-a/still.webp' }),
          ),
        ),
      'd: asset not checked: lo-config/lo-01-a/blocks/00-text/block.json → images/lo-01-a/still.webp',
    ],
    [
      'e: a block type nothing renders',
      () => course('fr', lesson('lo-01-a', {}, block('00-text', 'prosy', { text: ['x'] }))),
      'e: lo-config/lo-01-a/blocks/00-text/block.json: unregistered block type "prosy"',
    ],
    [
      'i: a problem in the text',
      () =>
        course('fr', lesson('lo-01-a', {}, block('00-text', 'prose', { text: ['cafe\u0301'] }))),
      'i: lo-config/lo-01-a/blocks/00-text/block.json/content/text/0 → not-nfc: ',
    ],
  ])('%s', async (_name, make, expected) => {
    const problems = await problemsIn(make(), GENERIC);
    expect(problems.filter((problem) => problem.startsWith(expected))).toHaveLength(1);
  });

  it('a: a course with no lesson', async () => {
    const root = course('fr', { 'lo-config/README.json': {} });
    expect(await problemsIn(root, GENERIC)).toContain(
      'a: lo-config/ holds no lesson: a course needs at least one',
    );
  });

  it('refuses to check a root its readers do not belong to', async () => {
    const { assertOwnRoot } = await checksOver(FRENCH());
    expect(() => assertOwnRoot(REPO_ROOT)).toThrow(/profile checks read .*, not /);
  });
});

describe('guard h: rendered markup', () => {
  it('fails on a skipped heading level, put into the lesson pages only', async () => {
    const root = FRENCH();
    const context = validationContext({ LC_PROFILE_MARKUP_MUTATION: 'skipped-heading' });
    const problems = await problemsIn(root, context);
    expect(problems.map((problem) => problem.split(' at ')[0])).toEqual([
      'h: bonjour.html: skipped-heading-level',
      'h: au-cafe.html: skipped-heading-level',
    ]);
  });

  it('fails on a mutation it does not know', async () => {
    const context = validationContext({ LC_PROFILE_MARKUP_MUTATION: 'other' });
    expect(await problemsIn(FRENCH(), context)).toEqual([
      'h: the pages did not render: Unknown markup mutation "other"',
    ]);
  });
});

describe('the explicit Arabic context', () => {
  const span = 'Read <span lang="ar">كتاب</span>.';
  const arabic = (text: string, settings: Files = {}) =>
    course('ar', lesson('lo-01-a', {}, block('00-text', 'prose', { text: [text] })), settings);

  it('passes one block with an Arabic span', async () => {
    expect(await problemsIn(arabic(span), ARABIC)).toEqual([]);
  });

  it.each([
    ['Arabic letters with no span', 'Read كتاب.', {}],
    ['only title segments in Arabic', 'Read.', { courseTitle: [{ text: 'ك', lang: 'ar' }] }],
    ['a span in another right-to-left language', 'Read <span lang="fa">ب</span>.', {}],
  ])('is not satisfied by %s', async (_name, text, settings) => {
    expect(await problemsIn(arabic(text, settings), ARABIC)).toEqual([
      'i: profile rtl-ar: no explicit Arabic span resolved to rtl',
    ]);
  });

  it("is not satisfied by a popup's own lang", async () => {
    const root = course(
      'ar',
      lesson(
        'lo-01-a',
        { modals: ['note'] },
        {
          'lo-config/lo-01-test/blocks/00-text/block.json': {
            type: 'prose',
            presentation: 'plain',
            content: {
              text: ['Open <a class="modal-link" href="#content" data-modal-target="note">it</a>.'],
            },
          },
          'lo-config/lo-01-test/modals/note/modal.json': {
            title: 'N',
            lang: 'ar',
            content: ['كتاب'],
          },
        },
      ),
    );
    expect(await problemsIn(root, ARABIC)).toEqual([
      'i: profile rtl-ar: no explicit Arabic span resolved to rtl',
    ]);
  });

  it('requires exactly one block and no exercise', async () => {
    const two = course(
      'ar',
      lesson(
        'lo-01-a',
        { sections: [{ id: 'one', label: 'One', blocks: ['00-text', '01-b'] }] },
        {
          ...block('00-text', 'prose', { text: [span] }),
          ...block('01-b', 'prose', { text: ['x'] }),
        },
      ),
    );
    expect(await problemsIn(two, ARABIC)).toEqual([
      'e: profile rtl-ar: 2 authored block(s), expected 1',
    ]);
    expect(await problemsIn(two, GENERIC)).toEqual([]);
  });
});
