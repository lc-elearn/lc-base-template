/**
 * Showcase.test.tsx — the exercise showcase's top nav (shared with the debug sandbox via
 * DebugPageHeader): a link to every card, derived from the fixtures, plus the way back.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import Showcase from './Showcase';
import { SHOWCASE_SECTIONS } from './showcase-sections';
import { SHOWCASE_FIXTURES } from './fixtures';
import { SHOWCASE_SETS } from './exercise-sets';

const html = renderToStaticMarkup(<Showcase />);
const nav = /<nav[^>]*aria-label="Showcase sections"[^>]*>.*?<\/nav>/s.exec(html)?.[0] ?? '';

describe('Showcase nav', () => {
  test('has a named nav', () => {
    expect(nav).not.toBe('');
  });

  test('offers the cards behind a "Jump to card" menu, not as a row of links', () => {
    expect(nav).toMatch(/aria-haspopup="menu"[^>]*>[^<]*Jump to card/);
    expect(nav).not.toMatch(/href="#/);
  });

  test('the menu lists the rich-text card, every engine card in fixture order, then the sets', () => {
    expect(SHOWCASE_SECTIONS.map((section) => section.id)).toEqual([
      'rich-text',
      ...SHOWCASE_FIXTURES.map((fixture) => fixture.id),
      'exercise-set',
      'exercise-set-every-engine',
      'exercise-set-mixed-lang',
    ]);
  });

  test('renders the three exercise-set cards after the engines (E57, RTL §4.3)', () => {
    expect(html).toContain('<article id="exercise-set"');
    expect(html).toContain('<article id="exercise-set-every-engine"');
    expect(html).toContain('<article id="exercise-set-mixed-lang"');
    expect(SHOWCASE_SETS).toHaveLength(3);
  });

  // Codex review, finding 3: the menu is a DOM consumer, so a segmented set title keeps
  // its segments there (e2e/debug/lang-span.spec.ts checks the opened menu).
  test('the mixed-language set keeps its segments in the menu', () => {
    const entry = SHOWCASE_SECTIONS.find((section) => section.id === 'exercise-set-mixed-lang');
    expect(entry?.label).toEqual(SHOWCASE_SETS.find((set) => set.id === entry?.id)?.title);
  });

  test('every menu entry has a card with that id to land on', () => {
    SHOWCASE_SECTIONS.forEach(({ id }) => {
      expect(html).toContain(`id="${id}"`);
    });
  });

  test('links to every debug page and course home, marking itself current', () => {
    [
      'exercise-showcase',
      'debug-sandbox',
      'ui-showcase',
      'code-style',
      'culp-syllabi',
      'claude-skills',
    ].forEach((file) => {
      expect(nav).toContain(`href="/${file}.html"`);
    });
    expect(nav.match(/aria-current="page"/g)).toHaveLength(1);
    expect(nav).toMatch(/<a [^>]*href="\/exercise-showcase\.html"[^>]*aria-current="page"/);
    expect(nav).toContain('Course home');
  });
});

// The showcase gained a theme switch with the shared header. Without the pre-paint
// script its HTML shell never applies a stored dark theme: the switch reads "dark" while
// the page renders light (found 2026-10-06). Same inline script as index.html and
// debug-sandbox.html.
describe('exercise-showcase.html', () => {
  test('applies the stored theme before first paint, like the other pages', () => {
    const shell = readFileSync(new URL('../../exercise-showcase.html', import.meta.url), 'utf-8');
    const head = shell.slice(0, shell.indexOf('</head>'));
    expect(head).toContain("localStorage.getItem('lc-theme')");
    expect(head).toContain("classList.add('dark')");
  });
});

// §D11: one frame for every page. The showcase was the narrowest (max-w-3xl) while
// holding the widest content; it now shares `.page-frame` with the sandbox and LO page.
describe('Showcase layout', () => {
  test('<main> is the shared page frame, with no width or gutter of its own', () => {
    const main = /<main class="([^"]*)"/.exec(html)?.[1] ?? '';
    expect(main).toMatch(/\bpage-frame\b/);
    expect(main).not.toMatch(/\bmax-w-|\bpx-\d/);
  });
});
