/**
 * TitleText — a Title as markup (RTL spec §4.3). A segment with `lang` always goes through
 * LangSpan. Implicit English (a plain string, or a segment without `lang`) renders bare
 * where the context is English, so an LTR course's markup does not change, and through
 * LangSpan as `en` anywhere else, so it never inherits another language.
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
  const segments = typeof value === 'string' ? [{ text: value }] : value;
  // Index keys: segments are static authored config, never reordered.
  return segments.map(({ text, lang }, index) =>
    lang === undefined && context.lang === NATIVE_LANG ? (
      <Fragment key={index}>{text}</Fragment>
    ) : (
      <LangSpan key={index} lang={lang ?? NATIVE_LANG}>
        {text}
      </LangSpan>
    ),
  );
}
