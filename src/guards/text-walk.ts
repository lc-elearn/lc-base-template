/**
 * text-walk.ts — walks one course's authored JSON through the text-field map
 * (text-fields.ts) for guard i (RTL PR 3, plan revision 4, Checkpoint 2).
 *
 * For every string leaf it finds the field's rule, or reports the leaf as unclassified.
 * For every rich-text field it runs the load's own parser (`parseRichText`,
 * `parseRichTextEntry`) and collects what the parser decodes: text, spoken labels and
 * retained attribute values. A field the parser rejects is reported, never read as plain
 * text, because the cross-repository scan has no load to catch it.
 *
 * It does not decide which rules apply; text-sweep.ts does. It never decodes a plain field:
 * React renders those as written.
 *
 * Node only; relative imports only (AGENTS.md, hard constraint 1).
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { toPosixPath } from '../build/posix-path';
import { parseRichText } from '../lo/rich-text/parse-rich-text';
import { parseRichTextEntry } from '../lo/rich-text/parse-rich-text-entry';
import type { RichTextEntry, RichTextNode } from '../lo/rich-text/rich-text-nodes';
import { ASSET_KEYS, loConfigFiles } from './asset-existence';
import { type FieldRule, fileKindOf, patternOf, ruleFor, rulesFor } from './text-fields';

type JsonPath = readonly (string | number)[];

/** One string value in a file, with where it sits and the rule that classifies it. */
export interface TextLeaf {
  /** Repo-relative path, forward slashes. */
  readonly file: string;
  readonly path: JsonPath;
  /** `content.cards[].target`: the path with indices dropped, as rules are written. */
  readonly pattern: string;
  readonly value: string;
  /** Undefined when no rule matches: an `unclassified-field` problem. */
  readonly rule: FieldRule | undefined;
  /** True when the key holding it is one of guard d's `ASSET_KEYS` (an asset path). */
  readonly isAssetPath: boolean;
  /**
   * For a title segment's `text`: the segment's own `lang`, if it has one. An untagged
   * segment is English (title-schema.ts); this is undefined for it.
   */
  readonly segmentLang?: string;
  /** For a leaf of `modal.json` or `hover.json`: the popup's own `lang`, if it has one. */
  readonly popupLang?: string;
}

/**
 * What a rich-text parser decoded out of one leaf. `text` and `label` are words a learner
 * reads or hears; `attribute` is a retained value (a URL, a target, an audio path).
 */
export interface DecodedValue {
  readonly leaf: TextLeaf;
  readonly kind: 'text' | 'label' | 'attribute';
  /** For `attribute` and `label`: which one (`href`, `data-audio-label`, …). */
  readonly name?: string;
  readonly value: string;
  /**
   * The `lang` of the innermost language span around it, if any. Set on entering a span
   * and dropped on leaving it, so text after a nested span takes its parent's language
   * again (RTL spec §4.4).
   */
  readonly spanLang?: string;
}

/** A rich-text field the load's parser rejects. */
export interface InvalidRichText {
  readonly leaf: TextLeaf;
  readonly message: string;
}

export interface WalkResult {
  readonly leaves: readonly TextLeaf[];
  readonly decoded: readonly DecodedValue[];
  readonly invalid: readonly InvalidRichText[];
}

/** `/content/cards/3/target`, the pointer a report names. */
export function pointerOf(leafPath: JsonPath): string {
  return leafPath.map((part) => `/${String(part)}`).join('');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Every string leaf under `value`, in document order, with its JSON path. */
function stringLeaves(value: unknown, at: JsonPath = []): [JsonPath, string][] {
  if (typeof value === 'string') return [[at, value]];
  if (Array.isArray(value))
    return value.flatMap((entry, index) => stringLeaves(entry, [...at, index]));
  if (isRecord(value)) {
    return Object.entries(value).flatMap(([key, entry]) => stringLeaves(entry, [...at, key]));
  }
  return [];
}

/** Every leaf of one parsed file, classified by the map. */
export function classifyFile(file: string, json: unknown): TextLeaf[] {
  const kind = fileKindOf(file);
  const type = isRecord(json) ? json.type : undefined;
  const rules = kind === undefined ? undefined : rulesFor(kind, type);
  const popupLang =
    (kind === 'modal' || kind === 'hover') && isRecord(json) && typeof json.lang === 'string'
      ? json.lang
      : undefined;
  return stringLeaves(json).map(([leafPath, value]) => {
    const pattern = patternOf(leafPath);
    const key = leafPath.at(-1);
    const rule = rules === undefined ? undefined : ruleFor(rules, pattern);
    const segmentLang =
      rule?.format === 'title' && key === 'text' ? langOfSegment(json, leafPath) : undefined;
    return {
      file,
      path: leafPath,
      pattern,
      value,
      rule,
      isAssetPath: typeof key === 'string' && (ASSET_KEYS as readonly string[]).includes(key),
      ...(segmentLang === undefined ? {} : { segmentLang }),
      ...(popupLang === undefined ? {} : { popupLang }),
    };
  });
}

/** The `lang` beside a segment's `text` at `leafPath`, if it is a string. */
function langOfSegment(json: unknown, leafPath: JsonPath): string | undefined {
  const segment = leafPath
    .slice(0, -1)
    .reduce<unknown>(
      (at, part) =>
        isRecord(at) || Array.isArray(at) ? (at as Record<string, unknown>)[part] : undefined,
      json,
    );
  return isRecord(segment) && typeof segment.lang === 'string' ? segment.lang : undefined;
}

/** What a list of inline nodes decodes to, depth first. */
function fromNodes(
  leaf: TextLeaf,
  nodes: readonly RichTextNode[],
  spanLang?: string,
): DecodedValue[] {
  const inSpan = spanLang === undefined ? {} : { spanLang };
  const attribute = (name: string, value: string): DecodedValue => ({
    leaf,
    kind: 'attribute',
    name,
    value,
    ...inSpan,
  });
  const inside = (children: readonly RichTextNode[]) => fromNodes(leaf, children, spanLang);
  return nodes.flatMap((node): DecodedValue[] => {
    switch (node.kind) {
      case 'text':
        return [{ leaf, kind: 'text', value: node.value, ...inSpan }];
      case 'break':
        return [];
      case 'strong':
      case 'em':
        return inside(node.children);
      case 'lang':
        return fromNodes(leaf, node.children, node.lang);
      case 'link':
        return [attribute('href', node.href), ...inside(node.children)];
      case 'modalLink':
        return [attribute('data-modal-target', node.target), ...inside(node.children)];
      case 'hoverTerm':
        return [attribute('data-hover-target', node.target), ...inside(node.children)];
      case 'audio':
        return [
          attribute('data-audio', node.soundFile),
          ...(node.label === undefined
            ? []
            : [
                {
                  leaf,
                  kind: 'label' as const,
                  name: 'data-audio-label',
                  value: node.label,
                  ...inSpan,
                },
              ]),
        ];
    }
  });
}

/** What one rich-text entry decodes to: every entry kind the entry parser returns. */
function fromEntry(leaf: TextLeaf, entry: RichTextEntry): DecodedValue[] {
  switch (entry.kind) {
    case 'paragraph':
    case 'heading':
      return fromNodes(leaf, entry.children);
    case 'list':
      return entry.items.flatMap((item) => fromNodes(leaf, item));
    case 'table':
      return [
        ...fromNodes(leaf, entry.caption),
        ...[...entry.head, ...entry.body].flat().flatMap((cell) => fromNodes(leaf, cell.children)),
      ];
    case 'audioPlayer':
      return [
        { leaf, kind: 'attribute', name: 'data-audio-player', value: entry.soundFile },
        { leaf, kind: 'label', name: 'data-audio-label', value: entry.label },
      ];
  }
}

/** Parse one rich-text leaf the way the load does: popups alone may hold an `<h3>`. */
function decodeLeaf(leaf: TextLeaf): DecodedValue[] {
  const format = leaf.rule?.format;
  if (format === 'inline') return fromNodes(leaf, parseRichText(leaf.value, leaf.file));
  if (format === 'entries') {
    const headings = fileKindOf(leaf.file) === 'modal';
    return fromEntry(leaf, parseRichTextEntry(leaf.value, leaf.file, { headings }));
  }
  return [];
}

/** Classify every leaf of one file and decode its rich-text fields. */
export function walkFile(file: string, json: unknown): WalkResult {
  const leaves = classifyFile(file, json);
  const decoded: DecodedValue[] = [];
  const invalid: InvalidRichText[] = [];
  for (const leaf of leaves) {
    try {
      decoded.push(...decodeLeaf(leaf));
    } catch (error) {
      invalid.push({ leaf, message: (error as Error).message });
    }
  }
  return { leaves, decoded, invalid };
}

/** The files guard i sweeps: every JSON file under `lo-config/`, and `course.json`. */
export function courseFiles(repoRoot: string): string[] {
  const courseJson = path.join(repoRoot, 'course.json');
  return [...loConfigFiles(repoRoot), ...(existsSync(courseJson) ? [courseJson] : [])];
}

/** Walk a whole course. Throws, naming the file, on JSON that does not parse. */
export function walkCourse(repoRoot: string): WalkResult {
  const results = courseFiles(repoRoot).map((full) => {
    const file = toPosixPath(path.relative(repoRoot, full));
    let json: unknown;
    try {
      json = JSON.parse(readFileSync(full, 'utf-8'));
    } catch (error) {
      throw new Error(`${file}: ${(error as Error).message}`, { cause: error });
    }
    return walkFile(file, json);
  });
  return {
    leaves: results.flatMap((result) => result.leaves),
    decoded: results.flatMap((result) => result.decoded),
    invalid: results.flatMap((result) => result.invalid),
  };
}
