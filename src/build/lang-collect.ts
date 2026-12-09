/**
 * lang-collect.ts — every language tag a course uses (RTL spec §14.2).
 *
 * Reads raw JSON structurally and never runs the Zod schemas: the schemas will consult
 * the language map, so the map must be buildable without them. Node only; relative
 * imports only (AGENTS.md, hard constraint 1).
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/** Where `en`, the interface language, comes from in an error message. */
export const INTERFACE_SOURCE = '(interface language)';
/** Where a baseline tag comes from in an error message. */
export const BASELINE_SOURCE = '(src/build/lang-baseline.json)';

const ATTR = /\blang\s*=\s*(["'])([^"']+)\1/g;
const isLangKey = (key: string) => key === 'lang' || key === 'languageCode' || /Lang$/.test(key);

export interface CollectOptions {
  root: string;
  /** Tags `src/` code and fixtures declare (src/build/lang-baseline.json). */
  baseline: readonly string[];
  /** Extra folders to scan, relative to root (the active profile, from PR 6). */
  extraDirs?: readonly string[];
}

function jsonFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return jsonFiles(path);
    return name.endsWith('.json') ? [path] : [];
  });
}

/** Tag → the files that use it. Throws, naming the file, on JSON that does not parse. */
export function collectLangTags(options: CollectOptions): Map<string, Set<string>> {
  const found = new Map<string, Set<string>>();
  const add = (tag: string, source: string) =>
    found.set(tag, (found.get(tag) ?? new Set<string>()).add(source));

  const walk = (value: unknown, file: string, key?: string): void => {
    if (typeof value === 'string') {
      if (key && isLangKey(key)) add(value, file);
      for (const m of value.matchAll(ATTR)) add(m[2], file);
    } else if (Array.isArray(value)) {
      value.forEach((v) => walk(v, file));
    } else if (value && typeof value === 'object') {
      for (const [k, v] of Object.entries(value)) walk(v, file, k);
    }
  };

  const files = [
    join(options.root, 'course.json'),
    ...jsonFiles(join(options.root, 'lo-config')),
    ...(options.extraDirs ?? []).flatMap((d) => jsonFiles(join(options.root, d))),
  ].filter((path) => existsSync(path));

  for (const path of files.sort()) {
    const file = relative(options.root, path).split(sep).join('/');
    let json: unknown;
    try {
      json = JSON.parse(readFileSync(path, 'utf8'));
    } catch (e) {
      throw new Error(`${file}: invalid JSON (${(e as Error).message})`, { cause: e });
    }
    walk(json, file);
  }
  add('en', INTERFACE_SOURCE);
  options.baseline.forEach((tag) => add(tag, BASELINE_SOURCE));
  return found;
}
