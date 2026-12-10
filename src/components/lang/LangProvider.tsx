/**
 * LangProvider — tells everything inside a container what the DOM already says about it.
 * Renders no element: the container carries the attributes, and this keeps the render
 * context equal to them. Pass exactly what the container writes: its `lang`, and its
 * `dir` only if it writes one. A `lang` attribute does not set direction, so without a
 * `dir` the direction is inherited from the parent context, as the DOM inherits it
 * (second review, item 1). Never derive `dir` from `lang` here.
 */
import { useMemo, type ReactNode } from 'react';
import type { Direction } from '@/lib/title-text';
import { useContentLang, ContentLangContext } from './lang-context';

interface LangProviderProps {
  lang: string;
  /** The `dir` the same container writes, if any; otherwise inherited. */
  dir?: Direction;
  children: ReactNode;
}

export function LangProvider({ lang, dir, children }: LangProviderProps) {
  const parent = useContentLang();
  const value = useMemo(() => ({ lang, dir: dir ?? parent.dir }), [lang, dir, parent.dir]);
  return <ContentLangContext.Provider value={value}>{children}</ContentLangContext.Provider>;
}
