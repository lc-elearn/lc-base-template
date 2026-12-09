/**
 * dist-compare.ts — compare two builds for an LTR regression check (RTL plan, review
 * item 7). Vite names assets `assets/<name>-<8-character hash>.<ext>`, so any change to a
 * bundle renames it and rewrites every HTML reference to it; a raw `diff -r` would call
 * that expected change a regression. Here hashes are dropped from paths and from text
 * before comparing: HTML, CSS and other text must match exactly, binary files byte for
 * byte, and the set of files by name. Script content is expected to change, so changed
 * scripts are listed apart and do not count as a regression; the browser suite checks
 * behaviour. Node only.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';

const HASHED_ASSET = /(assets\/[^"'\s()?#]+?)-[A-Za-z0-9_-]{8}(\.[a-z0-9]+)/g;
const TEXT = new Set(['.html', '.css', '.svg', '.txt', '.json', '.xml', '.webmanifest', '.md']);
const SCRIPT = new Set(['.js', '.mjs']);

export interface DistComparison {
  /** In the first build only. */
  missing: string[];
  /** In the second build only. */
  added: string[];
  /** Text (after dropping hashes) or bytes differ. */
  changed: string[];
  /** Scripts whose content differs: expected, reported, not a regression. */
  changedScripts: string[];
}

/** `assets/main-B57rKLJH.js` → `assets/main.js`, wherever it appears in `text`. */
export const unhashAssets = (text: string): string => text.replace(HASHED_ASSET, '$1$2');

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

/** Normalised path → the normalised contents of every file with that path, sorted. */
function index(dir: string): Map<string, string[]> {
  const byName = new Map<string, string[]>();
  for (const path of files(dir)) {
    const name = unhashAssets(relative(dir, path).split(sep).join('/'));
    const bytes = readFileSync(path);
    const ext = extname(name);
    const content = TEXT.has(ext) ? unhashAssets(bytes.toString('utf8')) : bytes.toString('base64');
    byName.set(name, [...(byName.get(name) ?? []), content].sort());
  }
  return byName;
}

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((x, i) => x === b[i]);

export function compareDist(before: string, after: string): DistComparison {
  const a = index(before);
  const b = index(after);
  const result: DistComparison = { missing: [], added: [], changed: [], changedScripts: [] };
  for (const name of [...new Set([...a.keys(), ...b.keys()])].sort()) {
    const left = a.get(name);
    const right = b.get(name);
    if (!right) result.missing.push(name);
    else if (!left) result.added.push(name);
    else if (!sameList(left, right)) {
      (SCRIPT.has(extname(name)) ? result.changedScripts : result.changed).push(name);
    }
  }
  return result;
}

/** True when anything but script content differs. */
export const isRegression = (c: DistComparison): boolean =>
  c.missing.length + c.added.length + c.changed.length > 0;
