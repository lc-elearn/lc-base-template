// @vitest-environment happy-dom
/**
 * hydration.test.tsx — hard constraint 4: the Bun prerender's markup must equal the
 * first client render. Mixed-language titles and rich-text spans are rendered to a
 * string, then hydrated; React reports any disagreement through `onRecoverableError`
 * and `console.error`, so neither may fire and the DOM must be untouched.
 */
import { act, StrictMode } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseRichText } from '@/lo/rich-text/parse-rich-text';
import { RichText } from '@/lo/rich-text/RichText';
import { LangProvider } from './LangProvider';
import { TitleText } from './TitleText';

function MixedTitles() {
  return (
    <>
      <h2>
        <TitleText value={[{ text: 'Introduction ' }, { text: 'مقدمة', lang: 'ar' }]} />
      </h2>
      <h2>
        <TitleText value="Plain English" />
      </h2>
      <div lang="ar" dir="rtl">
        <LangProvider lang="ar" dir="rtl">
          <h3>
            <TitleText value="English inside Arabic" />
          </h3>
          <h3>
            <TitleText value={[{ text: 'Unit 1: ' }, { text: 'مقدمة', lang: 'ar' }]} />
          </h3>
          <p>
            <RichText
              nodes={parseRichText("ع <span lang='en'>E <span lang='ar'>ب</span></span>")}
            />
          </p>
        </LangProvider>
      </div>
      <div lang="ar">
        <LangProvider lang="ar">
          <p>
            <RichText nodes={parseRichText("<span lang='ar'>ب</span>")} />
          </p>
        </LangProvider>
      </div>
      <p className="marked-example">
        <RichText nodes={parseRichText("a <span lang='fa' data-example='incorrect'>ي</span>")} />
      </p>
    </>
  );
}

/**
 * The exact markup every element must hold, read from the DOM before and after
 * hydration (Codex review). Without it, a renderer that dropped every span would still
 * hydrate cleanly, since server and client would agree on the omission.
 */
const EXPECTED: readonly (readonly [string, string])[] = [
  ['h2:nth-of-type(1)', 'Introduction <span lang="ar" dir="rtl">مقدمة</span>'],
  ['h2:nth-of-type(2)', 'Plain English'],
  ['div[dir="rtl"] h3:nth-of-type(1)', '<span lang="en" dir="ltr">English inside Arabic</span>'],
  [
    'div[dir="rtl"] h3:nth-of-type(2)',
    '<span lang="en" dir="ltr">Unit 1: </span><span lang="ar">مقدمة</span>',
  ],
  ['div[dir="rtl"] p', 'ع <span lang="en" dir="ltr">E <span lang="ar" dir="rtl">ب</span></span>'],
  ['div[lang="ar"]:not([dir]) p', '<span lang="ar" dir="rtl">ب</span>'],
  ['p.marked-example', 'a <span lang="fa" dir="rtl">ي</span>'],
];

function expectMarkup(container: HTMLElement, moment: string): void {
  for (const [selector, inner] of EXPECTED) {
    const element = container.querySelector(selector);
    expect(element, `${moment}: ${selector}`).not.toBeNull();
    expect(element?.innerHTML, `${moment}: ${selector}`).toBe(inner);
  }
}

let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('prerendered markup equals the first client render (hard constraint 4)', () => {
  it('hydrates mixed-language titles and spans with no mismatch', async () => {
    const tree = (
      <StrictMode>
        <MixedTitles />
      </StrictMode>
    );
    const html = renderToString(tree);
    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.append(container);
    expectMarkup(container, 'before hydration');
    const recoverable = vi.fn();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    await act(async () => {
      root = hydrateRoot(container, tree, { onRecoverableError: recoverable });
    });

    expect(recoverable).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
    expect(container.innerHTML).toBe(html);
    expectMarkup(container, 'after hydration');
  });
});
