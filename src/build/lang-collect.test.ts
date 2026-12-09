import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BASELINE_SOURCE, collectLangTags, INTERFACE_SOURCE } from './lang-collect';

function tree(files: Record<string, unknown>): string {
  const root = mkdtempSync(join(tmpdir(), 'lang-collect-'));
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof body === 'string' ? body : JSON.stringify(body));
  }
  return root;
}

describe('collectLangTags', () => {
  const root = tree({
    'course.json': {
      languageCode: 'ar',
      title: [{ text: 'Arabic ' }, { text: 'العربية', lang: 'ar' }],
    },
    'lo-config/lo-01-x/lo.json': {
      title: [{ text: 'x', lang: 'fa' }],
      sections: [{ promptLang: 'en', answerLang: 'ur' }],
    },
    'lo-config/lo-01-x/blocks/01-text/block.json': {
      content: ['A <span lang="he">שלום</span> and <span lang=\'pa-Arab\'>x</span>'],
    },
    'lo-config/lo-01-x/modals/m/modal.json': { content: ['x'], lang: 'ar-EG' },
    'lo-config/lo-01-x/hovers/h/hover.json': { content: ['x'], lang: 'pa-Guru' },
    'lo-config/lo-01-x/audio/notes.txt': 'lang="xx" is not JSON and is not read',
    'profiles/rtl/course.json': { languageCode: 'he' },
  });
  const found = collectLangTags({ root, baseline: ['ar-Latn'] });

  it('finds languageCode, en, lang and *Lang keys, rich-text attributes and the baseline', () => {
    expect([...found.keys()].sort()).toEqual(
      ['ar', 'ar-EG', 'ar-Latn', 'en', 'fa', 'he', 'pa-Arab', 'pa-Guru', 'ur'].sort(),
    );
  });

  it('remembers which files use each tag', () => {
    expect([...found.get('he')!]).toEqual(['lo-config/lo-01-x/blocks/01-text/block.json']);
    expect([...found.get('ar')!]).toEqual(['course.json']);
    expect(found.get('en')!.has(INTERFACE_SOURCE)).toBe(true);
    expect(found.get('ar-Latn')!.has(BASELINE_SOURCE)).toBe(true);
  });

  it('scans extra folders when asked', () => {
    const withProfile = collectLangTags({ root, baseline: [], extraDirs: ['profiles/rtl'] });
    expect([...withProfile.get('he')!]).toContain('profiles/rtl/course.json');
  });

  it('never runs a schema: a shape Zod would reject is still read', () => {
    const odd = tree({ 'course.json': { languageCode: 'ar', unknownField: { lang: 'fa' } } });
    expect(collectLangTags({ root: odd, baseline: [] }).has('fa')).toBe(true);
  });

  it('works with no course.json and no lo-config', () => {
    const empty = tree({});
    expect([...collectLangTags({ root: empty, baseline: [] }).keys()]).toEqual(['en']);
  });

  it('names the file when JSON does not parse', () => {
    const bad = tree({ 'lo-config/lo-01-x/lo.json': '{ not json' });
    expect(() => collectLangTags({ root: bad, baseline: [] })).toThrow(
      /^lo-config\/lo-01-x\/lo\.json: invalid JSON/,
    );
  });
});
