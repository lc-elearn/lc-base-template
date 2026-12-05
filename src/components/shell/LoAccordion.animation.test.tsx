// @vitest-environment happy-dom
/**
 * LoAccordion's close animation, driven through a fake Web Animations API so the test
 * decides when an animation finishes. The static-markup tests beside this one
 * (LoAccordion.test.tsx) cover structure; this file covers timing.
 *
 * The bug it locks out: when the close animation ended, the browser dropped the 0px it
 * was holding while `open` was still set, so the body sprang back to full height until
 * React removed `open` in a later task. A frame painted in that gap showed the content
 * again for a moment before it vanished: most visible on slower Windows laptops.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import LoAccordion from './LoAccordion';

interface FakeAnimation {
  finished: Promise<void>;
  playState: string;
  cancel: () => void;
  finish: () => void;
}

let animations: FakeAnimation[] = [];
let root: Root | undefined;

function fakeAnimate(): FakeAnimation {
  let resolve = () => {};
  let reject: (reason: unknown) => void = () => {};
  const finished = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  finished.catch(() => {}); // a cancelled animation rejects; that is expected here
  const animation: FakeAnimation = {
    finished,
    playState: 'running',
    cancel: vi.fn(() => {
      if (animation.playState === 'running') reject(new DOMException('cancelled', 'AbortError'));
      animation.playState = 'idle';
    }),
    finish: () => {
      animation.playState = 'finished';
      resolve();
    },
  };
  animations = [...animations, animation];
  return animation;
}

beforeEach(() => {
  animations = [];
  Object.defineProperty(Element.prototype, 'animate', {
    configurable: true,
    writable: true,
    value: vi.fn(fakeAnimate),
  });
});

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
});

function mountOpen(): { details: HTMLDetailsElement; summary: HTMLElement } {
  const container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  act(() =>
    root?.render(
      <LoAccordion id="acc" title="Title" defaultOpen>
        <p>Body</p>
      </LoAccordion>,
    ),
  );
  const details = container.querySelector('details');
  const summary = container.querySelector('summary');
  if (details === null || summary === null) throw new Error('accordion not rendered');
  // happy-dom toggles <details> as the click bubbles past it, before React's listener
  // at the root can cancel it; a browser toggles only after the whole dispatch. Cancel
  // the native toggle here so `open` reflects the component alone, as in a browser.
  details.addEventListener('click', (event) => event.preventDefault(), { capture: true });
  return { details, summary };
}

/** Let every queued microtask run, but no task (no timers, no React scheduler task). */
async function drainMicrotasks(): Promise<void> {
  for (let i = 0; i < 10; i += 1) await Promise.resolve();
}

describe('LoAccordion close animation', () => {
  test('the accordion is closed as soon as the close animation ends, with no gap', async () => {
    const { details, summary } = mountOpen();
    act(() => summary.click());
    expect(details.open).toBe(true); // still open while the body collapses

    const closing = animations.at(-1);
    if (closing === undefined) throw new Error('no close animation started');
    closing.finish();
    // Not inside act(): a frame can paint after these microtasks, so `open` must
    // already be gone by then rather than waiting for React's next task.
    await drainMicrotasks();

    expect(details.open).toBe(false);
  });

  test('the close animation holds the body at 0px until the accordion has closed', () => {
    const { summary } = mountOpen();
    act(() => summary.click());

    const animate = vi.mocked(Element.prototype.animate);
    const options = animate.mock.calls.at(-1)?.[1];
    expect(options).toMatchObject({ fill: 'forwards' });
  });

  test('the held 0px is released once closed, so a reopened body is not stuck at 0px', async () => {
    const { details, summary } = mountOpen();
    act(() => summary.click());
    const closing = animations.at(-1);
    if (closing === undefined) throw new Error('no close animation started');
    closing.finish();
    await drainMicrotasks();

    expect(details.open).toBe(false);
    expect(closing.cancel).toHaveBeenCalled();
  });

  test('a click during the close cancels it and the accordion stays open', async () => {
    const { details, summary } = mountOpen();
    act(() => summary.click());
    act(() => summary.click());
    await drainMicrotasks();

    expect(details.open).toBe(true);
  });
});
