/**
 * text-language.test.ts — guard i's language rules by effective language (RTL PR 3,
 * Checkpoint 3; RTL spec §§4.2–4.4, 8.1; plan revision 4).
 *
 * Letters are spelt as escapes so each test shows which yeh or kaf it holds:
 * Arabic yeh U+064A and kaf U+0643; Persian yeh U+06CC and keheh U+06A9.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { UNRESOLVABLE_LANG } from '@/lib/unresolvable-lang';
import {
  block,
  courseJson,
  LO,
  loJson,
  removeCourses,
  writeCourse,
} from './text-course.test-helpers';
import { sweepCourse } from './text-sweep';

const AR_YEH = '\u064A';
const AR_KAF = '\u0643';
const FA_YEH = '\u06CC';
const FA_KAF = '\u06A9';
const TATWEEL = '\u0640';
const ACUTE = '\u0301';
const Q_STRESSED = `q${ACUTE}`;

afterEach(removeCourses);

/** `kind file#pointer` for every problem, short enough to read in a failure. */
function found(root: string): string[] {
  return sweepCourse(root).map((p) => `${p.kind} ${p.source.replace(`${LO}/`, '')}#${p.pointer}`);
}

/** A course in `language` with a prose block (index 00) and the files given. */
function courseWith(language: string, files: Readonly<Record<string, unknown>>): string {
  return writeCourse({
    'course.json': courseJson(language),
    [`${LO}/lo.json`]: loJson(['00-prose']),
    ...block('00-prose', 'prose', { text: ['p'] }),
    ...files,
  });
}

const flashcard = (target: string, native: string) => ({
  [`${LO}/exercises/01-f/exercise.json`]: {
    type: 'flashcards',
    content: { cards: [{ target, native }] },
  },
});

const prose = (...text: string[]) => block('00-prose', 'prose', { text });
const grammar = (...text: string[]) => block('00-prose', 'grammar', { text });

describe('Arabic and Persian letters, by effective language', () => {
  it('fails Persian yeh and keheh in an Arabic course-language field', () => {
    expect(found(courseWith('ar', flashcard(`${FA_YEH}${FA_KAF}`, 'n')))).toEqual([
      'wrong-letter exercises/01-f/exercise.json#/content/cards/0/target',
      'wrong-letter exercises/01-f/exercise.json#/content/cards/0/target',
    ]);
  });

  it('passes Arabic yeh and kaf there, and tatweel', () => {
    expect(found(courseWith('ar', flashcard(`${AR_YEH}${TATWEEL}${AR_KAF}`, 'n')))).toEqual([]);
  });

  it('fails Arabic yeh and kaf in a Persian course-language field', () => {
    expect(found(courseWith('fa', flashcard(`${AR_YEH}${AR_KAF}`, 'n')))).toHaveLength(2);
  });

  it('names the letter, its code point, the one to use and the language', () => {
    const [problem] = sweepCourse(courseWith('ar', flashcard(FA_YEH, 'n')));
    expect(problem?.detail).toContain('U+06CC');
    expect(problem?.detail).toContain('U+064A');
    expect(problem?.detail).toContain('ar');
  });

  it('leaves an English field alone: no course-language fallback', () => {
    expect(found(courseWith('ar', flashcard(AR_YEH, FA_YEH)))).toEqual([]);
  });

  it('keeps an untagged title segment English, as PR 2 renders it', () => {
    const root = courseWith('ar', {
      [`${LO}/lo.json`]: loJson(['00-prose'], { title: [{ text: FA_YEH }] }),
    });
    expect(found(root)).toEqual([]);
  });

  it('checks a tagged title segment in its own language', () => {
    const root = courseWith('ar', {
      [`${LO}/lo.json`]: loJson(['00-prose'], {
        title: [{ text: 'x ' }, { text: FA_YEH, lang: 'ar' }],
      }),
    });
    expect(found(root)).toEqual(['wrong-letter lo.json#/title/1/text']);
  });

  it('checks a fa span in an Arabic course as Persian, and an ar span in a Persian one as Arabic', () => {
    expect(found(courseWith('ar', grammar(`<span lang='fa'>${AR_YEH}</span>`)))).toHaveLength(1);
    expect(found(courseWith('ar', grammar(`<span lang='fa'>${FA_YEH}</span>`)))).toEqual([]);
    expect(found(courseWith('fa', grammar(`<span lang='ar'>${FA_YEH}</span>`)))).toHaveLength(1);
  });

  it('reads grammar text as course language and prose as English', () => {
    expect(found(courseWith('ar', grammar(FA_YEH)))).toEqual([
      'wrong-letter blocks/00-prose/block.json#/content/text/0',
    ]);
    expect(found(courseWith('ar', prose(FA_YEH)))).toEqual([]);
  });

  it('restores the parent language when a nested span closes', () => {
    const problems = sweepCourse(
      courseWith('ar', grammar(`<span lang='fa'>${FA_YEH}</span> ${FA_YEH}`)),
    );
    expect(problems.map((p) => p.kind)).toEqual(['wrong-letter']);
    expect(problems[0]?.detail).toContain('ar');
  });

  it('honours an explicit English span inside course-language text', () => {
    expect(found(courseWith('ar', grammar(`<span lang='en'>${FA_YEH}</span>`)))).toEqual([]);
  });

  it('fails letters written as character references', () => {
    expect(found(courseWith('ar', grammar('&#x6CC; &#1740; &#x6a9;')))).toHaveLength(3);
  });

  it('checks a spoken label in the language of the run it sits in', () => {
    const icon = (label: string) =>
      `<span data-audio='audio/a.mp3' data-audio-label='${label}'></span>`;
    expect(found(courseWith('ar', grammar(icon(FA_YEH))))).toHaveLength(1);
    expect(found(courseWith('ar', grammar(`<span lang='fa'>${icon(FA_YEH)}</span>`)))).toEqual([]);
  });

  it('reaches the profile through a region subtag', () => {
    expect(found(courseWith('es', prose(`<span lang='ar-EG'>${FA_YEH}</span>`)))).toHaveLength(1);
    expect(found(courseWith('es', prose(`<span lang='fa-AF'>${AR_YEH}</span>`)))).toHaveLength(1);
  });

  it('keeps generic rules independent of language: an English field still gets rules 1–3', () => {
    expect(found(courseWith('ar', flashcard('t', `e${ACUTE}`)))).toEqual([
      'not-nfc exercises/01-f/exercise.json#/content/cards/0/native',
    ]);
  });
});

describe('popups and hover cards', () => {
  const modal = (json: unknown) => ({ [`${LO}/modals/m/modal.json`]: json });
  const hover = (json: unknown) => ({ [`${LO}/hovers/h/hover.json`]: json });
  const withPopups = (lang: string, files: Readonly<Record<string, unknown>>) =>
    courseWith(lang, {
      [`${LO}/lo.json`]: loJson(['00-prose'], { modals: ['m'], hovers: ['h'] }),
      ...modal({ title: 'M', content: ['m'] }),
      ...hover({ content: ['h'] }),
      ...files,
    });
  const term = (text = 't') => `<span class='hover-term' data-hover-target='h'>${text}</span>`;

  it('reads a modal body and plain title in the modal’s own lang', () => {
    const root = withPopups('es', modal({ title: AR_YEH, lang: 'fa', content: [AR_YEH] }));
    expect(found(root)).toEqual([
      'wrong-letter modals/m/modal.json#/title',
      'wrong-letter modals/m/modal.json#/content/0',
    ]);
  });

  it('reads a modal with no lang as English, whatever page opens it', () => {
    expect(found(withPopups('ar', modal({ title: FA_YEH, content: [FA_YEH] })))).toEqual([]);
  });

  it('reads an untagged segment of a modal title as English, even in a lang modal', () => {
    const root = withPopups('es', modal({ title: [{ text: AR_YEH }], lang: 'fa', content: ['x'] }));
    expect(found(root)).toEqual([]);
  });

  it('reads a hover card with its own lang in that lang', () => {
    expect(found(withPopups('es', hover({ lang: 'ar', content: [FA_YEH] })))).toEqual([
      'wrong-letter hovers/h/hover.json#/content/0',
    ]);
  });

  it('checks a hover card with no lang once per usage context', () => {
    const root = withPopups('ar', {
      ...grammar(`${term()} <span lang='fa'>${term()}</span> ${term()}`),
      ...hover({ content: [`${AR_YEH} ${FA_YEH}`] }),
    });
    // Under ar (two usages, one context): the Persian yeh fails. Under fa: the Arabic one.
    expect(found(root)).toEqual([
      'wrong-letter hovers/h/hover.json#/content/0',
      'wrong-letter hovers/h/hover.json#/content/0',
    ]);
  });

  it('gives a hover card used from a modal the modal’s language', () => {
    const root = withPopups('es', {
      ...modal({ title: 'M', lang: 'ar', content: [term()] }),
      ...hover({ content: [FA_YEH] }),
    });
    expect(found(root)).toEqual(['wrong-letter hovers/h/hover.json#/content/0']);
  });

  it('leaves an unused hover card unresolved: no letter rule, explicit spans still checked', () => {
    expect(found(withPopups('ar', hover({ content: [FA_YEH] })))).toEqual([]);
    expect(
      found(withPopups('ar', hover({ content: [`<span lang='ar'>${FA_YEH}</span>`] }))),
    ).toEqual(['wrong-letter hovers/h/hover.json#/content/0']);
  });

  it('reports a hover term inside a hover card and does not follow it', () => {
    const root = withPopups('es', { ...prose(term()), ...hover({ content: [term()] }) });
    expect(found(root)).toEqual(['hover-in-hover hovers/h/hover.json#/content/0']);
  });

  it('terminates on a cycle of modal links', () => {
    const link = (target: string) => `<a class='modal-link' data-modal-target='${target}'>x</a>`;
    const root = courseWith('es', {
      [`${LO}/lo.json`]: loJson(['00-prose'], { modals: ['m', 'n'] }),
      ...modal({ title: 'M', content: [link('n')] }),
      [`${LO}/modals/n/modal.json`]: { title: 'N', content: [link('m')] },
      ...prose(link('m')),
    });
    expect(found(root)).toEqual([]);
  });
});

describe('a language tag the map lacks', () => {
  it('fails a title segment’s lang', () => {
    const root = courseWith('es', {
      [`${LO}/lo.json`]: loJson(['00-prose'], { title: [{ text: 'x', lang: UNRESOLVABLE_LANG }] }),
    });
    expect(found(root)).toEqual(['unknown-lang lo.json#/title/0/lang']);
  });

  it('fails a popup’s lang', () => {
    const root = courseWith('es', {
      [`${LO}/lo.json`]: loJson(['00-prose'], { modals: ['m'] }),
      [`${LO}/modals/m/modal.json`]: { title: 'M', lang: UNRESOLVABLE_LANG, content: ['x'] },
    });
    expect(found(root)).toEqual(['unknown-lang modals/m/modal.json#/lang']);
  });

  it('fails a span’s lang, through the parser', () => {
    expect(found(courseWith('es', prose(`<span lang='${UNRESOLVABLE_LANG}'>x</span>`)))).toEqual([
      'rich-text-invalid blocks/00-prose/block.json#/content/text/0',
    ]);
  });
});

describe('RU_LEGACY_RULE_4: the Russian stress-mark rule (decision R3, revision 3)', () => {
  const ru = (files: Readonly<Record<string, unknown>>) => courseWith('ru', files);
  const one = (pointer: string) => [`misplaced-mark ${pointer}`];

  it('clause 1: a course-language field', () => {
    expect(found(ru(flashcard(Q_STRESSED, 'n')))).toEqual(
      one('exercises/01-f/exercise.json#/content/cards/0/target'),
    );
  });

  it('clause 2: an implicitly English field (the 79 strings’ case)', () => {
    expect(found(ru(flashcard('t', Q_STRESSED)))).toEqual(
      one('exercises/01-f/exercise.json#/content/cards/0/native'),
    );
    expect(found(ru(prose(Q_STRESSED)))).toEqual(one('blocks/00-prose/block.json#/content/text/0'));
  });

  it('clause 2: a plain title and an untagged segment', () => {
    const root = ru({
      [`${LO}/lo.json`]: loJson(['00-prose'], {
        title: Q_STRESSED,
        description: [{ text: Q_STRESSED }],
      }),
    });
    expect(found(root)).toEqual([
      'misplaced-mark lo.json#/title',
      'misplaced-mark lo.json#/description/0/text',
    ]);
  });

  it('explicit English is authoritative: a segment or span tagged en is not checked', () => {
    const root = ru({
      [`${LO}/lo.json`]: loJson(['00-prose'], { title: [{ text: Q_STRESSED, lang: 'en' }] }),
      ...prose(`<span lang='en'>${Q_STRESSED}</span>`),
    });
    expect(found(root)).toEqual([]);
  });

  it('a ru span inside an en span is checked, and the text after it closes is English again', () => {
    expect(
      found(
        ru(prose(`<span lang='en'>a <span lang='ru'>${Q_STRESSED}</span> ${Q_STRESSED}</span>`)),
      ),
    ).toEqual(one('blocks/00-prose/block.json#/content/text/0'));
  });

  it('popups: no lang is implicit English (checked); lang en is not; lang ru is', () => {
    const popups = (lang?: string) =>
      ru({
        [`${LO}/lo.json`]: loJson(['00-prose'], { modals: ['m'] }),
        [`${LO}/modals/m/modal.json`]: {
          title: 'M',
          content: [Q_STRESSED],
          ...(lang ? { lang } : {}),
        },
      });
    expect(found(popups())).toEqual(one('modals/m/modal.json#/content/0'));
    expect(found(popups('en'))).toEqual([]);
    expect(found(popups('ru'))).toEqual(one('modals/m/modal.json#/content/0'));
  });

  it('hover cards: per usage; unused is clause 3', () => {
    const withHover = (blockText: string) =>
      ru({
        [`${LO}/lo.json`]: loJson(['00-prose'], { hovers: ['h'] }),
        [`${LO}/hovers/h/hover.json`]: { content: [Q_STRESSED] },
        ...prose(blockText),
      });
    const term = "<span class='hover-term' data-hover-target='h'>t</span>";
    expect(found(withHover(`<span lang='en'>${term}</span>`))).toEqual([]);
    expect(found(withHover(term))).toEqual(one('hovers/h/hover.json#/content/0'));
    expect(found(withHover('no term'))).toEqual(one('hovers/h/hover.json#/content/0'));
  });

  it('a spoken label inside an en span is not checked', () => {
    const icon = `<span data-audio='audio/a.mp3' data-audio-label='${Q_STRESSED}'></span>`;
    expect(found(ru(prose(`<span lang='en'>${icon}</span>`)))).toEqual([]);
  });

  it('clause 1 in a non-Russian course: a ru span, segment or popup is checked', () => {
    expect(found(courseWith('es', prose(`<span lang='ru'>${Q_STRESSED}</span>`)))).toEqual(
      one('blocks/00-prose/block.json#/content/text/0'),
    );
    const segment = courseWith('es', {
      [`${LO}/lo.json`]: loJson(['00-prose'], { title: [{ text: Q_STRESSED, lang: 'ru-RU' }] }),
    });
    expect(found(segment)).toEqual(['misplaced-mark lo.json#/title/0/text']);
  });

  it('no clause in a non-Russian course for implicit English or unresolved text', () => {
    expect(found(courseWith('es', prose(Q_STRESSED)))).toEqual([]);
  });

  it('keeps the protection a Russian course had on not-text values (departure, flagged)', () => {
    const root = ru({
      [`${LO}/lo.json`]: {
        ...loJson(['00-prose']),
        sections: [{ id: `o${Q_STRESSED}`, label: 'One', blocks: ['00-prose'] }],
      },
    });
    expect(found(root)).toEqual(['misplaced-mark lo.json#/sections/0/id']);
  });
});
