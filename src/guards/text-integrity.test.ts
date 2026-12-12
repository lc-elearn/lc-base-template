/**
 * text-integrity.test.ts — guard i (TODO §E60).
 *
 * The text below is wrong ON PURPOSE: decomposed accents, marks with no letter, Latin
 * letters inside Russian words. Every bad string is spelt with `\u` escapes, so the
 * mistake is visible in the source, and this file sits outside the folders the guard
 * sweeps. Spec: docs/specs/2026-11-12-text-integrity-guard-design.md.
 */
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  block,
  courseJson,
  LO,
  loJson,
  removeCourses,
  writeCourse,
} from './text-course.test-helpers';
import {
  authoredStrings,
  BIDI_CONTROLS,
  bidiProblems,
  collectStrings,
  findTextProblems,
  LANGUAGE_PROFILES,
  profileFor,
  type TextProblem,
} from './text-integrity';
import { sweepCourse } from './text-sweep';

const REPO_ROOT = path.resolve(import.meta.dirname, '../..');
const RU = profileFor('ru');
const ACUTE = '\u0301';

/** Just the kinds, for the many tests that only ask which rule fired. */
const kinds = (problems: readonly TextProblem[]): string[] => problems.map((p) => p.kind);

describe('collectStrings — every authored string in a config tree', () => {
  it('finds strings nested through objects and arrays, in order', () => {
    const config = { title: 'Дом', blocks: [{ html: '<em>a</em>' }, { items: ['b', 'c'] }] };
    expect(collectStrings(config)).toEqual(['Дом', '<em>a</em>', 'b', 'c']);
  });

  it('skips asset paths: guard d owns them, and a Mac file name may be NFD by design', () => {
    // A file name dragged from the Finder arrives decomposed; guard d and resolveAsset()
    // accept either form, so failing it here would fail a path that works.
    const config = {
      audio: 'audio/cancio\u0301n.mp3',
      image: { src: 'images/cancio\u0301n.png', alt: 'Канцо' },
      text: 'ok',
    };
    expect(collectStrings(config)).toEqual(['Канцо', 'ok']);
  });

  it('ignores keys, numbers, booleans and null', () => {
    expect(collectStrings({ ['Д\u0065лая']: 1, ok: true, none: null })).toEqual([]);
  });
});

describe('rule 1 — normalisation (NFC)', () => {
  it('passes precomposed accents in any language', () => {
    expect(findTextProblems('café, Ñandú, Straße, ça, ё, й')).toEqual([]);
  });

  it('fails an accent stored as letter + separate mark, naming the word', () => {
    const problems = findTextProblems(`un cafe${ACUTE} con leche`);
    expect(kinds(problems)).toEqual(['not-nfc']);
    expect(problems[0]?.detail).toContain('cafe');
    expect(problems[0]?.detail).toContain('U+0301');
    expect(problems[0]?.detail).toContain('café'); // what it should read
  });

  it('names what a look-alike character should be, not only accents', () => {
    // U+212B ANGSTROM SIGN is Å (U+00C5) to NFC; retyping an accent is not the fix here.
    const problems = findTextProblems('10 \u212B');
    expect(kinds(problems)).toEqual(['not-nfc']);
    expect(problems[0]?.detail).toContain('\u00C5');
  });

  it('fails a decomposed й or ё in Russian (from a PDF), reported once', () => {
    expect(kinds(findTextProblems(`мои${'\u0306'} дом`, RU))).toEqual(['not-nfc']);
    expect(kinds(findTextProblems(`е${'\u0308'}лка`, RU))).toEqual(['not-nfc']);
  });

  it('passes a Russian stress mark, which has no precomposed form', () => {
    // NFC keeps о + U+0301 as two code points: there is nothing to compose them into.
    const stressed = `молоко${ACUTE}`;
    expect(stressed.normalize('NFC')).toBe(stressed);
    expect(findTextProblems(stressed, RU)).toEqual([]);
  });
});

describe('rule 2 — a combining mark needs a letter under it', () => {
  it('fails the Russian course’s real mistake: a mark after a space', () => {
    const problems = findTextProblems(`(на ${ACUTE} Acc)`);
    expect(kinds(problems)).toEqual(['stray-mark']);
    expect(problems[0]?.detail).toContain('U+0301');
    expect(problems[0]?.detail).toContain('на');
  });

  it('fails a mark after a bracket, at the start, or after a tag', () => {
    expect(kinds(findTextProblems(`(${ACUTE}Acc)`))).toEqual(['stray-mark']);
    expect(kinds(findTextProblems(`${ACUTE}abc`))).toEqual(['stray-mark']);
    expect(kinds(findTextProblems(`<em>${ACUTE}</em>`))).toEqual(['stray-mark']);
  });

  it('passes marks on letters, stacked marks included', () => {
    expect(findTextProblems(`ко${ACUTE}шка`)).toEqual([]);
    expect(findTextProblems('q\u0323\u0301')).toEqual([]); // q has no precomposed form
  });

  it('passes a mark shown on its own on the dotted circle ◌', () => {
    expect(findTextProblems(`stress is marked with an acute (◌${ACUTE})`)).toEqual([]);
  });

  it('passes a mark shown on its own on a no-break space, the Unicode Standard’s way', () => {
    expect(findTextProblems(`the acute (\u00A0${ACUTE})`)).toEqual([]);
  });

  it('fails a mark just after a closing tag: it belongs inside, on its letter', () => {
    expect(kinds(findTextProblems(`<b>о</b>${ACUTE}`))).toEqual(['stray-mark']);
  });

  it('passes emoji with a variation selector or a keycap', () => {
    expect(
      findTextProblems('Bien \u2764\uFE0F \u{1F44D}\u{1F3FD} 1\uFE0F\u20E3 \u2714\uFE0F'),
    ).toEqual([]);
  });

  it('fails each stray mark in a string, not just the first', () => {
    expect(kinds(findTextProblems(`a ${ACUTE} b ${ACUTE} c`))).toEqual([
      'stray-mark',
      'stray-mark',
    ]);
  });
});

describe('rule 3 — one word, one script (Latin, Cyrillic, Greek)', () => {
  it('fails a Latin letter inside a Russian word, naming the odd letter', () => {
    const problems = findTextProblems('Д\u0065лая'); // Latin e
    expect(kinds(problems)).toEqual(['mixed-script']);
    expect(problems[0]?.detail).toContain('Latin');
    expect(problems[0]?.detail).toContain('U+0065');
  });

  it('fails a Latin capital at the start of a Russian word, inside «»', () => {
    expect(kinds(findTextProblems('«\u004Dосквы»'))).toEqual(['mixed-script']);
  });

  it('fails a precomposed Latin é where a stressed Cyrillic е was meant', () => {
    expect(kinds(findTextProblems('Д\u00E9лая', RU))).toEqual(['mixed-script']);
  });

  it('fails Latin mixed with Greek, and Cyrillic mixed with Greek', () => {
    expect(kinds(findTextProblems('\u03BFk'))).toEqual(['mixed-script']); // Greek \u03BF
    expect(kinds(findTextProblems('д\u03BFм'))).toEqual(['mixed-script']);
  });

  it('passes an English gloss beside a Russian word', () => {
    expect(findTextProblems(`<strong>дом</strong> (house), "Wi-Fi", SMS-ка, XXI век`)).toEqual([]);
  });

  it('passes modifier letters such as ʲ in a Cyrillic word: they are notation', () => {
    // ʲ (U+02B2) is Latin script to Unicode; Russian phonetics marks softness with it.
    expect(findTextProblems('[дʲ], тʲ, [ˈmʲæsə], kʰ')).toEqual([]);
  });

  it('passes IPA, whose β θ χ are Greek code points', () => {
    expect(findTextProblems('[ˈβaka], [θiŋk], [ˈxoχa]')).toEqual([]);
  });

  it('passes scripts it does not compare, such as Japanese kanji + kana', () => {
    expect(findTextProblems('食べる、日本語')).toEqual([]);
  });

  it('passes a Russian word with a stress mark (marks are not a script)', () => {
    expect(findTextProblems(`Де${ACUTE}лая`, RU)).toEqual([]);
  });
});

describe('rule 4 — the language profile', () => {
  it('has Russian, Arabic and Persian, and nothing else (no new profiles beyond RTL PR 3)', () => {
    expect(Object.keys(LANGUAGE_PROFILES)).toEqual(['ru', 'ar', 'fa']);
  });

  it('keeps the letter rules apart from the Russian mark rule', () => {
    expect(LANGUAGE_PROFILES.ru?.forbiddenLetters).toBeUndefined();
    expect(LANGUAGE_PROFILES.ar?.markBases).toBeUndefined();
    expect(LANGUAGE_PROFILES.fa?.markBases).toBeUndefined();
  });

  it('reads the primary subtag, in any case', () => {
    expect(profileFor('ru')).toBe(LANGUAGE_PROFILES.ru);
    expect(profileFor('ru-RU')).toBe(LANGUAGE_PROFILES.ru);
    expect(profileFor('RU')).toBe(LANGUAGE_PROFILES.ru);
  });

  it('has no profile for a code with no entry, or an inherited object key', () => {
    expect(profileFor('es')).toBeUndefined();
    expect(profileFor('constructor')).toBeUndefined();
  });

  it('passes a stress mark on every Cyrillic vowel, capitals and ё included', () => {
    const vowels = 'аеёиоуыэюяАЕЁИОУЫЭЮЯ';
    for (const vowel of vowels) expect(findTextProblems(`${vowel}${ACUTE}`, RU)).toEqual([]);
  });

  it('fails a stress mark on a Cyrillic consonant under ru, naming the letter', () => {
    const problems = findTextProblems(`кн${ACUTE}ига`, RU);
    expect(kinds(problems)).toEqual(['misplaced-mark']);
    expect(problems[0]?.detail).toContain('н');
  });

  it('fails a stress mark on a Latin letter under ru', () => {
    // q has no precomposed acute, so NFC leaves the mark for rule 4 to see.
    expect(kinds(findTextProblems(`q${ACUTE}`, RU))).toEqual(['misplaced-mark']);
  });

  it('fails a stress mark NFC has composed onto к or г (Macedonian ќ, ѓ) under ru', () => {
    // к + U+0301 is one letter after NFC, so the mark is no longer a code point of its own.
    expect(kinds(findTextProblems(`к${ACUTE}то`, RU))).toEqual(['not-nfc', 'misplaced-mark']);
    expect(kinds(findTextProblems('\u045Cто', RU))).toEqual(['misplaced-mark']);
    expect(kinds(findTextProblems('\u0403ород', RU))).toEqual(['misplaced-mark']);
  });

  it('passes a precomposed accented letter of another script under ru (a French gloss)', () => {
    expect(findTextProblems(`кафе${ACUTE} (from French café, Pelé)`.normalize('NFC'), RU)).toEqual(
      [],
    );
  });

  it('leaves Macedonian ќ alone with no profile', () => {
    expect(findTextProblems('\u045Cе')).toEqual([]);
  });

  it('leaves the same text alone with no profile', () => {
    expect(findTextProblems(`кн${ACUTE}ига`)).toEqual([]);
  });

  it('does not report a mark twice: one with no letter is stray, not misplaced', () => {
    expect(kinds(findTextProblems(`на ${ACUTE} Acc`, RU))).toEqual(['stray-mark']);
  });
});

describe('bidi controls — direction comes from markup, never from stored controls (RTL §8.1)', () => {
  // The nine: embeddings and overrides U+202A–202E, isolates U+2066–2069.
  const NINE = ['202A', '202B', '202C', '202D', '202E', '2066', '2067', '2068', '2069'];

  it('lists exactly the nine prohibited code points', () => {
    expect(
      [...BIDI_CONTROLS].map((c) => (c.codePointAt(0) ?? 0).toString(16).toUpperCase()),
    ).toEqual(NINE);
  });

  it.each(NINE)('fails U+%s, naming it and where it sits', (hex) => {
    const control = String.fromCodePoint(Number.parseInt(hex, 16));
    const problems = bidiProblems(`abc ${control}def`);
    expect(problems).toHaveLength(1);
    expect(problems[0]?.kind).toBe('bidi-control');
    expect(problems[0]?.detail).toContain(`U+${hex}`);
    expect(problems[0]?.detail).toContain('abc');
  });

  it('reports each control in a string, not just the first', () => {
    expect(bidiProblems('\u202Ea\u2066b\u2069')).toHaveLength(3);
    expect(bidiProblems('\u202Ea\u202E')).toHaveLength(2);
  });

  it('passes ZWNJ, ZWJ, LRM, RLM and the Arabic letter mark, which stay allowed', () => {
    expect(bidiProblems('\u200C\u200D\u200E\u200F\u061C')).toEqual([]);
  });

  it('is not one of rules 1–4: findTextProblems is unchanged', () => {
    expect(findTextProblems('\u202Eabc')).toEqual([]);
  });
});

/** The language rules: read only in each text's effective language, by the sweep. */
const LANGUAGE_RULES: ReadonlySet<string> = new Set(['misplaced-mark', 'wrong-letter']);

/**
 * What the repository test below asserts, for any course root. Rules 1–3 read every
 * authored string `authoredStrings` collects, asset paths excluded, with no language
 * profile: they never depend on language. The language rules (rule 4, wrong letters)
 * are the sweep's alone (text-sweep.ts), in each text's effective language, so this
 * check can never overrule an explicit `lang` (Codex review of Checkpoint 3).
 */
function repositoryProblems(root: string): string[] {
  const generic = authoredStrings(root).flatMap((entry) =>
    findTextProblems(entry.value).map(
      (problem) => `${entry.source} → ${problem.kind}: ${problem.detail}`,
    ),
  );
  const language = sweepCourse(root)
    .filter((problem) => LANGUAGE_RULES.has(problem.kind))
    .map((problem) => `${problem.source}${problem.pointer} → ${problem.kind}: ${problem.detail}`);
  return [...generic, ...language];
}

/**
 * One policy for the language rules (Codex review of Checkpoint 3): the repository
 * test must reach the same verdict as the sweep, which reads rule 4 in each text's
 * effective language. Latin q with U+0301 in a Russian course: implicit English fails
 * (RU_LEGACY_RULE_4, clause 2); explicit English, in any of its forms, passes.
 */
describe('the repository check and the sweep agree on rule 4 (one effective-language policy)', () => {
  afterEach(removeCourses);
  const Q = `q${ACUTE}`;
  const term = "<span class='hover-term' data-hover-target='h'>t</span>";
  const ru = (files: Readonly<Record<string, unknown>>, blockText = 'p') =>
    writeCourse({
      'course.json': courseJson('ru'),
      [`${LO}/lo.json`]: loJson(['00-prose']),
      ...block('00-prose', 'prose', { text: [blockText] }),
      ...files,
    });
  const marks = (problems: readonly string[]) =>
    problems.filter((problem) => problem.includes('misplaced-mark')).length;
  const sweepMarks = (root: string) =>
    sweepCourse(root).filter((problem) => problem.kind === 'misplaced-mark').length;

  const CASES: readonly [name: string, root: () => string, expected: number][] = [
    ['implicit English', () => ru({}, Q), 1],
    ['an explicit English span', () => ru({}, `<span lang='en'>${Q}</span>`), 0],
    [
      'an explicit English title segment',
      () => ru({ [`${LO}/lo.json`]: loJson(['00-prose'], { title: [{ text: Q, lang: 'en' }] }) }),
      0,
    ],
    [
      'an explicit English modal',
      () =>
        ru({
          [`${LO}/lo.json`]: loJson(['00-prose'], { modals: ['m'] }),
          [`${LO}/modals/m/modal.json`]: { title: 'M', lang: 'en', content: [Q] },
        }),
      0,
    ],
    [
      'a hover card inheriting explicit English',
      () =>
        ru(
          {
            [`${LO}/lo.json`]: loJson(['00-prose'], { hovers: ['h'] }),
            [`${LO}/hovers/h/hover.json`]: { content: [Q] },
          },
          `<span lang='en'>${term}</span>`,
        ),
      0,
    ],
  ];

  it.each(CASES)('%s', (_name, root, expected) => {
    const course = root();
    expect(sweepMarks(course)).toBe(expected);
    expect(marks(repositoryProblems(course))).toBe(expected);
  });

  it('cannot reject a correctly listed teaching example the sweep accepts', () => {
    const kaf = '\u0643\u062A\u0627\u0628';
    const span = `<span lang='fa' data-example='incorrect'>${kaf}</span>`;
    const course = writeCourse({
      'course.json': courseJson('ar'),
      [`${LO}/lo.json`]: loJson(['00-prose']),
      ...block('00-prose', 'prose', { text: [span] }),
      'text-integrity-examples.json': {
        examples: [
          {
            file: `${LO}/blocks/00-prose/block.json`,
            field: '/content/text/0',
            lang: 'fa',
            text: kaf,
            rule: 'wrong-letter',
            reason: 'The Arabic kaf, shown as the letter not to type in Persian.',
          },
        ],
      },
    });
    expect(sweepCourse(course)).toEqual([]);
    expect(repositoryProblems(course)).toEqual([]);
  });

  it('agrees with the sweep on audio labels inside a listed teaching example', () => {
    const kaf = '\u0643\u062A\u0627\u0628';
    const label = "<span data-audio='audio/example.mp3' data-audio-label='\u064A'></span>";
    const course = writeCourse({
      'course.json': courseJson('ar'),
      [`${LO}/lo.json`]: loJson(['00-prose']),
      ...block('00-prose', 'prose', {
        text: [`<span lang='fa' data-example='incorrect'>${kaf}${label}</span>`],
      }),
      'text-integrity-examples.json': {
        examples: [
          {
            file: `${LO}/blocks/00-prose/block.json`,
            field: '/content/text/0',
            lang: 'fa',
            text: kaf,
            rule: 'wrong-letter',
            reason: 'The Arabic kaf, shown as the letter not to type in Persian.',
          },
        ],
      },
    });
    const letters = (problems: readonly string[]) =>
      problems.filter((problem) => problem.includes('wrong-letter')).length;
    expect(sweepCourse(course).filter((p) => p.kind === 'wrong-letter')).toHaveLength(1);
    expect(letters(repositoryProblems(course))).toBe(1);
  });

  it('keeps the asset-path exclusion and rules 1–3 for any language', () => {
    const course = ru({
      ...block('00-prose', 'prose', {
        text: [`cafe${ACUTE}`],
      }),
      [`${LO}/exercises/01-l/exercise.json`]: {
        type: 'flashcards',
        content: { cards: [{ target: 't', native: 'n', audio: `audio/a${ACUTE}.mp3` }] },
      },
    });
    expect(repositoryProblems(course).map((p) => p.split(': ')[0])).toEqual([
      `${LO}/blocks/00-prose/block.json → not-nfc`,
    ]);
  });
});

describe('the repo itself obeys guard i', () => {
  const authored = authoredStrings(REPO_ROOT);

  // A collector that silently finds nothing reports green having checked nothing.
  it('finds authored strings to check, from lessons and course.json', () => {
    expect(authored.length).toBeGreaterThan(100);
    expect(authored.some((entry) => entry.source.startsWith('lo-config/'))).toBe(true);
    expect(authored.some((entry) => entry.source === 'course.json')).toBe(true);
  });

  it('has no invisible text mistakes, each language rule in its effective language', () => {
    const problems = repositoryProblems(REPO_ROOT);
    expect(
      problems,
      `invisible text mistakes (spec: docs/specs/2026-11-12-text-integrity-guard-design.md):\n${problems
        .map((p) => `  ${p}`)
        .join('\n')}`,
    ).toEqual([]);
  });
});
