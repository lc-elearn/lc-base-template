import { describe, expect, it } from 'vitest';
import { PROFILE_IDS, PROFILES, PROFILES_DIR, profileById } from './profiles';

describe('the profile registry', () => {
  it('maps ltr-es to the checkout root and Spanish, left to right', () => {
    expect(profileById('ltr-es')).toEqual({
      id: 'ltr-es',
      dir: '',
      languageCode: 'es',
      direction: 'ltr',
    });
  });

  it('maps rtl-ar to profiles/rtl-ar and Arabic, right to left', () => {
    expect(profileById('rtl-ar')).toEqual({
      id: 'rtl-ar',
      dir: 'profiles/rtl-ar',
      languageCode: 'ar',
      direction: 'rtl',
    });
  });

  it('lists exactly the two profiles, in that order', () => {
    expect(PROFILE_IDS).toEqual(['ltr-es', 'rtl-ar']);
    expect(PROFILES.map((profile) => profile.id)).toEqual(PROFILE_IDS);
  });

  it('fails on an unknown id, naming it and the known ones', () => {
    expect(() => profileById('rtl-fa')).toThrow(
      'Unknown profile "rtl-fa". Known profiles: ltr-es, rtl-ar.',
    );
    expect(() => profileById('')).toThrow('Unknown profile ""');
  });

  it('keeps every id safe as a folder and file name', () => {
    PROFILES.forEach((profile) => expect(profile.id).toMatch(/^[a-z]+-[a-z]+$/));
  });

  it('puts every profile but the root under profiles/, as a relative POSIX path', () => {
    PROFILES.filter((profile) => profile.dir !== '').forEach((profile) => {
      expect(profile.dir.startsWith(`${PROFILES_DIR}/`)).toBe(true);
      expect(profile.dir).not.toMatch(/\\|\/\/|\.\.|\/$/);
    });
    expect(PROFILES.filter((profile) => profile.dir === '')).toHaveLength(1);
  });
});
