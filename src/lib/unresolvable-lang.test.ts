import { describe, expect, it } from 'vitest';
import baseline from '../build/lang-baseline.json';
import { langInfo } from './lang-dir';
import { UNRESOLVABLE_LANG } from './unresolvable-lang';

describe('UNRESOLVABLE_LANG', () => {
  it('is a well-formed tag that the language map does not have', () => {
    expect(UNRESOLVABLE_LANG).toMatch(/^[a-z]{2,3}(?:-[A-Za-z0-9]+)*$/);
    expect(() => langInfo(UNRESOLVABLE_LANG)).toThrow('bun run lang:map');
  });

  it('is not in the baseline, so the map can never gain it', () => {
    expect(baseline).not.toContain(UNRESOLVABLE_LANG);
  });
});
