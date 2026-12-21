/**
 * Tests for Header (Phase C · Part A, step 1 — spec §1). Rendered to static markup
 * via react-dom/server (no DOM needed under Vitest's node env, matching the
 * exercise-engine test convention). These lock the a11y-critical shell landmarks:
 * one header>nav, the skip-to-main title link, section-derived nav entries,
 * aria-current on the active link, and the mobile toggle/panel contract
 * (aria-expanded + aria-controls + a `hidden` panel). The interactive
 * Escape-closes-and-restores-focus behaviour is verified in the browser (step 7).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import Header from './Header';
import { resolveHomeHref } from '@/lib/assets';
import type { NavSection } from './nav-section';
/** Local section fixture. Sections come from an LO's lo.json in the real app; these
 *  tests exercise the FRAME, so they own a small list rather than importing one
 *  (there is no default list in code any more — see nav-section.ts). */
const HEADER_CSS = readFileSync(new URL('./header.css', import.meta.url), 'utf-8');

const SECTIONS: readonly NavSection[] = [
  { id: 'introduction', label: 'Introduction' },
  { id: 'grammar', label: 'Grammar: formal and informal address', navLabel: 'Grammar' },
  { id: 'vocabulary', label: 'Vocabulary' },
  { id: 'exercises', label: 'Exercises' },
];

describe('Header', () => {
  test('renders exactly one header>nav labelled "Main navigation"', () => {
    const html = renderToStaticMarkup(<Header sections={SECTIONS} />);
    expect((html.match(/<header/g) ?? []).length).toBe(1);
    expect((html.match(/<nav/g) ?? []).length).toBe(1);
    expect(html).toContain('aria-label="Main navigation"');
  });

  // Phase D: the brand is the route back to the course landing page. It used to
  // point at #content, duplicating PageLayout's skip link and leaving an LO page
  // with no way back to the course.
  test('renders a brand link home, through the base path', () => {
    const html = renderToStaticMarkup(<Header sections={SECTIONS} siteTitle="My Course" />);
    expect(html).toContain(`href="${resolveHomeHref()}"`);
    expect(html).toContain('My Course');
    expect(html).not.toContain('href="#content"');
  });

  test('derives one nav link per section, in page order, from the section list', () => {
    const html = renderToStaticMarkup(<Header sections={SECTIONS} />);
    for (const section of SECTIONS) {
      expect(html).toContain(`href="#${section.id}"`);
      expect(html).toContain(section.navLabel ?? section.label);
    }
    // Order preserved: grammar's anchor appears before vocabulary's.
    expect(html.indexOf('href="#grammar"')).toBeLessThan(html.indexOf('href="#vocabulary"'));
  });

  test('nav text is navLabel when given, otherwise label', () => {
    const html = renderToStaticMarkup(<Header sections={SECTIONS} />);
    // The grammar section's heading is too long for a nav bar, so it sets navLabel.
    // The row; the ☰ panel shows the full name too (E68, P4, tested below).
    const row = html.slice(0, html.indexOf('site-header-panel-links'));
    expect(row).toContain('>Grammar<');
    expect(row).not.toContain('Grammar: formal and informal address');
    // Sections without an override keep their label.
    expect(html).toContain('>Vocabulary<');
  });

  // `location`, not `page` (scroll-spy spec S1): the link marks where the reader is
  // WITHIN this page. Both copies — desktop nav and mobile panel — carry it.
  test('marks the active section link with aria-current="location", in both navs', () => {
    const html = renderToStaticMarkup(<Header sections={SECTIONS} activeSectionId="grammar" />);
    expect(html.match(/aria-current="location"/g) ?? []).toHaveLength(2);
    expect(html).toMatch(/href="#grammar" aria-current="location"/);
    expect(html).not.toContain('aria-current="page"');
  });

  test('marks no link when no section is active (the hero, scroll-spy spec S2)', () => {
    const html = renderToStaticMarkup(<Header sections={SECTIONS} activeSectionId="" />);
    expect(html).not.toContain('aria-current');
  });

  test('mobile toggle button wires aria-expanded + aria-controls + an accessible name', () => {
    const html = renderToStaticMarkup(<Header sections={SECTIONS} />);
    expect(html).toContain('aria-controls="mobile-nav-panel"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-label="Toggle navigation menu"');
    expect(html).toMatch(/<button[^>]*type="button"/);
  });

  test('mobile panel carries the id and is hidden while closed (real focus removal)', () => {
    const html = renderToStaticMarkup(<Header sections={SECTIONS} />);
    expect(html).toMatch(/<div[^>]*id="mobile-nav-panel"[^>]*hidden/);
  });

  // The panel is a DISCLOSURE, not a dialog. `LessonRail`'s panel is the dialog — it
  // covers the page, so it traps Tab, scroll-locks and uses `inert`. Copying that
  // here in the name of consistency would strand a keyboard user in a panel with a
  // live, visible page behind it. These two tests exist so that change has to be
  // deliberate rather than accidental.
  test('mobile panel uses hidden, not inert — nothing here is covering the page', () => {
    const html = renderToStaticMarkup(<Header sections={SECTIONS} />);
    const panel = /<div[^>]*id="mobile-nav-panel"[^>]*>/.exec(html)?.[0] ?? '';

    expect(panel).toContain('hidden');
    // `inert` would leave the links in the layout but unfocusable; `hidden` removes
    // them from both, which is the stronger guarantee when there is no animation to
    // preserve.
    expect(panel).not.toContain('inert');
  });

  test('mobile panel follows the toggle in DOM order, so Tab reaches it unaided', () => {
    const html = renderToStaticMarkup(<Header sections={SECTIONS} />);

    // This ordering is WHY no focus-move-in is owed: Tab already walks from the
    // toggle straight into the panel. Move the panel elsewhere in the markup and
    // that stops being true, so the omission would become a real defect.
    expect(html.indexOf('aria-controls="mobile-nav-panel"')).toBeLessThan(
      html.indexOf('id="mobile-nav-panel"'),
    );
  });

  test('brand link carries the course mark, decorative and through resolveAsset', () => {
    const html = renderToStaticMarkup(<Header sections={SECTIONS} />);

    // Decorative: the link already has the course title as its accessible name, so
    // the mark must not be announced as well.
    expect(html).toMatch(/<span[^>]*course-mark[^>]*aria-hidden="true"/);
    // MASKED, never <img>. `currentColor` inside an <img>-loaded SVG resolves against
    // that file's own document and renders black in BOTH themes — invisible on the
    // dark header, which is the bug this replaced. An <img> reappearing here is that
    // bug coming back.
    expect(html).not.toMatch(/<a[^>]*>[^<]*<img/);
    // On the element itself, prefixed as the build prefixes the rest of the mask. Never
    // through a custom property: a relative url() in one resolves against the stylesheet
    // that reads it (assets/), not the page, so a `./` build asked for assets/logo.svg.
    const url = 'url(&quot;/logo.svg&quot;)';
    expect(html).toContain(`-webkit-mask-image:${url};mask-image:${url}`);
    expect(html).not.toContain('--course-mark');
    // Through resolveAsset: a bare `logo.svg` resolves against the CURRENT page URL,
    // which breaks on an LO page under a sub-path base. The leading slash is the only
    // visible proof it was resolved at all.
    expect(html).not.toContain('url(logo.svg)');
  });

  // Header a11y audit (2026-10-06). The links used to fall back to the browser's
  // `outline: auto` in `ring/50` — 2.88:1 on the light header, under 1.4.11's 3:1 —
  // and the toggle drew a box-shadow ring with `outline-none`, which Windows forced
  // colours strips, leaving NO indicator. Every control now draws the one shared
  // outline (2px solid --ring, offset 2px), which survives forced colours. Since the
  // header moved to plain CSS (§D6) that rule lives in header.css, so this reads it.
  test('every link and button gets the shared outline focus indicator from header.css', () => {
    const html = renderToStaticMarkup(<Header sections={SECTIONS} />);
    const controls = html.match(/<(a|button)\b[^>]*>/g) ?? [];
    const focusRules = [...HEADER_CSS.matchAll(/([^{}]*:focus-visible[^{}]*)\{([^}]*)\}/g)].filter(
      ([, , body]) =>
        /outline:\s*2px solid var\(--ring\)/.test(body) && /outline-offset:\s*2px/.test(body),
    );

    expect(controls.length).toBeGreaterThan(0);
    for (const tag of controls) {
      const classes = (/class="([^"]*)"/.exec(tag)?.[1] ?? '').split(/\s+/);
      const covered = focusRules.some(([, selectors]) =>
        classes.some((c) => c !== '' && selectors.includes(`.${c}:focus-visible`)),
      );
      expect(covered, tag).toBe(true);
    }
  });

  // At 375px the brand title squeezed the 36px toggle to 26px wide — still over 2.5.8's
  // 24px floor, but only just, and no longer the square it is drawn as.
  test('mobile toggle keeps its size beside a long brand title', () => {
    const html = renderToStaticMarkup(<Header sections={SECTIONS} />);
    const toggle = /<button[^>]*aria-controls="mobile-nav-panel"[^>]*>/.exec(html)?.[0] ?? '';
    const toggleClass = /class="([^"\s]+)/.exec(toggle)?.[1] ?? '';
    const rule = new RegExp(`\\.${toggleClass}\\s*\\{([^}]*)\\}`).exec(HEADER_CSS)?.[1] ?? '';

    expect(toggleClass).not.toBe('');
    expect(rule).toMatch(/flex-shrink:\s*0/);
  });

  // §D6 (2026-10-06): the header follows the footer to plain CSS in @layer. A Tailwind
  // utility creeping back into this markup is the split this decision ended.
  test('styles itself from header.css classes, not inline Tailwind utilities', () => {
    const html = renderToStaticMarkup(<Header sections={SECTIONS} />);
    const classes = [...html.matchAll(/class="([^"]*)"/g)].flatMap(([, c]) => c.split(/\s+/));

    expect(classes.length).toBeGreaterThan(0);
    for (const c of classes) {
      expect(c, `unexpected class "${c}"`).toMatch(
        /^(site-header(-[a-z]+)*|course-mark|lucide(-[a-z]+)*)$/,
      );
    }
  });

  test('renders an optional theme-toggle slot inside the nav', () => {
    const html = renderToStaticMarkup(
      <Header sections={SECTIONS} themeToggle={<span data-testid="toggle-slot" />} />,
    );
    expect(html).toContain('data-testid="toggle-slot"');
  });
});

// RTL spec §4.3: a segmented title renders each tagged segment in its own span.
describe('Header with language segments', () => {
  const MIXED = [{ text: 'Course ' }, { text: 'درس', lang: 'ar' }];

  test('the brand link renders a segmented site title through its spans', () => {
    const html = renderToStaticMarkup(<Header sections={SECTIONS} siteTitle={MIXED} />);
    expect(html).toContain('Course <span lang="ar" dir="rtl">درس</span>');
  });

  test('a section link renders a segmented navLabel, falling back to a segmented label', () => {
    const html = renderToStaticMarkup(
      <Header
        sections={[
          { id: 'a', label: 'Long', navLabel: MIXED },
          { id: 'b', label: MIXED },
        ]}
      />,
    );
    expect(
      html.match(/Course <span lang="ar" dir="rtl">درس<\/span>/g)?.length,
    ).toBeGreaterThanOrEqual(2);
  });
});

// Codex review, finding 2: the brand link is a flex row with a gap, so each segment as
// its own flex item would gain a gap the author never wrote. A segmented title is one
// inline run inside one element; a plain string stays a bare text node, as before.
describe('Header brand title as one inline run', () => {
  test('adjacent segments with no authored space share one element', () => {
    const html = renderToStaticMarkup(
      <Header sections={SECTIONS} siteTitle={[{ text: 'Course' }, { text: 'درس', lang: 'ar' }]} />,
    );
    expect(html).toMatch(
      /aria-hidden="true"><\/span><span>Course<span lang="ar" dir="rtl">درس<\/span><\/span><\/a>/,
    );
  });

  test('a plain-string title is still a bare text node after the mark', () => {
    const html = renderToStaticMarkup(<Header sections={SECTIONS} siteTitle="My Course" />);
    expect(html).toMatch(/aria-hidden="true"><\/span>My Course<\/a>/);
  });
});

// Validate run, 2026-12-10: the bar is translucent (80% --card, blurred), and the mobile
// panel's links, 80% --foreground, measured 4.11:1 in dark mode where a busy banner
// scrolled behind the open panel. The open panel is a solid --card plane, so its
// links' contrast no longer depends on what is under it.
describe('the mobile panel', () => {
  test('paints a solid --card background', () => {
    const panel = /\.site-header-panel\s*\{([^}]*)\}/.exec(HEADER_CSS)?.[1] ?? '';
    expect(panel).toContain('background-color: var(--card);');
  });
});

describe('Header — full names in the menu panel (E68, P4)', () => {
  const POEMS: readonly NavSection[] = [
    { id: 'poem-1', label: 'Au lecteur', navLabel: 'Poem 1' },
    { id: 'plain', label: 'Plain' },
  ];

  function rowAndPanel(sections: readonly NavSection[]) {
    const html = renderToStaticMarkup(<Header sections={sections} />);
    const at = html.indexOf('site-header-panel-links');
    return { row: html.slice(0, at), panel: html.slice(at) };
  }

  test('the panel shows "navLabel: label"; the row keeps the short navLabel', () => {
    const { row, panel } = rowAndPanel(POEMS);
    expect(panel).toContain('Poem 1: Au lecteur');
    expect(row).toContain('>Poem 1<');
    expect(row).not.toContain('Au lecteur');
  });

  test('a label that already starts with its navLabel is shown alone in the panel', () => {
    const { panel } = rowAndPanel(SECTIONS);
    expect(panel).toContain('Grammar: formal and informal address');
    expect(panel).not.toContain('Grammar: Grammar');
  });

  test('the comparison ignores case and surrounding space', () => {
    const { panel } = rowAndPanel([{ id: 'a', label: 'grammar basics', navLabel: ' Grammar ' }]);
    expect(panel).not.toContain(': grammar basics');
  });

  test('a section without a navLabel shows its label in both', () => {
    const { row, panel } = rowAndPanel(POEMS);
    expect(row).toContain('>Plain<');
    expect(panel).toContain('>Plain<');
    expect(panel).not.toContain(': Plain');
  });
});

describe('Header — a long menu stays folded up to 64rem (E68, P6)', () => {
  const many = (count: number): readonly NavSection[] =>
    Array.from({ length: count }, (_, index) => ({ id: `s${index}`, label: `Section ${index}` }));

  test('six sections put the long-menu class on the header; five do not', () => {
    const six = renderToStaticMarkup(<Header sections={many(6)} />);
    const five = renderToStaticMarkup(<Header sections={many(5)} />);
    expect(six).toMatch(/<header class="site-header site-header-long"/);
    expect(five).toMatch(/<header class="site-header"/);
    expect(five).not.toContain('site-header-long');
  });

  test('the css switches a long menu at 64rem and the others at 40rem', () => {
    const at40 = /@media \(width >= 40rem\)\s*\{([\s\S]*?)\n {2}\}/.exec(HEADER_CSS)?.[1] ?? '';
    const at64 = /@media \(width >= 64rem\)\s*\{([\s\S]*?)\n {2}\}/.exec(HEADER_CSS)?.[1] ?? '';
    expect(at40).toContain(':not(.site-header-long)');
    expect(at64).toContain('.site-header-long .site-header-links');
    expect(at64).toMatch(/display:\s*flex/);
  });
});
