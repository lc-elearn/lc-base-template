import { describe, expect, it } from 'vitest';
import { courseContentFiles, filesUnder, planStageCopy, sharedFiles } from './profile-copy-plan';

const CHECKOUT = [
  '.gitignore',
  'course.json',
  'index.html',
  'lo-config/lo-00-example/lo.json',
  'lo-config/lo-00-example/blocks/00-intro/block.json',
  'lo-config/lo-01-greetings/lo.json',
  'package.json',
  'profiles/rtl-ar/course.json',
  'profiles/rtl-ar/lo-config/lo-00-example/lo.json',
  'public/audio/lo-00-example/placeholder.m4a',
  'public/audio/showcase-demo/one.m4a',
  'public/images/lo-00-example/hero.svg',
  'public/images/lo-01-greetings/card.svg',
  'public/images/lo-placeholder.svg',
  'public/images/lo-00-example-extra/kept.svg',
  'public/logo.svg',
  'src/main.tsx',
  'text-integrity-examples.json',
];

describe('courseContentFiles', () => {
  it("is course.json, lo-config/, the examples register and each lesson's media folders", () => {
    expect(courseContentFiles(CHECKOUT)).toEqual([
      'course.json',
      'lo-config/lo-00-example/blocks/00-intro/block.json',
      'lo-config/lo-00-example/lo.json',
      'lo-config/lo-01-greetings/lo.json',
      'public/audio/lo-00-example/placeholder.m4a',
      'public/images/lo-00-example/hero.svg',
      'public/images/lo-01-greetings/card.svg',
      'text-integrity-examples.json',
    ]);
  });

  it('takes media by folder only: a file named like a lesson stays shared', () => {
    const content = courseContentFiles(CHECKOUT);
    expect(content).not.toContain('public/images/lo-placeholder.svg');
    expect(content).not.toContain('public/images/lo-00-example-extra/kept.svg');
  });
});

describe('sharedFiles', () => {
  it('is every file but the course content and profiles/', () => {
    expect(sharedFiles(CHECKOUT)).toEqual([
      '.gitignore',
      'index.html',
      'package.json',
      'public/audio/showcase-demo/one.m4a',
      'public/images/lo-00-example-extra/kept.svg',
      'public/images/lo-placeholder.svg',
      'public/logo.svg',
      'src/main.tsx',
    ]);
  });
});

describe('filesUnder', () => {
  it("lists a profile folder's files relative to it", () => {
    expect(filesUnder(CHECKOUT, 'profiles/rtl-ar')).toEqual([
      'course.json',
      'lo-config/lo-00-example/lo.json',
    ]);
  });
});

describe('planStageCopy', () => {
  it("for the root profile, overlays the root's own course content", () => {
    const plan = planStageCopy({
      checkoutFiles: CHECKOUT,
      overlayFiles: courseContentFiles(CHECKOUT),
    });
    expect(plan.shared).toEqual(sharedFiles(CHECKOUT));
    expect(plan.overlay).toEqual(courseContentFiles(CHECKOUT));
  });

  it("for another profile, overlays that profile's files and none of the root's lessons", () => {
    const plan = planStageCopy({
      checkoutFiles: CHECKOUT,
      overlayFiles: filesUnder(CHECKOUT, 'profiles/rtl-ar'),
    });
    expect(plan.overlay).toEqual(['course.json', 'lo-config/lo-00-example/lo.json']);
    expect([...plan.shared, ...plan.overlay]).not.toContain('public/images/lo-00-example/hero.svg');
    expect(plan.shared.some((file) => file.startsWith('profiles/'))).toBe(false);
  });

  it('fails when an overlay file would replace a shared file, naming both paths', () => {
    expect(() =>
      planStageCopy({
        checkoutFiles: CHECKOUT,
        overlayFiles: ['course.json', 'public/images/lo-placeholder.svg', 'index.html'],
        overlayLabel: 'profiles/rtl-ar',
      }),
    ).toThrow(
      'Profile overlay would replace shared files:\n' +
        '  profiles/rtl-ar/index.html would replace index.html\n' +
        '  profiles/rtl-ar/public/images/lo-placeholder.svg would replace public/images/lo-placeholder.svg',
    );
  });

  it('fails when the profile has no course.json', () => {
    expect(() =>
      planStageCopy({ checkoutFiles: CHECKOUT, overlayFiles: ['lo-config/lo-00-example/lo.json'] }),
    ).toThrow('Profile overlay has no course.json');
  });

  it('refuses a path that is absolute, climbs out, or is not POSIX', () => {
    for (const bad of ['/etc/passwd', '../x', 'a/../../x', 'a\\b', '', 'a//b']) {
      expect(() => planStageCopy({ checkoutFiles: [bad], overlayFiles: ['course.json'] })).toThrow(
        `Not a safe relative path: "${bad}"`,
      );
      expect(() =>
        planStageCopy({ checkoutFiles: [], overlayFiles: ['course.json', bad] }),
      ).toThrow(`Not a safe relative path: "${bad}"`);
    }
  });

  it('refuses a file listed twice', () => {
    expect(() =>
      planStageCopy({ checkoutFiles: ['a', 'a'], overlayFiles: ['course.json'] }),
    ).toThrow('Listed twice: "a"');
  });
});
