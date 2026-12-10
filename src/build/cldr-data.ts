/**
 * cldr-data.ts — the pinned CLDR tables the language resolver reads (RTL spec §4.1).
 *
 * Node only: reads `cldr-core` from node_modules at build time. Never imported by
 * browser code, which reads the generated map instead (src/lib/lang-dir.ts).
 * Relative imports only: reachable from vite.config.ts (AGENTS.md, hard constraint 1).
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

export interface CldrData {
  /** The cldr-core version, written into the generated map. */
  version: string;
  /** likelySubtags: "pa" → "pa-Guru-IN", "pa-PK" → "pa-Arab-PK", "und-PK" → "ur-Arab-PK". */
  likely: Readonly<Record<string, string>>;
  /** languageAlias: "iw" → "he", "prs" → "fa-AF", "sh" → "sr-Latn". */
  languageAlias: Readonly<Record<string, string>>;
  /** Every ISO 15924 script CLDR describes. */
  knownScripts: ReadonlySet<string>;
  /** The scripts CLDR marks right to left (`rtl: "YES"`). */
  rtlScripts: ReadonlySet<string>;
  /**
   * The scripts CLDR marks left to right (`rtl: "NO"`). A known script in neither set is
   * one CLDR marks UNKNOWN (Zyyy, Zinh, Zzzz, Brai): the resolver rejects it, never guesses.
   */
  ltrScripts: ReadonlySet<string>;
}

interface LikelyFile {
  supplemental: { likelySubtags: Record<string, string> };
}
interface AliasFile {
  supplemental: {
    metadata: { alias: { languageAlias: Record<string, { _replacement: string }> } };
  };
}
interface ScriptFile {
  scriptMetadata: Record<string, { rtl?: string }>;
}

const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;

export function loadCldr(): CldrData {
  const root = dirname(createRequire(import.meta.url).resolve('cldr-core/package.json'));
  const { version } = readJson<{ version: string }>(join(root, 'package.json'));
  const likely = readJson<LikelyFile>(join(root, 'supplemental/likelySubtags.json')).supplemental
    .likelySubtags;
  const aliases = readJson<AliasFile>(join(root, 'supplemental/aliases.json')).supplemental.metadata
    .alias.languageAlias;
  const scripts = readJson<ScriptFile>(join(root, 'scriptMetadata.json')).scriptMetadata;
  return {
    version,
    likely,
    languageAlias: Object.fromEntries(
      Object.entries(aliases).map(([from, { _replacement }]) => [from, _replacement]),
    ),
    knownScripts: new Set(Object.keys(scripts)),
    rtlScripts: new Set(Object.keys(scripts).filter((s) => scripts[s].rtl === 'YES')),
    ltrScripts: new Set(Object.keys(scripts).filter((s) => scripts[s].rtl === 'NO')),
  };
}
