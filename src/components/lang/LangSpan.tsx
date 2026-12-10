/**
 * LangSpan — the one renderer for explicit language (RTL spec §4.3, §4.4): a title
 * segment, or a rich-text `<span lang>`. Writes `lang` always and `dir` only when the
 * language's direction differs from its context's, which isolates it from the text
 * around it. Its children see its language.
 */
import type { ReactNode } from 'react';
import { langInfo } from '@/lib/lang-dir';
import { LangProvider } from './LangProvider';
import { useContentLang } from './lang-context';

export function LangSpan({ lang, children }: { lang: string; children: ReactNode }) {
  const context = useContentLang();
  const { dir } = langInfo(lang);
  return (
    <span lang={lang} dir={dir === context.dir ? undefined : dir}>
      {/* The span's direction is `dir` in the DOM either way: written, or inherited
          because it equals the context's. */}
      <LangProvider lang={lang} dir={dir}>
        {children}
      </LangProvider>
    </span>
  );
}
