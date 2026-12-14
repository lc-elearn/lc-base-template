import { describe, expect, it } from 'vitest';
import { parseProfileRunArgs } from './profile-run-args';

describe('parseProfileRunArgs', () => {
  it('takes a registry profile id and defaults every flag off', () => {
    expect(parseProfileRunArgs(['ltr-es'])).toEqual({
      profile: 'ltr-es',
      reclaimStale: false,
      dependencyCopy: 'auto',
      e2e: false,
    });
  });

  it('reads --reclaim-stale, --full-copy and --e2e in any order', () => {
    expect(parseProfileRunArgs(['--e2e', 'rtl-ar', '--full-copy', '--reclaim-stale'])).toEqual({
      profile: 'rtl-ar',
      reclaimStale: true,
      dependencyCopy: 'full-copy',
      e2e: true,
    });
  });

  it('fails on a missing or unknown profile, a second profile, or an unknown flag', () => {
    expect(() => parseProfileRunArgs([])).toThrow(
      'Usage: bun run profile:run <ltr-es|rtl-ar> [--reclaim-stale] [--full-copy] [--e2e]',
    );
    expect(() => parseProfileRunArgs(['fr-fr'])).toThrow('Unknown profile "fr-fr"');
    expect(() => parseProfileRunArgs(['ltr-es', 'rtl-ar'])).toThrow('One profile only');
    expect(() => parseProfileRunArgs(['ltr-es', '--fast'])).toThrow('Unknown option --fast');
  });
});
