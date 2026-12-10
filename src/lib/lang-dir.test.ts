import { describe, expect, it } from 'vitest';
import { loadCldr } from '../build/cldr-data';
import { collectLangTags } from '../build/lang-collect';
import baseline from '../build/lang-baseline.json';
import generated from '../generated/lang-map.json';
import { createLangLookup, langInfo } from './lang-dir';

describe('createLangLookup', () => {
  const lookup = createLangLookup({
    cldr: '49.0.0',
    tags: [{ tag: 'ar', script: 'Arab', dir: 'rtl' }],
  });
  it('returns the entry', () => {
    expect(lookup('ar')).toEqual({ tag: 'ar', script: 'Arab', dir: 'rtl' });
  });
  it('throws on a tag missing from the map, never guessing LTR', () => {
    expect(() => lookup('fa')).toThrow(/"fa" is not in the language map.*lang:map/);
  });
});

describe('the generated map is current', () => {
  it('has every tag in course.json, lo-config and the src baseline', () => {
    const used = collectLangTags({ root: process.cwd(), baseline });
    const missing = [...used.keys()].filter((tag) => {
      try {
        langInfo(tag);
        return false;
      } catch {
        return true;
      }
    });
    expect(missing).toEqual([]);
  });
  it('was generated from the pinned CLDR', () => {
    expect(generated.cldr).toBe(loadCldr().version);
    expect(langInfo('en')).toEqual({ tag: 'en', script: 'Latn', dir: 'ltr' });
  });
});
