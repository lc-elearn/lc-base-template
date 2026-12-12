/**
 * text-sweep.test.ts — guard i over a whole course (RTL PR 3, plan revision 4,
 * Checkpoint 2): generic coverage kept exactly, bidi controls typed or encoded, every
 * field classified, every rich-text field parsed.
 *
 * Synthetic courses are written to a temporary folder, never the repo root. Bad text is
 * spelt with escapes so the mistake is visible here and this file is never swept.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { collectStrings } from './text-integrity';
import { sweepCourse } from './text-sweep';
import { courseFiles, walkCourse } from './text-walk';

const REPO_ROOT = path.resolve(import.meta.dirname, '../..');
const LO = 'lo-config/lo-01-test';
const ACUTE = '\u0301';
const RLO = '\u202E';
// A decomposed lang value, built so the baseline scan (lang-baseline.test.ts) does not
// read it as a declared tag: it is a mistake under test, not a language.
const DECOMPOSED_LANG = ['e', ACUTE, 's'].join('');

let roots: string[] = [];
afterEach(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
  roots = [];
});

/** A course on disk: file path (from the course root) → JSON. */
function course(files: Record<string, unknown>): string {
  const root = mkdtempSync(path.join(tmpdir(), 'guard-i-'));
  roots.push(root);
  for (const [file, json] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), JSON.stringify(json));
  }
  return root;
}

const COURSE_JSON = {
  courseTitle: 'T',
  languageCode: 'es',
  landingCopy: { heading: 'H' },
  logo: 'images/logo.svg',
  favicon: 'images/icon.svg',
  home: 'landing',
};

const LO_JSON = {
  title: 'L',
  sections: [{ id: 'one', label: 'One', blocks: ['00-prose'] }],
};

const prose = (...text: string[]) => ({
  [`${LO}/blocks/00-prose/block.json`]: {
    type: 'prose',
    presentation: 'plain',
    content: { text },
  },
});

const kinds = (root: string) => sweepCourse(root).map((problem) => problem.kind);

/**
 * For every course file: the strings `collectStrings` (the pre-PR-3 collector) returns,
 * and the raw values the new sweep hands to rules 1–4. The course is walked once.
 */
function bothSweeps(root: string): [file: string, before: string[], after: string[]][] {
  const byFile = new Map<string, string[]>();
  for (const leaf of walkCourse(root).leaves) {
    if (!leaf.isAssetPath) byFile.set(leaf.file, [...(byFile.get(leaf.file) ?? []), leaf.value]);
  }
  return courseFiles(root).map((file) => {
    const relative = path.relative(root, file).split(path.sep).join('/');
    const before = collectStrings(JSON.parse(readFileSync(file, 'utf-8')));
    return [relative, before, byFile.get(relative) ?? []];
  });
}

describe('generic coverage is exactly what guard i swept before PR 3', () => {
  it('sweeps the same strings as collectStrings, file by file, in the repo', () => {
    const files = bothSweeps(REPO_ROOT);
    expect(files.length).toBeGreaterThan(10);
    for (const [file, before, after] of files) expect(after, file).toEqual(before);
  });

  it('sweeps the same strings as collectStrings in a course with every kind of value', () => {
    const root = course({
      'course.json': { ...COURSE_JSON, progressIcon: 'images/dot.svg' },
      [`${LO}/lo.json`]: { ...LO_JSON, modals: ['m'], hovers: ['h'] },
      [`${LO}/modals/m/modal.json`]: { title: 'M', lang: 'es', content: ['x'] },
      [`${LO}/hovers/h/hover.json`]: { path: 'src/x.ts', content: ['y'] },
      [`${LO}/exercises/01-g/exercise.json`]: {
        type: 'inline-gap',
        content: { soundFile: 'audio/a.mp3', items: [{ text: 'a [b]', audio: 'audio/b.mp3' }] },
      },
      ...prose('p'),
    });
    for (const [file, before, after] of bothSweeps(root)) expect(after, file).toEqual(before);
  });

  // Each of these values is "not text" to the map, and each was checked before PR 3.
  it.each([
    [
      'a section id',
      {
        [`${LO}/lo.json`]: {
          ...LO_JSON,
          sections: [{ ...LO_JSON.sections[0], id: `o${ACUTE}ne` }],
        },
      },
    ],
    [
      'an enum value',
      {
        [`${LO}/blocks/00-prose/block.json`]: {
          type: 'prose',
          presentation: `pla${ACUTE}in`,
          content: { text: ['p'] },
        },
      },
    ],
    [
      'a lang value',
      { [`${LO}/modals/m/modal.json`]: { title: 'M', lang: DECOMPOSED_LANG, content: ['x'] } },
    ],
    [
      'a hover path',
      { [`${LO}/hovers/h/hover.json`]: { path: `src/e${ACUTE}.ts`, content: ['y'] } },
    ],
    [
      'an inline-gap soundFile',
      {
        [`${LO}/exercises/01-g/exercise.json`]: {
          type: 'inline-gap',
          content: { soundFile: `audio/e${ACUTE}.mp3`, items: [{ text: 'a [b]' }] },
        },
      },
    ],
    ['a progressIcon', { 'course.json': { ...COURSE_JSON, progressIcon: `images/e${ACUTE}.svg` } }],
  ])('still fails a decomposed accent in %s', (_name, files) => {
    const root = course({
      'course.json': COURSE_JSON,
      [`${LO}/lo.json`]: LO_JSON,
      ...prose('p'),
      ...files,
    });
    expect(kinds(root)).toContain('not-nfc');
  });

  it('still skips a direct asset path for rules 1–3, as guard d owns it', () => {
    const root = course({
      'course.json': COURSE_JSON,
      [`${LO}/lo.json`]: { ...LO_JSON, image: `images/cancio${ACUTE}n.png` },
      ...prose('p'),
    });
    expect(kinds(root)).toEqual([]);
  });

  it('keeps rule 4 in a Russian course on text it read before (RU_LEGACY_RULE_4)', () => {
    const root = course({
      'course.json': { ...COURSE_JSON, languageCode: 'ru' },
      [`${LO}/lo.json`]: LO_JSON,
      ...prose(`q${ACUTE}`),
    });
    expect(kinds(root)).toEqual(['misplaced-mark']);
  });
});

describe('bidi controls, typed or encoded', () => {
  const base = { 'course.json': COURSE_JSON, [`${LO}/lo.json`]: LO_JSON };

  it('fails one typed into the file', () => {
    const root = course({ ...base, ...prose(`a${RLO}b`) });
    expect(kinds(root)).toEqual(['bidi-control']);
    const file = path.join(root, LO, 'blocks/00-prose/block.json');
    expect(readFileSync(file, 'utf-8')).toContain(RLO);
  });

  it('fails one written as a JSON \\u escape, which JSON.parse decodes', () => {
    const root = course({ ...base, ...prose('placeholder') });
    const file = path.join(root, LO, 'blocks/00-prose/block.json');
    const escaped = readFileSync(file, 'utf-8').replace('placeholder', 'a\\u202Eb');
    writeFileSync(file, escaped);
    expect(escaped).toContain('\\u202E');
    expect(escaped).not.toContain(RLO);
    expect(kinds(root)).toEqual(['bidi-control']);
  });

  it('fails one in an asset path too (decision R7)', () => {
    const root = course({
      ...base,
      [`${LO}/lo.json`]: { ...LO_JSON, image: `images/a${RLO}.png` },
      ...prose('p'),
    });
    expect(kinds(root)).toEqual(['bidi-control']);
  });

  it.each([
    ['a hex reference in text', 'a &#x202E; b'],
    ['a decimal reference in text', 'a &#8238; b'],
    ['an isolate by reference', 'a &#x2067;b&#x2069;'],
    ['a list item', '<ul><li>&#x202E;</li></ul>'],
    [
      'a table cell',
      '<table><caption>c</caption><tr><th>h</th></tr><tr><td>&#x202E;</td></tr></table>',
    ],
    [
      'a table caption',
      '<table><caption>&#x202E;</caption><tr><th>h</th></tr><tr><td>d</td></tr></table>',
    ],
    ['an audio icon label', "<span data-audio='audio/a.mp3' data-audio-label='&#x202E;'></span>"],
    ['an audio icon path', "<span data-audio='audio/&#x202E;.mp3'></span>"],
    ['a player label', '<span data-audio-player="audio/p.mp3" data-audio-label="&#x202E;"></span>'],
    ['a player path', '<span data-audio-player="audio/&#x202E;.mp3" data-audio-label="L"></span>'],
    ['a link href', "<a href='https://x.org/&#x202E;'>l</a>"],
    ['a modal target', "<a class='modal-link' data-modal-target='&#x202E;'>p</a>"],
    ['a hover target', "<span class='hover-term' data-hover-target='&#x202E;'>t</span>"],
  ])('fails %s', (_name, html) => {
    const problems = sweepCourse(course({ ...base, ...prose(html) }));
    expect(problems.map((p) => p.kind)).toEqual(
      html.includes('2067') ? ['bidi-control', 'bidi-control'] : ['bidi-control'],
    );
    expect(problems[0]?.detail).toContain('from a character reference');
    expect(problems[0]?.pointer).toBe('/content/text/0');
  });

  it('fails one in a popup heading', () => {
    const root = course({
      ...base,
      [`${LO}/lo.json`]: { ...LO_JSON, modals: ['m'] },
      [`${LO}/modals/m/modal.json`]: { title: 'M', content: ['<h3>&#8238;</h3>'] },
      ...prose('p'),
    });
    expect(kinds(root)).toEqual(['bidi-control']);
  });

  it('reports a typed control and an encoded one once each', () => {
    expect(kinds(course({ ...base, ...prose(`${RLO} &#x202E;`) }))).toEqual([
      'bidi-control',
      'bidi-control',
    ]);
  });

  it('passes a reference in a plain field, which React shows as written', () => {
    const root = course({
      ...base,
      [`${LO}/exercises/01-f/exercise.json`]: {
        type: 'flashcards',
        content: { cards: [{ target: '&#x202E;', native: 'n' }] },
      },
      ...prose('p'),
    });
    expect(kinds(root)).toEqual([]);
  });

  it('applies rules 1–3 to decoded text: a stray mark by reference fails once', () => {
    expect(kinds(course({ ...base, ...prose('a &#x301; b') }))).toEqual(['stray-mark']);
  });
});

describe('bidi controls keep their own occurrence (Codex, CP1–2)', () => {
  const base = { 'course.json': COURSE_JSON, [`${LO}/lo.json`]: LO_JSON };
  const problemsIn = (html: string) => sweepCourse(course({ ...base, ...prose(html) }));
  const encoded = (problems: readonly { detail: string }[]) =>
    problems.filter((p) => p.detail.includes('character reference'));

  it('reports a typed control in an ignored attribute and an encoded one in text', () => {
    const problems = problemsIn(`<strong title="${RLO}">a&#8238;</strong>`);
    expect(problems.map((p) => p.kind)).toEqual(['bidi-control', 'bidi-control']);
    expect(encoded(problems)).toHaveLength(1);
    expect(encoded(problems)[0]?.detail).toContain('&#8238;');
  });

  it('does not give an encoded control in text the name of a typed one in href', () => {
    const problems = problemsIn(`&#x202E;<a href="https://x/${RLO}">X</a>`);
    expect(problems).toHaveLength(2);
    expect(encoded(problems)).toHaveLength(1);
    expect(encoded(problems)[0]?.detail).toContain('&#x202E;');
    // Located by its own place in the raw text, never named after the typed one's attribute.
    expect(encoded(problems)[0]?.detail).toContain('«&#x202E;<a href');
    expect(encoded(problems)[0]?.detail).not.toContain('in its href');
  });

  it('keeps both in the reverse order', () => {
    const problems = problemsIn(`<a href="https://x/&#x202E;">X</a>${RLO}`);
    expect(problems).toHaveLength(2);
    expect(encoded(problems)).toHaveLength(1);
  });

  it('counts repeated identical controls, typed and encoded', () => {
    const problems = problemsIn(`${RLO} ${RLO} &#x202E; &#x202E;`);
    expect(problems).toHaveLength(4);
    expect(encoded(problems)).toHaveLength(2);
  });

  it('finds controls in separate text nodes and attributes', () => {
    expect(encoded(problemsIn("<em>&#x202E;</em> <a href='https://x/&#8238;'>l</a>"))).toHaveLength(
      2,
    );
  });

  it('finds an encoded control in an attribute the parser ignores', () => {
    expect(encoded(problemsIn("<strong title='&#x202E;'>a</strong>"))).toHaveLength(1);
  });

  it('mixes typed, decimal, lower-case hex and upper-case hex', () => {
    const problems = problemsIn(`${RLO} &#8238; &#x202e; &#X202E;`);
    expect(problems).toHaveLength(4);
    expect(encoded(problems)).toHaveLength(3);
  });

  it('passes a reference the parser leaves as text: &amp;#x202E; renders as written', () => {
    expect(problemsIn('a &amp;#x202E; b')).toEqual([]);
  });
});

describe('diagnostics never carry a bidi control (Codex, checkpoint 3)', () => {
  const NINE = ['202A', '202B', '202C', '202D', '202E', '2066', '2067', '2068', '2069'];
  const base = { 'course.json': COURSE_JSON, [`${LO}/lo.json`]: LO_JSON };

  it.each(NINE)('writes a typed U+%s next to an encoded one as a code point', (hex) => {
    const typed = String.fromCodePoint(Number.parseInt(hex, 16));
    const problems = sweepCourse(course({ ...base, ...prose(`a${typed}&#x${hex};b`) }));
    expect(problems.map((p) => p.kind)).toEqual(['bidi-control', 'bidi-control']);
    expect(problems.filter((p) => p.detail.includes('character reference'))).toHaveLength(1);
    for (const problem of problems) {
      expect([...problem.detail].filter((c) => c === typed)).toEqual([]);
      expect(problem.detail).toContain(`‹U+${hex}›`);
    }
  });
});

describe('every field classified, every rich-text field parsed', () => {
  const base = { 'course.json': COURSE_JSON, [`${LO}/lo.json`]: LO_JSON };

  it('fails a field the map does not know, naming its path', () => {
    const root = course({
      ...base,
      [`${LO}/blocks/00-prose/block.json`]: {
        type: 'prose',
        presentation: 'plain',
        content: { text: ['p'], stray: 'x' },
      },
    });
    const problems = sweepCourse(root);
    expect(problems.map((p) => p.kind)).toEqual(['unclassified-field']);
    expect(problems[0]).toMatchObject({ pointer: '/content/stray' });
    expect(problems[0]?.detail).toContain('content.stray');
  });

  it('fails a rich-text field the parser rejects, never reading it as plain text', () => {
    const problems = sweepCourse(course({ ...base, ...prose('<u>x</u>') }));
    expect(problems.map((p) => p.kind)).toEqual(['rich-text-invalid']);
    expect(problems[0]?.detail).toContain('allowlist');
  });
});

describe('the repo itself', () => {
  it('has no guard i problems: every field classified, parsed, and clean', () => {
    const problems = sweepCourse(REPO_ROOT);
    expect(
      problems,
      problems.map((p) => `  ${p.source}${p.pointer} → ${p.kind}: ${p.detail}`).join('\n'),
    ).toEqual([]);
  });
});
