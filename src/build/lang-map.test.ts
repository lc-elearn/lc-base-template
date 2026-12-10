import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadCldr } from './cldr-data';
import {
  buildLangMap,
  LANG_BASELINE_PATH,
  LANG_MAP_PATH,
  regenerateLangMap,
  serialiseLangMap,
  writeIfChanged,
} from './lang-map';

const cldr = loadCldr();
const tags = (entries: Record<string, string[]>) =>
  new Map(Object.entries(entries).map(([t, f]) => [t, new Set(f)]));

describe('buildLangMap', () => {
  it('maps every tag, sorted, with the CLDR version', () => {
    const r = buildLangMap(cldr, tags({ 'pa-Arab': ['a.json'], en: ['x'], ar: ['b.json'] }));
    expect(r.errors).toEqual([]);
    expect(r.map).toEqual({
      cldr: '49.0.0',
      tags: [
        { tag: 'ar', script: 'Arab', dir: 'rtl' },
        { tag: 'en', script: 'Latn', dir: 'ltr' },
        { tag: 'pa-Arab', script: 'Arab', dir: 'rtl' },
      ],
    });
  });

  it('reports every bad tag with every file that uses it', () => {
    const r = buildLangMap(
      cldr,
      tags({ pa: ['lo-config/a.json', 'course.json'], ar_EG: ['b.json'], und: ['c.json'] }),
    );
    expect(r.errors).toHaveLength(3);
    expect(r.errors.join('\n')).toMatch(/course\.json, lo-config\/a\.json: .*explicit script/);
    expect(r.errors.join('\n')).toMatch(/b\.json: .*not a well-formed BCP 47/);
    expect(r.errors.join('\n')).toMatch(/c\.json: .*undetermined/);
  });

  it('asks for the canonical written form', () => {
    const r = buildLangMap(cldr, tags({ iw: ['c.json'], AR: ['d.json'], sh: ['e.json'] }));
    expect(r.errors.join('\n')).toMatch(/c\.json: write "he", not "iw"/);
    expect(r.errors.join('\n')).toMatch(/d\.json: write "ar", not "AR"/);
    expect(r.errors.join('\n')).toMatch(/e\.json: write "sr-Latn", not "sh"/);
  });
});

describe('serialise and write', () => {
  it('is byte-identical across runs, whatever the order collected', () => {
    const a = serialiseLangMap(buildLangMap(cldr, tags({ ar: ['x'], en: ['y'] })).map);
    const b = serialiseLangMap(buildLangMap(cldr, tags({ en: ['y'], ar: ['x'] })).map);
    expect(a).toBe(b);
    expect(a.endsWith('}\n')).toBe(true);
  });

  it('writes only when the bytes change', () => {
    const path = join(mkdtempSync(join(tmpdir(), 'lang-map-')), 'sub', 'lang-map.json');
    expect(writeIfChanged(path, '{}\n')).toBe(true);
    expect(writeIfChanged(path, '{}\n')).toBe(false);
    expect(writeIfChanged(path, '[]\n')).toBe(true);
    expect(readFileSync(path, 'utf8')).toBe('[]\n');
  });
});

describe('regenerateLangMap', () => {
  function project(course: string): string {
    const root = mkdtempSync(join(tmpdir(), 'lang-root-'));
    mkdirSync(join(root, 'src/build'), { recursive: true });
    writeFileSync(join(root, LANG_BASELINE_PATH), '["es"]');
    writeFileSync(join(root, 'course.json'), course);
    return root;
  }

  it('writes once, then reports no change', () => {
    const root = project(JSON.stringify({ languageCode: 'ar' }));
    expect(regenerateLangMap(root)).toEqual({ changed: true, errors: [] });
    expect(regenerateLangMap(root)).toEqual({ changed: false, errors: [] });
    const map = JSON.parse(readFileSync(join(root, LANG_MAP_PATH), 'utf8')) as {
      tags: { tag: string }[];
    };
    expect(map.tags.map((t) => t.tag)).toEqual(['ar', 'en', 'es']);
  });

  it('returns invalid JSON as an error naming the file, and keeps the last good map', () => {
    const root = project(JSON.stringify({ languageCode: 'ar' }));
    regenerateLangMap(root);
    const before = readFileSync(join(root, LANG_MAP_PATH), 'utf8');
    writeFileSync(join(root, 'course.json'), '{ "languageCode": ');
    const r = regenerateLangMap(root);
    expect(r.changed).toBe(false);
    expect(r.errors).toEqual([expect.stringMatching(/^course\.json: invalid JSON/)]);
    expect(readFileSync(join(root, LANG_MAP_PATH), 'utf8')).toBe(before);
  });

  it('returns a script of unknown direction as an error and keeps the last good map', () => {
    const root = project(JSON.stringify({ languageCode: 'ar' }));
    regenerateLangMap(root);
    const before = readFileSync(join(root, LANG_MAP_PATH), 'utf8');
    writeFileSync(join(root, 'course.json'), JSON.stringify({ languageCode: 'ar-Zyyy' }));
    expect(regenerateLangMap(root)).toEqual({
      changed: false,
      errors: [expect.stringMatching(/^course\.json: "ar-Zyyy": .*direction is unknown/)],
    });
    expect(readFileSync(join(root, LANG_MAP_PATH), 'utf8')).toBe(before);
  });

  it('returns a bad tag as an error and writes nothing', () => {
    const root = project(JSON.stringify({ languageCode: 'pa' }));
    expect(regenerateLangMap(root)).toEqual({
      changed: false,
      errors: [expect.stringMatching(/^course\.json: "pa": .*explicit script/)],
    });
  });
});
