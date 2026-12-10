/**
 * title-text.ts — a Title as text (RTL spec §4.5). Two functions, never one:
 *
 * - `plainText`: the segments joined, no control characters. For comparisons, uniqueness,
 *   ids, `data-label` and error messages.
 * - `displayText`: the same text, each segment whose direction differs from the context's
 *   wrapped in an isolate (RLI or LRI … PDI). For plain-text display sinks only: the page
 *   `<title>` and `<meta name="description">`. Markup goes through `TitleText` instead.
 *
 * A segment without `lang` is English. Isolates are generated here and never stored
 * (guard i, PR 3, rejects them in content).
 */
import type { Title } from '../config/title-schema';
import { langInfo } from './lang-dir';
import { NATIVE_LANG } from './lang';

export type Direction = 'ltr' | 'rtl';

const LRI = '⁦';
const RLI = '⁧';
const PDI = '⁩';

export function plainText(title: Title): string {
  return typeof title === 'string' ? title : title.map((segment) => segment.text).join('');
}

export function displayText(title: Title, context: Direction): string {
  const segments = typeof title === 'string' ? [{ text: title }] : title;
  return segments
    .map(({ text, lang }) => {
      const { dir } = langInfo(lang ?? NATIVE_LANG);
      if (dir === context) return text;
      return `${dir === 'rtl' ? RLI : LRI}${text}${PDI}`;
    })
    .join('');
}
