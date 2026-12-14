# Right-to-left support, Arabic first — design

**Date:** 2026-12-08 · **Status:** architecture approved in principle (Ped, 2026-12-09);
PR 1 approved, implemented and merged 2026-12-10 as
[PR 204](https://github.com/lc-elearn/lc-base-template/pull/204) (`16d1356`); PR 2 merged
2026-12-11 (PR 209), PR 3 2026-12-12 (PR 211) and PR 4 2026-12-13 (PR 213, `main`
`8113740`; TODO E67). PR 5 merged 2026-12-14 (PR 217, `main` `00b62c4`; TODO E67). Every later PR,
publishing, M2 and M3 still need Ped's separate go-ahead (§14.6). · **Checked at:** `main` `2072b0f` · **TODO:** E67 (added 2026-12-09) · **Builds on:**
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

**What release 1 claims, and what it does not.**

- **Structural RTL capability:** language markup, direction, fonts, the content blocks,
  the landing page and overlays work for RTL course languages, proved on the Arabic
  profile.
- **Supported for Arabic courses: six engines** — line-match, flashcards, word-order,
  phrase-reorder, radio-quiz, memory-match. An Arabic course cannot use the other ten
  (the load fails, §5.5).
- **Not claimed:** the LTR template's full exercise menu in RTL, typed input, or support
  for any language other than Arabic.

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
  their grading and feedback (review P8, R1's `useHangUnder`). Release 2. Their keyboard
  and input-direction requirement is already specified (§6.6).
- The engines no old lesson uses: select, inline-choice, drag-fill-gaps, word-spot,
  reading. They stay LTR-only until a course needs them; §5.5 makes that safe.
- A translated or mirrored interface; a dialect switch (ROADMAP item 7).
- Per-language course profiles for Persian, Urdu and Hebrew. Their text is tested inside
  the Arabic profile (§9.3); a profile of their own comes when a course is planned.
- Direction overrides in `course.json` (review P1): none until a real course needs one.

## 4. Language and direction

### 4.1 The resolver

**Proposal.** One resolver, run at build time in Node (`src/build/`), the only place a
direction is ever worked out; at run time the answer is only looked up (§14.1):

```ts
resolveLanguage(tag: string): { ok: true; tag: string; script: string; dir: 'ltr' | 'rtl' } | { ok: false; error: string }
```

- **Deterministic everywhere.** No `Intl` at run time: Bun (which prerenders), Node and
  the browsers disagree on text info, and Firefox has none (review §2, item 2). The same
  module runs in the Bun prerender and in the browser, so the prerendered markup equals
  the first client render (hard constraint 4).
- **Source data, pinned.** The npm package `cldr-core` at one pinned version (its
  `likelySubtags`, `aliases` and `scriptMetadata`, the last giving each script's
  direction: YES (right to left), NO (left to right) or UNKNOWN; a tag whose script is
  UNKNOWN, such as `ar-Zyyy`, is an error, never read as left to right), read only by a build-time script in Node. The version is named in the
  generated file and changed only by a deliberate PR.
- **Two layers, so the bundle stays small.**
  1. **Build time (Node), full data:** every language tag in the course (the
     `languageCode` and every `lang` in segments and spans, collected by reading the raw
     JSON structurally, without the schemas, §14.2) is validated and resolved against
     the pinned data.
  2. **Run time (Bun prerender and browser), a generated map** of exactly those tags to
     `{ script, dir }`, written to disk by `scripts/lang-map.ts` before anything compiles
     and kept current in dev by a Vite plugin (§14.1, no `@/` imports, hard constraint
     1). The same map serves the prerender and the
     client, so they cannot disagree (hard constraint 4). A tag missing from the map at
     run time is a load error, never a guess.
- **How a tag resolves at build time**, in this order:
  1. **Syntax.** The course accepts one form: language (2–3 letters), optional script
     (4 letters), optional region (2 letters or 3 digits). Two different errors: a tag
     that is not well-formed BCP 47 at all (`a`, `ar_EG`), and a well-formed tag in a
     form the course does not accept (extended language, variant, extension or private
     use: `ar-Arabic`, whose `arabic` is a variant subtag, `ar-u-nu-arab`, `ar-x-foo`).
     Release 1 accepts no variants. Case is normalised for lookup, and the written form
     must then be canonical (step 2).
  2. **Aliases.** Deprecated codes are canonicalised from CLDR's aliases (`iw` → `he`,
     `ji` → `yi`), and the content check asks the author to write the canonical form.
     A replacement keeps every subtag it carries: `sh` → `sr-Latn` resolves to Latn,
     not to Serbian's default Cyrl; `prs` → `fa-AF` keeps its region. A subtag the
     author wrote wins over the replacement's (`sh-Cyrl` → `sr-Cyrl`).
     `und` ("undetermined") is CLDR's fallback key, not a language: it is rejected with
     its own message, whatever its likely subtags say.
  3. **Script subtag wins** when present and known: `ar-Latn` → Latn, LTR
     (transliteration); `pa-Arab` → Arab, RTL; `pa-Guru` → Guru, LTR; `az-Latn` → Latn,
     LTR.
  4. **Otherwise the region, through CLDR likely subtags,** when the pinned data has an
     entry for that exact language and region: `pa-PK` → Arab, RTL; `az-IR` → Arab, RTL;
     `ar-EG`, `ur-IN` → Arab, RTL. A region changes direction only through the script CLDR
     infers for that language and region.
  5. **Ambiguity check, before any bare-language fallback.** If the tag has no script
     subtag and no region entry decided it, and the language is **direction-ambiguous**
     (below), the tag is rejected: `pa`, `pa-GB` (no CLDR entry for that region) and
     `az` are errors asking for `pa-Guru`/`pa-Arab` or `az-Latn`/`az-Arab`.
  6. **Otherwise the bare language's likely subtags:** `ar`, `fa`, `ur`, `he` → their
     script, RTL; `fa-AF` (no regional entry in CLDR 49) → falls back to `fa` → Arab,
     RTL; `es`, `ru`, `zh` → their scripts, LTR.
- **Raw inference and validation policy are separate functions.** `inferLikelyScript`
  reports what the pinned CLDR data says and nothing more (`pa` → Guru, as CLDR has
  it). `resolveLanguage` applies our policy on top of it (steps 1–6) and is the only
  function the build and the run-time map use. A test pins each: CLDR's raw answer for
  `pa` is Guru; our policy's answer for `pa` is an error.
- **The three outcomes:**

  | Situation                                                                                                                                                                                                                | Behaviour                                                                                                                         |
  | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
  | Malformed tag (`a`, `ar_EG`), or a well-formed one in a form the course does not accept (`ar-Arabic`, `ar-u-nu-arab`), or `und`                                                                                          | Validation error naming the file and the tag, and saying which of these it is                                                     |
  | Tag that resolves: a known script subtag; a language and region the pinned data maps to one script; or a bare language that is not direction-ambiguous                                                                   | Deterministic `{ script, dir }`                                                                                                   |
  | Valid tag whose script cannot be resolved reliably: a language missing from the pinned data, an unknown script subtag, or a **direction-ambiguous language** with no script subtag and no regional entry that decides it | Validation error asking for an explicit script subtag (`pa-Guru` or `pa-Arab`). Never a silent LTR, and never CLDR's bare default |

  **Direction-ambiguous languages** are those whose CLDR likely subtags, for the bare
  language and for its language–region entries, give scripts of both directions. The
  list is generated from the pinned data, not kept by hand; for CLDR 49 it is `az`,
  `ha`, `kk`, `ku`, `ky`, `mey`, `ms`, `pa`, `sd`, `tg`, `ug`, `uz`. CLDR's `und` keys
  (`und-PK` → `ur-Arab-PK`, `und-IR` → `fa-Arab-IR`) are a fallback table across
  languages, so `und` would come out "ambiguous" too; the generator leaves it out and
  step 2 rejects it on its own terms. A bare code for any
  of them is always an error, even where CLDR's bare default is what the author means:
  the author writes the script. A language whose scripts differ but share a direction
  (`sr`: Cyrl or Latn) is not ambiguous for direction; its script, and so its font, is
  CLDR's default unless the tag names one.

- `TARGET_DIR` and `TARGET_SCRIPT` sit beside `TARGET_LANG` in `src/lib/lang.ts`.
- **No `Intl` decides anything.** A test-time check compares the pinned data's results
  for a fixture list with Node's `Intl.Locale(…).maximize()`, only to notice drift worth
  a deliberate data update.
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
  every DOM consumer. Inside a flex box (the header brand, the tab dropdown, the debug
  jump menu) a segmented title is wrapped in one `<span>`, so the box's gap never splits
  its segments (`TitleRun`, `src/components/lang/TitleText.tsx`); a plain string renders
  as before. _(PR 2, after Codex's review.)_
- **Popup titles (PR 2):** a plain-string modal or hover-card title keeps the legacy
  reading, its popup's `lang`, so no existing popup changes; a segmented one follows the
  rule above (`src/config/title-schema.ts`).
- **Fonts:** an Arabic segment inside a Feijoa heading falls back to the Arabic font by
  `lang` (§7), never to whatever the device has.

### 4.4 Rich text: a validated language span

**Decided** (Ped, 8 Dec). The rich-text grammar (`parse-rich-text.ts`) gains one node:

```html
English text <span lang="ar">نص عربي <span lang="en">embedded English</span></span>
```

- `lang` is required; the only other attribute allowed is `data-example='incorrect'`
  (§8.1). A span with no `lang`, any other attribute, or a `lang` that does
  not resolve (§4.1's first and third outcomes) fails validation with the file path, as
  every bad tag does today. Single quotes keep JSON readable. **PR 2 ships the span
  without `data-example`:** it arrives with guard i in PR 3 (§10), and until then it is
  rejected like any other attribute. An audio player (`data-audio-player`) takes no
  `lang` either: it is not a language span, so the language goes on the text around it.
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
- Every guard (a–j) runs against each profile's content, not only the root's.
- CI runs both profiles through the existing gate, in the existing deploy-base variants
  (relative `./` served from a folder, and `BASE_URL=/course/`) and with `DEBUG=1`.
- The RTL site's address under the template's Pages site (for example
  `/lc-base-template/rtl/`) is a base like any other and is tested as one.

### 5.3 The starter's content

- **`course.json`:** `ar`; the landing fields as segments, Arabic parts marked (D10).
- **`lo-00-example` (Arabic):** every block and every supported engine, wave by wave,
  with Arabic content and English instructions, and the mixed-language cases of §9.3.
- **`lo-01-placeholder`:** the smallest valid lesson (bilingual title, one section, one
  text block): the shape to copy when starting a lesson. It holds no exercise until
  wave 3, when the first supported engine (line-match, PR 10) joins it in the same PR
  that adds the engine to `RTL_SUPPORTED` (§14.3). What it holds at M1 is Ped's to
  confirm (§11).

**Both lessons stay reachable, and the normal rule is kept.** The example hides itself
from the lesson listing as soon as a course has a lesson of its own
(`courseLessonFolders`, `src/lo/course-lessons.ts:19`), so in the starter the listing shows
only the placeholder. That rule stays as it is for every course. The prerender still
writes a page for every lesson folder (`scripts/prerender.tsx:94`), so the example remains
at its own address. **Proposal:** the demonstration exposes it with a link only it has: a
prominent link in the placeholder lesson's opening text block ("See every block and
exercise in the example lesson") and an entry in the debug pages' navigation. No new
`course.json` field. A profile browser test checks that both lessons are reachable from
the landing page in two steps or fewer.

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

### 5.7 How early PRs stay green as the starter grows

- **PRs 1–5 have no RTL profile.** Their RTL behaviour is tested by unit and component
  tests with fixtures in `src/` (a synthetic RTL course config for the gate's tests).
- **PR 6 adds the profile with an empty `RTL_SUPPORTED`.** Its example lesson holds only
  what is already RTL-ready (text blocks with spans, titles with segments); the showcase
  lists every engine as "not yet supported". Nothing unsupported is rendered, so nothing
  can fail for being unsupported.
- **Each PR that adds an engine adds four things together:** the list entry, the RTL
  fixture in the showcase, its use in the example lesson, and its RTL tests (the
  engine-gated specs switch on from the list). If any one is missing, that PR fails, not a
  later one.
- **The gate keeps content honest:** an RTL lesson naming an unsupported engine fails at
  load (§5.5), so the starter cannot get ahead of the list.
- **Blocks are not gated;** wave 2 makes them all ready at once. Until then the example
  lesson uses only text blocks.
- **The unmarked-text check arrives in PR 7, before blocks and engines are adapted.** It
  checks only what the profile renders, and the minimal fixture renders only adapted
  capabilities, so it passes; each later PR grows the fixture and the check covers the
  growth. The RTL-specific samples in the UI showcase grow the same way, per wave.
- **No temporary skips.** No test is skipped, `fixme`d or excluded to get a PR green; a
  capability not ready is absent from the fixture, not hidden from the tests.

## 6. Engines and blocks

### 6.1 Release-1 engines and blocks

The old lessons' needs ([`RIGHT-TO-LEFT.md`](../process/RIGHT-TO-LEFT.md), "Exercises")
pick the engines. All six already accept audio. Every engine and block PR keeps to the
keyboard rules in §6.6 (logical DOM order, native tabbing, direction scoped to content).

| Engine         | Wave | Where `dir` goes                         | RTL-specific work                                                                                                   |
| -------------- | ---- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| line-match     | 3    | each column's cells, by its own language | §6.3; `ml-auto` and `text-left` to logical; Radix `Select` root and portal get `dir` (R2); `aria-labelledby` (§6.4) |
| flashcards     | 3    | the course-language face                 | the face's own direction per side; prev and next stay chrome; existing `direction` option untouched (R12)           |
| word-order     | 4    | the tile row (`<ol>`)                    | first tile rightmost; answer array untouched; list numbering                                                        |
| phrase-reorder | 4    | each row                                 | `text-align: left` to `start`; order by keys                                                                        |
| radio-quiz     | 5    | question and options                     | the radio at the option's start; audio prompt; D2 slot                                                              |
| memory-match   | 5    | card text                                | the badge's `right:` decided as chrome or content                                                                   |

| Block or page                       | Wave | RTL-specific work                                                                                      |
| ----------------------------------- | ---- | ------------------------------------------------------------------------------------------------------ |
| Text block, rich text               | 2    | language span (§4.4); `pl-5` and `border-l-4` to logical (already so, PR 4's inventory); tables; lists |
| Vocabulary block                    | 2    | sort parity between prerender and browsers (R4); the hide-language toggle; letter headings; row audio  |
| Media, listen-along, tabs           | 2    | transcript RTL; scrubber and player controls stay LTR chrome; tab labels as segments                   |
| Modals, hover cards                 | 2    | `dir` from their own `lang` (P5); titles as segments                                                   |
| Sources, outcomes                   | 2    | English chrome; titles isolated                                                                        |
| Landing page, header, listings      | 1    | segments (D10); Feijoa falls back by `lang`                                                            |
| Exercise sets, accordions, sections | 1–2  | titles as segments; nav labels                                                                         |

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
not course content and stays as it is. **Built in PR 4** (merged 2026-12-13 as PR 213) as guard j: its rule, its limits
and its eleven exceptions are in the
[PR 4 plan](../process/2026-12-12-rtl-pr4-plan.md#guard-j-the-rule) and
`src/guards/logical-properties-allowlist.ts`. It puts no `dir` anywhere, so nothing
renders right to left yet.

### 6.6 Keyboard order and input direction

**Requirement** (Ped, 11 Dec 2026). This is the single statement of it; tracking entries
link here. It binds every engine and block PR that touches RTL content, and its
acceptance checks below apply to the typed-answer engines (text-entry, inline-gap,
typed-transform, dictation, conjugation), which are out of release 1 (§3).

| Status      | State on 11 Dec 2026                                                                                                                                                               |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Specified   | yes: this section                                                                                                                                                                  |
| Implemented | no: no engine has been changed for it, and no typed-answer engine is in `RTL_SUPPORTED` (§5.5)                                                                                     |
| Verified    | no: none of checks 1–6 has been run. PR 2's language segments and spans mark language only; they say nothing about focus order or input direction and satisfy none of these checks |

- **Focus follows logical reading order.** In an Arabic or Persian sentence with several
  blanks, Tab visits the blanks in authored sentence order: normally right to left on
  each line, continuing through wrapped lines. Shift+Tab follows the reverse sequence.
- **Native browser tabbing.** Controls stay in logical DOM order and their visual layout
  agrees with it. Authored arrays are never reversed, positive `tabindex` values are not
  used, and Tab is never intercepted merely because content is RTL.
- **Direction is scoped to the content it belongs to.** An RTL course does not reverse
  the whole interface or every control in an exercise. English instructions and interface
  controls keep their behaviour. A mixed-language exercise follows each passage's own
  logical sequence.
- **Input direction follows the expected answer.** An Arabic or Persian answer field is
  RTL; an English translation field is LTR, even inside an RTL exercise. Language, text
  direction and focus order are separate concerns, each set on its own.
- **Native text editing is preserved.** Arrow keys, Home and End, and other editing keys
  inside inputs are never swapped globally. Any custom navigation inside an exercise
  widget follows its applicable accessibility pattern and is tested separately.

**Acceptance checks for typed-answer engines.** Each engine's RTL PR adds browser tests
for 1–5 to the engine-specific class (§9.2); 6 adds the manual half to §9.5.

1. Tab and Shift+Tab visit every blank in logical sentence order.
2. Focus order stays correct when the sentence wraps at narrow widths.
3. RTL passages, LTR passages and mixed-language exercises are all covered.
4. Input direction, accessible names and screen-reader reading order agree with the
   authored content.
5. Focus enters and leaves the exercise normally, with no trap; English interface
   controls keep their intended sequence.
6. Verified in Chromium, Firefox and WebKit, and native keyboard and screen-reader
   behaviour is part of manual language acceptance (§9.5).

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

- **Selection follows the resolved script, then the language.** Every element that
  carries `lang` from content or from the course also carries the resolved script as
  `data-script` (§4.1's map), emitted only for scripts that have font rules, so Latin-
  script markup is unchanged. Precedence:
  1. **The resolved script** decides which fonts are eligible at all (`fa-Latn` text is
     Latin and never gets an Arabic-script font).
  2. **A language-specific font compatible with that script:**
     `[data-script="Arab"]:lang(fa)` → the Persian font, `[data-script="Arab"]:lang(ur)`
     → the Urdu font.
  3. **The script's fallback font:** `[data-script="Arab"]` → the Arab script's default,
     for a language using Arabic script with no font of its own (`ckb`, `ps`, `ku-Arab`).
     Each chosen font comes first in its stack, before Open Sans (R5).
- **Shipped by use, not by course direction.** A build includes a font only if its content
  needs it: the course language plus every `lang` in explicit markup, resolved to
  language and script, collected at build time from the content. An LTR course that
  quotes Arabic in a span legitimately ships the Arabic font; an LTR course with no such
  text ships none.
- **Tested for unused fonts:** a build test derives the expected font set from the content
  and fails if `dist/` holds any font file outside it, or lacks one inside it; the browser
  tests fail on any font request outside that set. This replaces a blanket "no RTL fonts
  in LTR builds", which would break the legitimate case above. For today's LTR template
  profile the expected set adds nothing: appearance and behaviour preserved, no
  unnecessary assets or downloads.
- Fonts ship through npm packages like Open Sans, so their URLs pass through Vite and the
  base (R14). Verified under the existing deploy-base tests in both profiles.
- Size and line-height tokens per script (`--font-target`, with its size and
  line-height), so harakat and Nastaliq's height have room. No letter-spacing, uppercase
  or italic on Arabic-script text; `font-synthesis: none` for it, so no fake bold or
  italic (R6). That does not stop a weight mismatch; §7.3 says what does.

### 7.3 Emphasis (D6)

D6 covers Arabic-script text. Hebrew is decided at its own assessment (Open Sans ships
a real Hebrew italic, so the question differs there).

- **Three weights per language, as tokens:** regular (body), emphasis (`em`) and strong
  (`strong`, bold), set per language with its font, for example `--weight-em-ar`.
- **How the emphasis weight is chosen:** among the weights the shipped font file actually
  provides (its variable axis range, or its static files), the one between regular and
  strong that reviewers judge visibly distinct from **both**, in running text at body
  size, inside real components, on desktop and mobile. A provisional value is set with
  the font (for a 400–700 font, 600) and confirmed or changed at §7.4.
- **No synthesis, and a test for the weights:** `font-synthesis: none` for these
  languages stops the browser faking bold or italic. It does not stop the browser from
  picking the **nearest available weight** when a token asks for one the face lacks, so
  an emphasis weight could still render at regular or at bold without any error. A unit
  test therefore checks that each weight token (`--weight-em-*`, `--weight-strong-*`,
  heading weights) lies inside the `font-weight` range declared by the `@font-face` that
  serves that script, and the §7.4 visual check confirms it in real components.
- **If no weight is distinct from both:** emphasis must not become identical to regular or
  to strong. The language reviewer and maintainer choose an additional non-colour cue,
  recorded with the font decision; colour alone is never the cue (WCAG 1.4.1).
- **Already-bold text:** emphasis inside `strong`, inside headings (which are bold) and
  `strong` inside `em` are tested too. No weight is chosen automatically by taking the
  font's maximum: the reviewers decide, per language, what keeps emphasis distinguishable
  in a bold context, and record it with the font.
- **Automated check:** in the UI showcase, `em` inside Arabic-script text has a computed
  weight different from its parent's and from `strong`'s, within the font's supported
  range, and a computed `font-style` of `normal`. Visual distinctness itself is a
  reviewer's judgement, not a test.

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

**Proposal** (review P9, extended). Language rules apply to text by its **effective
language**, never by the course's language alone:

- **Effective language,** as the page will render it (§4.2): an engine's course-language
  field takes the course language; an English field (titles, instructions, rich text)
  takes English; a title segment or rich-text span takes its own `lang`, nesting
  included. The guard parses segments and rich text to know it, using the same parser as
  the load.
- **`ar` rules:** Persian ی and ک in text whose effective language is `ar` fail.
- **`fa` rules:** Arabic ي and ك in text whose effective language is `fa` fail (review
  R9). So a `lang='fa'` span inside an Arabic course is checked as Persian, and an Arabic
  quotation inside a Persian course as Arabic.
- **Every course:** bidi embedding and override controls (U+202A–202E) and isolates
  (U+2066–2069) in content fail. Direction comes from markup only; `displayText`
  generates isolates in output and never stores them. ZWNJ, ZWJ, LRM, RLM and the Arabic
  letter mark (U+061C) stay allowed.
- **Tatweel** is content and is never stripped from what is displayed.
- **Correctly tagged multilingual text is always valid:** an Arabic quotation tagged
  `lang='ar'` inside a Persian lesson is checked by the `ar` rules and passes; nobody
  disables the guard to write it. There is no switch to turn the guard off.
- **Intentionally incorrect spelling in a teaching example** (a lesson showing the wrong
  yeh on purpose) is the one narrow exception, and it is reviewed:
  1. It is marked where it is written, with a rich-text attribute on the span that holds
     it: `<span lang='fa' data-example='incorrect'>…</span>`. Only the language rules
     (yeh and kaf) are relaxed inside it; normalisation and bidi-control rules still
     apply. Screen readers and display are unaffected.
  2. Each use is listed in the course's `text-integrity-examples.json` (file, the exact
     string, the rule, a one-line reason). A marked span not in the list, or a list entry
     matching nothing, fails the guard, so neither side can drift.
  3. That file is owned in `CODEOWNERS` by the maintainer, so every new entry is reviewed
     in its pull request.
- Marks shown alone keep the existing rule: on the dotted circle ◌ or a no-break space.

**Built in PR 3** (merged 2026-12-12 as PR 211): as proposed, with the details the
guard spec records in its §7
([`2026-11-12-text-integrity-guard-design.md`](2026-11-12-text-integrity-guard-design.md#7-rtl-additions-rtl-pr-3-2026-12-12)).
An entry in `text-integrity-examples.json` names the field by JSON pointer and the
span's `lang` as well as the exact text, the rule and the reason, plus an `occurrence`
when one field holds the same marked text twice. The guard reads each field's language
from a text-field map checked against the rendered views; Russian keeps its stress-mark
coverage through a recorded exception (`RU_LEGACY_RULE_4`).

### 8.2 Existing non-English strings

When the segment type lands, existing strings in the new fields are audited: the
template's own `course.json` (its heading `Bienvenido` is Spanish, untagged today: a WCAG
3.1.2 gap) is migrated to segments, and each course repo gets the list of its strings to
review at its next template update. Same-script languages (Spanish in an English field)
cannot be detected by script, so this audit is a human review of a listed set of fields.

**Done in PR 2:** `bun scripts/title-audit.ts` (`src/build/title-audit.ts`) lists every
plain-string value of the twelve title fields, found by schema position, with how each
is read: English; a popup's own `lang`; or, for a hover card with no `lang`, inherited
from each place its term is used (the card renders inline, inside the term's language
span), which the list flags for usage review rather than calling English. What it lists
never fails it; a file it cannot read or parse does. Reviewing the template's list, a
person identified `Bienvenido` as needing a tag; it is now
`[{ "text": "Bienvenido", "lang": "es" }]`. A course runs it at its next template update
([`docs/TOOLING.md`](../TOOLING.md), "Title audit").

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
  subtags (`pa-Guru`, `pa-Arab`, `ar-Latn`), region subtags (`pa-PK`, `ar-EG`, and
  `fa-AF` through the bare fallback), bare direction-ambiguous codes (`pa`, `az`,
  `pa-GB`) as errors, raw CLDR inference kept apart from the policy (`pa` → Guru raw,
  error by policy), LTR languages, malformed tags; the Node `Intl` drift check (§4.1).
  The full list is in the PR 1 plan (§14.4).
- Segment schema; the span parser (nesting, missing or malformed `lang`, extra
  attributes); `plainText` and `displayText` (which isolate for which context; FSI only
  for unknown).
- The `RTL_SUPPORTED` gate; guard i's new rules; line-match's column defaults leaving
  LTR output unchanged.
- Component tests check attributes only: jsdom cannot lay out text (R11).

### 9.2 Browser tests (Playwright, Chromium, Firefox, WebKit)

- **Classified, not run unchanged.** Existing specs were written against the Spanish
  example lesson, and `e2e/support.ts` holds selectors for engines release 1 leaves out
  (`select`, and the `drag-fill-gaps` exercise set). PR 6 sorts every spec into one class,
  recorded in a table beside the specs and checked by a test (a spec with no class
  fails):

  | Class                | Runs on                                     | What it holds                                                                                                                                                  |
  | -------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | **Shared behaviour** | both profiles, each on its own content      | pages load and hydrate, home page and listing, section nav, accordions, modals and hover cards, axe in closed and open states, the unmarked-text check, footer |
  | **Engine-specific**  | every profile where the engine is supported | flows and keyboard paths per engine (focus order per §6.6); in RTL, driven by `RTL_SUPPORTED`, so every engine the profile claims is exercised, and only those |
  | **LTR regression**   | the LTR profile, in full                    | every existing spec as it is today, including `select` and drag-fill-gaps                                                                                      |
  | **Negative RTL**     | a fixture outside the profile               | an RTL course naming each unsupported engine fails validation with the expected message (§5.5)                                                                 |

  The unsupported-engine gate is never bypassed to run the old suite in RTL. RTL geometry
  (`rtl.spec.ts`) and the multi-script matrix (§9.3) are engine-specific or shared tests
  of the RTL profile. Every class runs in every existing deploy-base variant, with and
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

| Check                                                                     | Role                                              | Name       | State            |
| ------------------------------------------------------------------------- | ------------------------------------------------- | ---------- | ---------------- |
| Arabic content; sign-off of D2, D3, D6, D7                                | Arabic language reviewer                          | unassigned | not yet verified |
| Font approval, per language                                               | maintainer and that language's reviewer           | unassigned | not yet verified |
| NVDA with Firefox and Chrome (Windows)                                    | accessibility tester                              | unassigned | not yet verified |
| VoiceOver with Safari (macOS)                                             | accessibility tester                              | unassigned | not yet verified |
| VoiceOver with Safari (iOS)                                               | accessibility tester                              | unassigned | not yet verified |
| TalkBack with Chrome (Android)                                            | accessibility tester                              | unassigned | not yet verified |
| Keyboard-only navigation, three desktop browsers                          | accessibility tester                              | unassigned | not yet verified |
| Typed-answer focus order and input direction, §6.6 checks 1–6 (release 2) | accessibility tester and that language's reviewer | unassigned | not yet verified |

Unassigned checks do not block this spec or the implementation; they are outstanding
release requirements, and testers are assigned before release acceptance. A combination
nobody can test stays marked "not yet verified".

## 10. Delivery: waves to M1

Each pull request keeps the LTR site's appearance and behaviour and passes the full gate.
Estimates assume one developer with Claude Code and exclude review waiting and teacher
time, as the review's did.

| Wave | PR  | Needs      | Content                                                                                                                                  | Estimate     |
| ---- | --- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| 0    | 1   | —          | Resolver, generated language map, run-time lookup, `TARGET_DIR`, `TARGET_SCRIPT`, tests (§4.1, §14)                                      | 0.5–1 day    |
| 0    | 2   | 1          | Segment type, rich-text span, shared renderer, direction context, `plainText` and `displayText`, every consumer (§4.2–4.5), audit (§8.2) | 2–3 days     |
| 0    | 3   | 1, 2       | Guard i additions, and the span's `data-example` attribute (§8.1)                                                                        | 0.5–1 day    |
| 0    | 4   | —          | Logical properties in content code, and the guard (§6.5)                                                                                 | 1–1.5 days   |
| 0    | 5   | 1          | `RTL_SUPPORTED` and the load-time gate (§5.5)                                                                                            | 0.5 day      |
| 1    | 6   | 1, 2, 5    | Profiles, isolated builds, CI for both profiles, guards on profile content (§5.1–5.2)                                                    | 1.5–2.5 days |
| 1    | 7   | 2, 6       | Starter content: `course.json`, landing, example and placeholder lessons, debug pages, the unmarked-text check (§5.3–5.4, §9.4)          | 1.5–2 days   |
| 1    | 8   | 1, 2, 6    | Fonts, tokens, D6, licence notices, font samples in the UI showcase (§7)                                                                 | 1.5–2.5 days |
| 2    | 9   | 2, 4, 7    | Content blocks and overlays (§6.1)                                                                                                       | 2–3 days     |
| 3    | 10  | 2, 4, 5, 7 | line-match (§6.3, §6.4)                                                                                                                  | 1.5–2.5 days |
| 3    | 11  | 4, 5, 7    | flashcards                                                                                                                               | 0.5–1 day    |
| 4    | 12  | 4, 5, 7    | word-order, phrase-reorder                                                                                                               | 1–2 days     |
| 5    | 13  | 4, 5, 7    | radio-quiz, memory-match                                                                                                                 | 1–1.5 days   |
| 5    | 14  | all        | Author guidance (COURSE_GUIDE, CONTRIBUTING, `add-lo` and `sync-from-template` skills), ROADMAP item 1 to a pointer                      | 0.5–1 day    |
| —    | —   | all of M1  | Publishing the RTL site, after Ped's go-ahead (§5.6)                                                                                     | 0.5 day      |

Engine PRs keep to §6.6's keyboard rules; the typed-answer engines, release 2, get
their own waves, each with §6.6's checks. About 16–25 working days to M1. Each PR gets
its own implementation plan. The "Needs" column lists the PRs each one builds on (§14.3); only PR 4 needs none. PR 1's plan is
[`docs/process/2026-12-08-rtl-pr1-plan.md`](../process/2026-12-08-rtl-pr1-plan.md); PR 2's is
[`docs/process/2026-12-10-rtl-pr2-plan.md`](../process/2026-12-10-rtl-pr2-plan.md)
(revision 3, `a6046b9`, approved by Ped 2026-12-10); PR 4's is
[`docs/process/2026-12-12-rtl-pr4-plan.md`](../process/2026-12-12-rtl-pr4-plan.md)
(revision 2, approved by Ped 2026-12-13 after Codex's review; merged the same day as PR 213), which estimated 3–4.5
working days against the table's 1–1.5; PR 5's is
[`docs/process/2026-12-13-rtl-pr5-plan.md`](../process/2026-12-13-rtl-pr5-plan.md)
(revision 2, approved by Ped 2026-12-13 after Codex's review), which estimated 1–1.5
working days against the table's 0.5. After M1: Ped's review, manual acceptance (M2), then M3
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
| Typed-answer engines' RTL waves; §6.6 checks 1–6 met and verified                 | Ped, then accessibility tester                 | release 2                |

## 12. The review's risks, and where each is handled

| Risk                                      | Handled in                                                                                                              |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| R1 geometry in JS (`useHangUnder`)        | release 2 (inline-gap is typed)                                                                                         |
| R2 overlays lose direction                | §6.1 (line-match `Select`), §6.1 blocks (modals, hover cards)                                                           |
| R3 landing page has no `lang`             | D10, §4.3                                                                                                               |
| R4 sort parity, prerender against browser | §6.1 vocabulary block, tested in three browsers                                                                         |
| R5 font order splits joined text          | §7.1, §7.2                                                                                                              |
| R6 synthetic styles                       | D6, §7.2, §7.3                                                                                                          |
| R7 screen-reader voices                   | §6.4, §9.5                                                                                                              |
| R8 authoring and review of RTL text       | PR 14 guidance; explicit markup keeps intent visible in diffs                                                           |
| R9 Persian yeh and kaf                    | §8.1                                                                                                                    |
| R10 bidi control characters               | §8.1                                                                                                                    |
| R11 jsdom cannot lay out text             | §9.1, §9.2                                                                                                              |
| R12 the `direction` name clash            | §4.1                                                                                                                    |
| R13 bundle budget                         | §7.2 (a build ships only the font faces its content's scripts use, checked by the unused-font test); re-measured per PR |
| R14 base URLs for fonts                   | §7.2                                                                                                                    |

## 13. Departures from the review, and what changes on approval

**Departures:**

- **P10:** the review's Persian fixture course becomes the Arabic starter profile, built
  in isolation and published as a second site (§5).
- **P6:** one span node became segments for titles plus the span for rich text (§4).
- **The PR sequence** follows the starter's waves, not engine kinds (§10); typed engines
  (review PR 5) move to release 2.
- **The notes' media figures** (about 0.9 GB; 412 audio references; 92 and 24 videos)
  were not reproducible; recounted in `RIGHT-TO-LEFT.md` and §8.4.

**On approval:** E67 in [`TODO.md`](../process/TODO.md) (added 2026-12-09); each PR gets
an implementation plan in `docs/process/`. ROADMAP item 1 shrinks to a pointer here in
PR 14 (§10 table) and then loses its rule "wherever `lang` goes, `dir` goes too" (review §2, item
1).

## 14. Addendum (2026-12-09): the language map, PR order and the early fixture

Agreed with Ped on 2026-12-09, after the second review. It completes §4.1 and §10.

### 14.1 Bootstrapping the language map

- **Why a file on disk.** `build` is `tsc -b && vite build && bun scripts/prerender.tsx`.
  The prerender runs in Bun outside Vite, and `tsc -b` type-checks before Vite starts,
  so a virtual module would exist for neither. The map is therefore a generated JSON
  file, `src/generated/lang-map.json`, git-ignored, imported as JSON by the run-time
  lookup (`src/lib/lang-dir.ts`). Bun, Vite, Vitest and `tsc` all read it the same way.
- **What it holds.** The pinned CLDR version, then one entry per tag the course uses,
  sorted: `{ "tag": "pa-Arab", "script": "Arab", "dir": "rtl" }`. Two runs on the same
  content give the same bytes.
- **Who writes it.** One script, `bun scripts/lang-map.ts` (`bun run lang:map`), a thin
  wrapper around `src/build/lang-collect.ts` and `src/build/lang-resolve.ts` (Node only,
  no `@/` imports, hard constraint 1). It writes only when the content of the file would
  change.
- **When it runs.** First in every entry point that compiles, tests or serves:
  `dev`, `build`, `test`, `test:coverage`, `test:watch`, `guards` and `lint`, each
  chained explicitly (`bun run lang:map && …`), not through `pre*` hooks, so the order is
  visible in `package.json`. CI uses the same scripts, so it needs no extra step.
- **When it fails.** Generation fails on any invalid or ambiguous tag (§4.1), naming
  the file and the tag, and the command stops before compiling. At run time a tag absent
  from the map throws; there is no default direction.
- **No circularity.** The collector reads the raw JSON structurally and never runs the
  Zod schemas, because the schemas themselves consult the map. A stale or missing map
  therefore never blocks its own regeneration.

### 14.2 Complete collection, and regeneration in dev

The collector gathers every tag from:

- `course.json`: `languageCode`, and the `lang` of any segment in the landing fields;
- `en`, the interface language (`NATIVE_LANG`), always;
- every JSON file under `lo-config/` (lessons, blocks, exercises, modals, hover cards):
  each `lang` key and each key ending in `Lang` (`promptLang`, `answerLang`), at any
  depth, including segments in titles;
- every string value at any depth in those files: each `lang="…"` or `lang='…'`
  attribute inside rich text;
- the profile being built (`profiles/<name>/`, from PR 6), by the same rules;
- `src/build/lang-baseline.json`: the tags that code, fixtures and tests in `src/`
  declare (for PR 1, what `src/` holds today: `el`, `en`, `es`, `ru`). Each later PR
  adds the tags its own fixtures bring.

Two checks keep these honest, and neither trusts the list it checks:

- **The baseline against `src/`.** A test reads every `.ts`, `.tsx` and `.json` file
  under `src/` for language declarations (`lang`, `languageCode` and `…Lang` keys and
  attributes), independently of the baseline, and fails both ways: a declared tag the
  baseline lacks, and a baseline tag nothing declares. The resolver's own tests, whose
  tags are inputs to the functions under test and never rendered, are the one named
  exclusion.
- **The map against the content.** A test collects the tags in `course.json`,
  `lo-config/` and the profile, and fails if the generated map lacks any.

**Dev.** A small Vite plugin, `src/build/lang-map-plugin.ts`, watches `course.json`,
`lo-config/` and the active profile. On a change it regenerates the map; if the bytes
changed it triggers a full reload, and if they did not it does nothing, so an edit that
adds no tag costs nothing and there is no reload loop. Invalid JSON or an invalid tag
shows in Vite's error overlay with the file and the tag, and the map keeps its last good
version. The first good regeneration after an error reloads the page even when the bytes
did not change (correcting a tag back to one already in the map), because the reload is
what clears the overlay. A test runs this on a real Vite dev server, without restarting
it, through a field the schemas accept today (a modal's `lang`).

### 14.3 PR dependencies and the minimal early fixture

The §10 table's "Needs" column is the dependency list: PR 2 needs 1; PR 3 needs 1, 2;
PR 4 needs nothing; PR 5 needs 1; PR 6 needs 1, 2, 5; PR 7 needs 2, 6; PR 8 needs 1, 2,
6; PR 9 needs 2, 4, 7; PR 10 needs 2, 4, 5, 7; PRs 11–13 need 4, 5, 7; PR 14 needs all.

The fixture stays minimal until engines are ready:

- PRs 1–5: no profile; synthetic fixtures in `src/` only.
- PR 7: the RTL profile's placeholder lesson is a bilingual title, one section and one
  text block; the example lesson has text blocks with spans and segment titles only.
- PR 9: blocks join the example lesson.
- PR 10 onwards: each engine joins `RTL_SUPPORTED`, the showcase, the example lesson
  and its tests in the same PR (§5.7). The placeholder gains its one exercise with
  line-match in PR 10.

No PR needs a skip, a `fixme` or an exclusion.

### 14.4 The bare multi-script decision (Ped, 2026-12-09)

"Ambiguous bare language codes such as pa require an explicit script; pa-Guru is LTR,
pa-Arab is RTL, and pa-PK may use the pinned regional mapping." §4.1 steps 4–6 carry
it out: CLDR's raw inference and our validation policy are separate functions, and the
ambiguity check runs before any bare-language fallback. The tests that pin it are
listed in the PR 1 plan,
[`docs/process/2026-12-08-rtl-pr1-plan.md`](../process/2026-12-08-rtl-pr1-plan.md).

### 14.5 PR 1 plan review (Ped, 2026-12-09)

The review approved PR 1's scope and architecture and found four defects in the
plan's code, each checked against the pinned CLDR 49 data and corrected above: `und`
came out of the ambiguity generator (§4.1); the parser accepted `ar-Arabic` as a
variant while its test expected a rejection (§4.1 step 1); an alias's script was lost,
so `sh` would have resolved to Cyrl (§4.1 step 2); and the fixture check compared the
map with the same hand-kept list that generated it (§14.2). It also replaced the dev
check with one on a real server through a modal's `lang`, since span grammar arrives
in PR 2.

### 14.6 Still gated

Implementation of any PR, publishing the RTL site, M2 language acceptance and M3 lesson
migration each need Ped's separate go-ahead. This addendum and the PR 1 plan approve
none of them.
