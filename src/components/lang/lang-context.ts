/**
 * lang-context.ts — the language and direction of the content around an element, at
 * render time (RTL spec §4.2 item 4). The root is English and LTR, as the `<html>`
 * element is. A container in another language (a popup with `lang` today; engine and
 * block containers in PRs 9–13) provides its own through LangProvider, and so does every
 * LangSpan, so a span writes `dir` only where direction changes and implicit English is
 * marked wherever the context is not English. Pure render data: the same in the Bun
 * prerender and the client (hard constraint 4).
 *
 * The context and hook live here, apart from any component, so Fast Refresh's
 * `only-export-components` rule holds for every `.tsx` file in this folder.
 */
import { createContext, useContext } from 'react';
import { NATIVE_LANG } from '../../lib/lang';
import type { Direction } from '../../lib/title-text';

export interface ContentLang {
  readonly lang: string;
  readonly dir: Direction;
}

export const ROOT_CONTENT_LANG: ContentLang = { lang: NATIVE_LANG, dir: 'ltr' };

export const ContentLangContext = createContext<ContentLang>(ROOT_CONTENT_LANG);

export function useContentLang(): ContentLang {
  return useContext(ContentLangContext);
}
