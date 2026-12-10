/**
 * dist-compare.ts — compare two builds for an LTR regression check (RTL plan, review
 * item 7). Vite names assets `assets/<name>-<8-character hash>.<ext>`, so any change to a
 * bundle renames it and rewrites every HTML reference to it; a raw `diff -r` would call
 * that expected change a regression. Here hashes are dropped from paths before comparing:
 * HTML, CSS and other text must match exactly, binary files byte for byte, and the set
 * of files by name. Script content is expected to change, so changed scripts are listed
 * apart and do not count as a regression; the browser suite checks behaviour. Node only.
 *
 * A reference keeps the content it names (PR 204 review, Codex): inside text, a hashed
 * reference to anything but a script becomes `assets/<name>.<ext>#<digest>`, the digest
 * taken from the referenced file after the same normalisation, so a page that switches
 * from one stylesheet to another is a change even when both builds hold both files. A
 * reference to a script becomes its bare name, which identifies it only while no other
 * script loses its hash to the same name; when two do, the comparison reports the name
 * as ambiguous, which counts as a regression, rather than guess.
 */
import { createHash } from 'node:crypto';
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
  /** Text (after normalising) or bytes differ. */
  changed: string[];
  /** Scripts whose content differs: expected, reported, not a regression. */
  changedScripts: string[];
  /** Scripts that share a name once hashes are dropped, in either build: a regression. */
  ambiguous: string[];
}

/** `assets/main-B57rKLJH.js` → `assets/main.js`, wherever it appears in `text`. */
export const unhashAssets = (text: string): string => text.replace(HASHED_ASSET, '$1$2');

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

interface Build {
  /** Normalised path → the normalised contents of every file with that path, sorted. */
  byName: Map<string, string[]>;
  /** Script names that more than one file normalises to. */
  ambiguous: Set<string>;
}

const digestOf = (content: string): string =>
  createHash('sha256').update(content).digest('hex').slice(0, 16);

function readBuild(dir: string): Build {
  const paths = files(dir).map((path) => relative(dir, path).split(sep).join('/'));
  const onDisk = new Set(paths);
  const memo = new Map<string, string>();
  const visiting = new Set<string>();

  /** A file's content with every hashed reference made stable (see the header). */
  function normalised(path: string): string {
    const cached = memo.get(path);
    if (cached !== undefined) return cached;
    if (visiting.has(path)) throw new Error(`dist-compare: reference cycle through ${path}`);
    visiting.add(path);
    const bytes = readFileSync(join(dir, path));
    const content = TEXT.has(extname(path))
      ? bytes.toString('utf8').replace(HASHED_ASSET, (ref: string, stem: string, ext: string) => {
          const target = onDisk.has(ref) ? ref : undefined;
          if (!target || SCRIPT.has(ext)) return `${stem}${ext}`;
          return `${stem}${ext}#${digestOf(normalised(target))}`;
        })
      : bytes.toString('base64');
    visiting.delete(path);
    memo.set(path, content);
    return content;
  }

  const byName = new Map<string, string[]>();
  const count = new Map<string, number>();
  for (const path of paths) {
    const name = unhashAssets(path);
    byName.set(name, [...(byName.get(name) ?? []), normalised(path)].sort());
    count.set(name, (count.get(name) ?? 0) + 1);
  }
  const ambiguous = new Set(
    [...count].filter(([name, n]) => n > 1 && SCRIPT.has(extname(name))).map(([name]) => name),
  );
  return { byName, ambiguous };
}

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((x, i) => x === b[i]);

export function compareDist(before: string, after: string): DistComparison {
  const a = readBuild(before);
  const b = readBuild(after);
  const result: DistComparison = {
    missing: [],
    added: [],
    changed: [],
    changedScripts: [],
    ambiguous: [...new Set([...a.ambiguous, ...b.ambiguous])].sort(),
  };
  for (const name of [...new Set([...a.byName.keys(), ...b.byName.keys()])].sort()) {
    const left = a.byName.get(name);
    const right = b.byName.get(name);
    if (!right) result.missing.push(name);
    else if (!left) result.added.push(name);
    else if (!sameList(left, right)) {
      (SCRIPT.has(extname(name)) ? result.changedScripts : result.changed).push(name);
    }
  }
  return result;
}

/** True when anything but script content differs, or a script name is ambiguous. */
export const isRegression = (c: DistComparison): boolean =>
  c.missing.length + c.added.length + c.changed.length + c.ambiguous.length > 0;
