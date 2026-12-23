# Right to left — working notes

**The entry point for the right-to-left (RTL) work.** Start here. The design is
[`../specs/2026-12-08-rtl-design.md`](../specs/2026-12-08-rtl-design.md): its architecture
is approved in principle and PR 1 was merged 2026-12-10 as
[PR 204](https://github.com/lc-elearn/lc-base-template/pull/204) (`16d1356`). PR 2 (language
segments, rich-text spans, direction context, title audit) was built 2026-12-11 on branch
`claude/rtl-segments-d10926` on `0ac0427` and validated and source-reviewed the same day:
full debug suite and required gate green, Codex's review with no remaining blocking issue,
and `dist-diff` explained by the planned changes plus one bounded chunk-name exception
(`assets/lang-*.js` → `assets/lo-schema-*.js`). Counts and details are in E67 in
`TODO.md`. **PR 2 merged 2026-12-11** as [PR 209](https://github.com/lc-elearn/lc-base-template/pull/209), rebase-merged with Ped's go-ahead
(top commit `a105840` on `main`; all five CI checks green on its last head `329b684a`), with its
bundle budget raised to < 141 kB by Ped's decision. **PR 3 merged 2026-12-12** as
[PR 211](https://github.com/lc-elearn/lc-base-template/pull/211) (guard i: effective
language, Arabic and Persian letter rules, bidi controls, reviewed teaching examples),
rebase-merged with Ped's go-ahead after Codex's review; `main` `8860339`, all five CI
checks green. **PR 4 merged 2026-12-13** as [PR 213](https://github.com/lc-elearn/lc-base-template/pull/213) (logical properties in
course-content code, and guard j), from plan revision 2, rebase-merged with Ped's go-ahead
after Codex's independent review; `main` `8113740`, tree `153fa1e` (the approved tree),
with CI and Pages green on `main` after the merge. Ped closed all four of its checkpoints
(TODO E67). **PR 5 merged 2026-12-14** as [PR 217](https://github.com/lc-elearn/lc-base-template/pull/217) (the
`RTL_SUPPORTED` load-time gate), from plan revision 2
[`2026-12-13-rtl-pr5-plan.md`](2026-12-13-rtl-pr5-plan.md), rebase-merged with Ped's
go-ahead after Codex's reviews of all three checkpoints and of the pull request; `main`
`00b62c4`, tree `d5f43c9` (the approved tree), with CI and Pages green on `main` after the
merge. A right-to-left course now fails to load any exercise whose engine is not in the
[supported-engine list](#supported-engines) below, which is empty, so every engine is
refused for now. **PR 6 (profiles and isolated builds) is in progress**, not merged:
branch `claude/rtl-pr6-profiles`, whose plan (`2026-12-14-rtl-pr6-plan.md`, on that branch
only) holds its checkpoint status; what is left needs Ped's go-ahead. The spec's §2 is the single list of decisions, so this file
only summarises them.
The work is tracked as E67 in [`TODO.md`](TODO.md); ROADMAP item 1 shrinks to a pointer in
PR 14 (spec §10), as [`../ROADMAP.md`](../ROADMAP.md) says items do.

Last updated 23 December 2026: PR 6 in progress on its branch.

## Decided so far

- **The interface stays English** for the first release (Ped, 8 December 2026). Pages are
  mixed-direction: instructions, buttons, hints and feedback words left to right; only
  course-language content right to left. A fully mirrored interface is out of scope.
- **Arabic is the first RTL course** (Ped, 8 December 2026). Persian follows; the design
  must not let Arabic decisions become Persian ones by default.
- **The work goes into this template,** not a separate RTL template; course repos take it
  through the usual template update ([the review](2026-12-08-rtl-review.md), §1). A second
  RTL starter site is built from the same code, with its own Arabic content and
  configuration (Ped, 8 December 2026).
- **Keyboard order and input direction** (Ped, 11 December 2026): focus follows logical
  reading order with native tabbing, direction is scoped to the content, and input
  direction follows the expected answer. Specified only, in the spec's
  [§6.6](../specs/2026-12-08-rtl-design.md#66-keyboard-order-and-input-direction), with
  its acceptance checks; nothing is implemented or verified yet.
- **Everything else decided in the brainstorm** is in the spec's §2: release-1 scope,
  explicit language markup, D2, D3, D6, D7, D8, D10, D11, media rights. The spec's
  milestones: M1 the RTL starter (the immediate one), M2 Arabic supported, M3 migrating
  these eight lessons (later, with its own approval).

## What to read

1. The spec (above), then
   [`2026-12-08-rtl-review.md`](2026-12-08-rtl-review.md) — the code-verified review of
   Ped's RTL brief at `3171bca`: corrections to ROADMAP item 1, fourteen risks, a minimal
   design (P1–P10), the engine and block acceptance matrix, twelve pull requests with
   estimates, and the decisions D1–D11. Where the spec differs, the spec wins (its §13).
2. The brief it answers: `~/Desktop/___/LC-Base-Template-RTL-Review-Brief.md` (outside
   the repo).
3. The old Arabic lessons below: `~/Desktop/___/arabic/*.zip` (outside the repo).

## Supported engines

A course whose language runs right to left may use only the exercise engines listed here
(spec §5.5). The list is `RTL_SUPPORTED` in `src/config/exercise-types.ts`; the lines
between the markers below are written from it by `bun run docs:rtl-engines`, and a test
fails if they disagree, so edit the list, never these lines. A lesson in such a course
that names any other engine fails to load, naming the engine, the file and this section
(`src/lo/rtl-gate.ts`). While the list is empty that is all 16 engines in
`EXERCISE_TYPE_KEYS`; engines join it in the approved engine waves across PRs 10–13
(spec §10), and with the registry unchanged ten would remain unsupported after the six
planned for M1.

<!-- rtl-engines:start -->

No exercise engines are currently supported in right-to-left courses.

<!-- rtl-engines:end -->

## The old Arabic lessons (audited 8 December 2026)

Eight lessons Ped wants to rebuild on the template: Arabic Titles, Greetings and
Pleasantries, Getting to Know Others, Nationalities, Jobs and Professions, Arabic Numbers,
Telling Time, Arabic Alphabet. Read as data only (text files extracted, nothing run).

### What they are

- **Single-page sites, about 2015 vintage:** jQuery, Bootstrap 3, LESS, MediaElement.js
  with Flash and Silverlight fallbacks, jQuery UI for dragging. Each lesson is one
  `index.html` with its own `js/main.js` and `css/main.css`. `arabic-title` also holds
  leftover pages (`index_rus.html`, `index_back.html`, `index___.html`,
  `index_test.html`); only `index.html` is the lesson.
- **Shape of a lesson:** an introduction, content sections in accordion panels, then
  "Exercises تمارين". Headings are bilingual in one line ("Introduction مقدمة", "Arabic
  Greetings التحيّات العربية"). Vocabulary tables with an audio button per row,
  conversations with audio, grammar notes, and video modals (letter-writing animations in
  the Alphabet and Numbers lessons). Counts are under "Media" below.
- **Media:** see the next section.

### Media (recounted 8 December 2026)

Counted from each zip's listing, leaving out `__MACOSX/` metadata and the MediaElement
library folder. This replaces earlier figures in this file (about 0.9 GB in all; 412
audio references; 92 and 24 videos), which were not reproducible: the first draft
counted macOS metadata files and the library's demo media.

| Lesson        | MP3 files | MP3 MB | Lesson MP4 files       | MP4 MB | `video/test.mp4` |
| ------------- | --------- | ------ | ---------------------- | ------ | ---------------- |
| Getting       | 35        | 2.26   | 0                      | 0      | present, unused  |
| Greetings     | 40        | 0.96   | 0                      | 0      | **referenced**   |
| Jobs          | 70        | 2.19   | 0                      | 0      | present, unused  |
| Nationalities | 21        | 1.96   | 0                      | 0      | present, unused  |
| Numbers       | 129       | 4.28   | 22 (11 names, twice)   | 8.77   | absent           |
| Alphabet      | 51        | 0.85   | 90                     | 142.50 | absent           |
| Time          | 175       | 4.35   | 0                      | 0      | present, unused  |
| Title         | 25        | 0.64   | 0                      | 0      | present, unused  |
| **Total**     | **546**   | 17.49  | **112** (101 distinct) | 151.27 | 6 copies         |

- **References in the pages:** each `index.html` names an `.mp3` 450 times in all and
  `main.js` 29 times (string occurrences, repeats included). Videos: Alphabet names 90
  distinct MP4s, Numbers 11.
- **`video/test.mp4`:** 27.57 MB, the six copies byte-identical (same SHA-1). Only
  Greetings uses it, in one video modal. **Retained pending inspection** by Ped: it may be
  lesson content. The five unused copies are duplicates.
- **Lesson media in all:** 168.8 MB (MP3 and lesson MP4), or 196.3 MB with one copy of
  `test.mp4`. The largest file is 27.6 MB.
- **Leftovers, not migrated:** the MediaElement library and its demo media, the Flash
  (`.swf`) and Silverlight (`.xap`) players, `__MACOSX/` metadata. Zips total 488 MB
  unzipped (24–164 MB each).

### Exercises, and the engine each might become

**Proposals** — each old exercise was identified from its heading and markup, not played
through.

| Old exercise                                | Lessons                                                 | Candidate engine                                  |
| ------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------- |
| Flash cards, Arabic→English and back        | Getting, Greetings, Script, Time, Title                 | flashcards (its own direction toggle)             |
| Match the halves (drag to align)            | Getting, Greetings, Jobs, Nationalities, Numbers, Title | line-match; both columns Arabic                   |
| Reconstruct the text                        | Getting, Jobs, Nationalities                            | phrase-reorder or word-order                      |
| Reorder the numbers                         | Numbers                                                 | word-order                                        |
| Match the numbers (audio to English name)   | Numbers                                                 | line-match with audio, or select                  |
| Match ordinals to nouns; adverbs to English | Numbers, Time                                           | line-match                                        |
| Identify the odd word                       | Jobs                                                    | radio-quiz, or word-spot                          |
| Match the letters; letter recognition       | Script                                                  | memory-match or line-match; radio-quiz with audio |
| Reading (word cards with audio)             | Script                                                  | vocabulary block with row audio                   |
| Vocabulary practice                         | Greetings, Title                                        | flashcards or vocabulary block                    |

### Facts about the text that matter for the design

- **No exercise takes typed input.** `main.js` in every lesson builds only drag-and-drop
  (jQuery UI `sortable`, `droppable`, `draggable`) and clicks; no `<input>`. So migrating
  these lessons does not depend on the typed-answer and grading work (review P8, PR 5).
  Typed exercises would be new content, a teacher's choice.
- **Partial vowelling.** About 2,280 Arabic words in the pages; 20–30% of words carry
  short vowels (harakat), unevenly. Display needs a font and line height that keep marks
  clear; grading only matters if typed exercises are added.
- **Eight words are not NFC, all for the same reason:** shadda typed before the short
  vowel, the order people type it; NFC puts the vowel first and looks identical. Guard i's
  `not-nfc` rule would reject them, so content must be NFC-normalised on import. Grading
  is unaffected: `normalizeAnswer` already applies NFC to both sides. The words:
  أنتنَّ, هنَّ, هُنَّ (Getting), مُدرِّس (Jobs), الأَوَّل (Numbers), سَيَّارَة, شُبَّاك, مَجَلَّة (Script).
- **Clean script otherwise:** Arabic yeh and kaf only (no Persian ی or ک), no
  presentation forms, no bidi control characters, no ZWNJ or ZWJ. The review's proposed
  `ar` profile for guard i (P9) would pass this content.
- **Tatweel is content, not decoration:** 205 tatweels in the Alphabet lesson, which shows
  each letter's initial, medial and final forms (ـبـ) in a 28-row "Position in word /
  Glyph form" table. Nothing may strip tatweel from what is displayed.
- **Digits are the subject in one lesson:** Arabic-Indic digits (٠–٩) appear 194 times in
  the Numbers page and 113 in its script, beside Western digits. Review D7 (which digits)
  is a per-lesson decision there, not a course-wide one.
- **Arabic punctuation** (، ؛ ؟) about 150 times; no-break spaces 9 times.
- **Transliteration:** one table column, in the Alphabet lesson, plain Latin without
  diacritics. Review D9 looks low priority for Arabic.
- **How the old pages marked direction:** `dir="rtl"` on 1,096 elements (545 spans, 348
  paragraphs, 159 table cells, headings, 4 lists), but `lang="ar"` only 32 times, and the
  `<html>` element has no `lang` at all. The template does the opposite on purpose: `lang`
  on course-language content, `dir` on containers (review §2, item 1).
- **Fonts shipped with the old lessons:** Droid Arabic Naskh and "Pide Nashi". Licences
  not yet checked; neither may be reused until they are (CONTRIBUTING's rule on assets the
  course may not share). Useful only as comparison samples for review D8.

### What this changes in the review's plan

- **Order the engine work by what these lessons need:** flashcards, line-match with both
  columns in Arabic, phrase-reorder and word-order, radio-quiz with an audio prompt, the
  vocabulary block with row audio, media and listen-along for the conversations and
  videos. Typed engines and the comparison policy (review P8, PR 5) move after them.
- **Arabic inside English, in titles and text.** Titles in `lo.json` were plain strings
  (checked). Settled in the spec's §4: titles take ordered segments, rich text a language
  span, both explicit.
- **An import step:** NFC-normalise, then run guard i, on every converted string. Settled
  in the spec's §8.3 (the migration tool, for M3), with normalisation reported separately.
- **Media rights and size** before anything moves into a course repo: confirm the
  recordings and videos belong to the Language Centre (credits are in each lesson's
  modal), and check the repo and hosting can carry the media. Settled: the Language
  Centre owns all of it (Ped, 8 December 2026), and about 196 MB fits without LFS (spec
  §8.4). `test.mp4` stays pending inspection.
- **The font decision (D8) uses real text from these lessons:** fully vowelled words,
  tatweel letter forms, Arabic-Indic digits. Settled as provisional fonts confirmed from
  samples (spec §7).

## Where it stands

The spec's architecture is approved (Ped, 9 December 2026), and the work goes PR by PR
(spec §10), each with Ped's go-ahead; the live state is TODO §E67. PR 1 (the language
map), PR 2 (segments and language spans) and PR 3 (guard i: effective language, Arabic
and Persian letter rules, bidi controls, and reviewed teaching examples, merged
2026-12-12 as PR 211, `main` `8860339`) are merged; what PR 3 decided is in the guard
spec's §7
([`2026-11-12-text-integrity-guard-design.md`](../specs/2026-11-12-text-integrity-guard-design.md)).
Its follow-ups stay open in E67: the Russian course's 79 strings and the retirement of
`RU_LEGACY_RULE_4`, four accessibility findings, and the render fields it could not
verify. **PR 4 (logical properties and guard j) merged 2026-12-13** as PR 213 (`main` `8113740`):
course-content code under `src/exercises/` and `src/lo/` writes start and end, guard j
fails a physical side there unless one of its eleven reviewed exceptions names it, and it
adds no `dir`, so nothing renders right to left yet. Its routed findings stay with their
PRs (G1 PR 9, G5 PR 13, X1 PR 10, L1 PR 7; E67 has the list). **PR 5 (the
`RTL_SUPPORTED` load-time gate) merged 2026-12-14** as PR 217: a right-to-left course
refuses any engine not on the list, which ships empty. The first
milestone is M1, the RTL starter; these eight lessons move later (M3). No RTL page is
published before PR 6, PR 7 and Ped's go-ahead, and nothing here makes RTL acceptance
complete.
