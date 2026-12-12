/**
 * text-walk.test.ts — classifying leaves and decoding rich text for guard i
 * (RTL PR 3, plan revision 4, "How each check reads a string").
 */
import { describe, expect, it } from 'vitest';
import { walkFile } from './text-walk';

const BLOCK = 'lo-config/lo-01-a/blocks/00-prose/block.json';
const MODAL = 'lo-config/lo-01-a/modals/m/modal.json';

const prose = (...text: string[]) => ({ type: 'prose', presentation: 'plain', content: { text } });

/** Decoded values as `kind:name=value`, for compact assertions. */
const decodedOf = (file: string, json: unknown) =>
  walkFile(file, json).decoded.map(
    (value) => `${value.kind}${value.name === undefined ? '' : `:${value.name}`}=${value.value}`,
  );

describe('classifying leaves', () => {
  it('gives each string leaf its path, pattern and rule', () => {
    const [leaf] = walkFile('lo-config/lo-01-a/exercises/01-f/exercise.json', {
      type: 'flashcards',
      content: { cards: [{ target: 'el perro', native: 'the dog' }] },
    }).leaves.filter((entry) => entry.pattern === 'content.cards[].target');
    expect(leaf).toMatchObject({
      path: ['content', 'cards', 0, 'target'],
      value: 'el perro',
      rule: { language: 'course', format: 'plain' },
      isAssetPath: false,
    });
  });

  it('leaves an unknown field unclassified', () => {
    const { leaves } = walkFile(BLOCK, { ...prose('a'), content: { text: ['a'], stray: 'x' } });
    expect(leaves.find((leaf) => leaf.pattern === 'content.stray')?.rule).toBeUndefined();
  });

  it('marks a string directly under an asset key as an asset path', () => {
    const { leaves } = walkFile('lo-config/lo-01-a/exercises/01-f/exercise.json', {
      type: 'flashcards',
      content: { cards: [{ target: 't', native: 'n', audio: 'audio/a.mp3' }] },
    });
    expect(leaves.find((leaf) => leaf.pattern === 'content.cards[].audio')?.isAssetPath).toBe(true);
  });

  it('classifies every leaf of a file kind it does not know as unclassified', () => {
    const { leaves } = walkFile('lo-config/lo-01-a/notes.json', { note: 'x' });
    expect(leaves.map((leaf) => leaf.rule)).toEqual([undefined]);
  });
});

describe('decoding rich text with the load’s own parsers', () => {
  it('decodes character references in text, hex and decimal', () => {
    expect(decodedOf(BLOCK, prose('a &#x41; &#66; &amp; c'))).toEqual(['text=a A B & c']);
  });

  it('walks inline nodes: emphasis, language spans, links, popups, hovers, audio icons', () => {
    const html =
      "<strong>s</strong> <em>e</em> <span lang='ar'>ع</span> " +
      "<a href='https://x.org'>l</a> <a class='modal-link' data-modal-target='m'>p</a> " +
      "<span class='hover-term' data-hover-target='h'>t</span> " +
      "<span data-audio='audio/a.mp3' data-audio-label='Say it'></span>";
    expect(decodedOf(BLOCK, prose(html))).toEqual([
      'text=s',
      'text= ',
      'text=e',
      'text= ',
      'text=ع',
      'text= ',
      'attribute:href=https://x.org',
      'text=l',
      'text= ',
      'attribute:data-modal-target=m',
      'text=p',
      'text= ',
      'attribute:data-hover-target=h',
      'text=t',
      'text= ',
      'attribute:data-audio=audio/a.mp3',
      'label:data-audio-label=Say it',
    ]);
  });

  it('walks every entry kind: list, table with caption, player', () => {
    expect(
      decodedOf(
        BLOCK,
        prose(
          '<ul><li>one</li><li>two</li></ul>',
          '<table><caption>cap</caption><tr><th>h</th></tr><tr><td>d</td></tr></table>',
          '<span data-audio-player="audio/p.mp3" data-audio-label="Clip"></span>',
        ),
      ),
    ).toEqual([
      'text=one',
      'text=two',
      'text=cap',
      'text=h',
      'text=d',
      'attribute:data-audio-player=audio/p.mp3',
      'label:data-audio-label=Clip',
    ]);
  });

  it('walks a popup heading, which only a modal may hold', () => {
    expect(decodedOf(MODAL, { title: 'T', content: ['<h3>Head</h3>'] })).toEqual(['text=Head']);
    expect(walkFile(BLOCK, prose('<h3>Head</h3>')).invalid).toHaveLength(1);
  });

  it('parses a hover card as inline rich text', () => {
    expect(
      decodedOf('lo-config/lo-01-a/hovers/h/hover.json', { content: ['<em>&#x41;</em>'] }),
    ).toEqual(['text=A']);
  });

  it('never decodes a plain field: React renders it as written', () => {
    const json = {
      type: 'flashcards',
      content: { cards: [{ target: '&#x202E;', native: 'n' }] },
    };
    expect(decodedOf('lo-config/lo-01-a/exercises/01-f/exercise.json', json)).toEqual([]);
  });

  it('reports a rich-text field the parser rejects, and does not read it as plain text', () => {
    const result = walkFile(BLOCK, prose('fine', '<u>bad</u>'));
    expect(result.invalid).toHaveLength(1);
    expect(result.invalid[0]?.leaf.path).toEqual(['content', 'text', 1]);
    expect(result.invalid[0]?.message).toContain(BLOCK);
    expect(result.decoded.map((value) => value.value)).toEqual(['fine']);
  });
});

describe('marked teaching-example spans', () => {
  const file = 'lo-config/lo-x/blocks/00-prose/block.json';
  const walk = (text: string) =>
    walkFile(file, { type: 'prose', presentation: 'plain', content: { text: [text] } });

  it('records each marked span with its lang and whole decoded text, runs joined', () => {
    const result = walk(
      "a <span lang='fa' data-example='incorrect'>x<strong>y</strong> <em>&#x7A;</em></span> b",
    );
    expect(result.markedSpans.map(({ lang, text }) => ({ lang, text }))).toEqual([
      { lang: 'fa', text: 'xy z' },
    ]);
  });

  it('tags runs whose nearest span is the marked one, and no others', () => {
    const result = walk(
      "<span lang='fa' data-example='incorrect'>x <span lang='ar'>y</span> z</span> w",
    );
    const [span] = result.markedSpans;
    const tagged = result.decoded.filter((value) => value.example === span).map((v) => v.value);
    expect(tagged).toEqual(['x ', ' z']);
    expect(result.decoded.find((value) => value.value === 'y')?.example).toBeUndefined();
    expect(result.decoded.find((value) => value.value === ' w')?.example).toBeUndefined();
  });

  it('gives a spoken label inside a marked span its language but never the example', () => {
    const result = walk(
      "<span lang='fa' data-example='incorrect'>x<span data-audio='a.mp3' data-audio-label='y'></span></span>",
    );
    const label = result.decoded.find((value) => value.kind === 'label');
    expect(label).toMatchObject({ value: 'y', spanLang: 'fa' });
    expect(label?.example).toBeUndefined();
    expect(result.markedSpans[0]?.text).toBe('x');
  });

  it('links a marked span inside another to its outer span', () => {
    const result = walk(
      "<span lang='fa' data-example='incorrect'>x <span lang='fa' data-example='incorrect'>y</span></span>",
    );
    const [outer, inner] = result.markedSpans;
    expect(outer?.outer).toBeUndefined();
    expect(inner?.outer).toBe(outer);
  });
});
