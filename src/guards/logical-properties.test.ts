/**
 * logical-properties.test.ts — guard j over the repository (RTL PR 4, spec §6.5).
 *
 * Course-content code under src/exercises/ and src/lo/ writes start and end, never left
 * and right, so that when a later PR gives content a `dir` it lays out in its own
 * direction. Every physical side that stays is an entry in
 * logical-properties-allowlist.ts, with its category and reason, and every entry must
 * still name a real site. The rules themselves are tested in the three
 * logical-properties-*.test.ts files beside this one.
 */
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOGICAL_PROPERTIES_ALLOWLIST } from './logical-properties-allowlist';
import { formatViolation, scopeFiles, sweep } from './logical-properties';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const result = sweep(ROOT, LOGICAL_PROPERTIES_ALLOWLIST);

describe('guard j: logical properties in course-content code', () => {
  it('no physical side is written outside the allowlist', () => {
    expect(
      result.violations.map(formatViolation),
      result.violations.map(formatViolation).join('\n'),
    ).toEqual([]);
  });

  it('every allowlist entry names exactly the sites it says', () => {
    expect(result.problems, result.problems.join('\n')).toEqual([]);
  });
});

describe('floors — a moved folder must fail loudly, not pass vacuously', () => {
  it('reads both folders and every kind of file', () => {
    const files = scopeFiles(ROOT);
    expect(files.length).toBeGreaterThanOrEqual(150);
    for (const prefix of ['src/exercises/', 'src/lo/'])
      expect(files.some((f) => f.startsWith(prefix))).toBe(true);
    for (const ext of ['.css', '.ts', '.tsx'])
      expect(files.some((f) => f.endsWith(ext))).toBe(true);
  });

  it('the allowlist is not empty, and every entry was used', () => {
    expect(LOGICAL_PROPERTIES_ALLOWLIST.length).toBeGreaterThan(0);
    expect(result.matched).toBe(LOGICAL_PROPERTIES_ALLOWLIST.reduce((n, e) => n + e.count, 0));
  });
});
