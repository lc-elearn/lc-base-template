// @vitest-environment happy-dom
/**
 * HoverTerm.test.tsx — the markup of a hover term and its card (TODO §D17). Closed on
 * the server and on first render, so the prerendered page equals the first client
 * render (AGENTS.md hard constraint 4). A disclosure: a button with aria-expanded and
 * aria-controls, the card right after it in reading order.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { HoverProvider } from './hover-context';
import { HoverTerm } from './HoverTerm';
import type { Title } from '@/config/title-schema';
import { LangProvider } from '@/components/lang/LangProvider';
import { domDir, domLang, renderDom } from '@/components/lang/dom-lang.test-helpers';

const hovers = {
  'lo-json': {
    id: 'lo-json',
    title: 'Where this page comes from',
    path: 'lo-config/lo-00-example/lo.json',
    content: [[{ kind: 'text', value: 'Sections, in order.' }]],
  },
} as const;

const render = (defaultOpen = false) =>
  renderToStaticMarkup(
    <HoverProvider hovers={hovers}>
      <HoverTerm target="lo-json" defaultOpen={defaultOpen}>
        <>Learning Object&apos;s JSON</>
      </HoverTerm>
    </HoverProvider>,
  );

describe('HoverTerm', () => {
  test('closed: a collapsed button, and no card (nor aria-controls pointing at one)', () => {
    const html = render();

    expect(html).toMatch(
      /<button type="button" class="hover-term" aria-expanded="false">Learning Object(?:'|&#x27;)s JSON<\/button>/,
    );
    expect(html).not.toContain('hover-card"');
  });

  test('open: title, the tree (hidden from screen readers), the path in words, the text', () => {
    const html = render(true);

    expect(html).toMatch(
      /aria-expanded="true" aria-controls="([^"]+)"[\s\S]*id="\1" class="hover-card"/,
    );
    expect(html).toContain('Where this page comes from');
    expect(html).toMatch(/class="hover-card-tree" aria-hidden="true"/);
    expect(html).toContain('└── lo-00-example/');
    expect(html).toMatch(/<code[^>]*>lo-config\/lo-00-example\/lo\.json<\/code>/);
    expect(html).toContain('Sections, in order.');
  });

  test('the card is a span, never a block element: it sits inside a paragraph', () => {
    const card = /<span[^>]*class="hover-card"[\s\S]*$/.exec(render(true))?.[0] ?? '';
    expect(card).not.toMatch(/<(div|p|ul|table|pre)\b/);
  });
});

// RTL plan Task 9, popups: a plain-string title is unchanged; a segmented one follows the
// general rule inside the card's `lang` element, checked against its DOM ancestry.
describe('HoverTerm titles and the card language', () => {
  const card = (title: Title) =>
    renderDom(
      <HoverProvider hovers={{ t: { id: 't', title, lang: 'es', content: [] } }}>
        <HoverTerm target="t" defaultOpen>
          <>ser</>
        </HoverTerm>
      </HoverProvider>,
    ).container.querySelector('.hover-card-title')!;

  test('a plain-string title stays bare inside the card, read as the card language', () => {
    const title = card('Término');
    expect(title.innerHTML).toBe('Término');
    expect(domLang(title)).toBe('es');
  });

  test('a segmented title: untagged English gets lang="en", Spanish its span, no dir', () => {
    const title = card([{ text: 'Term: ' }, { text: 'ser', lang: 'es' }]);
    const [english, spanish] = title.querySelectorAll('span');
    expect(english.getAttribute('lang')).toBe('en');
    expect(english.textContent).toBe('Term: ');
    expect(domLang(english)).toBe('en');
    expect(spanish.getAttribute('lang')).toBe('es');
    expect(spanish.textContent).toBe('ser');
    expect(english.hasAttribute('dir')).toBe(false);
    expect(spanish.hasAttribute('dir')).toBe(false);
    expect(domDir(spanish)).toBe('ltr');
  });
});

// Codex review, finding 4, as a learner meets it: an English card opened from a term
// inside an Arabic span. The card writes lang="en" and no dir, so it inherits rtl.
describe('an English hover card inside an Arabic span', () => {
  const titleIn = (title: Title) =>
    renderDom(
      <span lang="ar" dir="rtl">
        <LangProvider lang="ar" dir="rtl">
          <HoverProvider hovers={{ t: { id: 't', title, lang: 'en', content: [] } }}>
            <HoverTerm target="t" defaultOpen>
              <>كلمة</>
            </HoverTerm>
          </HoverProvider>
        </LangProvider>
      </span>,
    ).container.querySelector('.hover-card-title')!;

  test('an untagged segment of a segmented title establishes LTR', () => {
    const english = titleIn([{ text: 'Term: ' }, { text: 'ب', lang: 'ar' }]).querySelector('span')!;
    expect(english.textContent).toBe('Term: ');
    expect(english.getAttribute('lang')).toBe('en');
    expect(english.getAttribute('dir')).toBe('ltr');
    expect(domDir(english)).toBe('ltr');
  });

  test('a legacy plain-string title is unchanged: bare inside the card', () => {
    const title = titleIn('Term');
    expect(title.innerHTML).toBe('Term');
  });
});

// E68 P2: a simple gloss is one row with an arrow; everything else is stacked.
describe('the hover card layout and its arrow', () => {
  const line = [{ kind: 'text', value: 'stinginess' }] as const;
  const cardHtml = (card: object) =>
    renderToStaticMarkup(
      <HoverProvider hovers={{ t: { id: 't', ...card } as never }}>
        <HoverTerm target="t" defaultOpen>
          la lésine
        </HoverTerm>
      </HoverProvider>,
    );

  test('a title and one line is the inline card, line keeps its rich text', () => {
    const html = cardHtml({
      title: 'la lésine',
      content: [[{ kind: 'em', children: [{ kind: 'text', value: 'stinginess' }] }]],
    });
    expect(html).toMatch(/class="hover-card hover-card-inline"/);
    expect(html).toContain('<em>stinginess</em>');
  });

  test('two lines, a path, or no title stays stacked', () => {
    expect(cardHtml({ title: 'x', content: [line, line] })).not.toContain('hover-card-inline');
    expect(cardHtml({ title: 'x', path: 'a/b.json', content: [line] })).not.toContain(
      'hover-card-inline',
    );
    expect(cardHtml({ content: [line] })).not.toContain('hover-card-inline');
  });

  test('the dash and the arrow are pseudo-elements, so no markup for a screen reader', () => {
    const html = cardHtml({ title: 'la lésine', content: [line] });
    expect(html).not.toContain('—');
    expect(html).not.toContain('hover-card-arrow');
  });
});
