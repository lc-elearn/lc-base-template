/**
 * TitleText — a Title as markup (RTL spec §4.3). A segment with `lang` always goes through
 * LangSpan. Implicit English (a plain string, or a segment without `lang`) renders bare
 * where the context is English and LTR, so an LTR course's markup does not change, and through
 * LangSpan as `en` anywhere else, so it never inherits another language or direction.
 *
 * The legacy plain-string popup title (title-schema.ts) does not come here: ModalProvider
 * and HoverTerm keep rendering it as before.
 */
import { Fragment } from 'react';
import type { Title } from '@/config/title-schema';
import { NATIVE_LANG } from '@/lib/lang';
import { LangSpan } from './LangSpan';
import { useContentLang } from './lang-context';

export function TitleText({ value }: { value: Title }) {
  const context = useContentLang();
  // Bare only where the DOM already reads it as English, left to right. A `lang`
  // attribute does not set direction, so an English context can inherit RTL (an English
  // hover card inside an Arabic span); there the segment needs its own span and `dir`.
  const isBareEnglish = context.lang === NATIVE_LANG && context.dir === 'ltr';
  const segments = typeof value === 'string' ? [{ text: value }] : value;
  // Index keys: segments are static authored config, never reordered.
  return segments.map(({ text, lang }, index) =>
    lang === undefined && isBareEnglish ? (
      <Fragment key={index}>{text}</Fragment>
    ) : (
      <LangSpan key={index} lang={lang ?? NATIVE_LANG}>
        {text}
      </LangSpan>
    ),
  );
}

/**
 * A Title inside a flex container (the header's brand link, a select's value and option),
 * where each child is a flex item and the container's gap would land between segments
 * the author joined. A segmented title is wrapped in one `<span>`, so it stays one inline
 * run; a plain string renders exactly as `TitleText` does, so existing markup is unchanged.
 */
export function TitleRun({ value }: { value: Title }) {
  return typeof value === 'string' ? (
    <TitleText value={value} />
  ) : (
    <span>
      <TitleText value={value} />
    </span>
  );
}
