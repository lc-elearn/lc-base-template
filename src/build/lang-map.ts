/**
 * lang-map.ts — the generated language map (RTL spec §14.1): resolve every collected tag,
 * report every failure with the files that use it, and write only on change.
 * Node only; relative imports only (AGENTS.md, hard constraint 1).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { loadCldr, type CldrData } from './cldr-data';
import { collectLangTags } from './lang-collect';
import { resolveLanguage } from './lang-resolve';

export interface LangMapEntry {
  tag: string;
  script: string;
  dir: 'ltr' | 'rtl';
}
export interface LangMap {
  cldr: string;
  tags: LangMapEntry[];
}

/** Where the map is written, relative to the project root. Git-ignored. */
export const LANG_MAP_PATH = 'src/generated/lang-map.json';
/** The hand-kept tags `src/` declares, relative to the project root. */
export const LANG_BASELINE_PATH = 'src/build/lang-baseline.json';

export function buildLangMap(
  cldr: CldrData,
  collected: ReadonlyMap<string, ReadonlySet<string>>,
): { map: LangMap; errors: string[] } {
  const tags: LangMapEntry[] = [];
  const errors: string[] = [];
  const sorted = [...collected].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  for (const [written, files] of sorted) {
    const where = [...files].sort().join(', ');
    const r = resolveLanguage(cldr, written);
    if (!r.ok) errors.push(`${where}: ${r.error}`);
    else if (r.tag !== written) errors.push(`${where}: write "${r.tag}", not "${written}"`);
    else tags.push({ tag: r.tag, script: r.script, dir: r.dir });
  }
  return { map: { cldr: cldr.version, tags }, errors };
}

export const serialiseLangMap = (map: LangMap): string => `${JSON.stringify(map, null, 2)}\n`;

/** Writes `text` to `path` unless the file already holds exactly it. True if written. */
export function writeIfChanged(path: string, text: string): boolean {
  if (existsSync(path) && readFileSync(path, 'utf8') === text) return false;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
  return true;
}

/**
 * Collect, resolve and write the map for the project at `root`. Never throws for a
 * content problem: invalid JSON and bad tags come back as errors, and the map on disk
 * keeps its last good version.
 */
export function regenerateLangMap(root: string): { changed: boolean; errors: string[] } {
  let collected: Map<string, Set<string>>;
  try {
    const baseline = JSON.parse(readFileSync(join(root, LANG_BASELINE_PATH), 'utf8')) as string[];
    collected = collectLangTags({ root, baseline });
  } catch (e) {
    return { changed: false, errors: [(e as Error).message] };
  }
  const { map, errors } = buildLangMap(loadCldr(), collected);
  if (errors.length > 0) return { changed: false, errors };
  return { changed: writeIfChanged(join(root, LANG_MAP_PATH), serialiseLangMap(map)), errors };
}
