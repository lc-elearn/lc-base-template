/**
 * useOverflows — is the content taller than the box that holds it? True while it is.
 * Thin DOM wiring: measured before paint and again whenever either one changes size (the
 * window shrinks, text zoom grows the lines). `offsetHeight`, not the box's
 * `scrollHeight`, so an open hover card, which is absolutely placed, does not count.
 */
import { useLayoutEffect, useState, type RefObject } from 'react';

export function useOverflows(
  boxRef: RefObject<HTMLElement | null>,
  contentRef: RefObject<HTMLElement | null>,
): boolean {
  const [overflows, setOverflows] = useState(false);
  useLayoutEffect(() => {
    const box = boxRef.current;
    const content = contentRef.current;
    if (!box || !content) return;
    // Both heights are rounded, so one pixel over may be no more than the rounding.
    const measure = () => setOverflows(content.offsetHeight > box.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    observer.observe(content);
    return () => observer.disconnect();
  }, [boxRef, contentRef]);
  return overflows;
}
