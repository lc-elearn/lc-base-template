// @vitest-environment happy-dom
/**
 * visible-room.test.ts — which ancestors limit where a hover card can show (E69). Sizes are
 * given by hand, since there is no layout here; e2e/hover-card-room.spec.ts has the real thing.
 */
import { afterEach, beforeEach, expect, test } from 'vitest';
import { visibleRoom } from './hover-card-placement';

/** A 200 × 100 box at (50, 40), with `style`, holding the element to measure. */
function inBox(style: string): Element {
  const box = document.createElement('div');
  box.style.cssText = style;
  box.getBoundingClientRect = () => new DOMRect(50, 40, 200, 100);
  Object.defineProperties(box, { clientWidth: { value: 200 }, clientHeight: { value: 100 } });
  const child = document.createElement('span');
  box.append(child);
  document.body.append(box);
  return child;
}

beforeEach(() => {
  Object.defineProperties(document.documentElement, {
    clientWidth: { value: 800, configurable: true },
    clientHeight: { value: 600, configurable: true },
  });
});
afterEach(() => {
  document.body.replaceChildren();
});

test('is the window when nothing around the card clips', () => {
  const room = visibleRoom(inBox('overflow-x: visible; overflow-y: visible'));
  expect(room).toEqual({ left: 0, top: 0, right: 800, bottom: 600 });
});

test('a scrolling column limits the card on every side', () => {
  const room = visibleRoom(inBox('overflow-x: auto; overflow-y: auto'));
  expect(room).toEqual({ left: 50, top: 40, right: 250, bottom: 140 });
});

test('an accordion, which only clips, limits its height alone', () => {
  const room = visibleRoom(inBox('overflow-x: clip; overflow-y: clip'));
  expect(room).toEqual({ left: 0, top: 40, right: 800, bottom: 140 });
});
