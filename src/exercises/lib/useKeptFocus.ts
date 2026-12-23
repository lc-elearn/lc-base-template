/**
 * useKeptFocus.ts — keeps a keyboard user's place when the button they pressed goes away
 * (2026-12-23). Show answers and Reset remove themselves and a completed Check disables
 * itself; the browser then drops focus to <body>, and the next Tab starts the page again.
 *
 * Focus goes to the button's ROW, not to another button. The row is always there, even
 * when Reset leaves Check disabled or the engine has no Check, and Enter does nothing on
 * it: a held Enter repeats, so focus on Reset after Show answers would wipe the answers
 * just shown.
 *
 * Mouse users see no change. A click made by a key has `detail` 0 and only that one moves
 * focus, and the row is focusable only while it holds focus, so clicking its empty space
 * does nothing. The page does not scroll, unless the row is out of the window: a button pressed
 * while the page is still scrolling to it stops that scroll when it goes.
 * A screen reader that sends its press as a pointer click (`detail` 1) looks like a mouse,
 * so it is left as it was.
 * `focusVisible`: Firefox draws no outline on scripted focus once the button is gone.
 */
import { type MouseEvent, type RefObject, useLayoutEffect, useRef } from 'react';

function isInWindow(element: HTMLElement): boolean {
  const { top, bottom } = element.getBoundingClientRect();
  return top >= 0 && bottom <= window.innerHeight;
}

function focusWithoutTabStop(element: HTMLElement): void {
  const release = () => {
    // Switching window also fires blur, but the element is still the active one.
    if (document.activeElement === element) return;
    element.removeAttribute('tabindex');
    element.removeEventListener('blur', release);
  };
  element.tabIndex = -1;
  element.addEventListener('blur', release);
  element.focus({ preventScroll: isInWindow(element), focusVisible: true });
}

/** The row's ref, and a wrapper for each of its buttons' handlers. */
export function useKeptFocus<Row extends HTMLElement>(): {
  rowRef: RefObject<Row | null>;
  keepFocus: (handler: () => void) => (event: MouseEvent<HTMLElement>) => void;
} {
  const rowRef = useRef<Row>(null);
  const pressedRef = useRef<HTMLElement | null>(null);

  // No dependencies: the press's own render decides whether the button survived it.
  useLayoutEffect(() => {
    const pressed = pressedRef.current;
    pressedRef.current = null;
    if (!pressed || !rowRef.current) return;
    if (pressed.isConnected && !pressed.matches(':disabled')) return;
    // Only focus that was lost: never take it from somewhere the learner has moved to.
    const active = document.activeElement;
    if (active && active !== document.body && active !== pressed) return;
    focusWithoutTabStop(rowRef.current);
  });

  const keepFocus = (handler: () => void) => (event: MouseEvent<HTMLElement>) => {
    pressedRef.current = event.detail === 0 ? event.currentTarget : null;
    handler();
  };

  return { rowRef, keepFocus };
}
