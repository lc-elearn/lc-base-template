/**
 * ModalBody — the popup's text: one `<p>` per authored paragraph, `lang` only on the
 * content. The `div` writes `lang` and no `dir`, so its LangProvider passes no `dir`
 * either: direction is inherited, as the DOM inherits it (RTL plan, second review, item 1).
 *
 * WHEN THE TEXT IS LONGER THAN THE WINDOW, THIS PART SCROLLS and the title and close
 * button above it stay put (ModalProvider caps the popup's height). Only then is it a tab
 * stop, named by the title: Safari does not let the keyboard scroll a box that cannot be
 * focused. A popup that fits stays as it was, with no extra stop and no clipping, so a
 * hover card near its edge can still reach past it. `group`, not `region`, as for the
 * rich-text table.
 *
 * The negative margins and matching padding take the scrolling box out to the popup's own
 * edges, so the scrollbar sits there and a focus outline on the text is not cut off.
 */
import { useLayoutEffect, useRef } from 'react';
import { LangProvider } from '@/components/lang/LangProvider';
import { cn } from '@/lib/utils';
import { RichTextEntries } from '../RichTextEntries';
import type { ModalContent } from './modal-context';
import { useOverflows } from './useOverflows';

/** `relative`: what is absolutely placed in the text (screen-reader words) scrolls with it. */
const SCROLL_CLASSES = [
  'modal-body-scroll relative overflow-y-auto overscroll-contain rounded-b-xl',
  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid focus-visible:outline-ring',
].join(' ');

interface ModalBodyProps {
  modal: ModalContent;
  /** The title's element id, which names the scrolling part. */
  titleId: string;
  /** Reached from a link in another popup, so the dialog was already open. */
  isFollowed: boolean;
}

export function ModalBody({ modal, titleId, isFollowed }: ModalBodyProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const scrolls = useOverflows(boxRef, contentRef);
  // Base UI places focus when the dialog opens, not when its text is replaced: the link
  // that was pressed is gone, and the keys would scroll nothing until the next Tab.
  useLayoutEffect(() => {
    if (isFollowed && scrolls) boxRef.current?.focus();
  }, [isFollowed, scrolls]);
  const entries = <RichTextEntries entries={modal.content} />;
  return (
    <div
      ref={boxRef}
      className={cn('-mx-4 -mt-2 -mb-4 min-h-0', scrolls && SCROLL_CLASSES)}
      {...(scrolls && { role: 'group', 'aria-labelledby': titleId, tabIndex: 0 })}
    >
      <div ref={contentRef} className="space-y-3 px-4 pt-2 pb-4" lang={modal.lang}>
        {modal.lang === undefined ? (
          entries
        ) : (
          <LangProvider lang={modal.lang}>{entries}</LangProvider>
        )}
      </div>
    </div>
  );
}
