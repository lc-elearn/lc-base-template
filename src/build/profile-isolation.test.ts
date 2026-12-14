import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { CourseConfigSchema } from '../config/course.config';
import { LoManifestSchema } from '../config/lo-schema';
import {
  SHARED_SOURCE_ENTRIES,
  expectedLangMapText,
  findNeedles,
  langMapTags,
  leakageFindings,
  rootStateManifest,
  sharedSourceManifest,
  writeSyntheticProfile,
} from './profile-isolation';
import { DEBUG_ENTRY_FILES } from './page-names';

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function temp(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  made.push(dir);
  return dir;
}

function write(root: string, files: Record<string, string>): void {
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), body);
  }
}

describe('writeSyntheticProfile', () => {
  // Baseline tags: this test checks the shape. The isolation command's synthetic
  // profiles use tags outside the baseline (scripts/profile-isolation.ts).
  const spec = { marker: 'ZQXSYNTHA', languageCode: 'el', spanLang: 'ru', lesson: 'alpha' };

  it('writes a valid course: course.json, the example lesson and a lesson of its own', () => {
    const dir = temp('synthetic-');
    const files = writeSyntheticProfile(dir, spec);
    expect(files).toEqual([
      'course.json',
      'lo-config/lo-00-example/blocks/00-intro/block.json',
      'lo-config/lo-00-example/lo.json',
      'lo-config/lo-01-alpha/blocks/00-intro/block.json',
      'lo-config/lo-01-alpha/lo.json',
      'public/images/lo-01-alpha/zqxsyntha-card.svg',
    ]);
    const course = CourseConfigSchema.parse(
      JSON.parse(readFileSync(join(dir, 'course.json'), 'utf8')),
    );
    expect(course.languageCode).toBe('el');
    for (const lesson of ['lo-00-example', 'lo-01-alpha']) {
      const manifest = JSON.parse(readFileSync(join(dir, 'lo-config', lesson, 'lo.json'), 'utf8'));
      expect(() => LoManifestSchema.parse(manifest)).not.toThrow();
    }
  });

  it('puts its marker in titles, text and its media, and its span language in the text', () => {
    const dir = temp('synthetic-');
    writeSyntheticProfile(dir, spec);
    const block = readFileSync(
      join(dir, 'lo-config/lo-01-alpha/blocks/00-intro/block.json'),
      'utf8',
    );
    expect(block).toContain('ZQXSYNTHA');
    expect(block).toContain('<span lang=\\"ru\\">');
    expect(
      readFileSync(join(dir, 'public/images/lo-01-alpha/zqxsyntha-card.svg'), 'utf8'),
    ).toContain('ZQXSYNTHA');
  });
});

describe('findNeedles', () => {
  it('finds each needle in file contents or file paths', () => {
    const dir = temp('needles-');
    write(dir, { 'a.html': 'hello ZQX', 'images/zqx-card.svg': '<svg/>', 'b.css': 'nothing' });
    expect(findNeedles(dir, ['ZQX', 'zqx-card', 'absent'])).toEqual(
      new Map([
        ['ZQX', ['a.html']],
        ['zqx-card', ['images/zqx-card.svg']],
        ['absent', []],
      ]),
    );
  });
});

describe('leakageFindings', () => {
  const own = { marker: 'ZQXOWN', languageCode: 'el', spanLang: 'ru', lesson: 'own' };
  const other = { marker: 'ZQXOTHER', languageCode: 'es', spanLang: 'en', lesson: 'other' };

  it('reports nothing for a clean build holding its own traces', () => {
    const dist = temp('leak-');
    write(dist, { 'index.html': 'ZQXOWN', 'images/lo-01-own/zqxown-card.svg': '<svg/>' });
    expect(leakageFindings(dist, ['el', 'ru'], own, other)).toEqual({
      foreign: {},
      foreignTags: [],
      ownMissing: [],
      ownTagsMissing: [],
      rootLessonMediaInDist: [],
    });
  });

  it("finds the other profile's traces, its own missing ones, and root lesson media", () => {
    const dist = temp('leak-');
    write(dist, {
      'index.html': 'ZQXOTHER <p lang="es">',
      'images/lo-00-example/hero.svg': '<svg/>',
    });
    expect(leakageFindings(dist, ['es'], own, other)).toEqual({
      foreign: { ZQXOTHER: ['index.html'], 'lang="es"': ['index.html'] },
      foreignTags: ['es'],
      ownMissing: ['ZQXOWN', 'zqxown-card.svg'],
      ownTagsMissing: ['el', 'ru'],
      rootLessonMediaInDist: ['images/lo-00-example/hero.svg'],
    });
  });
});

describe('langMapTags', () => {
  it('lists the tags of a generated language map', () => {
    const dir = temp('langmap-');
    write(dir, {
      'map.json': JSON.stringify({ cldr: '49', tags: [{ tag: 'es', script: 'Latn', dir: 'ltr' }] }),
    });
    expect(langMapTags(join(dir, 'map.json'))).toEqual(['es']);
  });
});

describe('expectedLangMapText', () => {
  it('is the map the generator would write for a root, without writing it', () => {
    const dir = temp('langmap-root-');
    write(dir, {
      'src/build/lang-baseline.json': '["en"]',
      'course.json': JSON.stringify({ languageCode: 'el' }),
    });
    const text = expectedLangMapText(dir);
    expect(JSON.parse(text).tags.map((entry: { tag: string }) => entry.tag)).toEqual(['el', 'en']);
  });

  it('throws, naming the file, when the content cannot be read', () => {
    const dir = temp('langmap-bad-');
    write(dir, {
      'src/build/lang-baseline.json': '["en"]',
      'course.json': '{ not json',
    });
    expect(() => expectedLangMapText(dir)).toThrow('course.json');
  });
});

describe('sharedSourceManifest', () => {
  it('covers src/ without src/generated/, e2e/, scripts/, the configs and the seven HTML entries', () => {
    expect(SHARED_SOURCE_ENTRIES).toEqual(
      expect.arrayContaining([
        'src',
        'e2e',
        'scripts',
        'package.json',
        'vite.config.ts',
        'index.html',
        ...Object.values(DEBUG_ENTRY_FILES),
      ]),
    );
    const dir = temp('shared-');
    write(dir, {
      'src/main.tsx': 'x',
      'src/generated/lang-map.json': '{}',
      'index.html': '<html>',
      'course.json': '{}',
    });
    expect([...sharedSourceManifest(dir).keys()]).toEqual(['index.html', 'src/', 'src/main.tsx']);
  });
});

describe('rootStateManifest', () => {
  it('covers course content, dist/, src/generated/ and every dot entry of node_modules', () => {
    const dir = temp('root-state-');
    write(dir, {
      'course.json': '{}',
      'lo-config/lo-00-example/lo.json': '{}',
      'public/logo.svg': '<svg/>',
      'dist/index.html': '<html>',
      'src/generated/lang-map.json': '{}',
      'src/main.tsx': 'not covered',
      'node_modules/.vite/x': '1',
      'node_modules/.future-cache/y': '2',
      'node_modules/react/index.js': 'not covered',
    });
    expect([...rootStateManifest(dir).keys()]).toEqual([
      'course.json',
      'dist/',
      'dist/index.html',
      'lo-config/',
      'lo-config/lo-00-example/',
      'lo-config/lo-00-example/lo.json',
      'node_modules/.future-cache/',
      'node_modules/.future-cache/y',
      'node_modules/.vite/',
      'node_modules/.vite/x',
      'public/',
      'public/logo.svg',
      'src/generated/',
      'src/generated/lang-map.json',
    ]);
  });
});
