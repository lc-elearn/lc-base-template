/**
 * hint-ranges.ts — find a quoted hint in the text (spec §4). Used by the schema, so a hint that
 * is missing or ambiguous fails the build, and by the view, so both agree on what is
 * highlighted. Runs of spaces count as one and spaces beside a line break do not count;
 * everything else must match exactly.
 */
import { readText, type HintRange, type TextEntry } from './annotated-text';

export type HintMatch =
  | { readonly kind: 'match'; readonly range: HintRange }
  | { readonly kind: 'none' }
  | { readonly kind: 'many'; readonly count: number };

/** `raw` with its spacing folded, and where each kept character stood in `raw`. */
function fold(raw: string): { text: string; at: readonly number[] } {
  const kept: { char: string; at: number }[] = [];
  const dropSpace = () => {
    if (kept.at(-1)?.char === ' ') kept.pop();
  };
  Array.from({ length: raw.length }, (_, at) => at).forEach((at) => {
    const char = raw[at];
    if (char === '\n') dropSpace();
    const last = kept.at(-1)?.char;
    if (char === ' ' && (last === undefined || last === ' ' || last === '\n')) return;
    kept.push({ char, at });
  });
  dropSpace();
  return { text: kept.map(({ char }) => char).join(''), at: kept.map(({ at }) => at) };
}

/** Every place `needle` starts in `text`, overlapping ones included. */
function startsOf(text: string, needle: string): readonly number[] {
  const starts: number[] = [];
  for (let at = text.indexOf(needle); at !== -1; at = text.indexOf(needle, at + 1)) starts.push(at);
  return starts;
}

/** Where `snippet` stands in `text`: once, nowhere, or in several places. */
export function matchSnippet(text: readonly TextEntry[], snippet: TextEntry): HintMatch {
  const needle = fold(readText(snippet)).text.replace(/^\n+|\n+$/g, '');
  if (needle === '') return { kind: 'none' };
  const found = text.flatMap((nodes, entry) => {
    const folded = fold(readText(nodes));
    return startsOf(folded.text, needle).map((start) => ({
      entry,
      start: folded.at[start],
      end: folded.at[start + needle.length - 1] + 1,
    }));
  });
  const [range] = found;
  if (range === undefined) return { kind: 'none' };
  return found.length === 1 ? { kind: 'match', range } : { kind: 'many', count: found.length };
}

/** The ranges of a question's snippets. The schema has checked that each occurs once. */
export function hintRanges(
  text: readonly TextEntry[],
  hint: readonly TextEntry[],
): readonly HintRange[] {
  return hint.flatMap((snippet) => {
    const match = matchSnippet(text, snippet);
    return match.kind === 'match' ? [match.range] : [];
  });
}
