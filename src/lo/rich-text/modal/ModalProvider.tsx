/**
 * ModalProvider — owns the open-modal id and renders the ONE dialog for the page.
 *
 * Deliberately NOT a document-level click delegation. The carry-forward rule
 * (FUTURE_PROJECTS.md §262 item 6) prescribes a single capture-phase listener that
 * resolves `.modal-link` clicks, but that rule exists BECAUSE the reference injects
 * raw HTML, leaving React unable to own the click. We parse authored HTML into React
 * (spec R1), so the link IS a component: a global listener would be strictly worse
 * here — untyped, harder to test, and re-reading DOM attributes we already decoded.
 * The rule's intent (resolve in one place, never wire per render) is what this
 * provider preserves.
 *
 * Base UI's Dialog supplies the accessible behaviour — focus trap, Escape to close,
 * focus restored to the trigger, `role="dialog"` + `aria-modal` — so none of that is
 * re-implemented here (spec §8).
 *
 * Spec: docs/specs/lo-rich-text-modals.md §7, §8.
 */
import { useCallback, useId, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { TitleText } from '@/components/lang/TitleText';
import { ModalBody } from './ModalBody';
import { ModalContext, type ModalContent, type ModalContextValue } from './modal-context';

interface ModalProviderProps {
  /** Every modal the LO declares, keyed by id. */
  modals: Readonly<Record<string, ModalContent>>;
  children: ReactNode;
}

/**
 * Never taller than the window, less the 1rem the vendored popup already keeps at each
 * side; the body scrolls inside (ModalBody). Overridden here, not in `src/components/ui/`,
 * which belongs to the shadcn CLI (the `TabSet` precedent). A flex column, because the
 * body has to shrink while the header keeps its height.
 */
const POPUP_CLASSES = 'flex max-h-[calc(100%-2rem)] flex-col';

/**
 * The dialog's title. A plain string renders exactly as before, read as the modal's
 * language (the legacy rule). A segmented title sits outside the body `div`, so it gets
 * no `lang` and its segments follow the root context: untagged English is bare, a tagged
 * segment gets its span (RTL spec §4.3).
 */
function ModalTitle({ modal, id }: { modal: ModalContent; id: string }) {
  return typeof modal.title === 'string' ? (
    <DialogTitle id={id} lang={modal.lang}>
      {modal.title}
    </DialogTitle>
  ) : (
    <DialogTitle id={id}>
      <TitleText value={modal.title} />
    </DialogTitle>
  );
}

/** The open popup, and whether a link in another popup led to it. */
interface OpenedModal {
  openId: string | null;
  isFollowed: boolean;
}

const NONE_OPEN: OpenedModal = { openId: null, isFollowed: false };

export function ModalProvider({ modals, children }: ModalProviderProps) {
  const [{ openId, isFollowed }, setOpened] = useState<OpenedModal>(NONE_OPEN);
  const titleId = useId();

  const open = useCallback(
    (id: string) => setOpened((last) => ({ openId: id, isFollowed: last.openId !== null })),
    [],
  );
  const close = useCallback(() => setOpened(NONE_OPEN), []);

  const value = useMemo<ModalContextValue>(
    () => ({ modals, openId, open, close }),
    [modals, openId, open, close],
  );

  const openModal = openId === null ? undefined : modals[openId];

  return (
    <ModalContext.Provider value={value}>
      {children}
      {/* One host for the whole page. `DialogDescription` is required by the
          primitive's a11y contract but the body carries the prose, so it names the
          modal's purpose instead of duplicating content. */}
      <Dialog open={openModal !== undefined} onOpenChange={(next) => !next && close()}>
        {openModal !== undefined && (
          <DialogContent className={POPUP_CLASSES}>
            <DialogHeader className="shrink-0">
              <ModalTitle modal={openModal} id={titleId} />
              <DialogDescription className="sr-only">
                Extra information about <TitleText value={openModal.title} />
              </DialogDescription>
            </DialogHeader>
            <ModalBody
              key={openModal.id}
              modal={openModal}
              titleId={titleId}
              isFollowed={isFollowed}
            />
          </DialogContent>
        )}
      </Dialog>
    </ModalContext.Provider>
  );
}
