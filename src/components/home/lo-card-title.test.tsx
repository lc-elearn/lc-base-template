/**
 * The card title over its picture (validate run, 2026-12-10). The title sat on the
 * band's glass strip, which fades to transparent on the right, so a long title ran onto
 * bare picture: worst-case 2.50:1 against the rendered band, on every card. The title
 * now carries its own plate, near-solid --card behind every glyph, which fades out only
 * past the text; the strip still fades, so the picture is not boxed in.
 */
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import LoCard from './LoCard';

const css = readFileSync(new URL('./home.css', import.meta.url), 'utf-8');
const rule = (selector: string): string =>
  new RegExp(`${selector.replace(/[.-]/g, (c) => `\\${c}`)}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? '';

test('the card title carries the lo-card-title class', () => {
  const html = renderToStaticMarkup(
    <LoCard
      lesson={{
        folder: 'lo-01-x',
        slug: 'x',
        title: 'A long lesson title',
        image: 'images/x.webp',
      }}
      index={0}
    />,
  );
  expect(html).toMatch(/<h3 class="lo-card-title /);
});

test('the title plate is near-solid --card behind the text, fading only past it', () => {
  const plate = rule('.lo-card-title');
  expect(plate).toContain('display: inline-block;');
  expect(plate).toMatch(
    /linear-gradient\(\s*to right,\s*color-mix\(in oklab, var\(--card\) 94%, transparent\) calc\(100% - 1\.5rem\),\s*transparent\s*\)/,
  );
});
