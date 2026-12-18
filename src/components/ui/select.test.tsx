/**
 * Tests for the vendored Select trigger. Base UI's Select.Icon renders a '▼' text child
 * by default; given `render={<svg/>}`, that text lands inside the <svg>, where the
 * HTML spec allows no text (W3C Nu: "Text not allowed in element svg"), on every page
 * that shows a select. The chevron is the icon; the glyph must not be rendered.
 */
import { describe, expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Select, SelectTrigger, SelectValue } from './select';

describe('SelectTrigger', () => {
  test('the chevron svg holds no text', () => {
    const html = renderToStaticMarkup(
      <Select>
        <SelectTrigger aria-label="Choose">
          <SelectValue />
        </SelectTrigger>
      </Select>,
    );
    const svg = /<svg[^>]*>([\s\S]*?)<\/svg>/.exec(html);
    expect(svg).not.toBeNull();
    expect(svg?.[1].replace(/<[^>]+>/g, '')).toBe('');
  });
});
