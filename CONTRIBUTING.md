# Contributing

How to work in this repo: setup, everyday commands, the commit gate, and conventions.

> **Living document.** It grows one section per build step as features land
> (guards, per-LO authoring loop, exercise contract, theming). The locked spec
> decisions it once listed as coming have all landed — see
> [Locked spec decisions](#locked-spec-decisions) — and
> `docs/specs/2026-06-15-lc-base-template-design.md` remains the full planned scope.
>
> For **why** each tool was chosen (not how to use it), see [`docs/TOOLING.md`](docs/TOOLING.md).
> For **how the code is written** (names, types, comments, the habits no tool checks), see
> [`docs/STYLE.md`](docs/STYLE.md).
>
> Five sibling docs cover the audiences this one does not:
> [`COURSE_GUIDE.md`](COURSE_GUIDE.md) (colleagues writing a course in its own repo),
> [`DEPLOY.md`](DEPLOY.md) (whoever builds and publishes a course),
> [`DESIGNER.md`](DESIGNER.md) (change colours and fonts without touching code),
> [`STRUCTURE.md`](STRUCTURE.md) (what every folder is for) and
> [`AGENTS.md`](AGENTS.md) (house rules for AI coding agents).
>
> For **what is still open on the template itself**, see
> [`docs/process/TODO.md`](docs/process/TODO.md) — the live worklist, ordered, with the
> constraints and the verify gate at the top. Start there in a new session.

---

## Prerequisites

- **[Bun](https://bun.com)** ≥ 1.3 — package manager and script runner. Tests run on
  **Vitest** (via `bun run test`), not Bun's built-in `bun test` — see [docs/TOOLING.md](docs/TOOLING.md).
  Install: `curl -fsSL https://bun.com/install | bash`. No npm needed, and Node only
  for the browser tests (`bun run test:e2e`: Playwright's runner is Node). If Node is
  installed, though, `bun run` uses it for the Vite, Vitest, ESLint and Prettier CLIs,
  so it must meet the minimum in the README's toolchain table.

## Getting started

```bash
git clone https://github.com/lc-elearn/lc-base-template.git
cd lc-base-template
bun install     # installs deps AND self-installs the git hooks (zero-touch)
bun run dev     # start the Vite dev server
```

`bun install` runs the `prepare` script, which installs husky — so the commit and push
gates below are active immediately, no manual `git config` step.

Once per machine, for the browser tests:
`bunx playwright install chromium firefox webkit` (`docs/TOOLING.md`, "Browser tests").

## Everyday commands

| Command                    | What it does                                                                                                      |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `bun run dev`              | Vite dev server, hot reload — the front page and every LO page                                                    |
| `bun run build`            | Type-check + bundle + prerender the front page (landing page, or the one lesson) and one HTML per LO              |
| `bun run preview`          | Serve the production build locally                                                                                |
| `bun run test`             | Run the test suite (Vitest, one-shot)                                                                             |
| `bun run test:coverage`    | The suite plus per-file coverage bars — what CI runs                                                              |
| `bun run test:e2e`         | Browser tests against the last build — Chromium, Firefox, WebKit                                                  |
| `bun run guards`           | Just the repo-wide guard sweeps — fast; the pre-push hook runs it first                                           |
| `bun run test:watch`       | Vitest in watch mode                                                                                              |
| `bun run lint`             | ESLint over the repo                                                                                              |
| `bun run lang:map`         | Write the git-ignored language map; `dev`, `build`, `lint` and the test commands run it first (`docs/TOOLING.md`) |
| `bun run lint:css`         | Stylelint over `src/**/*.css`                                                                                     |
| `bun run format`           | Prettier — rewrite all files to the house style                                                                   |
| `bun run format:check`     | Prettier — verify formatting without writing                                                                      |
| `bun run docs:tree`        | Regenerate the folder tree in `STRUCTURE.md`                                                                      |
| `bun run docs:rtl-engines` | Rewrite the list of engines right-to-left courses may use in `docs/process/RIGHT-TO-LEFT.md`                      |
| `DEBUG=1 bun run build`    | Build, plus the six debug pages — both showcases, the sandbox, code style, CULP syllabi, Claude skills            |

`bun run dev` serves `/debug-sandbox.html`, `/exercise-showcase.html`,
`/ui-showcase.html`, `/code-style.html`, `/culp-syllabi.html` and `/claude-skills.html`
whether or not that flag is set — **bookmark the six URLs**. Nothing in the course links to them and
nothing should: a deployed build contains none of them, so an in-course link would work
locally and 404 for every reader. (Vite takes 5174 when 5173 is busy; it prints the port
it chose.)

A build works from any folder: every address it writes is relative (`./`), so the same
`dist/` can be copied into `/`, `/courses/spanish-1/` or anywhere else. To tie a build to
one address instead, one env var feeds the bundle and the prerender pass together:

```bash
BASE_URL=/course/ bun run build
```

Publishing a course (fonts, the address, the checks before it goes live, the upload) is
[`DEPLOY.md`](DEPLOY.md).

## Authoring a Learning Object

An LO is a folder under `lo-config/`; it exists because the folder exists. Nothing in
the app enumerates LOs — adding a folder adds its page **and its card on the landing
page**, with no code change. A course of one lesson may set `"home": "lesson"` in
`course.json` and have no landing page; it switches back before a second lesson
([`COURSE_GUIDE.md` → "One lesson, or several"](COURSE_GUIDE.md#one-lesson-or-several)).

1. Copy `lo-config/lo-00-example/` to `lo-config/lo-NN-your-slug/` — the `lo-NN-`
   ordinal is the course order (see below), and the URL drops it (`your-slug.html`).
   The slug may not be one of the course's own pages, `index` or a debug page's name
   (`RESERVED_PAGE_SLUGS` in `src/build/page-names.ts`), nor another lesson's slug:
   the build and the dev server both stop, naming the folder.
2. Edit `lo.json` and each `blocks/*/block.json` / `exercises/*/exercise.json`. Every
   exercise is checked against its engine's schema when the lesson loads, so a mistake
   stops `bun run build` (and the lesson's page in `bun run dev`, on load or reload),
   naming the file and the field.
3. `bun run build && bun run preview` to click through the whole course.

**Never edit or delete `lo-00-example`.** It is every course's master copy: the test
suites and browser tests run on it, and template updates change it, so a course that
edits or deletes it gets red CI and clashing updates. Learners never meet it: once
`lo-config/` holds a lesson of its own, the landing page leaves the example's card out
by itself (`EXAMPLE_LO_FOLDER` in `src/lo/course-lessons.ts`). Its page is still built, with
nothing linking to it, so the browser tests keep a page to drive.

> **Only add pictures and audio that we made, or that we are clearly allowed to
> share. Never upload audio from a textbook CD that is not ours, or an image taken
> from the web that is not openly licensed.**
>
> Everything you add to `lo-config/`, `public/images/` and `public/audio/` is published under
> CC BY-NC 4.0 ([`LICENSE`](LICENSE)), and we can only give that permission for
> material we own. Allowed: recordings and images made by the Language Centre or its
> staff, and openly licensed material whose licence allows this reuse (public domain,
> CC0 or CC BY), credited where it appears. Not allowed: publishers' audio, textbook
> scans, stock photos, or anything found online without such a licence. If you are
> not sure, do not add it — ask the maintainer first. Content pull requests skip
> owner review, so nobody else checks this for you.
>
> **Made with an AI tool** (generated images, synthetic speech): allowed only when the
> tool's terms let us publish what it makes, such as an image tool whose terms give the
> output to the person who made it, or a paid speech service licensed for publishing its
> output. Not allowed: output from a free consumer feature never licensed for that, such
> as a browser's read-aloud voice. Credit it as AI-generated, naming the tool, in the
> lesson's Credits popup (below). The result must carry no Cambridge branding (no crest,
> wordmark or imagery recognisably taken from the University's visual identity), which
> `LICENSE` excludes from both licences. Keep a record, outside the course repo, of the
> tool and prompt or script behind each file, and show the maintainer a sample before a
> course's first AI-made media.

Rich text in `text` fields takes the tags listed in
[`docs/specs/lo-rich-text-modals.md`](docs/specs/lo-rich-text-modals.md). The rule
authors most often trip on: a link, popup link, hover term or audio icon cannot sit
inside another one. Put them side by side; the build names both if you forget.

**Course language in English text.** A `prose`, `intro` or tabs text is English, so a
screen reader voices it in English. Wrap anything in the course language, a quoted phrase
or a whole poem, in `<span lang="fr">…</span>` (the course's own code), or it is read in
the wrong voice (WCAG 3.1.2). The span may hold the rest: hover terms, popup links and
`<br>` for a poem's lines. For a block that is all course language, use `grammar`, which
marks itself.

**Captions.** An `intro` block's `image` takes an optional `caption`, shown as a
`<figcaption>` under the picture; a `prose`, `intro` or `grammar` block takes an optional
`caption` at the top of its `content`: one line of small muted text after its paragraphs, for
a credit such as a poem's source and translator. Both are one line of inline rich text (the
tags above: `<em>`, a link, a hover term), non-empty, in the **UI language**, even in a
`grammar` block: mark a course-language word with `<span lang="…">`. Neither is a card, and
neither is read as a heading. `lo-00-example` has both (`blocks/05-intro/`, `blocks/06-intro/`).
A popup link (`class="modal-link"`) shows a small information icon before its words; you
write nothing for it.

**Credits.** A lesson can end the footer's © line with a "Credits" link: write the credits
as one of its popups (`modals/<id>/modal.json`) and name it in `lo.json` with
`"credits": "<id>"`. The build refuses an id that `modals` does not list. Popups, and only
popups, may use `<h3>` for a heading such as "Team". `lo-00-example` has one to copy
([`docs/specs/2026-11-11-footer-credits-design.md`](docs/specs/2026-11-11-footer-credits-design.md)).

**The menu.** A section's `label` is its heading; an optional `navLabel` is a shorter name
for the header row. The ☰ panel has room, so it shows "navLabel: label" ("Poem 1: Au
lecteur"), or the label alone when the label already starts with the navLabel ("Grammar" and
"Grammar: formal and informal address"). A page with more than five sections keeps the ☰
menu up to 1024px (64rem), not 640px, because its row would not fit a tablet.

### What an LO's card on the landing page reads from

Three `lo.json` fields do double duty as that LO's card:

| Field         | On the card                                                      |
| ------------- | ---------------------------------------------------------------- |
| `title`       | the card heading (and the page's `<h1>` and `<title>`)           |
| `description` | the blurb (and the page's meta description). Optional.           |
| `image`       | the illustration. Optional — omit it and the card shows an icon. |

`image` is a path under `public/`, written the way you'd author any asset
(`images/lo-NN-slug/card.webp`); the app resolves it against the deploy base, so never
write a bare relative or root-absolute URL. Out of the box `lo-00-example` points at the
shared `images/lo-placeholder.svg` — drop your own file into the lesson's own media
folder, `public/images/lo-NN-slug/`, and name it there. A file loose in `public/images/`
is not a lesson's own and waits for the maintainer
([`COURSE_GUIDE.md` → "What you may edit"](COURSE_GUIDE.md#what-you-may-edit)).

`hero` is the page's banner art and is not on the card. Write it as an object,
`"hero": { "src": "images/lo-NN-slug/hero.webp" }`: a wide crop (about 2000px across,
WebP or AVIF), separate from the card's `image`. It is decorative by default, because the
banner already carries the LO title as the page's `<h1>`. Add `"alt"` only when the art
says something the title does not, and never write `"alt": ""`, which the schema rejects.
The title is printed straight onto the art in one dark ink, in both themes, so **keep
the art's top-left corner light and calm** behind the title. Dark art there fails
contrast. When the art cannot keep that corner light (a night scene, or a busy picture that
phones crop to its centre), add `"titleBackdrop": true` to `hero`: a light scrim fades down
behind the title so it reads over any art. Omit `hero` entirely and the banner renders as a plain brand-coloured band.
`lo-00-example` points at `images/lo-00-example/hero.svg`.

### Course order has one source: the folder ordinal

The `lo-NN-` number in the folder name orders the cards, the lesson nav and the build.
It is sorted **numerically**, so `lo-9-` precedes `lo-10-` (alphabetically it would
not). `course.json` has no order list — a second source for the same fact would
be free to drift from the folders silently. **To reorder a course, rename folders.**
Settle the order before learners start. A flashcards deck keeps their saved progress
under the site's base path and its LO and exercise folder names, so renaming either
folder (inserting a lesson renames every one after it) or moving the site starts that
deck afresh. Inside a deck each card is kept by its target word: fixing the English
side keeps a card's progress, fixing the target word starts that one card afresh.

### Tabs block

A set of labelled tabs, one panel showing at a time. Add it like any block: a
`blocks/NN-tabs/block.json` folder, listed in a section's `blocks` array in `lo.json`.
`lo-00-example` has one in its Grammar section (`blocks/04-tabs/`).

```json
{
  "type": "tabs",
  "presentation": "plain",
  "content": {
    "label": "Forms of address",
    "intro": ["Optional rich text above the tabs."],
    "tabs": [
      {
        "label": "Tu",
        "instructions": "Read the informal examples, then play the clip.",
        "text": ["Rich text, exactly as in a grammar block."]
      },
      {
        "label": "Vous",
        "instructions": "Compare these with the informal forms.",
        "text": ["<ul><li>Lists, tables and audio work too.</li></ul>"]
      }
    ]
  }
}
```

- `label` names the tab set for screen readers, and is required.
- An optional block-level `instructions` (plain text, beside `label`) shows once, in the
  info box above the whole tab set.
- At least two tabs, and every tab `label` is unique within the block.
- Every tab needs `instructions`: plain text, shown first in the panel in the same
  info box the accordions use. A tab without it fails the build.
- Each tab's `text` takes what a grammar block's `text` takes: paragraphs, lists,
  tables, the audio player, inline audio, popup links, plain links (`<a href>`, opened
  in a new tab) and hover terms (`<span class="hover-term" data-hover-target="…">`).
- A tab may add `media`, shown after its instructions: an `image`
  (`"kind": "portrait"` beside the player, or `"figure"` full width with an optional
  `caption`), an `audio` player (`src`, optional `label`) and its `transcript` (rich
  text, behind a Show/Hide transcript toggle). Image, audio or both; audio needs a
  transcript; every image needs `alt` (`""` only on a decorative portrait). Tabs B–D
  in `lo-00-example` show each layout.
- `"presentation": "plain"` puts the tabs straight under the section heading;
  `"card"` (with a `title`) wraps them in an accordion.
- Below 48rem of block width the tab row gives way to a dropdown. From 48rem up the
  labels must fit on one line, or the row wraps: keep them short (`lo-00-example`'s
  four "Placeholder tab A"-length labels fit with room to spare).
- A misspelt key fails the build rather than being ignored.

Design and what is coming next (callouts in a tab; exercises go in an exercise set, below):
[`docs/specs/2026-10-07-tabs-block-design.md`](docs/specs/2026-10-07-tabs-block-design.md).
Media in a tab:
[`docs/specs/2026-10-07-tabs-media-design.md`](docs/specs/2026-10-07-tabs-media-design.md).

### Exercise sets: exercises in tabs

An exercise set puts exercises in tabs, under one accordion and one instruction box. It
is not a block: it sits in a section's `exercises` list in `lo.json`, beside the plain
refs, so it keeps its place among the numbered exercises. Each tab's exercise is an
ordinary `exercises/NN-type/exercise.json` folder. `lo-00-example` has one between its
two exercises.

```json
{
  "id": "exercises",
  "label": "Exercises",
  "exercises": [
    "01-select",
    {
      "title": "Reconstruct the text",
      "instructions": "Drag each word into its gap. Check, Reset and Show answers work per part.",
      "tabs": [
        { "exercise": "03-drag-fill-gaps" },
        {
          "exercise": "04-inline-choice",
          "media": { "audio": { "src": "audio/lo-07-x/dialogue-1.m4a", "label": "Dialogue 1" } }
        }
      ]
    },
    "02-radio-quiz"
  ]
}
```

- `title` is required: it is the accordion's heading and names the tab row.
- At least two tabs. A tab's label is its exercise's `title`, so the titles of one set's
  exercises must differ.
- `instructions` shows once, above the tabs. It is optional only when every tab uses
  the same engine (that engine's default copy shows instead); a set whose tabs mix
  engines must write it.
- A tab shows an instruction box of its own only when its `exercise.json` writes
  `content.instructions`. Otherwise the tab has no box.
- An exercise's own `content.instructions`, outside a tab, and a set's `instructions`
  over tabs of one engine are followed by that engine's button sentence (what Check,
  Reset and Show answers do, with their icons). To write that sentence yourself, name a
  button in bold, for example `Select **Check** when you are done.`; the box then shows
  your text alone. `""` still hides the box. `**Listen**` and `**Play**` in bold show a
  small speaker beside the word; **Again** and **Got it** show the flashcard faces, and
  **Show transcript** and **Hide transcript** the amber eye.
- Lesson text can name the same controls with `<strong>`: `<strong>Semantic</strong>`,
  `<strong>Alphabetical</strong>`, `<strong>Hide Russian</strong>`, `<strong>Check</strong>`,
  `<strong>Listen</strong>` and so on show the control's icon before the word. The list
  is in `src/components/shell/control-glyphs.ts`; other bold text is unchanged.
- Each tab keeps its own Check, Reset, Show answers and score. Answers stay when a
  learner switches tabs and back.
- `media` is the tabs block's (image, audio, transcript), except that audio may come
  without a transcript: the exercise's own lines are the text. A picture in a tab always
  describes itself: its `alt` may not be `""`, even on a portrait.
- Each exercise is used once per lesson: in one section list or in one tab, never twice.
- Any engine works in a tab; the exercise showcase (`DEBUG=1` builds) proves each one.
- A misspelt key fails the build rather than being ignored.

Design: [`docs/specs/2026-11-11-tab-exercises-design.md`](docs/specs/2026-11-11-tab-exercises-design.md).

### Vocabulary block (word bank)

A lesson's words and phrases, each written and recorded once, shown two ways: **Semantic**
(by topic, in the order written) and **Alphabetical** (A to Z in the course language; a
second press reverses it). `lo-00-example` has one in its Vocabulary section
(`blocks/02-vocabulary/`).

```json
{
  "type": "vocabulary",
  "title": "Vocabulary",
  "options": { "selfTest": true, "letterHeadings": true },
  "content": {
    "topics": [{ "id": "marriage", "heading": "Marriage" }, { "id": "attitudes" }],
    "items": [
      { "term": "брак", "gloss": "marriage", "audio": "…", "topic": "marriage" },
      {
        "term": "гражда́нский брак",
        "gloss": "civil partnership",
        "audio": "…",
        "topic": "marriage",
        "only": "topics"
      },
      { "term": "гражда́нский", "gloss": "civil", "audio": "…", "only": "alphabetical" },
      { "term": "развод", "gloss": "divorce", "audio": "…", "topic": "attitudes" }
    ]
  }
}
```

- `term` is the course language, `gloss` English, `audio` an optional recording of the term.
- `only` keeps an entry to one view: `"topics"` (a phrase that belongs with its topic) or
  `"alphabetical"` (a headword for the A–Z list). Without it, the entry shows in both.
- `topics` (optional) groups the Semantic view, in the order listed; each entry shown
  there names its group with `topic`; a word taught under two topics lists both
  (`"topic": ["work", "unemployment"]`), shows under each, and shows once in A–Z. A topic without a `heading` shows as a line
  (except the first, which shows nothing above it).
- `options.letterHeadings` puts a letter over each run of the A–Z list. Which letters
  share one (Russian ё with е, Spanish ñ on its own) is the course language's own
  alphabetical order, not a rule of ours; a heading shows the base letter where the
  language treats a marked letter as the same (German Ä under A) and keeps the mark where
  it does not (Spanish Ñ, Russian Й).
- `options.selfTest` adds `Hide {language}` and **Hide English**: one side of every
  entry is replaced by a Reveal button. Both options are off by default.
- The build fails, naming the entry, on: a `topic` not in `topics`; with `topics`, an
  entry in the Semantic view with no `topic`; a topic nothing uses; `topic` with
  `"only": "alphabetical"`; a topic listed twice in one entry; an empty `topic` list; in a word bank (one with
  `topics` or `only`), the same `term` twice (a plain `items` list may repeat one); an `only` value other than
  `"topics"` or `"alphabetical"`; a topic `id` declared twice; an empty `topics`; an
  unknown key in `options`, on an entry or in a topic.
- `labels` renames the buttons for one block, e.g.
  `"labels": { "vocabularySemantic": "By topic" }`; the keys are in
  `src/config/ui-strings.ts`.

Design: [`docs/specs/2026-11-12-vocabulary-word-bank-design.md`](docs/specs/2026-11-12-vocabulary-word-bank-design.md).

### Sources block

A references list: citations grouped under optional headings, each marked as a print or
web source, with an optional note on which extract was used. Add it like any block, a
`blocks/NN-sources/block.json` folder listed in a section's `blocks`. `lo-00-example`
has one in its last section, Sources (`blocks/08-sources/`).

```json
{
  "type": "sources",
  "presentation": "plain",
  "content": {
    "groups": [
      {
        "heading": "Strategies",
        "items": [
          {
            "kind": "print",
            "citation": "Foley, R. (2003) On Stony Ground, <em>Evolutionary Anthropology</em> 12:109–122.",
            "note": "This extract from p120, column 3, penultimate paragraph."
          },
          {
            "kind": "web",
            "citation": "Daily Telegraph, 30/05/2011, <a href=\"https://…\">‘Coral reefs on edge of extinction’</a>"
          }
        ]
      }
    ]
  }
}
```

- `kind` is `print` (book icon) or `web` (globe icon). Anything else fails the build.
- `citation` and `note` are inline rich text: `<em>` for titles, `<a href>` for links
  (opened in a new tab). A `web` source must have a link in its `citation`.
- `heading` is optional; a single list needs none. At least one group, and at least
  one item in each.
- An optional block-level `instructions` (plain text, beside `groups`) shows in the
  info box above the list.
- `"presentation": "plain"` is the usual choice: the list reads as page copy under a
  section heading. Group headings are `<h3>` there, `<h4>` inside a `"card"`.
- A misspelt key fails the build rather than being ignored.

Plan and decisions:
[`docs/process/2026-10-12-sources-block-plan.md`](docs/process/2026-10-12-sources-block-plan.md).

### Listen-along list

One recording and a list of what it says, row by row: an alphabet, numbers, a word
list. While the recording plays, the row being heard is lit. A click anywhere on a row,
or on its speaker, moves the player to that row and plays on from there to the end. A
list of 8 rows or more sits in two columns on a wide screen (first half, second half)
and one on a phone. Add it as a `blocks/NN-listen-along/block.json` folder, or inside a
tab as `listenAlong` (below).

```json
{
  "type": "listen-along",
  "presentation": "plain",
  "content": {
    "instructions": "Listen to the letter names. Click a letter to hear it again.",
    "audio": { "src": "audio/lo-01-…/alphabet.mp3", "label": "Listen to the alphabet" },
    "caption": "The German alphabet",
    "headings": ["Letter", "Name"],
    "rows": [
      { "cells": ["A", "ah"], "start": 0.4 },
      { "cells": ["B", "beh"], "start": 2.1 }
    ],
    "end": 51.8
  }
}
```

- `start` is the second in the recording where the row begins. The learner never sees
  it. Each start must be later than the one before; a row ends where the next begins.
- `end` (optional) is where the last row ends. Use it when the recording goes on after
  the list (a name spelled aloud after the alphabet): that part lights no row. Without
  it the last row runs to the end of the file.
- `cells`: one to four plain-text cells per row, the same number on every row, and one
  per heading when there are `headings`. The first cell heads its row for a screen
  reader. `headings` are optional; `caption` and the player's `label` are required.
- **In a tab:** put the same object, without `instructions`, under the tab's
  `listenAlong`. It shows after the tab's `media` and before its `text`.
- **Finding the starts:** play the file in any player that shows seconds, and write
  down where each row begins, a little before its sound. A helper that proposes them
  from the pauses is planned.
- The speaker's name is the UI string `listenAlongRow` (`Play: {row}`), which a block's
  `labels` can reword.

Spec and plan:
[`docs/specs/2026-11-20-listen-along-design.md`](docs/specs/2026-11-20-listen-along-design.md),
[`docs/process/2026-11-20-listen-along-plan.md`](docs/process/2026-11-20-listen-along-plan.md).

### A text with its questions

`annotated-reading` shows a text beside its multiple-choice questions, a glossary and a
translation. The example is
[`05-annotated-reading`](lo-config/lo-00-example/exercises/05-annotated-reading/exercise.json);
every field is in the [spec, §3](docs/specs/2026-12-22-annotated-reading-design.md). Only
`text` and `questions` are required.

- **Text:** one entry per stanza or paragraph, with `<br>` between lines.
- **Notes:** a popup link whose whole label is a number in brackets, `[1]`. Notes start
  hidden, and a button shows them. Any other popup link always shows.
- **Glossary:** built from the hover words in the text, so there is nothing to write twice. A
  card with an English definition needs `"lang": "en"` in its `hover.json`.
- **Translation:** a popup with one paragraph per entry of the text, in the same order, and at
  most one more for a credit line.
- **Hints:** `hint` lists the words to highlight, copied exactly from **one** entry, `<br>`
  included and note numbers left out. If the words occur twice in the text, quote more of the
  line. The build stops and names the question when a hint does not match.
- **Questions in English:** set `"questionsLang": "en"`; otherwise they are read as the
  course's language.

Use it on its own, not as a tab of an exercise set, where its columns have too little room.
The text and the translation must be ones the course may publish: a poem being out of
copyright does not make its translation so.

### Exercise options

Any `exercise.json` may add an `options` object beside `content`. Every exercise type
shares the fields in the table below, every field is optional, and it is set per
exercise, so two exercises of the same type can behave differently. An engine ignores a field it has no
use for (`caseSensitive` on a choice exercise, say). A key that is not in this table
fails the build, naming the file and the key, so a typo such as `shufle` cannot pass
unnoticed. Flashcards adds three of its own (`direction`, `lockDirection`, `srs`), which
are refused on any other exercise.

```json
"options": { "shuffle": true, "showAnswersAfter": 2 }
```

| Field              | Type             | Default   | Effect                                                             |
| ------------------ | ---------------- | --------- | ------------------------------------------------------------------ |
| `shuffle`          | boolean          | `false`   | Randomise the order of the choices (see below); Reset re-shuffles. |
| `sampleSize`       | positive integer | show all  | Show N of the items: a random N with `shuffle`, else the first N.  |
| `allowShowAnswers` | boolean          | `true`    | `false` removes the Show answers control entirely (a game).        |
| `showAnswersAfter` | integer ≥ 1      | see below | Failed tries before Show answers appears.                          |
| `caseSensitive`    | boolean          | `false`   | Typed answers only: capitals count. Accents always count.          |

A failed try is a Check with anything wrong, a missed pair in memory-match, or a wrong
click in word-spot. `showAnswersAfter` defaults to 1, or 2 for word-order,
phrase-reorder, drag-fill-gaps and memory-match. Show answers only ever appears while
something is still wrong.

In select and inline-choice, `shuffle` reorders the sentences as well as the options inside
each blank, so `"shuffle": true, "sampleSize": 10` gives the learner a random 10 of the
sentences in a random order, and a new 10 on Reset. Use it only when each sentence stands
on its own; without `shuffle` the sentences keep their written order and `sampleSize` takes
the first N. Radio-quiz shuffles the options of each question but keeps its questions in
order.

Each type's `content` shape is its
`src/exercises/<type>/<type>-schema.ts`, with a working example in `<type>.fixture.ts`.
Design: [`docs/specs/2026-06-19-exercise-engines-design.md`](docs/specs/2026-06-19-exercise-engines-design.md)
§5–6; the schema is `ExerciseOptionsSchema` in `src/config/lo-schema.ts`.

### A note after a wrong answer

A radio-quiz question and an inline-choice sentence may carry an `explanation`: a short
note, such as a grammar hint, shown under that item only after Check has marked it wrong.
It is hidden before Check, when the item is right, once the learner changes the answer,
and after Show answers. Write it in the language the course is taught in, not the one
being learnt: a screen reader reads it in the page's voice.

```json
{
  "text": "Мой друг женился [мою сестру|с моей сестрой|*на моей сестре].",
  "explanation": "на + Prep"
}
```

Prefer it to a numbered hint list in `footnote`: the note stays beside its sentence when
`shuffle` and `sampleSize` change which sentences show and in what order.

### More than one right answer

In a typed answer (inline-gap, typed-transform, dictation, conjugation), `|` means "or":
`[в семейном кругу|в кругу семьи|в семье::in the family circle]` in a sentence,
`"answer": "обеспеченные|состоятельные|богатые"` in its own field. Any number of answers
may be given, and any of them is marked right; the first is the preferred one. Show
answers fills in the first, and a wrong answer, once revealed, is shown as the one
closest to what the learner typed, with the others under "Also accepted:". None may be
empty, and no two may grade the same: capitals count only with `caseSensitive`, and
dictation also ignores punctuation (TODO §E54).

### Blanks in a sentence

Three exercise types write their blanks inside the sentence, in square brackets. The
build reads each blank the way the exercise will, and refuses one no learner could
answer, before any page is written (TODO §E34).

| Type                  | A blank                                             | Rules                                                                                                                                                                                      |
| --------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| select, inline-choice | `[*soy\|eres\|es]`                                  | Options split by `\|`. Exactly one is marked `*` as correct. No empty option, none twice.                                                                                                  |
| inline-gap            | `[llamo::llamarse]`, `[profesor\|maestro::trabajo]` | The answer, then optionally `::` and a hint shown in the empty box. The answer is needed. `\|` separates several right answers: [More than one right answer](#more-than-one-right-answer). |

Brackets only make blanks: each `[` closes with a `]`, with no bracket inside. To show a
bracket as text, write it as an HTML entity, `&#91;` or `&#93;`. A sentence
without a blank is fine (passage text), but each exercise needs at least one. Radio-quiz
marks its one correct option with `*` too, on its option list; drag-fill-gaps and
word-spot bracket a word (`[word]`) with rules of their own: both are in
[Answers in their own fields](#answers-in-their-own-fields).

Any HTML entity (`&eacute;`, `&#233;`, `&#xE9;`, `&nbsp;`) may stand for a character.
The blank's `[`, `]`, `|`, `*` and `::` are read first, so an entity is always text:
`[*a&#124;b|c]` offers `a|b` and `c`. Every rule above is then checked on the options and
answers as the learner sees them, decoded: `[*é|&eacute;]` offers `é` twice, and
`[&nbsp;]` has no answer. Options are compared as typed answers are graded: spacing, how
an accent is encoded and the apostrophe's shape (`l'eau`, `l’eau`) do not make two options
differ; a capital or an accent does (TODO §E35).

In an inline-gap, `|` separates several right answers
([More than one right answer](#more-than-one-right-answer)). The box is as wide as the longest
of them, and `&#124;` is a `|` the learner types, never an "or".

When a blank is wrong, the build stops and says where and what:

```text
lo-config/lo-01-greetings/exercises/01-select/exercise.json is invalid:
✖ the blank [soy|eres|es] has no correct option: put * before the right one, as in [*right|wrong]
  → at content.items[0].text
```

`content.items[0].text` is the first sentence of `items` (counting starts at 0). Each
message, with a blank that causes it and the fix:

| The message says…               | For example                 | Fix                                             |
| ------------------------------- | --------------------------- | ----------------------------------------------- |
| `has no correct option`         | `[soy\|eres\|es]`           | mark one: `[*soy\|eres\|es]`                    |
| `marks 2 options correct`       | `[*soy\|*eres\|es]`         | keep `*` on one only                            |
| `has an empty option`           | `[soy\|\|*es]`              | remove the extra `\|`: `[soy\|*es]`             |
| `shows as nothing`              | `[soy\|&nbsp;\|*es]`        | write the option, or remove it                  |
| `marks an empty option correct` | `[*\|es]`                   | write it after the `*`: `[*soy\|es]`            |
| `offers "es" twice`             | `[es\|*es]`                 | make every option different                     |
| `has no answer`                 | `[::llamarse]`              | answer first: `[llamo::llamarse]`               |
| `has an empty answer`           | `[soy\|\|eres::ser]`        | remove the extra `\|`: `[soy\|eres::ser]`       |
| `accepts "Soy" twice`           | `[soy\|Soy::ser]`           | keep each answer once                           |
| `is written as a choice`        | `[*soy\|es]` in inline-gap  | drop the `*`: the answer is typed, `[soy::ser]` |
| `brackets that do not pair up`  | `Yo [*soy\|eres de Madrid.` | close it: `Yo [*soy\|eres] de Madrid.`          |
| `no sentence has a blank`       | no `[ ]` anywhere           | add at least one blank                          |

### Answers in their own fields

The other exercise types keep each answer or option in its own JSON field. The build
asks the same two questions of them, and stops on content no learner could answer
(TODO §E42): does it show as anything, and can a learner tell it from the others? These
fields are shown exactly as written, so an entity such as `&eacute;` is not decoded here
and counts as different from `é`. Spacing and the apostrophe's shape do not make two
labels differ; a capital or an accent does.

| Type                                    | Field                     | Refused                                                                                                               |
| --------------------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| radio-quiz, reading (radio questions)   | `options`                 | an option that shows as nothing; two that look the same                                                               |
| reading                                 | `trueLabel`, `falseLabel` | the two looking the same                                                                                              |
| line-match, memory-match                | `label`, `text`           | one that shows as nothing; two that look the same, even with ids                                                      |
| typed-transform, conjugation, dictation | `answer`                  | an answer of spaces; an empty `\|` alternative; one accepted twice; for dictation, an alternative of only punctuation |
| word-order, phrase-reorder              | `words`, `phrase`         | one that shows as nothing; every one the same (no order to find)                                                      |
| drag-fill-gaps, word-spot               | `[word]` in `text`        | an empty `[ ]`                                                                                                        |
| conjugation                             | `answerMode`              | `"choice"`: not built yet, so a learner would see only a notice                                                       |

A typed `answer` may hold several right answers split by `|`
([More than one right answer](#more-than-one-right-answer)). These fields are judged as
written, so an answer here cannot hold a literal `|`.

Repeated words are fine where real sentences repeat them: in word-order, phrase-reorder
and drag-fill-gaps a card or tile is marked right wherever it shows the right word, so
the two `la` cards of `la casa de la abuela` can sit either way round.

The message names the question or row, counting from 1, above the field path:

```text
lo-config/lo-01-greetings/exercises/02-radio-quiz/exercise.json is invalid:
✖ question 2 offers "sí" twice: each option must look different
  → at content.questions[1].options
```

| The message says…                     | For example                  | Fix                                     |
| ------------------------------------- | ---------------------------- | --------------------------------------- |
| `offers "sí" twice`                   | `["*sí", "sí", "no"]`        | make every option different             |
| `marks an empty option correct`       | `["*", "no"]`                | write it after the `*`: `["*sí", "no"]` |
| `has an option that shows as nothing` | `["*sí", " "]`               | write the option, or remove it          |
| `has no answer`                       | `"answer": " "`              | write what the learner should type      |
| `has an empty answer`                 | `"answer": "soy\|"`          | remove the extra `\|`                   |
| `accepts "Soy" twice`                 | `"answer": "soy\|Soy"`       | keep each answer once                   |
| `has nothing to type`                 | dictation `"answer": "¿?"`   | the answer needs words                  |
| `shows "gato", as item 1 does`        | two pictures labelled `gato` | make the words differ                   |
| `needs at least two different words`  | `["sí", "sí"]`               | give the sentence an order to find      |
| `has an empty blank [ ]`              | `Soy [ ] estudiante.`        | write the word inside the brackets      |
| `choice mode is not available yet`    | `"answerMode": "choice"`     | remove it, or set it to `"typed"`       |

### The authoring loop

```bash
bun run dev                        # write content: hot reload, and cards actually work
bun run build && bun run preview   # the real static pages, before you ship
```

`bun run dev` serves the landing page at `/` and each LO at `/<slug>.html`. Those files
are written by the prerender pass and so do not exist during `dev`; a Vite plugin
(`src/build/lo-dev-pages.ts`) answers those URLs instead, stamping the LO's folder onto
the dev `index.html` through the same `injectRootDiv()` the prerender pass uses. It
renders nothing of its own, but loads the LO first with the build's own reader, so a bad
exercise or a reserved or duplicate lesson name fails the page, naming the file. It reads
the LO list from `lo-config/` per request — so a new folder is live on the next reload,
with nothing to register. On `vite build` the same plugin checks the lesson names before
any output is written.

**Dev does not prerender.** An LO page there is client-rendered, so `dev` proves
content, layout and behaviour, while the no-JS static page — the thing that deploys —
is only proven by `build && preview`. Run that before you ship, and after any change
to page structure.

A malformed LO fails the **build** with the offending file named — it never emits a
half-rendered page. Two folders that derive the same slug fail too, naming both.
(The same malformed-folder error surfaces on a dev request, so you meet it early.)

## Code quality & the commit gate

Formatting, linting and tests are **enforced, not suggested**. Four layers, weakest to
strongest (full rationale in [`docs/TOOLING.md`](docs/TOOLING.md#enforcement-layers)):

1. **Editor** — format-on-save via `.vscode/settings.json` (convenience).
2. **Pre-commit hook** — husky runs `lint-staged` on **staged files only**: Prettier
   and ESLint on JS/TS, Prettier and Stylelint on CSS, Prettier on JSON/MD/config.
   Auto-fixable issues are fixed and re-staged silently; an unfixable problem
   (e.g. an unused variable) **blocks the commit**.
3. **Pre-push hook** — husky runs `bun run guards` (fast fail) then `bun run test`
   (about 15 s). A red test **blocks the push**, so broken code never leaves your machine —
   even in a fork where GitHub Actions has not been switched on yet.
4. **CI** — GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml))
   re-runs `lint` · `lint:css` · `format:check` · `test:coverage` · `build` · `test:e2e` on every
   PR to `main` and every push to `main`. The unbypassable wall.

You can bypass the local hooks with `--no-verify` (`git commit` or `git push`), but CI
will still catch it before merge. Don't rely on bypass.

**New code needs a test beside it, or CI fails.** CI's test step measures coverage
**per file**: logic (`.ts`) must reach 80% of lines and components (`.tsx`) 20%, so a
new file with no test scores 0% and turns CI red. Run `bun run test:coverage` before
you push to see what CI will see. The bars, what is left out and why:
[`docs/TOOLING.md`](docs/TOOLING.md#coverage--per-file-bars-ci-only-decision-2026-10-14-todo-e8).

## Commit conventions

- **[Conventional Commits](https://www.conventionalcommits.org/):** `<type>: <description>`.
  Types: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `perf`, `ci`.
- **One concern per commit** — keep changes small and reviewable.
- **AI-assisted commits may carry a `Co-Authored-By` trailer** (Claude Code adds one by
  default). It is an honest record of how the change was made; keep it, don't hand-add
  one to a commit no assistant touched.

Examples:

```
feat: add SelectExercise component
fix: correct gap index in fill-gaps runtime
docs: document husky pre-commit hook
chore: bump Stylelint to 17
```

---

## Adding content vs. changing the system (READ before a PR)

This is a **template**: many people will author Learning Objects from it. The rule that
keeps every course consistent — **add content as data; don't quietly change the machinery.**

**Green path (author freely):**

- **No owner review:** a course's own lessons, `lo-config/lo-NN-slug/`, and each
  lesson's media, `public/images/lo-NN-slug/` and `public/audio/lo-NN-slug/` —
  **media we made or may share only** (see
  [Authoring a Learning Object](#authoring-a-learning-object)) — and the course's own
  settings, `course.json`. `CODEOWNERS` leaves
  exactly these ownerless, so a pull request touching only them merges once CI is
  green — and CI still validates every LO against the schemas. The example lesson, the
  shared media and anything loose in those three folders stay owned: the full table is
  [`COURSE_GUIDE.md` → "What you may edit"](COURSE_GUIDE.md#what-you-may-edit).
- **Normal review:** new fixtures (copy an existing exercise fixture, change the Spanish
  content, wire it into the showcase), docs and process notes. They are owned like
  every other path (`CODEOWNERS` starts with `*`), so in a course repo they wait for the
  maintainer's approval too; the list below is what needs the closest look.

**Requires maintainer review (owned in [`.github/CODEOWNERS`](.github/CODEOWNERS)):**

- `src/styles/**` — design tokens, theme, global CSS. Drift here re-skins every course.
- `src/config/**` — the LO / exercise **schemas** and course config (the content contract).
- `src/exercises/lazy-registry.ts` + `src/exercises/lib/**` — core engine wiring / shared scaffold.
- `.github/**`, `vite.config.ts`, `package.json`, `bun.lock`, tsconfig/eslint/prettier/stylelint,
  `.claude/settings.json` — build, CI, and the repo's Claude Code settings.
- `docs/specs/**` — the canonical specs authors build against.

If a content PR finds itself editing a file in the second list, that's the signal to **stop
and ask** — usually the content model needs extending, not the component patched.

**Every PR** goes through [`.github/pull_request_template.md`](.github/pull_request_template.md):
the checks CI runs, plus the keyboard / landmark / contrast / screenshot checks CI can't
fully judge.

### How a change reaches `main`

**`main` is protected: nobody pushes to it, the maintainer included.** Every change goes
through a pull request, and the PR merges only when all five CI checks are green and the
branch is up to date with `main`. A direct `git push origin main` is refused by GitHub.
The settings and why they are safe for one maintainer:
[`docs/BRANCH_PROTECTION.md`](docs/BRANCH_PROTECTION.md).

1. **Branch first:** `git switch main && git pull`, then `git switch -c fix/short-name`
   (`feat/…`, `fix/…`, `docs/…`).
2. **Commit** on the branch, running the verify gate (`AGENTS.md`, "Verify before you
   claim done") before each commit.
3. **Push the branch** (`git push -u origin fix/short-name`) and **open a PR** to `main`.
4. **Wait for green.** If `main` moved meanwhile, update the branch (GitHub's "Update
   branch" button, or `gh pr update-branch --rebase`) and let CI run again.
5. **Merge** with "Rebase and merge" (`main` keeps a straight-line history), then
   `git switch main && git pull`.

That is **the template's** rule. In a **course repository** every pull request merges
with "Create a merge commit": squash and rebase are switched off
([`docs/ORGANIZATION.md`](docs/ORGANIZATION.md) step 6, item 4). For a template update
it matters most: a sync branch that falls behind is updated by merging, never with `--rebase`. Otherwise the
course loses track of which template commits it has
([`docs/ORGANIZATION.md`](docs/ORGANIZATION.md) step 9).

**Forgot to branch?** Nothing breaks: the push is refused. Move the work onto a branch:

- **Not committed yet:** `git switch -c fix/short-name` — your changes come with you.
- **Already committed on `main`:** `git switch -c fix/short-name` (the branch keeps the
  commits), then `git switch main` and `git reset --hard origin/main`. **Only in that
  order:** `reset --hard` throws away whatever on your `main` is not on GitHub, and the
  new branch is what saved it.

> Note: adding a new **exercise engine** (not just content) follows the engine recipe —
> schema + pure grading + colocated tests + thin view + fixture + two registry entries:
> the view in `EXERCISE_REGISTRY` (`src/exercises/lazy-registry.ts`) and the schema in
> `EXERCISE_CONFIG_SCHEMAS` (`src/exercises/exercise-schemas.ts`). The fixture is
> registered in `SHOWCASE_FIXTURES` (`src/showcase/fixtures.ts`; guard e fails without
> it), and the key needs its copy in `EXERCISE_INSTRUCTIONS`
> (`src/exercises/lib/instructions.ts`; the build does not compile without it). See a recent engine
> (`src/exercises/reading/`) as the reference shape. An engine whose rows each carry a clip
> plays it from anywhere on the row with `src/audio/row-clip.ts` (`docs/STYLE.md`, "A row
> with its own clip").

**Claude skills.** The recurring jobs (a lesson, an engine, a block type, the theme, a
template sync, the check before a pull request, a build for upload, a level check
against the CULP syllabi in [`docs/culp-syllabi/`](docs/culp-syllabi/README.md), the
maintainer's read-only status report across the course repos) have
recipes in [`.claude/skills/`](.claude/skills/), with a reviewer in
[`.claude/agents/lc-reviewer.md`](.claude/agents/lc-reviewer.md). The code recipes start
from a failing test. In a course repo they file a **Template request** issue on the
template instead of writing code ([`COURSE_GUIDE.md`](COURSE_GUIDE.md), "Need a new
exercise, block or look?"); the maintainer builds it here and the pull request's
`Closes #N` closes the issue. `src/docs/claude-skills.test.ts` keeps the recipes' shape.
The Claude skills debug page (`/claude-skills.html`) shows a card for each, built from
its `SKILL.md`, with the recipe and the skills' shared steps.

---

## Locked spec decisions

All four of the spec's locked decisions have landed. Each is documented here or in the
doc it links:

- **Naming & render-mirror** _(spec §15)_ — **landed**: `lo-01` not `lo1`, `images/`
  not `img/`, and `<ordinal>-<type>` folders (`01-select/`) numbered LO-wide per kind,
  not per section. File structure mirrors the rendered page; guard b enforces the
  folder↔config match. The rules: [`STRUCTURE.md`](STRUCTURE.md).
- **Exercise authoring contract** — **landed**: the shared `options` are in
  [Exercise options](#exercise-options); each type's `content` shape is its own schema.
- **The 10 guards** (a–j) — what each checks, what fails, and how to fix it. **All ten
  are live:** **a** config-schema (Zod at load), plus **b** naming + render-mirror, **c**
  asset-path, **d** asset-existence, **e** registry completeness, **f** token integrity
  (no raw hex/px bypassing the token chain), **g** CSS layer discipline (every rule in
  `@layer`, no `!important`), **h** semantic DOM (the spec §17 contract over rendered
  output) and **i** text integrity (no invisible mistakes in lesson text: an accent stored
  as a separate mark, a mark with no letter under it, one word in two alphabets, a stored
  bidi control, and each language's own rules read in the language the text renders in,
  such as the Russian stress mark and the Arabic and Persian yeh and kaf; the failure
  names the file and the field, and the fix is usually to type the word again —
  [spec](docs/specs/2026-11-12-text-integrity-guard-design.md)) and **j** logical
  properties (course-content code, the `.css`, `.ts` and `.tsx` under `src/exercises/`
  and `src/lo/` outside tests and fixtures, writes start and end, not left and right: a
  physical property or side value, an asymmetric shorthand, a side utility in a class
  string or a `cn()` key, or an inline style; the failure names the file, the line, where
  the side is and its logical form, and an exception needs an entry in
  `src/guards/logical-properties-allowlist.ts` with a category and a reason —
  [plan](docs/process/2026-12-12-rtl-pr4-plan.md#guard-j-the-rule)). **b–j** are the nine
  sweeps in `src/guards/`; **a** is not a sweep — the Zod
  schemas run on every load, and their contract tests sit beside them: the LO schemas in
  `src/config/`, each engine's exercise schema in `src/exercises/<type>/`, and the map
  the loader checks exercises with in `src/exercises/exercise-schemas.ts`.
  All are Vitest tests, so `bun run test` already enforces them, and `bun run guards`
  runs the nine sweeps on their own: about 10 s of wall time, about 1.6 s of it test time
  (2026-12-13; the rest is start-up, the language map and loading the modules). Guard h has a second half that is not in `src/guards/` at all:
  `eslint-plugin-jsx-a11y` in `eslint.config.js`, which lints the JSX as you write it —
  so an a11y mistake can fail either `bun run lint` or `bun run test`, depending on
  whether it is visible in one file or only in the assembled page. See
  [`docs/process/TODO.md`](docs/process/TODO.md) §A.
- **Theming & tokens** — **landed**: single-theme-per-clone, tokens only (no raw
  hex/px), CSS in `@layer`, no `!important`. Full guide, written for a designer:
  [`DESIGNER.md`](DESIGNER.md).
