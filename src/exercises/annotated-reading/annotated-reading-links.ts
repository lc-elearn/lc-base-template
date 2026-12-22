/**
 * annotated-reading-links.ts — checks what an `annotated-reading` exercise points at: its notes,
 * popup links, hover words and translation (spec §7). Run by the Node reader only, through
 * exercise-links.ts, so none of it reaches the browser.
 */
import type { ExercisePopups } from '@/lo/assemble-lo';
import {
  collectHoverTargets,
  collectModalTargets,
  type RichTextNode,
} from '@/lo/rich-text/rich-text-nodes';
import {
  AnnotatedReadingExerciseConfigSchema,
  type AnnotatedReadingContent,
} from './annotated-reading-schema';

function translationProblem(
  { text, translation }: AnnotatedReadingContent,
  { modals }: ExercisePopups,
): string | undefined {
  if (translation === undefined) return undefined;
  const modal = modals[translation.modal];
  if (modal === undefined) {
    return `its translation names popup "${translation.modal}", which lo.json does not declare`;
  }
  if (modal.content.some((entry) => entry.kind !== 'paragraph')) {
    return `its translation, popup "${modal.id}", may hold only paragraphs: one per entry of the text`;
  }
  const count = modal.content.length;
  if (count !== text.length && count !== text.length + 1) {
    return `its translation, popup "${modal.id}", has ${count} entries; the text needs ${text.length} or ${text.length + 1} (the last a credit line)`;
  }
  return undefined;
}

/** The first thing wrong with what the exercise links to, or undefined. */
export function annotatedReadingLinkProblem(
  config: unknown,
  popups: ExercisePopups,
): string | undefined {
  const { content } = AnnotatedReadingExerciseConfigSchema.parse(config);
  const inText = content.text.flat();
  const all: readonly RichTextNode[] = [...inText, ...(content.source ?? [])];

  const modal = collectModalTargets(all).find((id) => !(id in popups.modals));
  if (modal !== undefined) return `it links to popup "${modal}", which lo.json does not declare`;
  const hover = collectHoverTargets(all).find((id) => !(id in popups.hovers));
  if (hover !== undefined) return `it uses hover card "${hover}", which lo.json does not declare`;
  const empty = collectHoverTargets(inText).find((id) => popups.hovers[id].content.length === 0);
  if (empty !== undefined) {
    return `hover card "${empty}" has no definition to list in the glossary: give it a content line`;
  }
  return translationProblem(content, popups);
}
