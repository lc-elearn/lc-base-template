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
    </>
  );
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
    const recoverable = vi.fn();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    await act(async () => {
      root = hydrateRoot(container, tree, { onRecoverableError: recoverable });
    });

    expect(recoverable).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
    expect(container.innerHTML).toBe(html);
  });
});
