/**
 * text-block-caption.test.tsx — small captions (E68, P3): a text block's one-line credit
 * after its paragraphs, and an intro image's figcaption. Rich inline text; empty rejected;
 * markup unchanged when there is none.
 */
import { describe, expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { GrammarBlock, IntroBlock, ProseBlock } from './TextBlock';
import { IntroBlockContentSchema, TextBlockContentSchema } from './text-block-schema';

const text = ['A paragraph.'];
const caption = 'From <em>Les Fleurs du mal</em>, tr. <a href="https://example.org/t">Smith</a>';

describe('schema', () => {
  test('a text block takes an optional caption, parsed to rich text', () => {
    const parsed = TextBlockContentSchema.parse({ text, caption });
    expect(parsed.caption?.some((node) => node.kind === 'em')).toBe(true);
    expect(TextBlockContentSchema.parse({ text }).caption).toBeUndefined();
  });

  test('an empty caption is rejected, on a block and on an intro image', () => {
    expect(TextBlockContentSchema.safeParse({ text, caption: '' }).success).toBe(false);
    expect(
      IntroBlockContentSchema.safeParse({ text, image: { src: 'a.svg', alt: '', caption: '' } })
        .success,
    ).toBe(false);
  });

  test('an intro image takes an optional caption', () => {
    const parsed = IntroBlockContentSchema.parse({
      text,
      image: { src: 'a.svg', alt: 'x', caption: 'Plain' },
    });
    expect(parsed.image?.caption).toBeDefined();
  });
});

describe('text block caption', () => {
  test.each([
    ['prose', <ProseBlock key="p" content={{ text, caption }} />],
    ['grammar', <GrammarBlock key="g" content={{ text, caption }} />],
    ['intro', <IntroBlock key="i" content={{ text, caption }} />],
  ])('%s renders one small muted line after the paragraphs', (_name, element) => {
    const html = renderToStaticMarkup(element);
    expect(html).toContain('<p class="-mt-1 text-sm text-muted-foreground">');
    expect(html).toContain('<em>Les Fleurs du mal</em>');
    expect(html).toContain('href="https://example.org/t"');
    expect(html.indexOf('A paragraph.')).toBeLessThan(html.indexOf('text-muted-foreground'));
  });

  test('a grammar caption is outside the course-language wrapper, in the UI language', () => {
    const html = renderToStaticMarkup(<GrammarBlock content={{ text, caption }} />);
    const at = html.indexOf('<p class="-mt-1');
    // Everything before the caption is the lang wrapper, already closed.
    expect(html.slice(0, at)).toMatch(
      /<div[^>]*lang="[^"]+"[^>]*>[\s\S]*A paragraph\.[\s\S]*<\/div>$/,
    );
    expect(html.slice(at)).not.toContain('lang=');
  });

  test('without a caption the markup is unchanged', () => {
    expect(renderToStaticMarkup(<ProseBlock content={{ text }} />)).not.toContain('muted');
  });
});

describe('intro image caption', () => {
  test('renders a figure with a figcaption in small muted text', () => {
    const html = renderToStaticMarkup(
      <IntroBlock
        content={{ text, image: { src: 'images/a.svg', alt: 'Two', caption: 'Un <em>duo</em>' } }}
      />,
    );
    expect(html).toContain('<figure');
    expect(html).toMatch(
      /<figcaption class="mt-1 text-sm text-muted-foreground">Un <em>duo<\/em><\/figcaption>/,
    );
    expect(html.indexOf('<img')).toBeLessThan(html.indexOf('<figcaption'));
  });

  test('without an image caption there is no figure', () => {
    const html = renderToStaticMarkup(
      <IntroBlock content={{ text, image: { src: 'images/a.svg', alt: 'Two' } }} />,
    );
    expect(html).not.toContain('<figure');
  });
});
