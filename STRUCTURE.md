# STRUCTURE.md — what every folder is for

**For anyone new to the repo.** This is the map: which folder owns which job, and
where a given kind of change belongs. It answers "where does this go?", not "how
do I do it" — for that see [`CONTRIBUTING.md`](CONTRIBUTING.md) (workflow),
[`DESIGNER.md`](DESIGNER.md) (theming) and [`docs/TOOLING.md`](docs/TOOLING.md)
(why each tool).

A folder tree of the repo (content folders collapsed) sits at the bottom of this file.

---

## The shape in one paragraph

A course is **content plus engines**. The content is JSON on disk under
`lo-config/`, with its media under `public/`. The engines are React components
under `src/exercises/`. Between them sits a loader (`src/lo/`) that validates the
JSON and assembles a lesson, and a shell (`src/components/`) that renders the page
around it. A build bundles the app, then prerenders one static HTML file per
lesson. Nothing enumerates lessons by hand: **a Learning Object exists because its
folder exists.**

---

## Top-level folders

| Folder       | Owns                                                                              |
| ------------ | --------------------------------------------------------------------------------- |
| `lo-config/` | **Course content.** One folder per Learning Object. Authored JSON, no code.       |
| `profiles/`  | **Other courses the template is checked against** — built only in a stage         |
| `public/`    | **Static assets**, copied verbatim to the site root — audio, images, fonts, icons |
| `src/`       | **The application** — engines, loader, shell, styles, guards                      |
| `scripts/`   | **Build-time Node scripts** run by `bun`, outside the Vite bundle                 |
| `e2e/`       | **Browser tests** — Playwright specs run against the built site                   |
| `docs/`      | **Specs, tooling rationale and process history** — the written record             |
| `.github/`   | **CI and repo policy** — the workflow, CODEOWNERS, PR template, request form      |
| `.claude/`   | **Claude Code** — settings, task recipes (`skills/`), the reviewer (`agents/`)    |
| `dist/`      | Build output. Generated, git-ignored, never edited.                               |

---

## `profiles/` — courses that only the template builds

`profiles/rtl-ar/` is a minimal Arabic course: its own `course.json` and `lo-config/`,
nothing else. The template's shared code is built and guarded with it as well as with the
Spanish root, in a stage outside the repository, so right-to-left work can be checked
without a second copy of `src/`. No ordinary build reads this folder, and it is not where
a course goes: a course's lessons are in `lo-config/`. How it works:
[`docs/TOOLING.md`](docs/TOOLING.md), "Content profiles".

---

## `lo-config/` — the course content

An LO is a folder. Adding a folder adds a lesson page **and its card on the
landing page**, with no code change anywhere. (A course of one lesson can set
`"home": "lesson"` in `course.json` instead, and has no landing page: see
[`COURSE_GUIDE.md`](COURSE_GUIDE.md#one-lesson-or-several).)

```
lo-config/lo-00-example/
  lo.json                          manifest: metadata + ordered refs to the below
  blocks/00-intro/block.json       a content block
  blocks/01-grammar/block.json
  blocks/03-outcomes/block.json    back in the Introduction — see the ordinal rule
  exercises/01-select/exercise.json
  modals/example-popup/modal.json
  modals/credits/modal.json        the footer's Credits popup, named by lo.json's credits
  hovers/lo-json/hover.json        a hover card, declared in lo.json's hovers[]
```

Two naming rules carry real weight:

- **`lo-NN-slug`** — the `NN` ordinal is the course order, and the only source of
  it. Sorted numerically, so `lo-9-` precedes `lo-10-`. The URL drops the ordinal
  (`lo-00-example` → `example.html`). **To reorder a course, rename folders.**
- **`<ordinal>-<type>`** inside `blocks/` and `exercises/` — the file structure
  mirrors the rendered page, so "look at the page → go straight to the file".
  Ordinals are **LO-wide per kind**, not per section: `blocks/` counts once across
  the whole lesson and `exercises/` counts once, so the Introduction above holds
  `00-intro` and `03-outcomes` while `01-` and `02-` sit in other sections. Order
  WITHIN a section comes from the manifest array, never from the numbers. (This
  line read "section-scoped" until 2026-09-11, which contradicted `lo-schema.ts`
  and went unnoticed while every section happened to hold exactly one block.)
  **Guard b** fails if a folder name stops matching the config.

Every file here is validated by Zod (**guard a**), in two places. At load: the
manifest, modals and hover cards, every block and exercise envelope, and each
exercise's full content against its engine's schema
(`src/exercises/exercise-schemas.ts`); a failure there names the file. At render: a
block's `content`, against its type's schema (`parseBlockContent`); that failure
names the block type and the field, not the file. Either way the build stops before
it writes a lesson page, so it never emits a half-rendered one.

Beside `lo-config/`, at the course root, an optional `text-integrity-examples.json`
lists the reviewed teaching examples **guard i** lets through: a wrong letter shown on
purpose, marked in the text with `<span lang='…' data-example='incorrect'>`. The
maintainer owns it (`.github/CODEOWNERS`); its rules are in
`src/guards/text-integrity-examples.ts` and
[`COURSE_GUIDE.md`](COURSE_GUIDE.md#what-you-may-edit).

## `public/` — static assets

Copied to the site root untouched. Media mirrors the same `<ordinal>-<type>`
names the config uses, so an asset's path is derivable from the page.

| Path                   | Holds                                                        |
| ---------------------- | ------------------------------------------------------------ |
| `public/audio/`        | Audio clips, per LO and per showcase fixture                 |
| `public/images/`       | Illustrations, LO card art                                   |
| `public/fonts/feijoa/` | Commercial display font — **git-ignored, never committed**   |
| `public/favicon.svg`   | The browser-tab icon (`course.json` → `favicon`)             |
| `public/logo.svg`      | The header logo (`course.json` → `logo`)                     |
| `public/icons.svg`     | The sprite sheet                                             |
| `public/llms.txt`      | Machine-readable summary of the built site (see `AGENTS.md`) |
| `public/robots.txt`    | Crawler policy                                               |

**Never write a bare relative or root-absolute URL to any of this.** Runtime
paths go through `resolveAsset()`; static `<head>` paths go through
`%BASE_URL%`. One build deploys in any folder (the default base is `./`), or at a
fixed `BASE_URL`, and that is what makes it work. **Guard c** checks the form;
**guard d** checks the file is actually there.

## `src/` — the application

| Folder               | Owns                                                                                                                                                                                                                                                                                          |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/exercises/`     | **The engines.** One folder per exercise type, plus `lib/` (shared shell), `text-entry/` (the runtime dictation and typed-transform share) and the registry.                                                                                                                                  |
| `src/lo/`            | **The loader.** Reads an LO folder, validates it, assembles it into a page; decides which lessons the course lists or opens on (`course-lessons.ts`); renders an exercise set's tabs (`ExerciseSet.tsx`); a block's `options` are checked per block type (`blocks/block-options-schemas.ts`). |
| `src/components/`    | **The page shell** — header, LO hero, footer, landing page + lesson rail, the tab UI tabs blocks and exercise sets share (`shell/TabSet.tsx`), audio players, `ui/` primitives.                                                                                                               |
| `src/config/`        | **The content contract** — Zod schemas, course config (with the `home` setting and its Node reader, `course-json-disk.ts`), UI strings.                                                                                                                                                       |
| `src/styles/`        | **The theme** — the token chain. See [`DESIGNER.md`](DESIGNER.md).                                                                                                                                                                                                                            |
| `src/guards/`        | **The nine repo-wide invariant sweeps** (guards b–j; guard a is the Zod schemas in `src/config/` and each engine's `<type>-schema.ts`). `bun run guards`.                                                                                                                                     |
| `src/build/`         | Build-time helpers importable by Vite — prerender HTML, dev-server LO pages, docs→HTML, debug entries, `@source` check, the language map (CLDR resolver, tag collector, dev plugin), the build comparison.                                                                                    |
| `src/generated/`     | **Generated, git-ignored** — `lang-map.json`, written by `bun run lang:map`. Never edited by hand.                                                                                                                                                                                            |
| `src/lib/`           | Small shared utilities — asset paths, heading ids, language tagging, reduced motion, scroll-to-top, scroll-spy rules, the icon sprite.                                                                                                                                                        |
| `src/hooks/`         | React hooks — theme, hydration state, viewport, scroll-spy, reveal-while-in-view.                                                                                                                                                                                                             |
| `src/audio/`         | Audio playback manager and its hook; `row-clip.ts`, the helper a row uses to play its clip from a click anywhere on it.                                                                                                                                                                       |
| `src/showcase/`      | The opt-in debug gallery of every engine with sample content, then exercise sets with every engine in a tab (`exercise-sets.ts`).                                                                                                                                                             |
| `src/ui-showcase/`   | The opt-in debug gallery of every block type, plain and as a card, through the course page's own `LoBlock`.                                                                                                                                                                                   |
| `src/code-style/`    | The opt-in Code style page: `docs/STYLE.md` rendered with its examples, from the markdown itself.                                                                                                                                                                                             |
| `src/culp-syllabi/`  | The opt-in CULP syllabi page: `docs/culp-syllabi/README.md` rendered, how the notes are organised and the skill that reads them.                                                                                                                                                              |
| `src/claude-skills/` | The opt-in Claude skills page: a card per `.claude/skills/*/SKILL.md`, its recipe, and the skills README.                                                                                                                                                                                     |
| `src/sandbox/`       | The opt-in debug sandbox — tokens, type, the icon sprite, the docs hub and the palette preview.                                                                                                                                                                                               |
| `src/docs/`          | Documentation checks — the `STRUCTURE.md` tree generator, its freshness test, the markdown link check, the Claude skills' shape, the CULP syllabus notes, the `CODEOWNERS` path policy and the CI workflow.                                                                                   |

### Inside `src/exercises/`

Each engine is a folder with the same shape, and that shape is the recipe for
adding one:

```
src/exercises/select/
  select-schema.ts         the config this engine accepts (Zod)
  select-schema.test.ts    colocated tests for the schema
  select-grading.ts        PURE grading — no React, no DOM
  select-grading.test.ts   colocated tests for the grader
  SelectExercise.tsx       thin view: renders state, calls the grader
  SelectExercise.test.tsx  colocated tests for the view
  select.fixture.ts        sample content for the showcase card
```

Pure grading is split from the view on purpose: the interesting logic is testable
without rendering anything. An engine that needs its own styles adds `<type>.css`,
inside `@layer` (`flashcards/flashcards.css`). `lib/` holds what all engines share (the host, the
footer, the instructions callout, the blank-grading scaffold). `lazy-registry.ts`
maps an exercise `type` string to its component — **guard e** fails if a canonical
type lacks a registry entry, a showcase fixture or a `<type>-schema.ts`, or if an
authored `type` resolves to no engine. `exercise-schemas.ts` is its schema-only twin:
`type` → full config schema, which the Node LO reader checks every authored exercise
against at load.

### Tests live next to the code

There is no `tests/` folder. A test sits beside the file it tests, as
`<name>.test.ts(x)`. Vitest picks up `src/**/*.test.{ts,tsx}` — so **a test only
runs if it is under `src/`**. A test file anywhere else is silently never run.

The one exception is `e2e/`: Playwright specs (`<name>.spec.ts`) that drive the
**built** site in real browsers, run by `bun run test:e2e`, not by Vitest. They test
whole pages, so they have no single file to sit beside. `e2e/debug/` holds the specs
for the debug pages, which run only against a `DEBUG=1` build. How to run them:
[`docs/TOOLING.md`](docs/TOOLING.md), "Browser tests".

## `scripts/` — Node-side build steps

Run by `bun`, outside the Vite bundle. Two rules apply here, and equally to
`src/build/`, which `vite.config.ts` imports:

- **Never import `src/lo/load-lo-glob.ts`.** `import.meta.glob` is Vite syntax
  and throws under a plain Node runner. `load-lo-disk.ts` is the Node reader.
- Anything reachable from `vite.config.ts` must avoid `@/…` alias imports — the
  config is bundled before its own `resolve.alias` exists.

| Script                         | Does                                                                                                              |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `scripts/prerender.tsx`        | After `vite build`: writes the front page (the landing page, or the one lesson) + one HTML per LO                 |
| `scripts/docs-tree.ts`         | Regenerates the tree in this file (`bun run docs:tree`)                                                           |
| `scripts/lang-map.ts`          | Before dev, build, lint and test: writes the git-ignored `src/generated/lang-map.json` (`bun run lang:map`)       |
| `scripts/dist-diff.ts`         | Compares two `dist/` folders with asset hashes dropped: the LTR regression check                                  |
| `scripts/title-audit.ts`       | Lists every plain-string title and the language it is read as (RTL spec §8.2), for review; findings never fail it |
| `scripts/profile-run.ts`       | Builds a content profile in an isolated stage outside the repository (`bun run profile:run <id>`)                 |
| `scripts/profile-verify.ts`    | Runs guards a–j on a content profile, staged unless it is the root (`bun run profile:verify <id>`)                |
| `scripts/profile-mutations.ts` | Breaks the Arabic profile nine ways and checks the right guard fails each time (`bun run profile:mutations`)      |
| `scripts/profile-clean.ts`     | Removes this checkout's profile stages and no other checkout's (`bun run profile:clean`)                          |
| `scripts/profile-isolation.ts` | The stage tool's isolation checks, with real builds, as a JSON report (`bun run profile:isolation`)               |

## `docs/` — the written record

| Path                        | Holds                                                                          |
| --------------------------- | ------------------------------------------------------------------------------ |
| `docs/TOOLING.md`           | **Why** each tool was chosen, and every build decision, dated                  |
| `docs/STYLE.md`             | How the code is written: names, types, comments                                |
| `docs/ROADMAP.md`           | Larger work beyond the queue, each with its trigger                            |
| `docs/specs/`               | The canonical designs authors build against                                    |
| `docs/process/`             | Handovers, buildlist, and `TODO.md` — the live worklist                        |
| `docs/BRANCH_PROTECTION.md` | How `main` is protected, and what changes for a team                           |
| `docs/ORGANIZATION.md`      | The move to the team organisation (maintainer)                                 |
| `docs/culp-syllabi/`        | CULP syllabi: a read-only reference for checking a course's level. Do not edit |

**Start at [`docs/process/TODO.md`](docs/process/TODO.md)** in a new session — it
is the single source of truth for what is still open.

---

## Where does my change go?

| I want to…                                       | Touch                                                                                                                                                                                                  |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| add a lesson                                     | a new `lo-config/lo-NN-slug/` folder — nothing else                                                                                                                                                    |
| change the course title, home text or front page | `course.json` — see [`COURSE_GUIDE.md`](COURSE_GUIDE.md)                                                                                                                                               |
| reorder lessons                                  | rename the LO folders                                                                                                                                                                                  |
| change a colour or font                          | `src/styles/palette.css` — see [`DESIGNER.md`](DESIGNER.md)                                                                                                                                            |
| add an exercise engine                           | a new `src/exercises/<type>/`, its key in `EXERCISE_TYPE_KEYS`, two registry entries (`EXERCISE_REGISTRY`, `EXERCISE_CONFIG_SCHEMAS`), a `SHOWCASE_FIXTURES` card and its `EXERCISE_INSTRUCTIONS` copy |
| change what an exercise config accepts           | the engine's `<type>-schema.ts`, or `src/config/` for the shared envelope — a **contract** change                                                                                                      |
| add audio or images                              | `public/`, mirroring the config's ordinal-type names                                                                                                                                                   |
| mark text in another language                    | a title's segments or a rich-text `<span lang>` — RTL spec §4.3–4.4; the renderer is `src/components/lang/`                                                                                            |
| change the page chrome                           | `src/components/shell/`                                                                                                                                                                                |

Anything in the second half of that table re-skins or re-shapes **every** course
built from this template. Those paths are owned in
[`.github/CODEOWNERS`](.github/CODEOWNERS) and need maintainer review — see
[`CONTRIBUTING.md`](CONTRIBUTING.md#adding-content-vs-changing-the-system-read-before-a-pr).

---

## Keeping the tree honest

The tree below is written by `bun run docs:tree` and **checked by a test**
(`src/docs/docs-tree.test.ts`), which regenerates it and fails if what is
committed here no longer matches the repo. So it cannot quietly go stale, and CI
catches it — the same argument every guard is built on, applied to docs.

If that test fails, you added or removed a folder. Run:

```bash
bun run docs:tree
```

…and commit the result alongside your change. The generator reads `git ls-files`,
so **stage the new folder first** — an unstaged file is not yet part of the repo
as far as the tree is concerned.

<!-- docs:tree:start -->

```text
.
├── .claude/
│   ├── agents/
│   └── skills/
│       ├── add-block-type/
│       ├── add-exercise-engine/
│       ├── add-lo/
│       ├── before-pr/
│       ├── build-for-upload/
│       ├── change-theme/
│       ├── culp-syllabus/
│       ├── sync-from-template/
│       └── team-status/
├── .github/
│   ├── ISSUE_TEMPLATE/
│   └── workflows/
├── .husky/
├── .vscode/
├── docs/
│   ├── culp-syllabi/
│   │   ├── languages/
│   │   ├── strands/
│   │   └── syllabi/
│   ├── process/
│   └── specs/
├── e2e/
│   └── debug/
├── lo-config/…
├── profiles/
│   └── rtl-ar/
│       └── lo-config/
│           └── lo-00-example/
│               └── blocks/
│                   └── 00-intro/
├── public/
│   ├── audio/…
│   ├── fonts/…
│   └── images/…
├── scripts/
└── src/
    ├── audio/
    ├── build/
    ├── claude-skills/
    ├── code-style/
    ├── components/
    │   ├── audio/
    │   ├── home/
    │   ├── lang/
    │   ├── shell/
    │   └── ui/
    ├── config/
    ├── culp-syllabi/
    ├── docs/
    ├── exercises/
    │   ├── conjugation/
    │   ├── dictation/
    │   ├── drag-fill-gaps/
    │   ├── flashcards/
    │   ├── inline-choice/
    │   ├── inline-gap/
    │   ├── lib/
    │   ├── line-match/
    │   ├── memory-match/
    │   ├── phrase-reorder/
    │   ├── radio-quiz/
    │   ├── reading/
    │   ├── select/
    │   ├── text-entry/
    │   ├── typed-transform/
    │   ├── word-order/
    │   └── word-spot/
    ├── guards/
    ├── hooks/
    ├── lib/
    ├── lo/
    │   ├── blocks/
    │   ├── fixtures/
    │   └── rich-text/
    │       ├── hover/
    │       └── modal/
    ├── sandbox/
    │   └── palette/
    ├── showcase/
    ├── styles/
    └── ui-showcase/
```

<!-- docs:tree:end -->
