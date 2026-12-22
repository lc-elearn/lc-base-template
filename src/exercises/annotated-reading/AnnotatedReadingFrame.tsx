/** AnnotatedReadingFrame.tsx — the grid the static page and the engine both draw in (E69). */
import type { CSSProperties, ReactNode } from 'react';
import './annotated-reading.css';

export type AnnotatedReadingView = 'comprehension' | 'glossary' | 'translation';

/** The title's row and the last row (the source line, and the translation's credit). */
const EXTRA_ROWS = 2;

interface AnnotatedReadingFrameProps {
  view: AnnotatedReadingView;
  entryCount: number;
  children: ReactNode;
}

export function AnnotatedReadingFrame({ view, entryCount, children }: AnnotatedReadingFrameProps) {
  const style = { '--annotated-reading-rows': entryCount + EXTRA_ROWS } as CSSProperties;
  return (
    <div className="annotated-reading">
      <div className="annotated-reading-grid" data-view={view} style={style}>
        {children}
      </div>
    </div>
  );
}
