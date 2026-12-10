import { describe, expect, it } from 'vitest';
import { UNRESOLVABLE_LANG } from '../lib/unresolvable-lang';
import { TitleSchema } from './title-schema';

describe('TitleSchema', () => {
  it('accepts a plain string, unchanged', () => {
    expect(TitleSchema.parse('Introduction')).toBe('Introduction');
  });

  it('accepts ordered segments, with and without lang', () => {
    const value = [{ text: 'Introduction ' }, { text: 'مقدمة', lang: 'ar' }];
    expect(TitleSchema.parse(value)).toEqual(value);
  });

  it.each([
    ['an empty string', ''],
    ['an empty segment list', []],
    ['a segment with empty text', [{ text: '' }]],
    ['a segment with an unknown key', [{ text: 'a', dir: 'rtl' }]],
    ['a segment with an empty lang', [{ text: 'a', lang: '' }]],
  ])('rejects %s', (_name, value) => {
    expect(TitleSchema.safeParse(value).success).toBe(false);
  });

  it('rejects a lang the language map lacks, and says how to fix it', () => {
    const result = TitleSchema.safeParse([{ text: 'x', lang: UNRESOLVABLE_LANG }]);
    expect(result.success).toBe(false);
    expect(JSON.stringify(result.error?.issues)).toContain('bun run lang:map');
  });
});
