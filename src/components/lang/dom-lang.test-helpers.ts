/**
 * dom-lang.test-helpers.ts — shared by the language tests (lang.test.tsx and the popup
 * tests): render markup into a real DOM, then read the language and direction an
 * element gets from its ancestry alone, as a browser would (RTL spec R11: attributes
 * only, never layout).
 */
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

/** `element`'s server markup, parsed into a detached container (needs a DOM environment). */
export function renderDom(element: ReactElement): { container: HTMLDivElement } {
  const container = document.createElement('div');
  container.innerHTML = renderToStaticMarkup(element);
  return { container };
}

/** The language the DOM gives `element`: its nearest `lang`, else the page's `en`. */
export const domLang = (element: Element): string =>
  element.closest('[lang]')?.getAttribute('lang') ?? 'en';

/** The direction the DOM gives `element`: its nearest `dir`, else the page's `ltr`. */
export const domDir = (element: Element): string =>
  element.closest('[dir]')?.getAttribute('dir') ?? 'ltr';
