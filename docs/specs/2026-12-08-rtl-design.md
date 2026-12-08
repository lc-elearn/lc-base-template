# Right-to-left support, Arabic first — design

**Date:** 2026-12-08 · **Status:** draft for Ped's review. Not approved for implementation
or publishing. · **Checked at:** `main` `2072b0f` · **TODO:** E67, added when Ped approves
this spec · **Builds on:**
[`../process/2026-12-08-rtl-review.md`](../process/2026-12-08-rtl-review.md) (the
code-verified review: risks R1–R14, proposals P1–P10, decisions D1–D11) and
[`../process/RIGHT-TO-LEFT.md`](../process/RIGHT-TO-LEFT.md) (decisions so far and the
audit of the eight old Arabic lessons).

Labels used below: **Decided** (Ped's decision, with its date), **Default** (accepted by
Ped as a starting point, still subject to the acceptance named beside it), **Open** (not
decided; the owner is named), **Proposal** (this spec's recommendation, approved when the
spec is).

Where this spec departs from the review, it says so (§13).

---

## 1. Goal and milestones

**Goal.** Courses in right-to-left (RTL) languages, Arabic first and Persian next, built
from the one shared `lc-base-template` codebase. The interface stays English; only
course-language content runs right to left. Left-to-right (LTR) courses keep their
appearance and behaviour.

| Milestone                      | What it is                                                                                                                                                                                                                                                                                                                                                                                      | Gate                                                                         |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| **M1 — the RTL starter**       | The immediate milestone. A second, inspectable site built from the same code as today's template site: a landing page, an Arabic example lesson, a placeholder lesson, the debug sandbox, the exercise showcase and the UI showcase, all with Arabic content and English interface text. It shares every implementation with the LTR site; only its content and configuration are its own (§5). | Ped reviews the starter and the list of engines it supports.                 |
| **M2 — Arabic supported**      | Arabic declared a supported course language.                                                                                                                                                                                                                                                                                                                                                    | Manual acceptance (§9.5) and teacher sign-off of the Defaults (§2).          |
| **M3 — the eight old lessons** | Migrating the eight 2015 Arabic lessons into the Arabic course repo, with the migration tool (§8.3). A **subsequent activity**, started only after Ped has reviewed M1.                                                                                                                                                                                                                         | Separate approval by Ped.                                                    |
| **Release 2**                  | Typed-answer engines and the comparison policy (review P8, D4, D5, D9). Its own spec.                                                                                                                                                                                                                                                                                                           | Its own spec and approval.                                                   |
| **Other RTL languages**        | Persian, then Urdu and Hebrew as courses need them.                                                                                                                                                                                                                                                                                                                                             | Each assessed separately (fonts §7.4, acceptance §9.5) before it is claimed. |

Work lands as small pull requests to `main` in waves (§10). Each one keeps the LTR site's
appearance and behaviour, proved by the existing gate.

**M1 deliverables.** M1 is done when all of these exist and pass the gate. Nothing is
published until Ped says so (§5.6).

| Deliverable                                   | Contents                                                                                                                  | Section    |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ---------- |
| RTL landing page                              | Course title and landing copy as segments, Arabic parts marked; the lesson listing                                        | §5.3       |
| Arabic example lesson (`lo-00-example`)       | Every content block and every supported engine, Arabic content, English instructions, the §9.3 cases                      | §5.3       |
| Placeholder lesson (`lo-01-placeholder`)      | The smallest valid lesson, the shape to copy                                                                              | §5.3       |
| Debug sandbox, exercise showcase, UI showcase | Built in the RTL profile; Arabic fixtures; unsupported engines labelled, not rendered; font samples                       | §5.4       |
| The supported-engine list                     | `RTL_SUPPORTED` and the doc that renders it: line-match, flashcards, word-order, phrase-reorder, radio-quiz, memory-match | §5.5, §6.1 |
| Both profiles in CI                           | Isolated builds; the full gate, deploy-base variants and `DEBUG=1` for each                                               | §5.2       |
| Automated checks                              | Units, geometry, axe, hydration and the unmarked-text check, with the §9.3 matrix                                         | §9         |
| Acceptance record, started                    | `docs/process/rtl-acceptance-ar.md` with every manual check "not yet verified"                                            | §9.5       |

M1 makes no language "supported": that is M2 for Arabic, and a separate assessment for each
other language.

## 2. Decisions

| #   | Decision                                                                                                                                                                                                                                                                           | Status                                                                                                   |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| —   | The interface stays English; pages are mixed-direction, never mirrored.                                                                                                                                                                                                            | **Decided** (Ped, 8 Dec)                                                                                 |
| D1  | Arabic is the first RTL course; Persian follows; each language is assessed separately.                                                                                                                                                                                             | **Decided** (Ped, 8 Dec)                                                                                 |
| —   | One shared codebase; RTL lands in `lc-base-template` through small pull requests to `main`; a second RTL demonstration site is built from it (§5).                                                                                                                                 | **Decided** (Ped, 8 Dec)                                                                                 |
| —   | Release 1 covers the groundwork, the content blocks and the engines the eight old lessons use (§6.1). Typed engines and grading wait for release 2.                                                                                                                                | **Decided** (Ped, 8 Dec)                                                                                 |
| —   | Language is marked explicitly: ordered segments in titles, a validated language span in rich text, course-language content inheriting from the course. Direction is always derived from the language, never written by authors. Script detection is never the rendering rule (§4). | **Decided** (Ped, 8 Dec)                                                                                 |
| D2  | The result slot (tick or cross) sits at the end of the answer region, following the answer region's direction: the left for Arabic answers, the right for English answers inside an RTL course.                                                                                    | **Default**, subject to visual acceptance and teacher sign-off                                           |
| D3  | Line-match columns: policy B. The prompt column's direction decides which side it sits on (desktop); a picture-only prompt column falls back to the answer column's direction. Our chosen default, not the only accessible policy (§6.3).                                          | **Default, provisional**, subject to real renders, keyboard and screen-reader checks, and teacher review |
| D6  | Emphasis in Arabic-script text keeps its meaning (`<em>` stays `<em>`) and renders upright in an available heavier weight that is visibly distinct from the text around it. Never a synthetic italic.                                                                              | **Default**, confirmed with the chosen fonts (§7.3)                                                      |
| D7  | Digits are shown exactly as authored: Western, Arabic-Indic (٠–٩) or Persian (۰–۹), per lesson. Interface numbers (counters, scores) stay Western. This decides display only, never whether digit sets count as equal in grading (release 2).                                      | **Default**, subject to teacher sign-off                                                                 |
| D8  | Fonts are chosen per language, falling back by script. Provisional: Arabic Noto Naskh Arabic, Persian Vazirmatn, Urdu Noto Nastaliq Urdu, Hebrew Open Sans (already shipped). Each is confirmed from rendered samples before its language is supported (§7).                       | **Default, provisional**; approval by the maintainer and that language's reviewer                        |
| D10 | The landing page's three fields (`courseTitle`, `landingCopy.heading`, `landingCopy.subheading`) take the same string-or-segments type as titles (§4.3).                                                                                                                           | **Decided** (Ped, 8 Dec)                                                                                 |
| D11 | Manual acceptance on four platforms, Arabic first, each language separately (§9.5).                                                                                                                                                                                                | **Decided** (Ped, 8 Dec); testers unassigned                                                             |
| —   | Media rights: the Language Centre owns all recordings and videos in the eight old lessons.                                                                                                                                                                                         | **Decided** (Ped, 8 Dec)                                                                                 |
| D4  | Comparison policy per language (short vowels, yeh and kaf, ZWNJ, digit sets, punctuation, hamza and madda, tatweel).                                                                                                                                                               | **Open**, release 2; Arabic language reviewer                                                            |
| D5  | Hint wording for a miss that differs only in marks.                                                                                                                                                                                                                                | **Open**, release 2; Arabic language reviewer                                                            |
| D9  | Transliteration and English-answer fields.                                                                                                                                                                                                                                         | **Open**, release 2; low priority for Arabic (one plain-Latin column in the old Alphabet lesson)         |

## 3. Out of scope for release 1

- Typed input in RTL: text-entry, inline-gap, typed-transform, dictation, conjugation,
  their grading and feedback (review P8, R1's `useHangUnder`). Release 2.
- The engines no old lesson uses: select, inline-choice, drag-fill-gaps, word-spot,
  reading. They stay LTR-only until a course needs them; §5.5 makes that safe.
- A translated or mirrored interface; a dialect switch (ROADMAP item 7).
- Per-language course profiles for Persian, Urdu and Hebrew. Their text is tested inside
  the Arabic profile (§9.3); a profile of their own comes when a course is planned.
- Direction overrides in `course.json` (review P1): none until a real course needs one.

## 4. Language and direction

### 4.1 The resolver

**Proposal.** One pure function in `src/lib/`, the only place a direction is ever worked
out:

```ts
resolveLanguage(tag: string): { script: string | undefined; dir: 'ltr' | 'rtl' }
```

- **Deterministic everywhere.** No `Intl` at run time: Bun (which prerenders), Node and
  the browsers disagree on text info, and Firefox has none (review §2, item 2). The same
  module runs in the Bun prerender and in the browser, so the prerendered markup equals
  the first client render (hard constraint 4).
- **Script-aware.** A small BCP 47 parser takes the script subtag when there is one
  (`ku-Arab`, `pa-Arab`, `az-Arab`) and looks it up in a vendored table of RTL scripts
  (Arab, Hebr, Syrc, Thaa, Nkoo, Adlm and the rest of Unicode's RTL scripts). With no
  script subtag, a vendored table maps the language to its default script (`ar`, `fa`,
  `ur`, `ps`, `ckb`, `sd`, `ug` → Arab; `he`, `yi` → Hebr; `dv` → Thaa; `syr` → Syrc;
  …). Any other language resolves to LTR, as every current course does.
- **Malformed tags fail loudly** at load, with the file path, never default silently.
- `TARGET_DIR` and `TARGET_SCRIPT` sit beside `TARGET_LANG` in `src/lib/lang.ts`.
- **Drift check at test time only:** a unit test compares the vendored tables with
  `Intl.Locale(…).maximize()` under Node, so a table that falls behind Unicode's data is
  noticed, without `Intl` ever deciding a direction.
- **Naming:** `dir` or `textDirection` everywhere. Never `direction`, which flashcards
  already uses for target→native (review R12).

### 4.2 Where language and direction come from

1. **Course-language content inherits.** Every engine and block puts `lang={TARGET_LANG}`
   and, in an RTL course, `dir={TARGET_DIR}` on the element that lays its course-language
   content out as a line or a block: a sentence line, a passage, an option label, a table
   cell, a card face. Never on inline segment spans between blanks, which would read the
   sentence backwards around its gaps (review §2, item 1; P2). No markup needed from
   authors.
2. **Explicit markup overrides,** in titles (§4.3) and in rich text (§4.4).
3. **Interface chrome** (instructions, buttons, hints, feedback words, counters) inherits
   `lang="en"` from `<html>` and stays LTR.
4. **`dir` is written only where direction changes.** A course-content container in an
   RTL course gets `dir="rtl"`; an explicit span gets `dir` only when its direction
   differs from its context's (a render-time direction context, the same in prerender and
   client). So an LTR course's markup changes only where its content adds explicit
   language markup.
5. **`dir="auto"`** only where the language is genuinely unknown.

### 4.3 Titles and landing fields: string or ordered segments

**Decided** (Ped, 8 Dec). One shared, validated type:

```json
"label": "Introduction"
```

```json
"label": [{ "text": "Introduction " }, { "text": "مقدمة", "lang": "ar" }]
```

- A plain string stays valid and means English, as today; no existing file changes.
- A segment without `lang` is English; a segment with `lang` is that language, its
  direction derived (§4.1). Segments render in order, with no spaces added: the author
  places them. `lang` must resolve (§4.1) or the load fails.
- **Fields that take it:** the lesson `title` and `description`; a section's `label` and
  `navLabel`; block, exercise and exercise-set titles; modal and hover-card titles;
  `courseTitle`, `landingCopy.heading` and `landingCopy.subheading` (D10).
- **Rendering:** one shared renderer (`<span lang dir>` per segment that needs it), used by
  every DOM consumer.
- **Fonts:** an Arabic segment inside a Feijoa heading falls back to the Arabic font by
  `lang` (§7), never to whatever the device has.

### 4.4 Rich text: a validated language span

**Decided** (Ped, 8 Dec). The rich-text grammar (`parse-rich-text.ts`) gains one node:

```html
English text <span lang="ar">نص عربي <span lang="en">embedded English</span></span>
```

- `lang` is required and must resolve (§4.1); a span with no `lang`, an unknown or
  malformed tag, or any other attribute fails the load with the file path, as every bad
  tag does today. Single quotes keep JSON readable.
- Spans nest, so English inside Arabic inside English works.
- It renders `<span lang dir>` with `dir` per §4.2, so its contents are isolated from the
  text around them. No `<bdi>` typed by authors, no control characters (§8.1).
- Engine fields that already accept rich text gain the span with it. Engine fields that
  are plain strings inherit the course language with no override in release 1 (a known
  limit, §11).

### 4.5 Plain text and display text are different functions

**Decided** (Ped, 8 Dec).

| Function                      | Returns                                                                                                                                                                                                    | For                                                                                                    |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `plainText(value)`            | The segments' text joined, no control characters                                                                                                                                                           | Comparisons and uniqueness (tab titles, `assemble-lo.ts:275`), error messages, ids                     |
| `displayText(value, context)` | The same text, each segment whose **known** direction differs from the context's wrapped in RLI…PDI (U+2067, U+2069) or LRI…PDI (U+2066, U+2069). FSI (U+2068) only where a direction is genuinely unknown | Plain-text display sinks: `<title>`, `<meta name="description">`, attribute strings that are displayed |
| The shared renderer (§4.3)    | DOM: `<span lang dir>`                                                                                                                                                                                     | Everything rendered as markup                                                                          |

Accessible names are built from the DOM (`aria-labelledby`, §6.4), not from
`displayText`, so screen readers get real `lang` attributes.

**Consumers to switch** (found at `2072b0f`): `<title>` and `<meta description>`
(`prerender-html.ts`, fed by `scripts/prerender.tsx:54,77–78`); the Header site title;
the CourseHome eyebrow, heading and subheading; the lesson heading (`App.tsx:33`); the
course listings, LoCard and LessonRail, through `lo-index.ts:76`; section `<h2>` and the
section nav; accordion titles (`LoBlock.tsx:89`, `lo-page-sections.tsx`); tab labels and
the tab row's name; `DialogTitle` and its "Extra information about …" description; the
hover-card title. The PR that adds the type lists any others it finds.

## 5. The RTL starter: profiles and isolated builds

### 5.1 Profiles

**Proposal.** A **profile** is a course's content and configuration, nothing else.

- **`ltr-es`** is the repository root exactly as today (`course.json`, `lo-config/`,
  `public/`). Nothing moves, so course repos are unaffected.
- **`rtl-ar`** lives in `profiles/rtl-ar/`, with its own `course.json` (`languageCode:
"ar"`), `lo-config/` and the `public/` media its lessons name, mirroring the same folder
  names (`STRUCTURE.md`'s render-mirror rule).

Both profiles build from the same `src/`. Course repos receive `profiles/` with template
updates; nothing reads it unless the profile build is run, and the Arabic course repo may
copy from it. `sync-from-template` says so.

### 5.2 Isolated builds

**Decided** (Ped, 8 Dec): isolated builds, both profiles tested in CI.

- A profile build never edits the working tree's `course.json`, `lo-config/` or
  `public/`. It assembles the profile in a separate build directory and writes its output
  to its own folder. The loader keeps its literal `/lo-config` globs (hard constraints 1
  and 2 untouched); the mechanism is the implementation plan's, within those constraints.
- Every guard (a–i) runs against each profile's content, not only the root's.
- CI runs both profiles through the existing gate, in the existing deploy-base variants
  (relative `./` served from a folder, and `BASE_URL=/course/`) and with `DEBUG=1`.
- The RTL site's address under the template's Pages site (for example
  `/lc-base-template/rtl/`) is a base like any other and is tested as one.

### 5.3 The starter's content

- **`course.json`:** `ar`; the landing fields as segments, Arabic parts marked (D10).
- **`lo-00-example` (Arabic):** every block and every supported engine, wave by wave,
  with Arabic content and English instructions, and the mixed-language cases of §9.3.
- **`lo-01-placeholder`:** the smallest valid lesson (bilingual title, one section, one
  text block, one supported exercise): the shape to copy when starting a lesson. What it
  holds is Ped's to confirm when reviewing M1 (§11).

### 5.4 Debug pages in the RTL profile

The debug pages build in both profiles (`DEBUG=1`, the existing `DEBUG_ENTRY_FILES`
list; still opt-in and failing closed, hard constraint 6).

- **Exercise showcase:** each engine shows its Arabic fixture. An engine not on the RTL
  list (§5.5) appears as a card that says "Not yet supported in right-to-left courses"
  and is not rendered.
- **UI showcase:** gains title segments, nested language spans, the mixed-language matrix
  (§9.3), the emphasis check (D6), the digit sets (D7) and the font samples (§7.4).
- **Debug sandbox, code style, CULP syllabi, Claude skills:** built unchanged; their text
  is English. Any course content they show comes from the profile.

### 5.5 Unsupported engines fail validation

**Decided** (Ped, 8 Dec). One list, `RTL_SUPPORTED`, beside `EXERCISE_TYPE_KEYS`. In a
course whose `TARGET_DIR` is `rtl`, an exercise whose type is not on the list fails the
load, naming the engine, the file and the doc that lists supported engines. The docs
render that list; nobody keeps a second copy. It grows one wave at a time (§10).

### 5.6 Publishing

The RTL site is published beside the template site only after Ped's go-ahead at that
point. Approving this spec does not approve publishing.

## 6. Engines and blocks

### 6.1 Release-1 engines and blocks

The old lessons' needs ([`RIGHT-TO-LEFT.md`](../process/RIGHT-TO-LEFT.md), "Exercises")
pick the engines. All six already accept audio.

| Engine         | Wave | Where `dir` goes                         | RTL-specific work                                                                                                   |
| -------------- | ---- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| line-match     | 3    | each column's cells, by its own language | §6.3; `ml-auto` and `text-left` to logical; Radix `Select` root and portal get `dir` (R2); `aria-labelledby` (§6.4) |
| flashcards     | 3    | the course-language face                 | the face's own direction per side; prev and next stay chrome; existing `direction` option untouched (R12)           |
| word-order     | 4    | the tile row (`<ol>`)                    | first tile rightmost; answer array untouched; list numbering                                                        |
| phrase-reorder | 4    | each row                                 | `text-align: left` to `start`; order by keys                                                                        |
| radio-quiz     | 5    | question and options                     | the radio at the option's start; audio prompt; D2 slot                                                              |
| memory-match   | 5    | card text                                | the badge's `right:` decided as chrome or content                                                                   |

| Block or page                       | Wave | RTL-specific work                                                                                     |
| ----------------------------------- | ---- | ----------------------------------------------------------------------------------------------------- |
| Text block, rich text               | 2    | language span (§4.4); `pl-5` and `border-l-4` to logical; tables; lists                               |
| Vocabulary block                    | 2    | sort parity between prerender and browsers (R4); the hide-language toggle; letter headings; row audio |
| Media, listen-along, tabs           | 2    | transcript RTL; scrubber and player controls stay LTR chrome; tab labels as segments                  |
| Modals, hover cards                 | 2    | `dir` from their own `lang` (P5); titles as segments                                                  |
| Sources, outcomes                   | 2    | English chrome; titles isolated                                                                       |
| Landing page, header, listings      | 1    | segments (D10); Feijoa falls back by `lang`                                                           |
| Exercise sets, accordions, sections | 1–2  | titles as segments; nav labels                                                                        |

### 6.2 The result slot (D2)

The slot is already a fixed grid column at the row's end. With `dir` on the answer
region, it moves to that region's end: left for Arabic answers, right for English answers
in an RTL course. Shapes and screen-reader words unchanged. Where an answer region's
direction differs from its row's (Arabic–English line-match on mobile), the slot sits
between prompt and answer: shown in the D3 mockups and included in visual acceptance.

### 6.3 Line-match column policy (D3, policy B)

- **Each column declares its language:** `promptLang` (default `en`) and `answerLang`
  (default the course language). The defaults are today's behaviour, so existing courses
  do not change. Today's schema cannot express Arabic–Arabic or Arabic–English matches:
  `prompt` is always the learner's language, `label` always `TARGET_LANG`.
- **Desktop:** the stage takes the prompt column's direction, so an Arabic prompt column
  sits on the right and an English one on the left. A picture-only prompt column takes the
  answer column's direction. Each column keeps its own `lang` and `dir`.
- **Pictures** are never mirrored. Alt text keeps its own language (English by default),
  independent of both columns.
- **Mobile:** prompt first, then its dropdown, one row per prompt; the dropdown's label
  names its prompt, with the prompt's `lang` inside it.
- **Keyboard and reading order:** DOM order is prompts then answers (unchanged), so Tab
  starts where reading starts in all three pairings under policy B.
- **Connectors** are measured from the dots' real positions and follow the columns
  (review §2, item 9). The dots move with logical margins so they face each other.
- **Acceptance:** real desktop and mobile renders, keyboard and screen-reader checks, and
  teacher review before release. B is our chosen default, not the only accessible policy.
  Compared in mockups on 8 Dec: A (the stage follows the course's direction, which puts
  English prompts on the right in an RTL course) and C (never mirror, so Arabic–Arabic
  reads left to right across the columns).

### 6.4 Accessible names in the course language

A plain `aria-label` cannot carry `lang`, so a screen reader reads an Arabic prompt with
the English voice. Line-match's buttons (`Item 1: ${prompt}: select to connect`) move to
`aria-labelledby` over visible or visually hidden elements that carry `lang`. Every
release-1 engine and block is audited for `aria-label` strings holding course text.
**Acceptance:** real screen-reader pronunciation on the four platforms (§9.5); tagged
source spans alone are not evidence.

### 6.5 Logical properties, enforced

Course-content code moves to start and end (`ms-`, `ps-`, `border-s-`, `text-start`,
`inset-inline-*`). A new guard rejects physical sides in `src/exercises/**` and
`src/lo/**`, with an allowlist whose every entry gives its reason (centring with
`left: 50%` is not a side). English chrome, such as the right-aligned exercise footer, is
not course content and stays as it is.

## 7. Typography

### 7.1 Fonts per language (D8, provisional)

| Language | Provisional font                      | Package                                         | Licence |
| -------- | ------------------------------------- | ----------------------------------------------- | ------- |
| Arabic   | Noto Naskh Arabic                     | `@fontsource-variable/noto-naskh-arabic` 5.3.1  | OFL-1.1 |
| Persian  | Vazirmatn                             | `@fontsource-variable/vazirmatn` 5.3.1          | OFL-1.1 |
| Urdu     | Noto Nastaliq Urdu                    | `@fontsource-variable/noto-nastaliq-urdu` 5.3.1 | OFL-1.1 |
| Hebrew   | Open Sans (Hebrew subset, already in) | `@fontsource-variable/open-sans` 5.2.7          | OFL-1.1 |

Other candidates for the samples: Amiri, IBM Plex Sans Arabic, Noto Sans Arabic, Noto
Sans Hebrew (all OFL-1.1 `@fontsource` packages). **Verified 8 Dec:** Open Sans's Hebrew
subset as imported (`src/styles/app.css:15`) is variable, weights 300–800, and covers
U+0590–05FF (letters, niqqud, cantillation) and U+FB1D–FB4F. It also claims U+200C–2010
(ZWNJ, ZWJ, LRM, RLM), as its Latin subset claims U+2000–206F: so in Arabic-script text
the script's own font must come first in the stack, or a ZWNJ is drawn from Open Sans and
breaks the shaping run (review R5).

### 7.2 Loading

- Fonts are selected by `:lang()` with a script fallback, and each language's font comes
  first in its own stack.
- A build ships the font files only for the languages its content uses: the course
  language and every `lang` in explicit markup, collected at build time from the content.
- **LTR builds:** appearance and behaviour preserved, with no unnecessary RTL font assets
  or downloads. Checked by test: no RTL font files in an LTR `dist/`, no RTL font
  requests in its browser tests.
- Fonts ship through npm packages like Open Sans, so their URLs pass through Vite and the
  base (R14). Verified under the existing deploy-base tests in both profiles.
- Size and line-height tokens per script (`--font-target`, with its size and
  line-height), so harakat and Nastaliq's height have room. No letter-spacing, uppercase
  or italic on Arabic-script text; `font-synthesis` off for it (R6).

### 7.3 Emphasis (D6)

`<em>` in Arabic-script text renders upright, in the heaviest weight the chosen font
offers that is visibly distinct from its surroundings (600 where available). Each
language's font is checked for that weight before D6 is confirmed for it. English
emphasis is unchanged.

### 7.4 Confirming a font

Per language, before that language is supported:

- verify the real font files, subsets, weights and coverage (as done for Hebrew above);
- compare candidates **inside real exercise components** in the UI showcase and the
  starter: fully vowelled words, tatweel letter forms, ZWNJ half-spaces (Persian), D6
  emphasis, Arabic-Indic and Persian digits, niqqud (Hebrew), mobile wrapping, and
  browser zoom to 200%;
- approval by the maintainer **and** that language's reviewer, recorded in §9.5's record.

### 7.5 Licence notices

Every shipped font family's copyright notice and OFL text ship with the build. Nothing
does this for Open Sans today (found 8 Dec): the fonts PR fixes it for Open Sans too, and
a test checks that every font in `dist/` has its notice.

## 8. Text integrity and migration

### 8.1 Guard i

**Proposal** (review P9, extended):

- **`ar` profile:** Persian ی and ک in Arabic course text fail.
- **`fa` profile:** Arabic ي and ك in Persian course text fail (review R9).
- **Every course:** bidi embedding and override controls (U+202A–202E) and isolates
  (U+2066–2069) in content fail. Direction comes from markup only; `displayText`
  generates isolates in output and never stores them. ZWNJ, ZWJ, LRM, RLM and the Arabic
  letter mark (U+061C) stay allowed.
- **Tatweel** is content and is never stripped from what is displayed.

### 8.2 Existing non-English strings

When the segment type lands, existing strings in the new fields are audited: the
template's own `course.json` (its heading `Bienvenido` is Spanish, untagged today: a WCAG
3.1.2 gap) is migrated to segments, and each course repo gets the list of its strings to
review at its next template update. Same-script languages (Spanish in an English field)
cannot be detected by script, so this audit is a human review of a listed set of fields.

### 8.3 The migration tool (M3)

Built for M3, after Ped's review of M1. A Bun script that reads `lo-config/**` (never
`load-lo-glob.ts`, hard constraint 2) and writes two reports and two patches:

1. **Normalisation.** Every NFC change, with code points before and after, since the
   change looks identical on screen (the eight shadda-order words in the old lessons).
2. **Markup proposals.** Each unmarked run of RTL-script text in an English-context field,
   proposed as segments or spans. Ambiguous runs are flagged for a teacher: Western digits
   next to Arabic, brackets, mixed punctuation, embedded English.

Each patch can be accepted on its own. Nothing changes without `--write`.

### 8.4 Media for M3

- **Rights:** owned by the Language Centre (**Decided**, Ped, 8 Dec).
- **Counts** (recounted 8 Dec, without `__MACOSX/` metadata or the MediaElement library;
  per lesson in [`RIGHT-TO-LEFT.md`](../process/RIGHT-TO-LEFT.md), "Media"): 546 MP3
  files, 17.49 MB; 112 lesson MP4 files, 151.27 MB (101 distinct videos: 90 in Alphabet,
  11 in Numbers, whose 11 are stored twice); `video/test.mp4`, 27.57 MB.
- **Size:** 168.8 MB of lesson media, 196.3 MB with one copy of `test.mp4`. The largest
  file is 27.6 MB, far under GitHub's 100 MB limit, and a whole course fits under the
  Pages site limit. No LFS, no outside hosting. Re-encoding is optional, judged on the
  Alphabet videos.
- **`video/test.mp4` is retained pending inspection.** Greetings uses it in one video
  modal; the other five lessons hold byte-identical copies they never use. The copy
  Greetings references is kept until Ped has inspected it (§11); only the five unused
  duplicates are left out.
- **Not migrated:** the MediaElement library and its demo media, the Flash and
  Silverlight players, `__MACOSX/` metadata.

## 9. Testing

### 9.1 Unit and component tests (Vitest)

- Resolver: a table of tags covering every RTL script and language in the tables, script
  subtags, region subtags (`ar-EG`, `fa-AF`), LTR languages, malformed tags; the Node
  `Intl` drift check (§4.1).
- Segment schema; the span parser (nesting, missing or malformed `lang`, extra
  attributes); `plainText` and `displayText` (which isolate for which context; FSI only
  for unknown).
- The `RTL_SUPPORTED` gate; guard i's new rules; line-match's column defaults leaving
  LTR output unchanged.
- Component tests check attributes only: jsdom cannot lay out text (R11).

### 9.2 Browser tests (Playwright, Chromium, Firefox, WebKit)

- **Both profiles**, every existing spec, in every existing deploy-base variant, with and
  without `DEBUG=1`.
- **Hydration:** on the RTL profile, the prerendered `lang` and `dir` attributes equal the
  hydrated DOM's (the Bun half of the determinism check, §4.1).
- **`rtl.spec.ts` geometry:** D2 slot side; D3 column sides on desktop and on mobile
  (980 px switch); connector ends; first word-order tile rightmost; phrase-reorder
  alignment; the radio at the option's start; the flashcard face.
- **axe** on every RTL page, in the open states the axe flows already visit.
- **The unmarked-text check** (§9.4) on every page of both profiles.

### 9.3 Mixed-language matrix

Four scripts' languages, each checked automatically in M1:

| Language | Where it appears in M1                                                                   | Font loaded       | Checks                                                                          |
| -------- | ---------------------------------------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------- |
| Arabic   | course language: engine fields, blocks, title segments, rich-text spans                  | yes               | all of §9.1, §9.2, §9.4, every case below                                       |
| Persian  | `lang='fa'` title segments and rich-text spans in the example lesson and the UI showcase | yes, by its spans | resolver, markup, unmarked-text check, rendering in three browsers, cases below |
| Urdu     | the same, `lang='ur'`                                                                    | yes, by its spans | the same                                                                        |
| Hebrew   | the same, `lang='he'`                                                                    | Open Sans         | the same                                                                        |

Engine fields inherit the course language, so in M1 only Arabic is tested inside engines;
Persian, Urdu and Hebrew are tested in segments and spans. None of the three is declared
supported by M1: each needs its own course profile, font confirmation (§7.4) and manual
acceptance (§9.5). Each case below appears in every place its language appears:

| Case                 | Example of what is checked                                    |
| -------------------- | ------------------------------------------------------------- |
| Spaces               | between words, at segment edges, no-break spaces              |
| Brackets             | `(مقدمة)` inside English; English in brackets inside Arabic   |
| Punctuation          | ، ؛ ؟ « », and Latin punctuation at the end of an RTL run     |
| Western digits       | `الساعة 3`, a digit at the start and at the end of an RTL run |
| Arabic-script digits | ٠–٩ and ۰–۹ (D7)                                              |
| Embedded English     | an English word inside an Arabic sentence, and the reverse    |
| Marks                | harakat, shadda order, tatweel forms, niqqud                  |
| Joining              | ZWNJ (Persian half-space), ZWJ                                |

### 9.4 The unmarked-text check

A Playwright check run on every lesson page and debug page of both profiles, at every
interactive state the flows reach: each accordion open, each modal and hover card open,
each dropdown open (mobile and desktop widths), after a wrong Check, after Show answers,
after Reset, flashcards flipped both ways, every tab and exercise-set tab, the vocabulary
block's toggles and views. For every text node holding letters of an RTL script (by
Unicode Script property, from the resolver's script table), it checks the node's
**effective** metadata:

1. its nearest `lang` resolves (§4.1) to the script of those letters;
2. its computed `direction` is `rtl`;
3. it sits inside an isolating boundary (an element with `dir`) when its context's
   direction differs.

Failures name the page, the state, a selector and the text. **Limitation, written down:**
script detection cannot verify language identity. Arabic text under `lang="fa"` passes.
Language identity rests on explicit markup, the migration review and teacher review.

### 9.5 Manual acceptance (D11)

Automated browser tests do not substitute for it.

- **Platforms:** NVDA with Firefox and Chrome (Windows); VoiceOver with Safari (macOS);
  VoiceOver with Safari (iOS); TalkBack with Chrome (Android). Keyboard-only navigation in
  the desktop browsers.
- **Order:** Arabic first; each other language assessed separately before it is claimed.
- **What is tested:** complete exercise tasks from start to result, mixed-language
  pronunciation (English interface around Arabic content, and the reverse), not labels
  alone.
- **Recorded per check:** language; platform and OS version; browser version; screen
  reader version; voice and its version; tested commit; site address; task; result; tester
  role and name; date.
- **Results:** pass; application defect (fixed before release); platform or voice
  limitation (documented); not yet verified. A release exception needs Ped's approval,
  recorded beside the result.
- **Where:** `docs/process/rtl-acceptance-ar.md`, one file per language.

| Check                                            | Role                                    | Name       | State            |
| ------------------------------------------------ | --------------------------------------- | ---------- | ---------------- |
| Arabic content; sign-off of D2, D3, D6, D7       | Arabic language reviewer                | unassigned | not yet verified |
| Font approval, per language                      | maintainer and that language's reviewer | unassigned | not yet verified |
| NVDA with Firefox and Chrome (Windows)           | accessibility tester                    | unassigned | not yet verified |
| VoiceOver with Safari (macOS)                    | accessibility tester                    | unassigned | not yet verified |
| VoiceOver with Safari (iOS)                      | accessibility tester                    | unassigned | not yet verified |
| TalkBack with Chrome (Android)                   | accessibility tester                    | unassigned | not yet verified |
| Keyboard-only navigation, three desktop browsers | accessibility tester                    | unassigned | not yet verified |

Unassigned checks do not block this spec or the implementation; they are outstanding
release requirements, and testers are assigned before release acceptance. A combination
nobody can test stays marked "not yet verified".

## 10. Delivery: waves to M1

Each pull request keeps the LTR site's appearance and behaviour and passes the full gate.
Estimates assume one developer with Claude Code and exclude review waiting and teacher
time, as the review's did.

| Wave | PR  | Content                                                                                                                                  | Estimate     |
| ---- | --- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| 0    | 1   | Resolver, `TARGET_DIR`, `TARGET_SCRIPT`, tests (§4.1)                                                                                    | 0.5–1 day    |
| 0    | 2   | Segment type, rich-text span, shared renderer, direction context, `plainText` and `displayText`, every consumer (§4.2–4.5), audit (§8.2) | 2–3 days     |
| 0    | 3   | Guard i additions (§8.1)                                                                                                                 | 0.5–1 day    |
| 0    | 4   | Logical properties in content code, and the guard (§6.5)                                                                                 | 1–1.5 days   |
| 0    | 5   | `RTL_SUPPORTED` and the load-time gate (§5.5)                                                                                            | 0.5 day      |
| 1    | 6   | Profiles, isolated builds, CI for both profiles, guards on profile content (§5.1–5.2)                                                    | 1.5–2.5 days |
| 1    | 7   | Starter content: `course.json`, landing, example and placeholder lessons, debug pages, the unmarked-text check (§5.3–5.4, §9.4)          | 1.5–2 days   |
| 1    | 8   | Fonts, tokens, D6, licence notices, font samples in the UI showcase (§7)                                                                 | 1.5–2.5 days |
| 2    | 9   | Content blocks and overlays (§6.1)                                                                                                       | 2–3 days     |
| 3    | 10  | line-match (§6.3, §6.4)                                                                                                                  | 1.5–2.5 days |
| 3    | 11  | flashcards                                                                                                                               | 0.5–1 day    |
| 4    | 12  | word-order, phrase-reorder                                                                                                               | 1–2 days     |
| 5    | 13  | radio-quiz, memory-match                                                                                                                 | 1–1.5 days   |
| 5    | 14  | Author guidance (COURSE_GUIDE, CONTRIBUTING, `add-lo` and `sync-from-template` skills), ROADMAP item 1 to a pointer                      | 0.5–1 day    |
| —    | —   | Publishing the RTL site, after Ped's go-ahead (§5.6)                                                                                     | 0.5 day      |

About 16–25 working days to M1. Each PR gets its own implementation plan; PRs 1, 3 and 4
are independent of one another. After M1: Ped's review, manual acceptance (M2), then M3
with its own approval (migration tool 1–2 days, plus the lessons).

## 11. Open items

| Item                                                                              | Owner (role)                                   | Blocks                   |
| --------------------------------------------------------------------------------- | ---------------------------------------------- | ------------------------ |
| Teacher sign-off of D2, D3, D6, D7 from real renders                              | Arabic language reviewer                       | M2                       |
| Font confirmation per language (§7.4)                                             | maintainer and language reviewer               | that language's support  |
| Testers for each manual check (§9.5)                                              | maintainer                                     | M2                       |
| What the placeholder lesson holds (§5.3)                                          | Ped                                            | nothing; confirmed at M1 |
| Whether `video/test.mp4` is lesson content                                        | Ped                                            | M3                       |
| Overrides inside plain-string engine fields (an English word in an Arabic option) | Arabic language reviewer, if a lesson needs it | nothing in release 1     |
| D4, D5, D9                                                                        | Arabic language reviewer                       | release 2                |

## 12. The review's risks, and where each is handled

| Risk                                      | Handled in                                                    |
| ----------------------------------------- | ------------------------------------------------------------- |
| R1 geometry in JS (`useHangUnder`)        | release 2 (inline-gap is typed)                               |
| R2 overlays lose direction                | §6.1 (line-match `Select`), §6.1 blocks (modals, hover cards) |
| R3 landing page has no `lang`             | D10, §4.3                                                     |
| R4 sort parity, prerender against browser | §6.1 vocabulary block, tested in three browsers               |
| R5 font order splits joined text          | §7.1, §7.2                                                    |
| R6 synthetic styles                       | D6, §7.2, §7.3                                                |
| R7 screen-reader voices                   | §6.4, §9.5                                                    |
| R8 authoring and review of RTL text       | PR 14 guidance; explicit markup keeps intent visible in diffs |
| R9 Persian yeh and kaf                    | §8.1                                                          |
| R10 bidi control characters               | §8.1                                                          |
| R11 jsdom cannot lay out text             | §9.1, §9.2                                                    |
| R12 the `direction` name clash            | §4.1                                                          |
| R13 bundle budget                         | §7.2 (no RTL CSS or fonts in LTR builds); re-measured per PR  |
| R14 base URLs for fonts                   | §7.2                                                          |

## 13. Departures from the review, and what changes on approval

**Departures:**

- **P10:** the review's Persian fixture course becomes the Arabic starter profile, built
  in isolation and published as a second site (§5).
- **P6:** one span node became segments for titles plus the span for rich text (§4).
- **The PR sequence** follows the starter's waves, not engine kinds (§10); typed engines
  (review PR 5) move to release 2.
- **The notes' media figures** (about 0.9 GB; 412 audio references; 92 and 24 videos)
  were not reproducible; recounted in `RIGHT-TO-LEFT.md` and §8.4.

**On approval:** E67 in [`TODO.md`](../process/TODO.md); ROADMAP item 1 shrinks to a
pointer here and loses its rule "wherever `lang` goes, `dir` goes too" (review §2, item
1); each PR gets an implementation plan in `docs/process/`.
