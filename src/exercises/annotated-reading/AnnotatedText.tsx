/**
 * AnnotatedText.tsx — the text of an `annotated-reading` exercise and its source line (E69), used
 * by the static page and by the engine. Each entry names its grid row, which only counts in
 * the Translation view, where entry N lines up with translation N; row 1 there is the title.
 */
import { LangProvider } from '@/components/lang/LangProvider';
import { TARGET_LANG } from '@/lib/lang';
import { RichText } from '@/lo/rich-text/RichText';
import { entryRow, presentEntry, type HintRange, type TextEntry } from './annotated-text';
import './annotated-reading.css';

interface AnnotatedTextProps {
  text: readonly TextEntry[];
  source?: TextEntry;
  showNotes?: boolean;
  ranges?: readonly HintRange[];
}

export function AnnotatedText({
  text,
  source,
  showNotes = false,
  ranges = [],
}: AnnotatedTextProps) {
  return (
    <>
      <LangProvider lang={TARGET_LANG}>
        {text.map((nodes, index) => (
          <p
            // Static authored config, never reordered — index keys are stable.
            key={index}
            className="rich-text-paragraph"
            lang={TARGET_LANG}
            style={{ gridRow: entryRow(index) }}
          >
            <RichText
              nodes={presentEntry(
                nodes,
                ranges.filter((range) => range.entry === index),
                showNotes,
              )}
            />
          </p>
        ))}
      </LangProvider>
      {source === undefined ? null : (
        <p
          className="rich-text-paragraph text-sm text-muted-foreground"
          style={{ gridRow: entryRow(text.length) }}
        >
          <RichText nodes={presentEntry(source, [], showNotes)} />
        </p>
      )}
    </>
  );
}
