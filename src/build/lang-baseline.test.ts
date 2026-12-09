/**
 * lang-baseline.test.ts — the hand-kept baseline against what `src/` really declares
 * (RTL spec §14.2; PR 1 review, item 4).
 *
 * The baseline feeds the language map, so checking the map against the baseline proves
 * nothing. This test reads `src/` itself, independently of the baseline, and fails both
 * ways: a tag `src/` declares that the baseline lacks, and a baseline tag nothing declares.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import baseline from './lang-baseline.json';

const SRC = join(import.meta.dirname, '..');

/**
 * A `lang`, `languageCode` or `…Lang` key or attribute with a literal string value. The
 * value starts with a letter, so `${TARGET_LANG}` and regex text are not read as tags,
 * while a malformed literal (`ar_EG`) still is.
 */
const DECLARATION =
  /\b(?:lang|languageCode|[a-z]+Lang)["']?\s*[:=]\s*\{?\s*(["'`])([A-Za-z][^"'`\s]*)\1/g;

/**
 * The one exclusion: the resolver's and the map's own tests. Their tags are inputs to the
 * functions under test (deliberately invalid ones included), never rendered or looked up.
 */
const RESOLVER_TESTS = /^build\/lang-[a-z-]+\.test\.ts$/;
const SKIPPED_DIRS = new Set(['generated']);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      return SKIPPED_DIRS.has(relative(SRC, path)) ? [] : sourceFiles(path);
    }
    return /\.(?:tsx?|json)$/.test(name) ? [path] : [];
  });
}

function declaredTags(): Map<string, string[]> {
  const declared = new Map<string, string[]>();
  for (const path of sourceFiles(SRC)) {
    const file = relative(SRC, path).split(sep).join('/');
    if (RESOLVER_TESTS.test(file)) continue;
    for (const m of readFileSync(path, 'utf8').matchAll(DECLARATION)) {
      declared.set(m[2], [...(declared.get(m[2]) ?? []), file]);
    }
  }
  return declared;
}

describe('src/build/lang-baseline.json', () => {
  const declared = declaredTags();

  it('finds declarations in src at all (the scan is not silently empty)', () => {
    expect(declared.get('es')?.length ?? 0).toBeGreaterThan(0);
  });

  it('lists every tag src declares', () => {
    const missing = [...declared].filter(([tag]) => !baseline.includes(tag));
    expect(missing.map(([tag, files]) => `${tag} (${[...new Set(files)].join(', ')})`)).toEqual([]);
  });

  it('lists nothing src no longer declares', () => {
    expect(baseline.filter((tag) => !declared.has(tag))).toEqual([]);
  });

  it('is sorted, without repeats', () => {
    expect(baseline).toEqual([...new Set(baseline)].sort());
  });
});
