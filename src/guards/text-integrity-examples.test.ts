/**
 * text-integrity-examples.test.ts — intentional teaching examples (RTL PR 3, plan
 * revision 4, Checkpoint 4, "Intentional teaching examples: matching semantics").
 *
 * A teaching example shows a wrong letter on purpose: the Arabic kaf in a Persian word,
 * say, to show learners what not to type. It is marked in the text
 * (`<span lang='fa' data-example='incorrect'>`) and listed, with a reason, in the
 * course's `text-integrity-examples.json`. Only then is that span's wrong-letter problem
 * exempt, and nothing else. Letters are escapes: Arabic kaf U+0643 and yeh U+064A are
 * wrong in Persian; Persian keheh U+06A9 and yeh U+06CC are wrong in Arabic.
 * Temporary folders only, never the repo root.
 */
import { writeFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import {
  block,
  courseJson,
  LO,
  loJson,
  removeCourses,
  writeCourse,
} from './text-course.test-helpers';
import { sweepCourse } from './text-sweep';

const AR_KAF = 'ك';
const AR_YEH = 'ي';
const FA_KAF = 'ک';
const FA_YEH = 'ی';
const ACUTE = '́';
const RLO = '‮';
/** "Book" with the Arabic kaf: wrong in Persian, the classic teaching example. */
const WRONG_FA = `${AR_KAF}تاب`;

const REGISTER = 'text-integrity-examples.json';
const PROSE = `${LO}/blocks/00-prose/block.json`;
const marked = (text: string, lang = 'fa') =>
  `<span lang='${lang}' data-example='incorrect'>${text}</span>`;

afterEach(removeCourses);

interface Entry {
  file?: string;
  field?: string;
  lang?: string;
  text?: string;
  occurrence?: number;
  rule?: string;
  reason?: string;
  [key: string]: unknown;
}

const entry = (over: Entry = {}): Entry => ({
  file: PROSE,
  field: '/content/text/0',
  lang: 'fa',
  text: WRONG_FA,
  rule: 'wrong-letter',
  reason: 'Shows the Arabic kaf learners must not type in Persian.',
  ...over,
});

/** An Arabic course whose prose block holds `text`, with an optional register. */
function course(
  text: readonly string[],
  register?: unknown,
  extra: Readonly<Record<string, unknown>> = {},
  language = 'ar',
): string {
  return writeCourse({
    'course.json': courseJson(language),
    [`${LO}/lo.json`]: loJson(['00-prose']),
    ...block('00-prose', 'prose', { text }),
    ...(register === undefined ? {} : { [REGISTER]: register }),
    ...extra,
  });
}

const found = (root: string): string[] =>
  sweepCourse(root).map((p) => `${p.kind} ${p.source.replace(`${LO}/`, '')}#${p.pointer}`);

describe('a listed teaching example', () => {
  it('fails while marked but unlisted, and passes once listed', () => {
    expect(found(course([marked(WRONG_FA)]))).toEqual([
      'wrong-letter blocks/00-prose/block.json#/content/text/0',
      'unlisted-example blocks/00-prose/block.json#/content/text/0',
    ]);
    expect(found(course([marked(WRONG_FA)], { examples: [entry()] }))).toEqual([]);
  });

  it('matches a span of several runs and nested formatting by its whole decoded text', () => {
    const text = `${AR_KAF}<strong>ت</strong> <em>${AR_YEH}</em>`;
    const listed = entry({ text: `${AR_KAF}ت ${AR_YEH}` });
    expect(found(course([marked(text)], { examples: [listed] }))).toEqual([]);
  });

  it('keeps a link or hover term inside the span, and decodes references', () => {
    const term = `<span class='hover-term' data-hover-target='h'>&#x643;</span>`;
    const root = course(
      [marked(`${term}ت`)],
      { examples: [entry({ text: `${AR_KAF}ت` })] },
      {
        [`${LO}/lo.json`]: loJson(['00-prose'], { hovers: ['h'] }),
        [`${LO}/hovers/h/hover.json`]: { content: ['x'] },
      },
    );
    expect(found(root)).toEqual([]);
  });

  it('does not exempt a hover card opened from inside the span', () => {
    const term = `<span class='hover-term' data-hover-target='h'>t</span>`;
    const root = course(
      [marked(`${WRONG_FA}${term}`)],
      { examples: [entry({ text: `${WRONG_FA}t` })] },
      {
        [`${LO}/lo.json`]: loJson(['00-prose'], { hovers: ['h'] }),
        [`${LO}/hovers/h/hover.json`]: { content: [WRONG_FA] },
      },
    );
    expect(found(root)).toEqual(['wrong-letter hovers/h/hover.json#/content/0']);
  });

  it('still checks a nested language span inside the marked span', () => {
    const text = `${WRONG_FA} <span lang='ar'>${FA_YEH}</span>`;
    const root = course([marked(text)], { examples: [entry({ text: `${WRONG_FA} ${FA_YEH}` })] });
    expect(found(root)).toEqual(['wrong-letter blocks/00-prose/block.json#/content/text/0']);
  });

  it('exempts only wrong letters in the span’s own language: never rules 1–3, bidi or rule 4', () => {
    const nfc = `${WRONG_FA} cafe${ACUTE}`;
    const stray = `${WRONG_FA} ${ACUTE}`;
    const mixed = `${WRONG_FA} Дeл`;
    const bidi = `${WRONG_FA}${RLO}`;
    const root = course([marked(nfc), marked(stray), marked(mixed), marked(bidi)], {
      examples: [
        entry({ text: nfc }),
        entry({ field: '/content/text/1', text: stray }),
        entry({ field: '/content/text/2', text: mixed }),
        entry({ field: '/content/text/3', text: bidi }),
      ],
    });
    expect(found(root).sort()).toEqual(
      [
        'not-nfc blocks/00-prose/block.json#/content/text/0',
        'stray-mark blocks/00-prose/block.json#/content/text/1',
        'mixed-script blocks/00-prose/block.json#/content/text/2',
        'bidi-control blocks/00-prose/block.json#/content/text/3',
      ].sort(),
    );
  });

  it('never exempts the Russian stress mark, and a marked span must earn its mark', () => {
    const q = `q${ACUTE}`;
    const root = course(
      [marked(q, 'ru')],
      { examples: [entry({ lang: 'ru', text: q })] },
      {},
      'ru',
    );
    expect(found(root)).toEqual([
      'misplaced-mark blocks/00-prose/block.json#/content/text/0',
      'example-without-violation blocks/00-prose/block.json#/content/text/0',
    ]);
  });

  it('checks the same span once per hover usage under one entry', () => {
    const term = `<span class='hover-term' data-hover-target='h'>t</span>`;
    const root = course(
      [`${term} and <span lang='en'>${term}</span>`],
      {
        examples: [entry({ file: `${LO}/hovers/h/hover.json`, field: '/content/0' })],
      },
      {
        [`${LO}/lo.json`]: loJson(['00-prose'], { hovers: ['h'] }),
        [`${LO}/hovers/h/hover.json`]: { content: [marked(WRONG_FA)] },
      },
    );
    expect(found(root)).toEqual([]);
  });
});

describe('spoken audio labels never inherit an exemption (Codex review of Checkpoint 4)', () => {
  /** Persian "book" written correctly, with the keheh: nothing to excuse. */
  const RIGHT_FA = `${FA_KAF}\u062A\u0627\u0628`;
  const icon = (label: string) =>
    `<span data-audio='audio/example.mp3' data-audio-label='${label}'></span>`;
  const listed = (visible: string, text: readonly string[]) =>
    course(text, { examples: [entry({ text: visible })] });
  const AT = 'blocks/00-prose/block.json#/content/text/0';

  it('passes listed wrong visible text with a correct label', () => {
    expect(found(listed(WRONG_FA, [marked(`${WRONG_FA}${icon(FA_YEH)}`)]))).toEqual([]);
  });

  it('fails a wrong label beside listed wrong visible text: the label was not reviewed', () => {
    expect(found(listed(WRONG_FA, [marked(`${WRONG_FA}${icon(AR_YEH)}`)]))).toEqual([
      `wrong-letter ${AT}`,
    ]);
  });

  it('fails a wrong label beside correct visible text, and the label earns nothing', () => {
    expect(found(listed(RIGHT_FA, [marked(`${RIGHT_FA}${icon(AR_YEH)}`)]))).toEqual([
      `wrong-letter ${AT}`,
      `example-without-violation ${AT}`,
    ]);
  });

  it('fails an encoded wrong label', () => {
    expect(found(listed(WRONG_FA, [marked(`${WRONG_FA}${icon('&#x64A;')}`)]))).toEqual([
      `wrong-letter ${AT}`,
    ]);
  });

  it('fails each of several wrong labels', () => {
    const text = marked(`${WRONG_FA}${icon(AR_YEH)} ${icon(`${AR_KAF}`)}`);
    expect(found(listed(`${WRONG_FA} `, [text]))).toEqual([
      `wrong-letter ${AT}`,
      `wrong-letter ${AT}`,
    ]);
  });

  it('fails a wrong label inside nested formatting in the span', () => {
    const text = marked(`${WRONG_FA}<strong><em>${icon(AR_YEH)}</em></strong>`);
    expect(found(listed(WRONG_FA, [text]))).toEqual([`wrong-letter ${AT}`]);
  });

  it('reads a label outside any marked span in its own effective language', () => {
    expect(found(course([`<span lang='fa'>${icon(AR_YEH)}</span>`]))).toEqual([
      `wrong-letter ${AT}`,
    ]);
    // Prose is English: a label there gets no letter rule; an Arabic span's label does.
    expect(found(course([icon(FA_YEH)]))).toEqual([]);
    expect(found(course([`<span lang='ar'>${icon(AR_YEH)}</span>`]))).toEqual([]);
    expect(found(course([`<span lang='ar'>${icon(FA_YEH)}</span>`]))).toEqual([
      `wrong-letter ${AT}`,
    ]);
  });
});

describe('one entry, one occurrence', () => {
  it('covers one field only: the same text in a second field still fails', () => {
    const root = course([marked(WRONG_FA), marked(WRONG_FA)], { examples: [entry()] });
    expect(found(root)).toEqual([
      'wrong-letter blocks/00-prose/block.json#/content/text/1',
      'unlisted-example blocks/00-prose/block.json#/content/text/1',
    ]);
  });

  it('needs `occurrence` when one field holds the same marked text twice', () => {
    const twice = [`${marked(WRONG_FA)} / ${marked(WRONG_FA)}`];
    // The entry is refused, so neither span is listed: both are reported too.
    expect(found(course(twice, { examples: [entry()] }))).toEqual([
      'wrong-letter blocks/00-prose/block.json#/content/text/0',
      'wrong-letter blocks/00-prose/block.json#/content/text/0',
      'ambiguous-example text-integrity-examples.json#/examples/0',
      'unlisted-example blocks/00-prose/block.json#/content/text/0',
      'unlisted-example blocks/00-prose/block.json#/content/text/0',
    ]);
    expect(found(course(twice, { examples: [entry({ occurrence: 2 })] }))).toEqual([
      'wrong-letter blocks/00-prose/block.json#/content/text/0',
      'unlisted-example blocks/00-prose/block.json#/content/text/0',
    ]);
    const both = [entry({ occurrence: 1 }), entry({ occurrence: 2 })];
    expect(found(course(twice, { examples: both }))).toEqual([]);
  });

  it('refuses `occurrence` where the field holds the text once', () => {
    expect(found(course([marked(WRONG_FA)], { examples: [entry({ occurrence: 1 })] }))).toEqual([
      'wrong-letter blocks/00-prose/block.json#/content/text/0',
      'ambiguous-example text-integrity-examples.json#/examples/0',
      'unlisted-example blocks/00-prose/block.json#/content/text/0',
    ]);
  });

  it('fails a duplicate entry', () => {
    expect(found(course([marked(WRONG_FA)], { examples: [entry(), entry()] }))).toEqual([
      'duplicate-example text-integrity-examples.json#/examples/1',
    ]);
  });

  it('fails a stale entry: no such span', () => {
    expect(found(course(['plain'], { examples: [entry()] }))).toEqual([
      'stale-example text-integrity-examples.json#/examples/0',
    ]);
  });

  it.each([
    ['a wrong lang', { lang: 'ar' }],
    ['text differing by one character', { text: `${WRONG_FA} ` }],
    ['a wrong field', { field: '/content/text/1' }],
    ['a wrong file', { file: `${LO}/blocks/01-other/block.json` }],
  ])('does not match %s: stale entry, unlisted span', (_name, over) => {
    expect(found(course([marked(WRONG_FA)], { examples: [entry(over)] }))).toEqual([
      'wrong-letter blocks/00-prose/block.json#/content/text/0',
      'stale-example text-integrity-examples.json#/examples/0',
      'unlisted-example blocks/00-prose/block.json#/content/text/0',
    ]);
  });

  it('fails a marked span inside a marked span, and exempts neither', () => {
    const inner = marked(WRONG_FA);
    const root = course([marked(`${WRONG_FA} ${inner}`)], {
      examples: [entry({ text: `${WRONG_FA} ${WRONG_FA}` }), entry()],
    });
    expect(found(root)).toEqual([
      'wrong-letter blocks/00-prose/block.json#/content/text/0',
      'wrong-letter blocks/00-prose/block.json#/content/text/0',
      'nested-example blocks/00-prose/block.json#/content/text/0',
    ]);
  });

  it('fails a listed span with no wrong letter in its own language', () => {
    const right = `${FA_KAF}تاب`;
    expect(found(course([marked(right)], { examples: [entry({ text: right })] }))).toEqual([
      'example-without-violation blocks/00-prose/block.json#/content/text/0',
    ]);
  });
});

describe('the register file', () => {
  it('is optional: no file is an empty register', () => {
    expect(found(course(['plain']))).toEqual([]);
  });

  it.each([
    ['an empty reason', { reason: '' }, '/examples/0/reason'],
    ['a whitespace reason', { reason: '   ' }, '/examples/0/reason'],
    ['another rule', { rule: 'mixed-script' }, '/examples/0/rule'],
    ['an unknown key', { note: 'x' }, '/examples/0'],
    ['a zero occurrence', { occurrence: 0 }, '/examples/0/occurrence'],
    ['a field that is not a pointer', { field: 'content.text.0' }, '/examples/0/field'],
  ])('fails %s, naming the file and the field', (_name, over, pointer) => {
    const problems = sweepCourse(course([marked(WRONG_FA)], { examples: [entry(over)] }));
    const invalid = problems.filter((p) => p.kind === 'examples-invalid');
    expect(invalid.map((p) => `${p.source}#${p.pointer}`)).toEqual([`${REGISTER}#${pointer}`]);
  });

  it('fails a file that is not JSON, or not an object of examples', () => {
    const root = writeCourse({
      'course.json': courseJson('ar'),
      [`${LO}/lo.json`]: loJson(['00-prose']),
      ...block('00-prose', 'prose', { text: ['p'] }),
    });
    writeFileSync(`${root}/${REGISTER}`, '{ "examples": ');
    expect(sweepCourse(root).map((p) => `${p.kind} ${p.source}`)).toEqual([
      `examples-invalid ${REGISTER}`,
    ]);
    writeFileSync(`${root}/${REGISTER}`, '[]');
    expect(sweepCourse(root).map((p) => `${p.kind} ${p.source}`)).toEqual([
      `examples-invalid ${REGISTER}`,
    ]);
  });

  it('lists the Persian letters the other way too: an Arabic span listed in a Persian course', () => {
    const wrongAr = `${FA_YEH}`;
    const root = course(
      [marked(wrongAr, 'ar')],
      { examples: [entry({ lang: 'ar', text: wrongAr })] },
      {},
      'fa',
    );
    expect(found(root)).toEqual([]);
  });
});
