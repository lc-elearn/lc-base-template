import { describe, expect, it } from 'vitest';
import {
  CHECKOUT_ID_LENGTH,
  checkoutId,
  isInside,
  profileBuildBase,
  runDirName,
  variantId,
} from './profile-stage-paths';

describe('checkoutId', () => {
  it('is a short SHA-256 of the real path: stable, hex, distinct per checkout', () => {
    const id = checkoutId('/Users/someone/Sites/course');
    expect(id).toMatch(new RegExp(`^[0-9a-f]{${CHECKOUT_ID_LENGTH}}$`));
    expect(checkoutId('/Users/someone/Sites/course')).toBe(id);
    expect(checkoutId('/Users/someone/Sites/course-2')).not.toBe(id);
  });

  it('refuses a relative path: only a real path names a checkout', () => {
    expect(() => checkoutId('Sites/course')).toThrow('absolute');
  });
});

describe('profileBuildBase', () => {
  it('is PROFILE_BUILD_DIR when set', () => {
    expect(profileBuildBase({ PROFILE_BUILD_DIR: '/ci/runner-temp' }, '/tmp')).toBe(
      '/ci/runner-temp',
    );
  });

  it('is $TMPDIR/lc-profile-build otherwise, then the system temp folder', () => {
    expect(profileBuildBase({ TMPDIR: '/var/t/' }, '/tmp')).toBe('/var/t/lc-profile-build');
    expect(profileBuildBase({}, '/tmp')).toBe('/tmp/lc-profile-build');
    expect(profileBuildBase({ PROFILE_BUILD_DIR: '', TMPDIR: '' }, '/tmp')).toBe(
      '/tmp/lc-profile-build',
    );
  });

  it('refuses a relative base, which would land inside whatever folder it ran from', () => {
    expect(() => profileBuildBase({ PROFILE_BUILD_DIR: 'stages' }, '/tmp')).toThrow(
      'PROFILE_BUILD_DIR must be an absolute path, not "stages"',
    );
  });
});

describe('variantId', () => {
  it('names profile, base, serve path and effective debug mode', () => {
    expect(variantId('ltr-es', {})).toMatch(/^ltr-es__base-dot__serve-root__prod__[0-9a-f]{8}$/);
    expect(variantId('ltr-es', { DEBUG: '1', SERVE_PATH: '/any/folder/' })).toMatch(
      /^ltr-es__base-dot__serve-any-folder__debug__[0-9a-f]{8}$/,
    );
    expect(variantId('rtl-ar', { BASE_URL: '/course/' })).toMatch(
      /^rtl-ar__base-course__serve-course__prod__[0-9a-f]{8}$/,
    );
  });

  it('reads debug through isDebugRequested: SHOWCASE counts, DEBUG=0 does not', () => {
    expect(variantId('ltr-es', { SHOWCASE: 'true' })).toBe(variantId('ltr-es', { DEBUG: '1' }));
    expect(variantId('ltr-es', { DEBUG: '0' })).toBe(variantId('ltr-es', {}));
  });

  it('gives different ids to inputs whose readable parts collide', () => {
    expect(variantId('ltr-es', { BASE_URL: '/a-b/' })).not.toBe(
      variantId('ltr-es', { BASE_URL: '/a/b/' }),
    );
  });

  it('refuses a profile id that could leave the namespace (review finding 7)', () => {
    for (const bad of ['../x', 'a/b', '', 'A', 'x.y', 'x__y']) {
      expect(() => variantId(bad, {})).toThrow(`Invalid profile id "${bad}"`);
    }
    expect(variantId('synthetic-alpha', {})).toMatch(/^synthetic-alpha__/);
  });

  it('ignores a serve path a fixed base overrides, as the browser config does', () => {
    expect(variantId('ltr-es', { BASE_URL: '/course/', SERVE_PATH: '/x/' })).toBe(
      variantId('ltr-es', { BASE_URL: '/course/' }),
    );
  });
});

describe('runDirName', () => {
  it('is run-<UTC timestamp>-<pid>, sortable by time', () => {
    expect(runDirName(new Date(Date.UTC(2026, 11, 14, 20, 30, 11, 123)), 4242)).toBe(
      'run-20261214T203011123Z-4242',
    );
  });
});

describe('isInside', () => {
  it('is true for the folder itself and anything below it', () => {
    expect(isInside('/a/b', '/a/b')).toBe(true);
    expect(isInside('/a/b/c/d', '/a/b')).toBe(true);
  });

  it('is false for a sibling sharing a prefix, a parent, or a path that climbs out', () => {
    expect(isInside('/a/bc', '/a/b')).toBe(false);
    expect(isInside('/a', '/a/b')).toBe(false);
    expect(isInside('/a/b/../c', '/a/b')).toBe(false);
  });
});
