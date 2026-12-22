/**
 * token-contrast.test.ts — every semantic pair the sandbox shows clears WCAG AA text
 * contrast (4.5:1), in both themes, in the active tokens AND every preset.
 *
 * THE BUG THIS CAUGHT. `sandbox-catalog.ts` says of each pair: "the `on` token is the
 * text colour the pair guarantees contrast for". Nothing checked the guarantee. In dark
 * mode `--muted-foreground` on `--muted` measured 4.47:1 — axe flagged 28 nodes on the
 * debug sandbox (2026-10-06, TODO §D10), the swatch card for the pair among them. No
 * shipped page used that pairing yet, so the first lesson to put helper text on a muted
 * surface would have shipped it.
 *
 * WHY HERE AND NOT IN src/guards/: the same reasoning as `token-presets.test.ts` — that
 * glob is `bun run guards`, the nine repository sweeps (b–j). This runs in `bun run test`.
 *
 * The resolver is calibrated against Chromium, not just against itself: the dark
 * `--muted` mix must come out as the `#494d55` axe read off the rendered page.
 */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SEMANTIC_SWATCHES } from '../sandbox/sandbox-catalog';
import { contrastRatio, readTokenBlock, resolveToken, toHex } from './token-contrast';

const STYLES_DIR = path.resolve(import.meta.dirname, '.');
const read = (file: string): string => readFileSync(path.join(STYLES_DIR, file), 'utf8');

/** WCAG 2.x SC 1.4.3, normal-size text. */
const AA_TEXT = 4.5;

const palette = read('palette.css');
const TOKEN_FILES = [
  'tokens.css',
  ...readdirSync(STYLES_DIR)
    .filter((f) => f.startsWith('tokens-variant-') && f.endsWith('.css'))
    .sort(),
];
const PAIRS = SEMANTIC_SWATCHES.flatMap((group) => group.pairs);

describe('the colour maths, calibrated against what Chromium rendered', () => {
  const dark = readTokenBlock(palette, read('tokens.css'), 'dark');

  it('resolves a token through var() to its palette hex', () => {
    expect(toHex(resolveToken('--background', dark))).toBe('#232830');
  });

  it('mixes color-mix(in oklab, …) to the colour the browser painted', () => {
    // `--secondary` and `--muted` share `color-mix(in oklab, var(--slate-4) 80%, var(--white))`;
    // axe read `#494d55` off the page as the muted swatch's background.
    expect(toHex(resolveToken('--secondary', dark))).toBe('#494d55');
  });

  it('computes the WCAG ratio axe reported for the failing pair', () => {
    expect(contrastRatio('#b5bdc8', '#494d55')).toBeCloseTo(4.47, 2);
  });

  it('gives 21:1 for black on white and is symmetric', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
  });

  it('refuses a colour it cannot resolve instead of guessing', () => {
    expect(() => resolveToken('--no-such-token', dark)).toThrow(/--no-such-token/);
  });
});

describe('every semantic pair clears AA text contrast', () => {
  // tokens.css plus at least the three Cambridge presets. Not an exact count: a
  // designer's palette (or the Z test card) arrives as another file and is checked
  // here by itself, as token-presets.test.ts already allows (DESIGNER.md, "Preview a
  // palette").
  it('finds the pairs and at least the four token files it is meant to check', () => {
    expect(PAIRS.length).toBeGreaterThan(10);
    expect(TOKEN_FILES.length).toBeGreaterThanOrEqual(4);
  });

  describe.each(TOKEN_FILES)('%s', (file) => {
    const css = read(file);
    describe.each(['root', 'dark'] as const)('%s block', (block) => {
      const tokens = readTokenBlock(palette, css, block);
      it.each(PAIRS.map((pair) => [`${pair.on} on ${pair.token}`, pair] as const))(
        '%s',
        (_name, pair) => {
          const ratio = contrastRatio(
            toHex(resolveToken(pair.on, tokens)),
            toHex(resolveToken(pair.token, tokens)),
          );
          expect(ratio).toBeGreaterThanOrEqual(AA_TEXT);
        },
      );
    });
  });
});

// Validate run, 2026-12-10: the destructive Button (flash cards' Reset) sits on a --card
// panel, not only on the page. In dark mode its tint over --card measured 3.75:1 at rest
// (axe read #ec887b on #5d3e42) and 3.54:1 hovered. Its label must clear AA on the
// resting tint (dark:bg-destructive/20) and the hover tint (/30), over both surfaces.
describe('the destructive Button label in dark mode, in every token file', () => {
  for (const file of TOKEN_FILES) {
    const dark = readTokenBlock(palette, read(file), 'dark');
    const text = toHex(resolveToken('--destructive-text', dark));
    const tint = resolveToken('--destructive', dark);
    for (const surface of ['--card', '--background']) {
      for (const alpha of [0.2, 0.3]) {
        it(`${file}: on the ${alpha * 100}% tint over ${surface}`, () => {
          const ground = resolveToken(surface, dark).map(
            (channel, i) => channel * (1 - alpha) + (tint[i] ?? 0) * alpha,
          ) as unknown as Parameters<typeof toHex>[0];
          expect(contrastRatio(text, toHex(ground))).toBeGreaterThanOrEqual(AA_TEXT);
        });
      }
    }
  }
});

// E68 P1: emphasis (<em>, <strong> in lesson text) is Cambridge purple, mixed towards
// --slate-4 in the light theme and towards white in the dark one until it reads as text on
// the page, the card, the popover and a table header's --muted (measured on the page:
// 5.43:1 light, 8.67:1 dark; on --muted 4.91:1 light, 4.96:1 dark). Every token file carries it.
describe('the emphasis colour, in every token file', () => {
  for (const file of TOKEN_FILES) {
    for (const block of ['root', 'dark'] as const) {
      // The page, and the card, popover and muted (a table header) surfaces an emphasised word can sit on.
      for (const surface of ['--background', '--card', '--popover', '--muted']) {
        it(`${file} ${block}: --emphasis clears AA on ${surface}`, () => {
          const tokens = readTokenBlock(palette, read(file), block);
          const ratio = contrastRatio(
            toHex(resolveToken('--emphasis', tokens)),
            toHex(resolveToken(surface, tokens)),
          );
          expect(ratio).toBeGreaterThanOrEqual(AA_TEXT);
        });
      }
    }
  }
});

// E69: a hint's highlight. Body text, a hover word and emphasis must all stay readable on it,
// and its line must stand out from the page, since the tint alone is faint.
describe('the hint highlight, in every token file', () => {
  for (const file of TOKEN_FILES) {
    for (const block of ['root', 'dark'] as const) {
      const ratio = (on: string, ground: string): number => {
        const tokens = readTokenBlock(palette, read(file), block);
        return contrastRatio(toHex(resolveToken(on, tokens)), toHex(resolveToken(ground, tokens)));
      };
      for (const on of ['--foreground', '--hover-term', '--emphasis']) {
        it(`${file} ${block}: ${on} clears AA on --hint-mark`, () => {
          expect(ratio(on, '--hint-mark')).toBeGreaterThanOrEqual(AA_TEXT);
        });
      }
      it(`${file} ${block}: the line under it clears 3:1 on --card`, () => {
        expect(ratio('--hint-mark-line', '--card')).toBeGreaterThanOrEqual(3);
      });
    }
  }
});
