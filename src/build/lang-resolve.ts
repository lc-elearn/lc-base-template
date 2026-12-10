/**
 * lang-resolve.ts — a language tag to { script, dir } (RTL spec §4.1, §14.4, §14.5).
 *
 * Two functions, kept apart on purpose:
 * - inferLikelyScript: what CLDR's likely subtags say, nothing more (pa → Guru).
 * - resolveLanguage: our policy on top (pa → error: write pa-Guru or pa-Arab).
 * Node only, build time. The browser never runs this; it reads the generated map.
 */
import type { CldrData } from './cldr-data';

export type ParsedTag =
  | { ok: true; language: string; script?: string; region?: string }
  | { ok: false; error: string };

export type Resolution =
  | { ok: true; tag: string; script: string; dir: 'ltr' | 'rtl' }
  | { ok: false; error: string };

/** CLDR's "undetermined" language: a fallback key in likelySubtags, not a language. */
export const UNDETERMINED = 'und';

/** The one form a course may write: language[-Script][-REGION]. */
const SUPPORTED = /^([a-z]{2,3})(?:-([a-z]{4}))?(?:-([a-z]{2}|\d{3}))?$/i;

/**
 * Well-formed BCP 47 (RFC 5646 §2.1), grandfathered tags aside: language with extended
 * subtags, script, region, variants, extensions, private use; or private use alone.
 */
const WELL_FORMED =
  /^(?:(?:[a-z]{2,3}(?:-[a-z]{3}){0,3}|[a-z]{4,8})(?:-[a-z]{4})?(?:-(?:[a-z]{2}|\d{3}))?(?:-(?:[a-z\d]{5,8}|\d[a-z\d]{3}))*(?:-[a-wyz\d](?:-[a-z\d]{2,8})+)*(?:-x(?:-[a-z\d]{1,8})+)?|x(?:-[a-z\d]{1,8})+)$/i;

const EXAMPLES = 'for example "ar", "pa-Arab" or "ar-EG"';

export function parseTag(tag: string): ParsedTag {
  const m = SUPPORTED.exec(tag);
  if (m) {
    const [, language, script, region] = m;
    return {
      ok: true,
      language: language.toLowerCase(),
      ...(script && { script: script[0].toUpperCase() + script.slice(1).toLowerCase() }),
      ...(region && { region: region.toUpperCase() }),
    };
  }
  if (!WELL_FORMED.test(tag)) {
    return {
      ok: false,
      error: `"${tag}" is not a well-formed BCP 47 language tag; write language[-Script][-REGION], ${EXAMPLES}`,
    };
  }
  return {
    ok: false,
    error: `"${tag}" is well-formed BCP 47, but the course accepts only language[-Script][-REGION], with no extended language, variant, extension or private-use subtags; ${EXAMPLES}`,
  };
}

const scriptOf = (likely: string | undefined): string | undefined => likely?.split('-')[1];

/** Raw CLDR: the language–region entry if there is one, else the bare language's. */
export function inferLikelyScript(
  cldr: CldrData,
  language: string,
  region?: string,
): string | undefined {
  const regional = region ? scriptOf(cldr.likely[`${language}-${region}`]) : undefined;
  return regional ?? scriptOf(cldr.likely[language]);
}

/** CLDR's direction for a script; undefined when CLDR marks it UNKNOWN or omits it. */
function directionOf(cldr: CldrData, script: string): 'ltr' | 'rtl' | undefined {
  if (cldr.rtlScripts.has(script)) return 'rtl';
  if (cldr.ltrScripts.has(script)) return 'ltr';
  return undefined;
}

const LANGUAGE_KEY = /^([a-z]{2,3})(?:-(?:[A-Z]{2}|\d{3}))?$/;

/** Every script CLDR's bare and language–region entries give each language, `und` aside. */
function scriptsByLanguage(cldr: CldrData): Map<string, Set<string>> {
  const scripts = new Map<string, Set<string>>();
  for (const [key, value] of Object.entries(cldr.likely)) {
    const language = LANGUAGE_KEY.exec(key)?.[1];
    const script = scriptOf(value);
    if (!language || language === UNDETERMINED || !script) continue;
    scripts.set(language, (scripts.get(language) ?? new Set<string>()).add(script));
  }
  return scripts;
}

/**
 * Languages whose bare and regional likely subtags give scripts of both directions.
 * Skips `und`: its keys (und-PK → ur, und-IR → fa) span many languages, and the policy
 * rejects `und` on its own terms.
 */
export function ambiguousLanguages(cldr: CldrData): ReadonlyMap<string, readonly string[]> {
  const both = [...scriptsByLanguage(cldr)].filter(
    ([, s]) => new Set([...s].map((x) => directionOf(cldr, x) ?? 'unknown')).size > 1,
  );
  return new Map(both.map(([language, s]) => [language, [...s].sort()]));
}

const ambiguousCache = new WeakMap<CldrData, ReadonlyMap<string, readonly string[]>>();
function ambiguousScripts(cldr: CldrData, language: string): readonly string[] | undefined {
  let found = ambiguousCache.get(cldr);
  if (!found) {
    found = ambiguousLanguages(cldr);
    ambiguousCache.set(cldr, found);
  }
  return found.get(language);
}

const fail = (written: string, why: string): { ok: false; error: string } => ({
  ok: false,
  error: `"${written}": ${why}`,
});

/** Success only when CLDR states the script's direction; UNKNOWN is an error, never LTR. */
function done(cldr: CldrData, written: string, tag: string, script: string): Resolution {
  const dir = directionOf(cldr, script);
  if (!dir) {
    return fail(
      written,
      `script "${script}": its direction is unknown in CLDR, so the course cannot lay it out; name a script with a known direction, ${EXAMPLES}`,
    );
  }
  return { ok: true, tag, script, dir };
}

/** Steps 1–2: syntax, then aliases. A replacement brings every subtag it carries. */
function canonical(cldr: CldrData, written: string): ParsedTag {
  const parsed = parseTag(written);
  if (!parsed.ok) return parsed;
  const alias = cldr.languageAlias[parsed.language];
  if (alias === undefined) return parsed;
  const replaced = parseTag(alias);
  if (!replaced.ok) {
    return fail(
      written,
      `CLDR replaces "${parsed.language}" with "${alias}", which the course cannot use`,
    );
  }
  return {
    ok: true,
    language: replaced.language,
    ...((parsed.script ?? replaced.script) && { script: parsed.script ?? replaced.script }),
    ...((parsed.region ?? replaced.region) && { region: parsed.region ?? replaced.region }),
  };
}

/** Our policy: steps 1–6 of spec §4.1. The only function the language map uses. */
export function resolveLanguage(cldr: CldrData, written: string): Resolution {
  const c = canonical(cldr, written);
  if (!c.ok) return c;
  const { language, script, region } = c;
  const tag = [language, script, region].filter(Boolean).join('-');

  if (language === UNDETERMINED) {
    return fail(
      written,
      '"und" means undetermined, which is not a course language; name the language, for example "ar"',
    );
  }
  if (cldr.likely[language] === undefined) {
    return fail(written, `language "${language}" is not in the pinned CLDR data`);
  }
  // Step 3: an explicit script wins.
  if (script) {
    if (!cldr.knownScripts.has(script)) return fail(written, `unknown script "${script}"`);
    return done(cldr, written, tag, script);
  }
  // Step 4: an exact language–region entry decides.
  const regional = region ? scriptOf(cldr.likely[`${language}-${region}`]) : undefined;
  if (regional) return done(cldr, written, tag, regional);
  // Step 5: the ambiguity check, before any bare fallback.
  const both = ambiguousScripts(cldr, language);
  if (both) {
    return fail(
      written,
      `"${language}" is written in scripts of both directions; add an explicit script subtag (${both.map((s) => `${language}-${s}`).join(' or ')})`,
    );
  }
  // Step 6: the bare language's likely script.
  const bare = scriptOf(cldr.likely[language]);
  if (!bare) return fail(written, `CLDR gives no script for "${language}"`);
  return done(cldr, written, tag, bare);
}
