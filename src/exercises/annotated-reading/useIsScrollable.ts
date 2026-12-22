/**
 * useIsScrollable.ts — whether an element has more content than it shows. A scrolling text column
 * must be reachable by keyboard; one that fits must not be an empty tab stop (E69).
 */
import { useEffect, useState, type RefObject } from 'react';

/** `contentKey` changes when the content may have, with no change of the element's size. */
export function useIsScrollable(ref: RefObject<HTMLElement | null>, contentKey: string): boolean {
  const [isScrollable, setIsScrollable] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (element === null || typeof ResizeObserver === 'undefined') return;
    // The observer also reports once on observing, which is the first measurement.
    const observer = new ResizeObserver(() => {
      const scrolls = getComputedStyle(element).overflowY === 'auto';
      setIsScrollable(scrolls && element.scrollHeight > element.clientHeight);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, contentKey]);
  return isScrollable;
}
