/**
 * parse-rich-text.test.ts — the allowlist IS the contract, so this guards both halves
 * of it: every accepted shape produces the right node, and everything off the list
 * throws rather than degrading. Spec: docs/specs/lo-rich-text-modals.md §2, §4, §11.
 */
import { describe, expect, test } from 'vitest';
import { UNRESOLVABLE_LANG } from '../../lib/unresolvable-lang';
import { parseRichText } from './parse-rich-text';

describe('plain text', () => {
  test('parses a string with no markup as a single text node', () => {
    expect(parseRichText('Bonjour tout le monde')).toEqual([
      { kind: 'text', value: 'Bonjour tout le monde' },
    ]);
  });

  test('accepts an empty string as no nodes', () => {
    expect(parseRichText('')).toEqual([]);
  });

  test('leaves a bare ampersand verbatim rather than guessing an entity', () => {
    expect(parseRichText('Tom & Jerry')).toEqual([{ kind: 'text', value: 'Tom & Jerry' }]);
  });
});

describe('entities', () => {
  test('decodes the five XML entities', () => {
    expect(parseRichText('&lt;tag&gt; &amp; &quot;quoted&quot; &apos;s')).toEqual([
      { kind: 'text', value: '<tag> & "quoted" \'s' },
    ]);
  });

  test('decodes a non-breaking space to U+00A0, not to a plain space', () => {
    expect(parseRichText('a&nbsp;b')).toEqual([{ kind: 'text', value: 'a\u00a0b' }]);
  });

  test('decodes decimal and hexadecimal numeric references', () => {
    expect(parseRichText('caf&#233; cr&#xe8;me')).toEqual([{ kind: 'text', value: 'café crème' }]);
  });

  test('leaves an unrecognised named entity verbatim rather than dropping it', () => {
    expect(parseRichText('&foo; bar')).toEqual([{ kind: 'text', value: '&foo; bar' }]);
  });

  test('decodes entities inside an element', () => {
    expect(parseRichText('<strong>caf&#233;</strong>')).toEqual([
      { kind: 'strong', children: [{ kind: 'text', value: 'café' }] },
    ]);
  });
});

describe('semantic emphasis', () => {
  test('parses strong', () => {
    expect(parseRichText('say <strong>vous</strong> here')).toEqual([
      { kind: 'text', value: 'say ' },
      { kind: 'strong', children: [{ kind: 'text', value: 'vous' }] },
      { kind: 'text', value: ' here' },
    ]);
  });

  test('parses em', () => {
    expect(parseRichText('<em>you</em>')).toEqual([
      { kind: 'em', children: [{ kind: 'text', value: 'you' }] },
    ]);
  });

  test('parses nested emphasis', () => {
    expect(parseRichText('<strong>très <em>très</em> formel</strong>')).toEqual([
      {
        kind: 'strong',
        children: [
          { kind: 'text', value: 'très ' },
          { kind: 'em', children: [{ kind: 'text', value: 'très' }] },
          { kind: 'text', value: ' formel' },
        ],
      },
    ]);
  });

  test('rejects <b> and names the semantic replacement', () => {
    expect(() => parseRichText('<b>no</b>')).toThrow(/<b>.*<strong>/s);
  });

  test('rejects <i> and names the semantic replacement', () => {
    expect(() => parseRichText('<i>no</i>')).toThrow(/<i>.*<em>/s);
  });
});

describe('line breaks', () => {
  test.each(['<br>', '<br/>', '<br />'])('parses %s', (markup) => {
    expect(parseRichText(`a${markup}b`)).toEqual([
      { kind: 'text', value: 'a' },
      { kind: 'break' },
      { kind: 'text', value: 'b' },
    ]);
  });

  test('rejects a closing tag for the void break element', () => {
    expect(() => parseRichText('a<br>b</br>')).toThrow(/br/);
  });
});

describe('modal links', () => {
  test('parses a modal link into a target plus children', () => {
    expect(
      parseRichText('use <a class="modal-link" data-modal-target="tuvous">vous</a> here'),
    ).toEqual([
      { kind: 'text', value: 'use ' },
      { kind: 'modalLink', target: 'tuvous', children: [{ kind: 'text', value: 'vous' }] },
      { kind: 'text', value: ' here' },
    ]);
  });

  test('accepts single-quoted attributes, as the authoring rule writes them', () => {
    expect(parseRichText("<a class='modal-link' data-modal-target='tuvous'>vous</a>")).toEqual([
      { kind: 'modalLink', target: 'tuvous', children: [{ kind: 'text', value: 'vous' }] },
    ]);
  });

  test('accepts and ignores the href the authoring rule mandates', () => {
    expect(
      parseRichText('<a class="modal-link" href="#content" data-modal-target="tuvous">v</a>'),
    ).toEqual([{ kind: 'modalLink', target: 'tuvous', children: [{ kind: 'text', value: 'v' }] }]);
  });

  test('accepts attributes in any order', () => {
    expect(parseRichText('<a data-modal-target="tuvous" class="modal-link">v</a>')).toEqual([
      { kind: 'modalLink', target: 'tuvous', children: [{ kind: 'text', value: 'v' }] },
    ]);
  });

  test('allows emphasis inside a modal link', () => {
    expect(parseRichText('<a class="modal-link" data-modal-target="t"><em>v</em></a>')).toEqual([
      {
        kind: 'modalLink',
        target: 't',
        children: [{ kind: 'em', children: [{ kind: 'text', value: 'v' }] }],
      },
    ]);
  });

  test('rejects an anchor with no data-modal-target', () => {
    expect(() => parseRichText('<a class="modal-link">v</a>')).toThrow(/data-modal-target/);
  });

  // Maintainer, 2026-10-09: plain links are allowed (the example LO points at the debug
  // pages). They always open in a new tab; the href must be http(s) or a relative path
  // under the site, so it can go through resolveAsset and never run script.
  test('parses a plain link to a page under the site', () => {
    expect(parseRichText('see the <a href="debug-sandbox.html">sandbox</a>')).toEqual([
      { kind: 'text', value: 'see the ' },
      { kind: 'link', href: 'debug-sandbox.html', children: [{ kind: 'text', value: 'sandbox' }] },
    ]);
  });

  test('parses a plain link to an external http(s) URL', () => {
    expect(parseRichText('<a href="https://example.com/a">v</a>')).toEqual([
      { kind: 'link', href: 'https://example.com/a', children: [{ kind: 'text', value: 'v' }] },
    ]);
  });

  test.each([
    ['javascript:alert(1)', /http\(s\) URL or a relative path/],
    ['data:text/html,x', /http\(s\) URL or a relative path/],
    ['/root.html', /relative/],
    ['../up.html', /relative/],
    ['', /empty href/],
  ])('rejects the link href %j', (href, message) => {
    expect(() => parseRichText(`<a href="${href}">v</a>`)).toThrow(message);
  });

  // TODO §D17 (2026-10-09): a term with more to say on hover, focus or tap.
  test('parses a hover term', () => {
    expect(
      parseRichText(
        '<span class="hover-term" data-hover-target="lo-json">the <em>JSON</em></span>',
      ),
    ).toEqual([
      {
        kind: 'hoverTerm',
        target: 'lo-json',
        children: [
          { kind: 'text', value: 'the ' },
          { kind: 'em', children: [{ kind: 'text', value: 'JSON' }] },
        ],
      },
    ]);
  });

  test('rejects a hover term with an empty target or without its class', () => {
    expect(() => parseRichText('<span class="hover-term" data-hover-target=" ">x</span>')).toThrow(
      /empty data-hover-target/,
    );
    expect(() => parseRichText('<span data-hover-target="lo-json">x</span>')).toThrow(
      /class="hover-term"/,
    );
  });

  test('rejects an anchor with neither href nor data-modal-target', () => {
    expect(() => parseRichText('<a>v</a>')).toThrow(/href/);
  });

  test('rejects an empty data-modal-target', () => {
    expect(() => parseRichText('<a class="modal-link" data-modal-target="">v</a>')).toThrow(
      /data-modal-target/,
    );
  });
});

describe('audio icons', () => {
  test('parses an audio span into an audio node', () => {
    expect(parseRichText('listen <span data-audio="audio/lo-00/tu.mp3"></span>')).toEqual([
      { kind: 'text', value: 'listen ' },
      { kind: 'audio', soundFile: 'audio/lo-00/tu.mp3' },
    ]);
  });

  test('parses a self-closing audio span', () => {
    expect(parseRichText('<span data-audio="a.mp3" />')).toEqual([
      { kind: 'audio', soundFile: 'a.mp3' },
    ]);
  });

  test('carries data-audio-label through as the accessible name override', () => {
    expect(parseRichText('<span data-audio="a.mp3" data-audio-label="Play tu"></span>')).toEqual([
      { kind: 'audio', soundFile: 'a.mp3', label: 'Play tu' },
    ]);
  });

  test('rejects a non-empty audio span, whose children would be silently dropped', () => {
    expect(() => parseRichText('<span data-audio="a.mp3">listen</span>')).toThrow(/empty/i);
  });

  test('rejects a span with no data-audio, so a styling span never vanishes', () => {
    expect(() => parseRichText('<span class="x">v</span>')).toThrow(/data-audio/);
  });

  test('rejects an empty data-audio path', () => {
    expect(() => parseRichText('<span data-audio=""></span>')).toThrow(/data-audio/);
  });
});

describe('rejections', () => {
  test('rejects an unknown tag rather than dropping it', () => {
    expect(() => parseRichText('<storng>typo</storng>')).toThrow(/storng/);
  });

  test('rejects a script tag', () => {
    expect(() => parseRichText('<script>alert(1)</script>')).toThrow(/script/);
  });

  test('rejects an unclosed tag', () => {
    expect(() => parseRichText('<strong>unclosed')).toThrow(/strong/);
  });

  test('rejects a mismatched closing tag', () => {
    expect(() => parseRichText('<strong>x</em>')).toThrow(/strong|em/);
  });

  test('rejects a stray closing tag', () => {
    expect(() => parseRichText('x</strong>')).toThrow(/strong/);
  });

  test('names the source in the message when given one', () => {
    expect(() => parseRichText('<b>x</b>', 'modals/tuvous/modal.json')).toThrow(
      /modals\/tuvous\/modal\.json/,
    );
  });
});

// TODO §E10. Links, popup links, hover terms and audio icons are each a control (a
// link or a button). A control inside another is invalid HTML that keyboard and
// screen-reader users cannot operate, so the parser rejects it as it rejects a
// banned tag: at load, with the author told what to do instead.
describe('interactive nesting', () => {
  const LINK = '<a href="https://example.com">';
  const POPUP = '<a class="modal-link" data-modal-target="tuvous">';
  const HOVER = '<span class="hover-term" data-hover-target="lo-json">';
  const AUDIO = '<span data-audio="a.mp3"></span>';

  test('rejects a link inside a link, naming both', () => {
    expect(() => parseRichText(`${LINK}a ${POPUP}b</a></a>`)).toThrow(/popup link inside a link/);
  });

  test('rejects an audio icon inside a hover term', () => {
    expect(() => parseRichText(`${HOVER}word ${AUDIO}</span>`)).toThrow(
      /an audio icon inside a hover term/,
    );
  });

  test('rejects a self-closing audio icon inside a link', () => {
    expect(() => parseRichText(`${LINK}listen <span data-audio="a.mp3"/></a>`)).toThrow(
      /audio icon inside a link/,
    );
  });

  test('catches a control nested deeper, through emphasis', () => {
    expect(() => parseRichText(`${POPUP}<em>see ${HOVER}x</span></em></a>`)).toThrow(
      /hover term inside a popup link/,
    );
  });

  test('tells the author what to do instead, and names the source', () => {
    expect(() => parseRichText(`${LINK}a ${LINK}b</a></a>`, 'blocks/01-intro/block.json')).toThrow(
      /blocks\/01-intro\/block\.json: .*side by side/,
    );
  });

  test('still accepts emphasis inside a control and a control inside emphasis', () => {
    expect(parseRichText(`${LINK}<strong>bold</strong></a>`)).toEqual([
      {
        kind: 'link',
        href: 'https://example.com',
        children: [{ kind: 'strong', children: [{ kind: 'text', value: 'bold' }] }],
      },
    ]);
    expect(parseRichText(`<em>${POPUP}v</a> ${AUDIO}</em>`)).toEqual([
      {
        kind: 'em',
        children: [
          { kind: 'modalLink', target: 'tuvous', children: [{ kind: 'text', value: 'v' }] },
          { kind: 'text', value: ' ' },
          { kind: 'audio', soundFile: 'a.mp3' },
        ],
      },
    ]);
  });

  // A malformed <span> is not a control yet, so the clearer existing message wins.
  test('leaves a malformed span inside a link to the span rule', () => {
    expect(() => parseRichText(`${LINK}a <span class="x"></span></a>`)).toThrow(
      /only supported as an audio icon/,
    );
  });

  test('still accepts controls side by side', () => {
    expect(parseRichText(`${LINK}a</a> ${HOVER}b</span>${AUDIO}`)).toHaveLength(4);
  });
});

describe('<span lang>', () => {
  test('parses a language span', () => {
    expect(parseRichText("a <span lang='ar'>نص</span>")).toEqual([
      { kind: 'text', value: 'a ' },
      { kind: 'lang', lang: 'ar', children: [{ kind: 'text', value: 'نص' }] },
    ]);
  });

  test('nests, so English inside Arabic inside English works', () => {
    const [, outer] = parseRichText("x <span lang='ar'>ع <span lang='en'>E</span></span>");
    expect(outer).toMatchObject({
      kind: 'lang',
      lang: 'ar',
      children: [{ kind: 'text' }, { kind: 'lang', lang: 'en' }],
    });
  });

  // The shape profiles/rtl-ar uses (RTL PR 6 plan, §3.6): each level keeps its own
  // language, so the innermost one wins, and the text after it is English again.
  test('nests Arabic inside English, and returns to English after it', () => {
    const html =
      "<span lang='ar'>سلام</span> <span lang='en'>reply <span lang='ar'>وعليكم</span> back</span>";
    expect(parseRichText(html)).toEqual([
      { kind: 'lang', lang: 'ar', children: [{ kind: 'text', value: 'سلام' }] },
      { kind: 'text', value: ' ' },
      {
        kind: 'lang',
        lang: 'en',
        children: [
          { kind: 'text', value: 'reply ' },
          { kind: 'lang', lang: 'ar', children: [{ kind: 'text', value: 'وعليكم' }] },
          { kind: 'text', value: ' back' },
        ],
      },
    ]);
  });

  test('holds other rich text inside it', () => {
    const [node] = parseRichText("<span lang='ar'><strong>ع</strong></span>");
    expect(node).toMatchObject({ kind: 'lang', children: [{ kind: 'strong' }] });
  });

  test.each([
    ["<span lang=''>x</span>", 'needs a language tag'],
    ["<span lang='ar' class='x'>x</span>", 'only lang'],
    ["<span lang='ar' data-audio='a.mp3'></span>", 'only lang'],
    [`<span lang='${UNRESOLVABLE_LANG}'>x</span>`, 'bun run lang:map'],
  ])('rejects %s', (html, message) => {
    expect(() => parseRichText(html, 'lo-config/x.json')).toThrow(message);
    expect(() => parseRichText(html, 'lo-config/x.json')).toThrow('lo-config/x.json');
  });

  test('is not a control: a language span may sit inside a link', () => {
    expect(() =>
      parseRichText("<a href='https://x.org'><span lang='ar'>ع</span></a>"),
    ).not.toThrow();
  });

  test('names span[lang] in the allowlist message', () => {
    expect(() => parseRichText('<u>x</u>')).toThrow('span[lang]');
  });
});

describe("data-example='incorrect' (RTL spec §8.1)", () => {
  const MARKED = { kind: 'lang', lang: 'fa', example: 'incorrect' };

  test.each([
    ["<span lang='fa' data-example='incorrect'>x</span>"],
    ['<span data-example="incorrect" lang="fa">x</span>'],
    ["<span  lang = 'fa'   data-example = 'incorrect' >x</span>"],
    ['<span lang=fa data-example=incorrect>x</span>'],
    ["<span lang='fa' DATA-EXAMPLE='incorrect'>x</span>"],
  ])('marks a language span: %s', (html) => {
    expect(parseRichText(html)).toEqual([{ ...MARKED, children: [{ kind: 'text', value: 'x' }] }]);
  });

  test('leaves an unmarked span with no example key, so nothing is exempted by default', () => {
    const [node] = parseRichText("<span lang='fa'>x</span>");
    expect(node).not.toHaveProperty('example');
  });

  test('marks a nested span without marking its parent', () => {
    const [outer] = parseRichText(
      "<span lang='ar'>a <span lang='fa' data-example='incorrect'>b</span></span>",
    );
    expect(outer).not.toHaveProperty('example');
    expect(outer).toMatchObject({ children: [{ kind: 'text' }, MARKED] });
  });

  test('parses a marked span inside a marked span (guard i rejects it, not the parser)', () => {
    const html =
      "<span lang='fa' data-example='incorrect'>a <span lang='fa' data-example='incorrect'>b</span></span>";
    expect(parseRichText(html)).toMatchObject([{ ...MARKED, children: [{}, MARKED] }]);
  });

  test.each([
    ["<span lang='fa' data-example='correct'>x</span>"],
    ["<span lang='fa' data-example=''>x</span>"],
    ["<span lang='fa' data-example>x</span>"],
    ["<span lang='fa' data-example='INCORRECT'>x</span>"],
    ["<span lang='fa' data-example='incorrect '>x</span>"],
  ])('rejects any value but exactly incorrect: %s', (html) => {
    expect(() => parseRichText(html, 'lo-config/x.json')).toThrow(
      "data-example takes only the value 'incorrect'",
    );
  });

  test.each([
    ["<span lang='fa' data-example='incorrect' data-example='incorrect'>x</span>", 'data-example'],
    ["<span lang='fa' data-example='incorrect' data-example='x'>x</span>", 'data-example'],
    ["<span lang='en' lang='fa' data-example='incorrect'>x</span>", 'lang'],
  ])('rejects a repeated lang or data-example: %s', (html, name) => {
    expect(() => parseRichText(html, 'lo-config/x.json')).toThrow(`repeats ${name}`);
  });

  test.each([
    ["<span data-example='incorrect'>x</span>", '<span>'],
    ["<strong data-example='incorrect'>x</strong>", '<strong>'],
    ["<em data-example='incorrect'>x</em>", '<em>'],
    ["a<br data-example='incorrect'/>b", '<br>'],
    ["<a href='https://x.org' data-example='incorrect'>x</a>", '<a>'],
    ["<a class='modal-link' data-modal-target='m' data-example='incorrect'>x</a>", '<a>'],
    ["<span class='hover-term' data-hover-target='h' data-example='incorrect'>x</span>", '<span>'],
    ["<span data-audio='a.mp3' data-example='incorrect'></span>", '<span>'],
  ])('rejects data-example on anything but a language span: %s', (html, tag) => {
    expect(() => parseRichText(html, 'lo-config/x.json')).toThrow(
      `data-example goes only on a language span, not on ${tag}`,
    );
  });
});

describe('attribute syntax: malformed markup cannot make or lose an exemption (Codex, CP1–2)', () => {
  test.each([
    ["<span lang='fa' @data-example='incorrect'>x</span>"],
    ["<span lang='fa'data-example='incorrect'>x</span>"],
    ["<span lang='fa' data-example='incorrect' = >x</span>"],
    ["<span lang='fa' data-example='incorrect' 'stray'>x</span>"],
    ['<span lang="fa" data-example="incorrect"x>x</span>'],
  ])('rejects malformed attributes: %s', (html) => {
    expect(() => parseRichText(html, 'lo-config/x.json')).toThrow('malformed attribute');
  });

  test('rejects a doubled = : the value read is "=", not incorrect', () => {
    expect(() => parseRichText("<span lang='fa' data-example=='incorrect'>x</span>")).toThrow(
      "data-example takes only the value 'incorrect'",
    );
  });

  test.each([
    ["<span lang='fa'>x</span lang='fa' data-example='incorrect'>"],
    ["<span lang='fa'>x</span data-example='incorrect'>"],
    ["<strong>x</strong class='a'>"],
  ])('rejects attributes on a closing tag: %s', (html) => {
    expect(() => parseRichText(html, 'lo-config/x.json')).toThrow('closing tag');
  });

  test.each([
    ["<span lang='fa' data-example='&#105;ncorrect'>x</span>"],
    ["<span lang='fa' data-example='&#x69;ncorrect'>x</span>"],
    ["<span lang='fa' data-example='in&#99;orrect'>x</span>"],
  ])('takes the value incorrect only as typed, never encoded: %s', (html) => {
    expect(() => parseRichText(html, 'lo-config/x.json')).toThrow(
      "data-example takes only the value 'incorrect'",
    );
  });

  test.each([
    ["<span\tlang='fa'\ndata-example='incorrect'  >x</span>"],
    ['<span DATA-EXAMPLE=incorrect LANG=fa>x</span>'],
    ['<span lang = "fa" data-example = \'incorrect\'>x</span>'],
  ])('keeps legitimate attribute syntax: %s', (html) => {
    expect(parseRichText(html)).toMatchObject([{ kind: 'lang', example: 'incorrect' }]);
  });

  test('keeps the rest of the grammar: unquoted values, bare names, self-closing tags', () => {
    expect(parseRichText('a<br/>b<br />c')).toHaveLength(5);
    expect(
      parseRichText('<a class=modal-link data-modal-target=m>p</a> <a href=https://x.org/a>l</a>'),
    ).toMatchObject([{ kind: 'modalLink', target: 'm' }, {}, { kind: 'link' }]);
    expect(parseRichText("<span data-audio='a.mp3' data-audio-label='L'/>")).toMatchObject([
      { kind: 'audio' },
    ]);
  });

  test('still decodes character references in authored text and other attributes', () => {
    expect(parseRichText("<span lang='fa' data-example='incorrect'>&#1610;</span>")).toEqual([
      { kind: 'lang', lang: 'fa', example: 'incorrect', children: [{ kind: 'text', value: 'ي' }] },
    ]);
    expect(parseRichText("<a href='https://x.org/?a=1&amp;b=2'>l</a>")).toMatchObject([
      { kind: 'link', href: 'https://x.org/?a=1&b=2' },
    ]);
  });
});
