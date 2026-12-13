/**
 * rtl-engines.test.ts — the supported-engine list in RIGHT-TO-LEFT.md, and the code that
 * writes it (RTL PR 5, CP1; plan docs/process/2026-12-13-rtl-pr5-plan.md, tests R0, D1–D5).
 *
 * Simulated support lives here only: the lists passed to `renderRtlEngines` below are test
 * data. The shipped list, `RTL_SUPPORTED`, stays empty until an engine PR adds to it.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { RTL_SUPPORTED, RTL_SUPPORTED_DOC } from '../config/exercise-types';
import {
  REPO_ROOT,
  RTL_ENGINES_END,
  RTL_ENGINES_HEADING,
  RTL_ENGINES_PATH,
  RTL_ENGINES_START,
  renderRtlEngines,
  spliceRtlEngines,
} from './rtl-engines';

const EMPTY_STATE = 'No exercise engines are currently supported in right-to-left courses.';

/** A small document shaped like RIGHT-TO-LEFT.md around the section. */
function sample(sectionLines: readonly string[]): string {
  return [
    '# Title',
    '',
    'Intro.',
    '',
    '## Before',
    '',
    'Earlier text.',
    '',
    ...sectionLines,
    '',
    '## After',
    '',
    'Later text.',
    '',
  ].join('\n');
}

const VALID = sample([
  '## Supported engines',
  '',
  'Text before the list.',
  '',
  '<!-- rtl-engines:start -->',
  '',
  'old body',
  '',
  '<!-- rtl-engines:end -->',
  '',
  'Text after the list.',
]);

describe('R0: the shipped list', () => {
  it('RTL_SUPPORTED is an empty array', () => {
    expect(Array.isArray(RTL_SUPPORTED)).toBe(true);
    expect(RTL_SUPPORTED).toEqual([]);
  });
});

describe('D1: renderRtlEngines with no engines', () => {
  it('writes the empty-state sentence, exactly', () => {
    expect(renderRtlEngines([])).toBe(EMPTY_STATE);
  });
});

describe('D2: renderRtlEngines with a simulated list', () => {
  it('lists each engine as a bullet, in EXERCISE_TYPE_KEYS order', () => {
    expect(renderRtlEngines(['flashcards', 'line-match'])).toBe('- `line-match`\n- `flashcards`');
  });

  it('refuses an engine listed twice', () => {
    expect(() => renderRtlEngines(['line-match', 'line-match'])).toThrow(/twice/);
  });
});

describe('D4: spliceRtlEngines', () => {
  it('replaces only the region, keeping every byte outside it', () => {
    const body = renderRtlEngines([]);
    const result = spliceRtlEngines(VALID, body);
    const startEnd = VALID.indexOf(RTL_ENGINES_START) + RTL_ENGINES_START.length;
    const endAt = VALID.indexOf(RTL_ENGINES_END);
    expect(result.slice(0, startEnd)).toBe(VALID.slice(0, startEnd));
    expect(result.slice(result.indexOf(RTL_ENGINES_END))).toBe(VALID.slice(endAt));
    expect(result).toContain(`${RTL_ENGINES_START}\n\n${body}\n\n${RTL_ENGINES_END}`);
    expect(result).not.toContain('old body');
  });

  it('is idempotent: a second run changes nothing', () => {
    const body = renderRtlEngines(['flashcards', 'line-match']);
    const once = spliceRtlEngines(VALID, body);
    expect(once).toContain(`${RTL_ENGINES_START}\n\n${body}\n\n${RTL_ENGINES_END}`);
    expect(spliceRtlEngines(once, body)).toBe(once);
  });

  const broken: readonly (readonly [string, string, RegExp])[] = [
    [
      'a missing heading',
      VALID.replace('## Supported engines', '## Engines'),
      /exactly one "## Supported engines"/,
    ],
    [
      'a duplicated heading',
      VALID.replace('## After', '## Supported engines'),
      /exactly one "## Supported engines"/,
    ],
    [
      'a missing start marker',
      VALID.replace('<!-- rtl-engines:start -->', ''),
      /one start and one end marker/,
    ],
    [
      'a missing end marker',
      VALID.replace('<!-- rtl-engines:end -->', ''),
      /one start and one end marker/,
    ],
    [
      'a duplicated start marker',
      VALID.replace('old body', '<!-- rtl-engines:start -->'),
      /one start and one end marker/,
    ],
    [
      'a duplicated end marker',
      VALID.replace('old body', '<!-- rtl-engines:end -->'),
      /one start and one end marker/,
    ],
    [
      'reversed markers',
      VALID.replace('<!-- rtl-engines:start -->', '@@')
        .replace('<!-- rtl-engines:end -->', '<!-- rtl-engines:start -->')
        .replace('@@', '<!-- rtl-engines:end -->'),
      /end marker comes before the start/,
    ],
    [
      'markers above the heading',
      sample([
        '<!-- rtl-engines:start -->',
        '',
        '<!-- rtl-engines:end -->',
        '',
        '## Supported engines',
        '',
        'Text.',
      ]),
      /inside the "## Supported engines" section/,
    ],
    [
      'markers in the next section',
      VALID.replace('<!-- rtl-engines:start -->', '')
        .replace('<!-- rtl-engines:end -->', '')
        .replace('Later text.', '<!-- rtl-engines:start -->\n\n<!-- rtl-engines:end -->'),
      /inside the "## Supported engines" section/,
    ],
    [
      'a marker that shares its line',
      VALID.replace('<!-- rtl-engines:start -->', 'See: <!-- rtl-engines:start -->'),
      /on a line of its own/,
    ],
  ];

  it.each(broken)('refuses %s, leaving the document as it was', (_name, input, message) => {
    const copy = `${input}`;
    expect(() => spliceRtlEngines(input, 'new body')).toThrow(message);
    expect(input).toBe(copy);
  });
});

describe('D3 and D4: the real document', () => {
  const doc = readFileSync(RTL_ENGINES_PATH, 'utf8');

  it('holds the heading once and each marker once, start first, inside the section', () => {
    const lines = doc.split('\n');
    const heading = lines.indexOf(RTL_ENGINES_HEADING);
    const next = lines.findIndex((line, index) => index > heading && /^#{1,2} /.test(line));
    expect(lines.filter((line) => line === RTL_ENGINES_HEADING)).toHaveLength(1);
    expect(doc.split(RTL_ENGINES_START)).toHaveLength(2);
    expect(doc.split(RTL_ENGINES_END)).toHaveLength(2);
    const start = lines.indexOf(RTL_ENGINES_START);
    const end = lines.indexOf(RTL_ENGINES_END);
    expect(heading).toBeGreaterThan(-1);
    expect(start).toBeGreaterThan(heading);
    expect(end).toBeGreaterThan(start);
    expect(next === -1 || end < next).toBe(true);
  });

  it('is fresh: the region says what RTL_SUPPORTED says (run `bun run docs:rtl-engines`)', () => {
    const body = renderRtlEngines(RTL_SUPPORTED);
    expect(doc).toContain(`${RTL_ENGINES_START}\n\n${body}\n\n${RTL_ENGINES_END}`);
    expect(spliceRtlEngines(doc, body)).toBe(doc);
  });
});

describe('D5: the link the gate will print', () => {
  it('is the literal path and fragment', () => {
    expect(RTL_SUPPORTED_DOC).toBe('docs/process/RIGHT-TO-LEFT.md#supported-engines');
  });

  it('names a file that exists, the one the generator writes', () => {
    const [file] = RTL_SUPPORTED_DOC.split('#');
    expect(existsSync(path.join(REPO_ROOT, file ?? ''))).toBe(true);
    expect(path.join(REPO_ROOT, file ?? '')).toBe(RTL_ENGINES_PATH);
  });

  it('points at a heading that appears exactly once', () => {
    const lines = readFileSync(RTL_ENGINES_PATH, 'utf8').split('\n');
    expect(lines.filter((line) => line === '## Supported engines')).toHaveLength(1);
  });
});
