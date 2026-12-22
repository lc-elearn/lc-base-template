/**
 * ShowcasePopups.tsx — the popups and hover cards the showcase fixtures point at (E69). A lesson
 * gets them from lo.json; a fixture has no lesson, so the showcase and the guards that render
 * fixtures wrap them in this.
 */
import type { ReactNode } from 'react';
import {
  annotatedReadingHovers,
  annotatedReadingModals,
} from '@/exercises/annotated-reading/annotated-reading.fixture';
import { HoverProvider } from '@/lo/rich-text/hover/hover-context';
import { ModalProvider } from '@/lo/rich-text/modal/ModalProvider';

export function ShowcasePopups({ children }: { children: ReactNode }) {
  return (
    <ModalProvider modals={annotatedReadingModals}>
      <HoverProvider hovers={annotatedReadingHovers}>{children}</HoverProvider>
    </ModalProvider>
  );
}
