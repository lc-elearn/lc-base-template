import { describe, expect, it } from 'vitest';
import { landingHead, lessonHead } from './prerender-head';

const RLI = '⁧';
const PDI = '⁩';

describe('lessonHead', () => {
  it('keeps a plain-string title and description byte for byte', () => {
    expect(lessonHead({ title: 'Lesson one', description: 'About it' })).toEqual({
      title: 'Lesson one',
      description: 'About it',
    });
  });

  it('has no description when the lesson has none', () => {
    expect(lessonHead({ title: 'Lesson one' })).toEqual({
      title: 'Lesson one',
      description: undefined,
    });
  });

  it('isolates an Arabic segment, since every page is LTR', () => {
    const head = lessonHead({
      title: [{ text: 'Lesson ' }, { text: 'درس', lang: 'ar' }],
      description: [{ text: 'درس', lang: 'ar' }],
    });
    expect(head).toEqual({ title: `Lesson ${RLI}درس${PDI}`, description: `${RLI}درس${PDI}` });
  });
});

describe('landingHead', () => {
  it('takes the subheading as the description when there is one', () => {
    const head = landingHead({
      courseTitle: 'Course',
      landingCopy: { heading: [{ text: 'Bienvenido', lang: 'es' }], subheading: 'Start' },
    });
    expect(head).toEqual({ title: 'Course', description: 'Start' });
  });

  it('falls back to the heading, and Spanish in an LTR page gets no isolate', () => {
    const head = landingHead({
      courseTitle: 'Course',
      landingCopy: { heading: [{ text: 'Bienvenido', lang: 'es' }] },
    });
    expect(head).toEqual({ title: 'Course', description: 'Bienvenido' });
  });
});
