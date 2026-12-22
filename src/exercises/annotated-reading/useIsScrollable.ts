/**
 * useIsScrollable.ts — whether the text is taller than its column may be (E69). A column that
 * scrolls must be reachable by keyboard. One that fits must not be an empty tab stop, and must
 * not clip: a hover card under a two-line text hangs out below it.
 *
 * It measures the entries, not `scrollHeight`, which an open hover card would add to.
 */
import { useEffect, useState, type RefObject } from 'react';

/** Rounding between the entries' fractional heights and the column's whole pixels. */
const TOLERANCE_PX = 1;

function isTextTaller(column: HTMLElement): boolean {
  // No limit when stacked and in the Translation view: the column takes the text's height.
  if (getComputedStyle(column).maxBlockSize === 'none') return false;
  const boxes = [...column.children].map((entry) => entry.getBoundingClientRect());
  if (boxes.length === 0) return false;
  const height = Math.max(...boxes.map((box) => box.bottom)) - boxes[0].top;
  return height > column.clientHeight + TOLERANCE_PX;
}

/**
 * Undefined until measured. `contentKey` changes when the content may have, with no change of
 * the element's size.
 */
export function useIsScrollable(
  ref: RefObject<HTMLElement | null>,
  contentKey: string,
): boolean | undefined {
  const [isScrollable, setIsScrollable] = useState<boolean>();
  useEffect(() => {
    const element = ref.current;
    if (element === null || typeof ResizeObserver === 'undefined') return;
    // The observer also reports once on observing, which is the first measurement.
    const observer = new ResizeObserver(() => setIsScrollable(isTextTaller(element)));
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, contentKey]);
  return isScrollable;
}
