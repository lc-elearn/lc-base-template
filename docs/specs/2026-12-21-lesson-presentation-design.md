# Lesson presentation fixes from the Reading Baudelaire review (E68)

**Date:** 2026-12-21 · **Status:** built 2026-12-21 on `feat/lesson-presentation`, not yet merged · **Plan:** none (built from this spec)
**TODO:** §E68 · **Found in:** French Academic Reading PR 9, _Reading Baudelaire_, reviewed by the maintainer in the browser

## 1. Why

Reviewing the first French Academic Reading lesson against the 2013 original turned up
six presentation gaps. All six live in the template, not in the lesson: the lesson
already uses the right markup. Each fix applies to every course; courses that don't use
a feature see no change.

## 2. Decisions (maintainer, 2026-12-21)

| #   | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1  | **Emphasis has a colour.** New token `--emphasis`: Cambridge purple (`--cam-purple`) mixed 70% with `--slate-4` in light mode and 45% with `--white` in dark mode, each at least 4.5:1 on the page, the card, the popover and `--muted` (a table header); measured on the page: 5.43 light, 8.67 dark; on `--muted`: 4.91 light, 4.96 dark. `<em>` and `<strong>` in lesson rich text use it. Purple because amber means "glossary word", blue/teal means "link", green and red mean right and wrong. |
| P2  | **A simple glossary card reads on one line.** A hover card with a title and exactly one line, and no folder tree or path, lays out as a row: **la lésine** — _stinginess_. Other cards keep the stacked layout. The card gets a small arrow pointing at its term, so it reads as attached to it. Placement is unchanged (under the term, moved left at the viewport edge).                                                                                                                            |
| P3  | **Small captions.** (a) The intro block's image takes an optional `caption`, shown as a `<figcaption>` under the picture. (b) A text block (`prose`, `intro`, `grammar`) takes an optional `caption`: one inline rich-text line shown in small muted text after the block's paragraphs, for credits such as a poem's source and translator. Neither is a card.                                                                                                                                        |
| P4  | **The ☰ panel shows full names.** When a section has both a `navLabel` and a `label`, the ☰ panel shows "navLabel: label" ("Poem 1: Au lecteur"); the row on a wide screen keeps `navLabel`. Sections without a `navLabel` are unchanged.                                                                                                                                                                                                                                                           |
| P5  | **Popup links say they open a window.** Every popup link (`modal-link`) gets a small information icon (lucide `Info`, `aria-hidden`, sized to the text, in the link's colour) **before** its text, drawn by the template the way external links get theirs. The accessible name stays the link's text.                                                                                                                                                                                                |
| P6  | **A long menu stays folded on tablets.** When a page has more than 5 sections, the header keeps the ☰ menu up to 64rem (1024px) instead of 40rem (640px). Decided at render from the section count, so the prerendered page equals the first client render. Pages with 5 or fewer sections are unchanged.                                                                                                                                                                                            |

## 3. Tests (each written first, seen failing)

- **P1:** a contrast test pins `--emphasis` at 4.5:1 or more on the page background in both themes (`token-contrast.test.ts`); a rule test checks `em`/`strong` in rich text use the token.
- **P2:** a card with a title and one line renders the row layout; a card with two lines, a tree or a path stays stacked; the arrow is decorative (`aria-hidden` or a pseudo-element).
- **P3:** schema accepts and renders an intro image caption and a text-block caption, rejects an empty caption; captions are rich text (an `<em>` and a link work); markup is a `<figcaption>` in a `<figure>`, and a caption paragraph after the text.
- **P4:** the panel shows "Poem 1: Au lecteur"; the row shows "Poem 1"; a section without `navLabel` shows its label in both.
- **P5:** a popup link renders the icon first, hidden from assistive tech; its accessible name is unchanged.
- **P6:** with 6 sections the header carries the "long menu" class and stays folded at 768px (unit tests: the class and the CSS rule; the example lesson has five sections, so no browser test); with 5 it shows the row at 768px as today.
- **Browser:** the example lesson shows P2, P3 and P5; axe passes in light and dark.

## 4. Docs

`CONTRIBUTING.md` (captions, the ☰ full names), `DESIGNER.md` (the emphasis token), `public/llms.txt`, `docs/process/TODO.md` E68, and this spec's status line.

## 5. Out of scope

- Proposal #224 (a "Poetry" accordion holding texts with their questions).
- E64 (pressed-toggle hover contrast).
- Placing the hover card beside or above its term.
- `<sup>` in rich text.
