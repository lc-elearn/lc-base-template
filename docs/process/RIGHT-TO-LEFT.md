# Right to left — working notes

**The entry point for the right-to-left (RTL) work.** Start here, then read the review it
links to. Not a spec: the spec comes out of the brainstorm that follows these notes, and
when it lands, the work gets an E-number in [`TODO.md`](TODO.md) and ROADMAP item 1
shrinks to a pointer (as [`../ROADMAP.md`](../ROADMAP.md) says items do).

Last updated 8 December 2026.

## Decided so far

- **The interface stays English** for the first release (Ped, 8 December 2026). Pages are
  mixed-direction: instructions, buttons, hints and feedback words left to right; only
  course-language content right to left. A fully mirrored interface is out of scope.
- **Arabic is the first RTL course** (Ped, 8 December 2026). Persian follows; the design
  must not let Arabic decisions become Persian ones by default.
- **The work goes into this template,** not a separate RTL template; course repos take it
  through the usual template update ([the review](2026-12-08-rtl-review.md), §1).

## What to read

1. [`2026-12-08-rtl-review.md`](2026-12-08-rtl-review.md) — the code-verified review of
   Ped's RTL brief at `3171bca`: corrections to ROADMAP item 1, fourteen risks, a minimal
   design (P1–P10), the engine and block acceptance matrix, twelve pull requests with
   estimates, and the decisions D1–D11. D1 is now answered: Arabic.
2. The brief it answers: `~/Desktop/___/LC-Base-Template-RTL-Review-Brief.md` (outside
   the repo).
3. The old Arabic lessons below: `~/Desktop/___/arabic/*.zip` (outside the repo).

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
  Greetings التحيّات العربية"). Vocabulary tables with an audio button per row (412 audio
  references in all), conversations with audio, grammar notes, and video modals
  (letter-writing animations: 92 videos in the Alphabet lesson, 24 in Numbers).
- **Size (corrected 8 December 2026; this file first said about 0.9 GB):** about 0.49 GB
  unzipped in all, of which about 169 MB is lesson media: 143 MB of it the Alphabet
  lesson's 90 letter videos, about 17 MB of MP3s. About 276 MB is leftovers: MediaElement
  demo files, Flash and Silverlight players, and `video/test.mp4` (27.6 MB) in six lessons,
  used only by one video modal in Greetings.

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
- **The rich-text language span (review P6) is needed early, and in titles.** Every
  lesson's section headings mix English and Arabic in one line. Check whether lesson and
  section titles in `lo.json` are plain strings; if so, they need a way to mark the Arabic
  part too.
- **An import step:** NFC-normalise, then run guard i, on every converted string.
- **Media rights and size** before anything moves into a course repo: confirm the
  recordings and videos belong to the Language Centre (credits are in each lesson's
  modal), and check the repo and hosting can carry the media (about 169 MB without the
  leftovers above), or what to re-encode. Drop the leftovers. Settled in the spec (below):
  the Language Centre owns all of it, and it fits without LFS.
- **The font decision (D8) uses real text from these lessons:** fully vowelled words,
  tatweel letter forms, Arabic-Indic digits.

## Next step

The brainstorm is done. Its result is the spec,
[`../specs/2026-12-08-rtl-design.md`](../specs/2026-12-08-rtl-design.md), which records
every decision taken and every one still open. No code until Ped approves it.
