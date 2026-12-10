// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { domDir, domLang, renderDom as render } from './dom-lang.test-helpers';
import { LangProvider } from './LangProvider';
import { LangSpan } from './LangSpan';
import { TitleText } from './TitleText';

describe('LangSpan', () => {
  it('writes lang always, and dir only when the direction changes', () => {
    const { container } = render(
      <p>
        <LangSpan lang="ar">نص</LangSpan>
        <LangSpan lang="es">texto</LangSpan>
      </p>,
    );
    const [arabic, spanish] = container.querySelectorAll('span');
    expect(arabic.getAttribute('lang')).toBe('ar');
    expect(arabic.getAttribute('dir')).toBe('rtl');
    expect(spanish.getAttribute('lang')).toBe('es');
    expect(spanish.hasAttribute('dir')).toBe(false);
  });

  it('gives nested English inside Arabic dir="ltr"', () => {
    const { container } = render(
      <LangSpan lang="ar">
        نص <LangSpan lang="en">English</LangSpan>
      </LangSpan>,
    );
    expect(container.querySelector('span span')?.getAttribute('dir')).toBe('ltr');
  });

  it('leaves dir off an Arabic span inside an Arabic RTL container', () => {
    const { container } = render(
      <div lang="ar" dir="rtl">
        <LangProvider lang="ar" dir="rtl">
          <LangSpan lang="ar">نص</LangSpan>
        </LangProvider>
      </div>,
    );
    const span = container.querySelector('span')!;
    expect(span.hasAttribute('dir')).toBe(false);
    expect(domDir(span)).toBe('rtl');
  });

  it('keeps dir="rtl" on an Arabic span inside a container with lang="ar" and no dir', () => {
    // Today's popup bodies: lang alone, so the DOM around the span is still LTR.
    const { container } = render(
      <div lang="ar">
        <LangProvider lang="ar">
          <LangSpan lang="ar">نص</LangSpan>
        </LangProvider>
      </div>,
    );
    const span = container.querySelector('span')!;
    expect(span.getAttribute('dir')).toBe('rtl');
    expect(domDir(span)).toBe('rtl');
  });
});

describe('LangProvider', () => {
  it('renders no element of its own', () => {
    const { container } = render(
      <LangProvider lang="ar">
        <b>x</b>
      </LangProvider>,
    );
    expect(container.innerHTML).toBe('<b>x</b>');
  });
});

describe('TitleText in an English context (every context today)', () => {
  it('renders a plain string as bare text', () => {
    const { container } = render(
      <h2>
        <TitleText value="Introduction" />
      </h2>,
    );
    expect(container.innerHTML).toBe('<h2>Introduction</h2>');
  });

  it('renders segments in order, spans only where lang is given', () => {
    const { container } = render(
      <h2>
        <TitleText value={[{ text: 'Introduction ' }, { text: 'مقدمة', lang: 'ar' }]} />
      </h2>,
    );
    expect(container.innerHTML).toBe(
      '<h2>Introduction <span lang="ar" dir="rtl">مقدمة</span></h2>',
    );
  });

  it('marks a segment with lang even when it is Spanish in an LTR page (no dir)', () => {
    const { container } = render(<TitleText value={[{ text: 'Bienvenido', lang: 'es' }]} />);
    expect(container.innerHTML).toBe('<span lang="es">Bienvenido</span>');
  });
});

describe('TitleText inside other-language containers (review findings 2 and 2.1)', () => {
  it('marks a plain-string title as English, isolated LTR, in an RTL container', () => {
    const { container } = render(
      <div lang="ar" dir="rtl">
        <LangProvider lang="ar" dir="rtl">
          <h2>
            <TitleText value="Introduction" />
          </h2>
        </LangProvider>
      </div>,
    );
    const span = container.querySelector('h2 span')!;
    expect(span.outerHTML).toBe('<span lang="en" dir="ltr">Introduction</span>');
    expect([domLang(span), domDir(span)]).toEqual(['en', 'ltr']);
  });

  it('marks English with lang only, in a container with lang="ar" and no dir', () => {
    const { container } = render(
      <div lang="ar">
        <LangProvider lang="ar">
          <TitleText value={[{ text: 'Unit 1: ' }, { text: 'مقدمة', lang: 'ar' }]} />
        </LangProvider>
      </div>,
    );
    expect(container.firstElementChild!.innerHTML).toBe(
      '<span lang="en">Unit 1: </span><span lang="ar" dir="rtl">مقدمة</span>',
    );
    for (const span of container.querySelectorAll('span')) {
      expect(domDir(span)).toBe(span.getAttribute('lang') === 'ar' ? 'rtl' : 'ltr');
    }
  });

  it('marks English inside a Spanish container with lang and no dir', () => {
    const { container } = render(
      <span lang="es">
        <LangProvider lang="es">
          <TitleText value="Introduction" />
        </LangProvider>
      </span>,
    );
    const span = container.querySelector('span span')!;
    expect(span.outerHTML).toBe('<span lang="en">Introduction</span>');
    expect([domLang(span), domDir(span)]).toEqual(['en', 'ltr']);
  });
});
