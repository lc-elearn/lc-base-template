/**
 * text-language.ts — the effective language of every piece of authored text, and where
 * it came from (RTL PR 3, Checkpoint 3; RTL spec §§4.2–4.4, 8.1; plan revision 4).
 *
 * A piece of text gets a language and a SOURCE:
 *   - `explicit`: a language span's `lang`, a title segment's `lang`, a popup's `lang`.
 *   - `implicit`: the field's own language from the text-field map (text-fields.ts):
 *     the course language for a course-language field, English for an English field, a
 *     plain title or an untagged segment (PR 2: untagged means English).
 *   - `unresolved`: a hover card with no `lang` that no term uses. It renders inline, in
 *     the language of the place that holds its term, and there is none; no language is
 *     invented for it.
 *
 * Popups (plan, "Popup and hover-card traversal"): a modal opens in a portal, so its
 * language never depends on where it was opened: `modal.lang`, else English. A hover
 * card with its own `lang` takes it; without one it takes the language of EACH place
 * its term is used (a language span around the term, else that field's language), and
 * is checked once per distinct context. A hover term inside a hover card is reported, as
 * the load reports it, and not followed. Nothing here recurses: a modal's language is its
 * own, so a cycle of modal links needs no visiting.
 *
 * Node only; relative imports only (AGENTS.md, hard constraint 1).
 */
import { langInfo } from '../lib/lang-dir';
import { fileKindOf } from './text-fields';
import type { DecodedValue, TextLeaf, WalkResult } from './text-walk';

export type LangSource = 'explicit' | 'implicit' | 'unresolved';

/** A language and where it came from. `lang` is undefined only when unresolved. */
export interface LangContext {
  readonly lang: string | undefined;
  readonly source: LangSource;
}

/** One piece of text in one context: what the language rules read. */
export interface LanguageRun {
  readonly leaf: TextLeaf;
  readonly value: string;
  readonly context: LangContext;
  /** The decoded value it came from, or undefined for a plain field (the leaf itself). */
  readonly from?: DecodedValue;
}

/** A `lang` that the generated language map lacks (it would fail the load). */
export interface UnknownLang {
  readonly leaf: TextLeaf;
  readonly message: string;
}

/** A hover term inside a hover card, which the load refuses (assemble-lo.ts). */
export interface HoverInHover {
  readonly leaf: TextLeaf;
}

export interface LanguageResult {
  readonly runs: readonly LanguageRun[];
  readonly unknownLangs: readonly UnknownLang[];
  readonly hoverInHover: readonly HoverInHover[];
}

const ENGLISH: LangContext = { lang: 'en', source: 'implicit' };
const UNRESOLVED: LangContext = { lang: undefined, source: 'unresolved' };
const explicit = (lang: string): LangContext => ({ lang, source: 'explicit' });

/** `lo-config/<lesson>/…` → `<lesson>`; popups and their users meet inside one lesson. */
const lessonOf = (file: string): string | undefined => /^lo-config\/([^/]+)\//.exec(file)?.[1];

/** A hover card's id from its file, `lo-config/<lesson>/hovers/<id>/hover.json`. */
const hoverIdOf = (file: string): string | undefined =>
  /^lo-config\/[^/]+\/hovers\/([^/]+)\/hover\.json$/.exec(file)?.[1];

/** True for the `text` of a title segment (`title[].text`), false for a plain title. */
const isSegment = (leaf: TextLeaf): boolean => leaf.path.at(-1) === 'text';

/**
 * The contexts a leaf's text sits in before any span inside it: one, except for a hover
 * card with no `lang`, which has one per usage context (or none: unresolved).
 */
function baseContexts(
  leaf: TextLeaf,
  courseLang: string,
  hoverUsages: ReadonlyMap<string, readonly LangContext[]>,
): readonly LangContext[] {
  const rule = leaf.rule;
  if (rule === undefined || rule.language === 'none') return [];
  if (leaf.fieldLang !== undefined) return [explicit(leaf.fieldLang)];
  if (rule.language === 'course') return [{ lang: courseLang, source: 'implicit' }];
  if (rule.language === 'english') return [ENGLISH];
  // Titles and popup titles: a segment is its own `lang`, else English (PR 2).
  if (rule.format === 'title' && isSegment(leaf)) {
    return [leaf.segmentLang === undefined ? ENGLISH : explicit(leaf.segmentLang)];
  }
  if (rule.language === 'title') return [ENGLISH];
  // A popup's plain title, or its content (the legacy popup rule, title-schema.ts).
  if (leaf.popupLang !== undefined) return [explicit(leaf.popupLang)];
  if (fileKindOf(leaf.file) === 'modal') return [ENGLISH];
  const usages = hoverUsages.get(`${lessonOf(leaf.file)}/${hoverIdOf(leaf.file)}`) ?? [];
  return usages.length > 0 ? usages : [UNRESOLVED];
}

/** The context of one decoded value: its innermost span's `lang` wins. */
const within = (value: DecodedValue, base: LangContext): LangContext =>
  value.spanLang === undefined ? base : explicit(value.spanLang);

const keyOf = (context: LangContext): string => `${context.source}:${context.lang ?? ''}`;

/** One entry per distinct context. */
function distinct(contexts: readonly LangContext[]): LangContext[] {
  const seen = new Map<string, LangContext>();
  for (const context of contexts) seen.set(keyOf(context), context);
  return [...seen.values()];
}

/** Every hover term outside hover cards, as `lesson/id` → the contexts it is used in. */
function hoverUsagesOf(walk: WalkResult, courseLang: string): Map<string, LangContext[]> {
  const usages = new Map<string, LangContext[]>();
  const none = new Map<string, readonly LangContext[]>();
  for (const value of walk.decoded) {
    if (value.name !== 'data-hover-target' || fileKindOf(value.leaf.file) === 'hover') continue;
    const key = `${lessonOf(value.leaf.file)}/${value.value}`;
    const contexts = baseContexts(value.leaf, courseLang, none).map((base) => within(value, base));
    usages.set(key, distinct([...(usages.get(key) ?? []), ...contexts]));
  }
  return usages;
}

/** A segment's or popup's `lang` the language map lacks, at the `lang` leaf itself. */
function unknownLangs(walk: WalkResult): UnknownLang[] {
  return walk.leaves.flatMap((leaf) => {
    const isSegmentLang = leaf.rule?.format === 'title' && leaf.path.at(-1) === 'lang';
    const isPopupLang =
      leaf.path.length === 1 && leaf.path[0] === 'lang' && leaf.popupLang !== undefined;
    const isFieldLang = leaf.pattern === 'content.questionsLang';
    if (!isSegmentLang && !isPopupLang && !isFieldLang) return [];
    try {
      langInfo(leaf.value);
      return [];
    } catch (error) {
      return [{ leaf, message: (error as Error).message }];
    }
  });
}

/**
 * Every piece of text the language rules read, each with its effective language and
 * source; plus the `lang` values the map lacks and the hover terms inside hover cards.
 *
 * @param courseLang The course's `languageCode`.
 */
export function languageRuns(walk: WalkResult, courseLang: string): LanguageResult {
  const hoverUsages = hoverUsagesOf(walk, courseLang);
  const decodedBy = new Map<TextLeaf, DecodedValue[]>();
  for (const value of walk.decoded) {
    decodedBy.set(value.leaf, [...(decodedBy.get(value.leaf) ?? []), value]);
  }
  const runs = walk.leaves.flatMap((leaf): LanguageRun[] => {
    const bases = baseContexts(leaf, courseLang, hoverUsages);
    const isRich = leaf.rule?.format === 'inline' || leaf.rule?.format === 'entries';
    if (!isRich) return bases.map((context) => ({ leaf, value: leaf.value, context }));
    const words = (decodedBy.get(leaf) ?? []).filter((value) => value.kind !== 'attribute');
    return bases.flatMap((base) =>
      words.map((value) => ({
        leaf,
        value: value.value,
        context: within(value, base),
        from: value,
      })),
    );
  });
  const hoverInHover = walk.decoded
    .filter(
      (value) => value.name === 'data-hover-target' && fileKindOf(value.leaf.file) === 'hover',
    )
    .map(({ leaf }) => ({ leaf }));
  return { runs, unknownLangs: unknownLangs(walk), hoverInHover };
}
