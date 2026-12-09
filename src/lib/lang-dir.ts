/**
 * lang-dir.ts — a language tag's script and direction at run time (RTL spec §4.1, §14.1).
 *
 * Reads the map `bun run lang:map` generates before every dev, build and test run, so the
 * Bun prerender and the browser read the same answers (hard constraint 4). Never works a
 * direction out itself, and never guesses: a tag missing from the map throws.
 */
import generated from '../generated/lang-map.json';

export interface LangInfo {
  tag: string;
  script: string;
  dir: 'ltr' | 'rtl';
}
export interface LangMapFile {
  cldr: string;
  tags: readonly LangInfo[];
}

export function createLangLookup(map: LangMapFile): (tag: string) => LangInfo {
  const byTag = new Map(map.tags.map((entry) => [entry.tag, entry]));
  return (tag) => {
    const entry = byTag.get(tag);
    if (!entry) throw new Error(`"${tag}" is not in the language map; run "bun run lang:map"`);
    return entry;
  };
}

/** The generated map's answer for `tag`. Throws if the map lacks it. */
export const langInfo = createLangLookup(generated as LangMapFile);
