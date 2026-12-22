/**
 * annotated-text.ts — what `annotated-reading` needs to know about its parsed text (E69): which
 * popup links are notes, the text as the learner reads it, the glossary words, and the nodes
 * to draw with notes hidden and hints marked. Pure. In the main bundle, through the static
 * part, so it stays small; the matcher is apart, in hint-ranges.ts.
 */
import { isParentNode, type RichTextNode, type TextNode } from '@/lo/rich-text/rich-text-nodes';

export type TextEntry = readonly RichTextNode[];

/** Row 1 of the Translation view's shared rows is the translation's title. */
const FIRST_ENTRY_ROW = 2;
/** The grid row of entry `index`, of the text or of its translation. */
export const entryRow = (index: number): number => index + FIRST_ENTRY_ROW;

/** Part of one entry, as [start, end) offsets into its `readText`. */
export interface HintRange {
  readonly entry: number;
  readonly start: number;
  readonly end: number;
}

const NOTE_LABEL = /^\[\d+\]$/;
/** Stands in for a hidden note, so the nodes after it keep their index and their state. */
const HIDDEN_NOTE: TextNode = { kind: 'text', value: '' };

/** A numbered note: a popup link whose whole label is a number in square brackets. */
function isNote(node: RichTextNode): boolean {
  return node.kind === 'modalLink' && NOTE_LABEL.test(readText(node.children).trim());
}

/** The words of `nodes` as read: no tags, no notes, `<br>` as "\n", any space as " ". */
export function readText(nodes: TextEntry): string {
  return nodes
    .map((node) => {
      if (node.kind === 'text') return node.value.replace(/\s/g, ' ');
      if (node.kind === 'break') return '\n';
      return isParentNode(node) && !isNote(node) ? readText(node.children) : '';
    })
    .join('');
}

const someNode = (nodes: TextEntry, test: (node: RichTextNode) => boolean): boolean =>
  nodes.some((node) => test(node) || (isParentNode(node) && someNode(node.children, test)));

/** Whether the text or its source line has a numbered note. */
export const hasNotes = (text: readonly TextEntry[], source: TextEntry = []): boolean =>
  [...text, source].some((nodes) => someNode(nodes, isNote));

export interface GlossaryWord {
  /** The hover card's id. */
  readonly target: string;
  /** The word as it stands in the text, for a card with no title. */
  readonly word: string;
}

/** Every hover word in the text, once each, in order of first use. */
export function collectGlossary(text: readonly TextEntry[]): readonly GlossaryWord[] {
  const visit = (nodes: TextEntry): GlossaryWord[] =>
    nodes.flatMap((node) => {
      if (node.kind === 'hoverTerm')
        return [{ target: node.target, word: readText(node.children) }];
      return isParentNode(node) ? visit(node.children) : [];
    });
  const words = text.flatMap(visit);
  return words.filter(
    ({ target }, index) => words.findIndex((other) => other.target === target) === index,
  );
}

/** Ranges in order, with overlapping ones joined. */
function joined(ranges: readonly HintRange[]): readonly HintRange[] {
  return [...ranges]
    .sort((a, b) => a.start - b.start)
    .reduce<readonly HintRange[]>((done, range) => {
      const last = done.at(-1);
      if (last === undefined || range.start > last.end) return [...done, range];
      return [...done.slice(0, -1), { ...last, end: Math.max(last.end, range.end) }];
    }, []);
}

/** One entry ready to draw: notes shown or hidden, `ranges` marked. */
export function presentEntry(
  nodes: TextEntry,
  ranges: readonly HintRange[],
  showNotes: boolean,
): TextEntry {
  const marks = joined(ranges);
  let at = 0;
  const visit = (list: TextEntry): TextEntry =>
    list.map((node): RichTextNode => {
      if (isNote(node)) return showNotes ? node : HIDDEN_NOTE;
      if (node.kind === 'break') {
        at += 1;
        return node;
      }
      if (node.kind === 'text') {
        const from = at;
        at += node.value.length;
        const marked = marks
          .map(
            ({ start, end }) => [Math.max(start, from) - from, Math.min(end, at) - from] as const,
          )
          .filter(([start, end]) => start < end);
        return marked.length === 0 ? node : { ...node, marked };
      }
      return isParentNode(node) ? { ...node, children: visit(node.children) } : node;
    });
  return visit(nodes);
}
