/**
 * AnnotatedReadingStatic.tsx — the text of an `annotated-reading` exercise before its engine
 * loads, or with no JavaScript at all (spec §6), with `children` where the panel will be. The
 * same grid as the engine, with room kept for its buttons, so the text does not jump.
 *
 * In the main bundle: it reads the config by hand, not with the Zod schema. A config it cannot
 * read shows `children` alone; the build has refused it already, and the engine names the fault.
 */
import type { ReactNode } from 'react';
import { parseRichText } from '@/lo/rich-text/parse-rich-text';
import { AnnotatedReadingFrame } from './AnnotatedReadingFrame';
import { AnnotatedText } from './AnnotatedText';
import { collectGlossary, hasNotes, type TextEntry } from './annotated-text';

interface StaticContent {
  readonly text: readonly TextEntry[];
  readonly source?: TextEntry;
  readonly hasTranslation: boolean;
}

function readContent(config: unknown): StaticContent | undefined {
  const content = (config as { content?: Record<string, unknown> } | null)?.content;
  const { text, source, translation } = content ?? {};
  if (!Array.isArray(text) || text.length === 0) return undefined;
  try {
    return {
      text: text.map((entry) => parseRichText(String(entry))),
      ...(typeof source === 'string' ? { source: parseRichText(source) } : {}),
      hasTranslation: translation !== undefined,
    };
  } catch {
    return undefined;
  }
}

interface AnnotatedReadingStaticProps {
  config: unknown;
  children: ReactNode;
}

export function AnnotatedReadingStatic({ config, children }: AnnotatedReadingStaticProps) {
  const content = readContent(config);
  if (content === undefined) return <>{children}</>;
  const { text, source, hasTranslation } = content;
  return (
    <AnnotatedReadingFrame view="comprehension" entryCount={text.length}>
      {hasNotes(text, source) ? <div className="annotated-reading-notes" /> : null}
      <div className="annotated-reading-text">
        <AnnotatedText text={text} source={source} />
      </div>
      {hasTranslation || collectGlossary(text).length > 0 ? (
        <div className="annotated-reading-views" />
      ) : null}
      <div className="annotated-reading-panel">{children}</div>
    </AnnotatedReadingFrame>
  );
}
