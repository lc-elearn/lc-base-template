/**
 * TranslationView.tsx — a popup's paragraphs as a view (R4), each on the grid row of the entry it
 * translates (AnnotatedText.tsx). The title is a paragraph: the exercise sits under different
 * heading levels, and its tab already names the panel.
 */
import type { ReactNode } from 'react';
import { LangProvider } from '@/components/lang/LangProvider';
import { TitleText } from '@/components/lang/TitleText';
import { useModal } from '@/lo/rich-text/modal/modal-context';
import { RichText } from '@/lo/rich-text/RichText';
import { entryRow } from './annotated-text';

export function TranslationView({ modal: id }: { modal: string }) {
  const modal = useModal().modals[id];
  // The loader refuses an undeclared popup and anything but paragraphs.
  if (modal === undefined) return null;
  const inModalLang = (children: ReactNode) =>
    modal.lang === undefined ? children : <LangProvider lang={modal.lang}>{children}</LangProvider>;
  return (
    <>
      <p
        className="font-semibold"
        lang={typeof modal.title === 'string' ? modal.lang : undefined}
        style={{ gridRow: 1 }}
      >
        {typeof modal.title === 'string' ? modal.title : <TitleText value={modal.title} />}
      </p>
      {inModalLang(
        modal.content.map((entry, index) =>
          entry.kind === 'paragraph' ? (
            <p
              key={index}
              className="rich-text-paragraph"
              lang={modal.lang}
              style={{ gridRow: entryRow(index) }}
            >
              <RichText nodes={entry.children} />
            </p>
          ) : null,
        ),
      )}
    </>
  );
}
