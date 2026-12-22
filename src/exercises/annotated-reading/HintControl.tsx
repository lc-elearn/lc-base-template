/**
 * HintControl.tsx — a question's Hint button and the lines it quotes (spec §5). The quote is in the
 * page at every width while the hint is on: seen when stacked, since the text may be off
 * screen, and for screen readers only when side by side. The live region is always there, so
 * the quote is announced as it arrives; it has no role, because the progress line is the
 * exercise's one `status`.
 */
import { Fragment } from 'react';
import { Button } from '@/components/ui/button';
import { TARGET_LANG } from '@/lib/lang';
import { readText, type TextEntry } from './annotated-text';

interface HintControlProps {
  label: string;
  snippets: readonly TextEntry[];
  isOn: boolean;
  onToggle: () => void;
  promptId: string;
  quoteId: string;
}

export function HintControl({
  label,
  snippets,
  isOn,
  onToggle,
  promptId,
  quoteId,
}: HintControlProps) {
  const lines = snippets.flatMap((snippet) => readText(snippet).split('\n'));
  return (
    <div className="mt-2">
      <Button
        type="button"
        variant="outline"
        // The hint that is on: side by side, nothing else shows whose lines are highlighted.
        className="aria-pressed:border-(--hint-mark-line) aria-pressed:bg-(--hint-mark) aria-pressed:hover:bg-(--hint-mark) dark:aria-pressed:border-(--hint-mark-line) dark:aria-pressed:bg-(--hint-mark)"
        size="sm"
        aria-pressed={isOn}
        aria-describedby={promptId}
        onClick={onToggle}
      >
        {label}
      </Button>
      <div aria-live="polite">
        {isOn ? (
          <blockquote
            id={quoteId}
            lang={TARGET_LANG}
            className="mt-2 border-s-2 border-border ps-3 text-sm @3xl/annotated-reading:sr-only"
          >
            {lines.map((line, index) => (
              <Fragment key={index}>
                {index === 0 ? null : <br />}
                {line}
              </Fragment>
            ))}
          </blockquote>
        ) : null}
      </div>
    </div>
  );
}
