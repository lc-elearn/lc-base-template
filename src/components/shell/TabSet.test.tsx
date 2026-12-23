/**
 * TabSet.test.tsx — the shared tab UI (E57): a named tab row, every panel in the
 * prerendered page, the inactive ones hidden.
 *
 * Spec: docs/specs/2026-11-11-tab-exercises-design.md §5.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { FOCUS_OUTLINE } from './focus-outline';
import { TabSet } from './TabSet';

const TABS = [
  { key: 'a', label: 'Part 1', panel: <p>First panel</p> },
  { key: 'b', label: 'Part 2', panel: <p>Second panel</p> },
];

test('names the tab row and renders one tab per entry', () => {
  const html = renderToStaticMarkup(<TabSet label="Reconstruct the text" tabs={TABS} />);

  expect(html).toContain('role="tablist"');
  expect(html).toContain('aria-label="Reconstruct the text"');
  expect(html.split('role="tab"').length - 1).toBe(2);
  expect(html).toContain('>Part 1<');
  expect(html).toContain('>Part 2<');
});

test('prerenders every panel, the inactive one hidden', () => {
  const html = renderToStaticMarkup(<TabSet label="Parts" tabs={TABS} />);

  expect(html).toContain('<p>First panel</p>');
  expect(html).toContain('<p>Second panel</p>');
  expect(html.split('role="tabpanel"').length - 1).toBe(2);
  expect(html).toMatch(/hidden/);
});

// RTL plan Task 10: an exercise set's tab row is named by its heading; a tabs block keeps
// its own label. Labels may be segmented titles.
test('named by a heading: aria-labelledby on the tab row and the dropdown, no aria-label', () => {
  const html = renderToStaticMarkup(<TabSet labelledBy="set-1-heading" tabs={TABS} />);

  expect(html).toMatch(
    /role="tablist"[^>]*aria-labelledby="set-1-heading"|aria-labelledby="set-1-heading"[^>]*role="tablist"/,
  );
  expect(html).toMatch(
    /data-slot="select-trigger"[^>]*aria-labelledby="set-1-heading"|aria-labelledby="set-1-heading"[^>]*data-slot="select-trigger"/,
  );
  expect(html).not.toContain('aria-label=');
});

test('a segmented label renders its span in the tab and the dropdown value; data-label is plain', () => {
  const tabs = [
    { key: 'a', label: [{ text: 'Tab ' }, { text: 'ب', lang: 'ar' }], panel: <p>One</p> },
  ];
  const html = renderToStaticMarkup(<TabSet label="Parts" tabs={tabs} />);

  expect(html).toContain('data-label="Tab ب"');
  expect(html.split('Tab <span lang="ar" dir="rtl">ب</span>').length - 1).toBe(2);
});

// Codex review, finding 2: the dropdown's value is a flex box, so a segmented label is
// wrapped as one inline run; a plain label stays a bare text node.
test('the dropdown value holds a segmented label as one inline run, a plain one bare', () => {
  const segmented = renderToStaticMarkup(
    <TabSet
      label="Parts"
      tabs={[{ key: 'a', label: [{ text: 'Tab' }, { text: 'ب', lang: 'ar' }], panel: null }]}
    />,
  );
  expect(segmented).toMatch(
    /data-slot="select-value"[^>]*><span>Tab<span lang="ar" dir="rtl">ب<\/span><\/span><\/span>/,
  );
  const plain = renderToStaticMarkup(<TabSet label="Parts" tabs={TABS} />);
  expect(plain).toMatch(/data-slot="select-value"[^>]*>Part 1<\/span>/);
});

// W3C Nu (validate run, 2026-12-10): Base UI links a tab to its panel only once the page
// has hydrated, so the prerendered page had tabs with no aria-controls ("Every active
// role=tab element must have a corresponding role=tabpanel element"). The links are
// in the markup from the start, both ways.
test('prerenders each tab linked to its panel, and each panel to its tab', () => {
  const html = renderToStaticMarkup(<TabSet label="Parts" tabs={TABS} />);
  const attr = (tag: string, name: string): string[] =>
    [...html.matchAll(new RegExp(`<[^>]*role="${tag}"[^>]*>`, 'g'))].map(
      (m) => new RegExp(`${name}="([^"]+)"`).exec(m[0])?.[1] ?? '',
    );

  const tabIds = attr('tab', 'id');
  const controls = attr('tab', 'aria-controls');
  const panelIds = attr('tabpanel', 'id');
  const labelledBy = attr('tabpanel', 'aria-labelledby');

  expect(controls).toEqual(panelIds);
  expect(labelledBy).toEqual(tabIds);
  expect(new Set([...tabIds, ...panelIds]).size).toBe(4);
  expect(panelIds.every(Boolean)).toBe(true);
});

// 2026-12-23: a panel is a tab stop, and the stock `outline-none` hid keyboard focus on
// one used without TabSet's own classes. Tested here, not beside the vendored file.
test('a bare TabsContent draws the shared focus outline', () => {
  const html = renderToStaticMarkup(
    <Tabs defaultValue="a">
      <TabsContent value="a">Panel</TabsContent>
    </Tabs>,
  );
  const panel = /<div[^>]*data-slot="tabs-content"[^>]*>/.exec(html)?.[0] ?? '';

  expect(panel).toContain(FOCUS_OUTLINE);
  expect(panel).not.toMatch(/[\s"]outline-none/);
});
