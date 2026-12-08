# Right-to-left support — review of the RTL brief (8 December 2026)

**A review, not a specification.** It answers `LC-Base-Template-RTL-Review-Brief.md`
(8 December 2026) and feeds the spec that comes after it. Nothing here is implemented.
Every claim was checked against the code, not taken from the brief or from
[`docs/ROADMAP.md`](../ROADMAP.md) item 1.

**Checked at:** `origin/main` `3171bca` (2026-12-08 11:49, "fix: keep tabs still when one
is selected"). The checkout used, branch `docs/record-tab-fix` at `1a8db8b`, differs from
it only in `docs/process/TODO.md`, so every source file read is the one on `main`.

**Decided (Ped, 8 December 2026):** the interface stays English for the first release.
Pages are mixed-direction: instructions, buttons, hints and feedback words are English and
left to right; only course-language content is right to left.

Labels: **Fact** (read in the code at `3171bca`), **Risk** (inferred from the code, not
yet shown failing), **Proposal** (a recommendation, open to change), **Decision** (Ped's
or a language teacher's to make).

---

## 1. Verdict

**Agree with the brief's main recommendation.** Build bidirectional support into
`lc-base-template`; build Arabic and Persian as ordinary course repos that take it through
the template-update process.

- A permanent RTL template would duplicate 16 engine folders, their tests and every fix.
  [`ORGANIZATION.md`](../ORGANIZATION.md) already rejected language branches for this
  reason: they "would never merge back and would drift".
- Course repos run the template's browser tests against their own lessons, so a Persian
  course gets the RTL checks on its own content.
- Direction is data (the course's language code). Done carefully, LTR courses render
  exactly as today.

**Disagree on one point.** The brief allows "a temporary feature branch" in the template.
Prefer small pull requests to `main`, each leaving LTR courses unchanged and proved so by
the existing gate. A long-lived branch collects conflicts with ongoing template work. The
brief's own safeguard does the job instead: a published list of supported engines until
the acceptance matrix is complete (§5). Pilot lessons live in the course repos.

**Agree on the scope.** English interface, RTL course content. No dialect switch
(ROADMAP item 7), no interface translation, no new exercise types in this project.

## 2. Corrections to the brief

Each item: what the brief says, then what the code shows.

1. **Language boundaries as the starting point for direction.** Fact, with a correction.
   `lang={TARGET_LANG}` appears in 25 source files, but in the gap engines it sits on each
   text segment span, not on the line. The line container has neither language nor
   direction (`SelectExercise.tsx:211`). Putting `dir` wherever `lang` is (ROADMAP item
   1's rule) would isolate each segment: segments and blanks would then be laid out left
   to right and the sentence would read backwards around its gaps. Direction belongs on
   the line or block container; segment spans keep `lang` only. ROADMAP item 1 needs the
   same correction.
2. **Deterministic direction, no browser locale detection.** Fact, and stronger than the
   brief says: `Intl.Locale` text info is unusable even at build time. Bun 1.3.14 (which
   prerenders) and Node 22.19 disagree on `prs`, `arz`, `apc` and `arc` (Bun says `ltr`,
   Node `rtl`). Firefox has no text-info API. A direction read at run time could differ
   between the prerendered page and the first client render: hard constraint 4.
3. **The schema requires an `Intl.Collator` language.** Fact, with consequences the brief
   does not list. `ar`, `fa`, `fa-AF`, `he`, `ur`, `ps`, `yi`, `ug` and `ar-EG` pass.
   `ckb` (Sorani Kurdish), `sd`, `dv` and `syr` fail in both runtimes; `prs` (Dari) fails
   in Bun, so Dari must be `fa-AF`; dialect codes such as `arz` fail, so dialects take
   region codes (`ar-EG`). None of these is needed for the first release.
4. **Feedback classifies accent and ending errors; segmentation is a risk.** Fact, and a
   definite teaching error. `classifyMiss` (`answer-feedback.ts:99`) decomposes both
   strings and strips every combining mark; if they then match, the hint says "accent".
   In Arabic script that labels as "accent": missing short vowels; أ typed as ا (NFD
   splits أ into ا + U+0654); آ typed as ا (U+0653). Hebrew vowel points too.
   `answerSegments` (`answer-feedback.ts:125`) and `diffChars` (`char-diff.ts`) index
   single UTF-16 units, so a highlight can split a letter from its vowel mark.
5. **Closed rich-text grammar, no language or direction wrapper.** Fact. Node kinds: text,
   strong, em, break, modalLink, link, hoverTerm, audio, paragraph, list, table,
   audioPlayer, heading (`rich-text-nodes.ts`). Only modals and hover cards carry a `lang`,
   from their config (`ModalProvider.tsx:40`, `HoverTerm.tsx:109`); nothing carries a
   direction.
6. **Text-integrity guard has a Russian profile; check marks and join controls.** Fact:
   one profile, `ru` (`text-integrity.ts:86`). From the rules (not yet tested with Arabic
   data): ZWNJ is not rejected (it only splits words); stacked marks look back to their
   base letter, so shadda + fatha should pass; the mixed-script rule compares Latin,
   Cyrillic and Greek only. What the brief misses: the guard should gain profiles, because
   Persian has its own invisible-mistake class (risk R9).
7. **Check fonts against the shipped subsets.** Fact. `@fontsource-variable/open-sans`
   ships a Hebrew subset (its woff2 is in `dist/assets`), so ROADMAP's Hebrew claim holds.
   No Arabic subset. Feijoa (display) is Latin only, so an Arabic or Persian landing
   heading falls back to whatever system font the device has.
8. **ROADMAP's physical-CSS counts are stale.** Fact. Outside the sandbox: 15 CSS
   declarations name a side (ROADMAP: 7) — `home.css` 5, `flip-cue.css` 5,
   `flashcards.css` 2, `shell.css` 1, `memory-match.css` 1, `phrase-reorder.css` 1.
   Tailwind: 8 classes in 5 files (ROADMAP: 7) — `LineMatchExercise` (`text-left` ×2,
   `ml-auto`), `InlineTypedGapExercise` (`mr-4` ×2), `TextBlock` (`pl-5`, `border-l-4`),
   `ControlGlyph` (`mr-1`). Most are English chrome and can stay; those inside course
   content are in §5.
9. **Word-order renders an ordered list; line-match separates its columns.** Fact
   (`WordOrderExercise.tsx:270`, `<ol>`). Line-match draws its connectors from
   `getBoundingClientRect` relative to the stage (`LineMatchExercise.tsx:183`), so they
   follow the columns wherever they land. That part is direction-safe.
10. **CI and browsers.** Fact. Playwright runs Chromium, Firefox and WebKit; CI's browser
    job is a matrix over deploy bases and `DEBUG`.

## 3. Risks the brief does not name

- **R1 — Geometry in JavaScript that assumes left.** Fact plus risk. The typed gap's
  feedback line is placed by measuring `rect.left` and the row's `left`/`right`
  (`useHangUnder.ts:23,25`; rules in `hang-under.ts`). Logical CSS cannot fix this. In RTL
  the hint would hang from the wrong edge and shift the wrong way.
- **R2 — Overlays lose direction.** Fact plus risk. The select engines pass `lang` to
  `SelectContent` by hand because it renders in a portal outside the exercise
  (`SelectExercise.tsx:152`, `LineMatchExercise.tsx:419`). `dir` needs the same, and Radix
  reads direction for its keyboard handling and alignment, so the `Select` root needs it
  too. Modals and hover cards need `dir` worked out from their own `lang`.
- **R3 — The landing page and course title have no `lang` today.** Fact.
  `CourseHome.tsx:85–88` renders `courseTitle` and `landingCopy` untagged. This is already
  a WCAG 3.1.2 gap for current courses ("Bienvenido"); in RTL it becomes visible
  (punctuation on the wrong side, fallback font).
- **R4 — Sorting at prerender versus in the browser.** Risk. The vocabulary block sorts
  with `Intl.Collator` at prerender (Bun's ICU) and again on the client (the browser's
  ICU). Persian and Arabic tailorings could differ between ICU versions, which would be a
  hydration mismatch. Test it on an RTL fixture in all three browsers.
- **R5 — Font order splits joined text.** Risk. Open Sans's Latin subset claims
  U+2000–206F, which includes ZWNJ. If the body font comes first in the stack, ZWNJ may be
  drawn from Open Sans while the letters around it come from the Arabic font, breaking
  the shaping run. Target text needs its script font first.
- **R6 — Synthetic styles.** Risk. Rich-text `em` renders italic; Arabic script has no
  italic, so browsers slant it artificially. The feedback mark is bold (700): fine only if
  the chosen font has that weight. Underlines (`answer-feedback.css`) can collide with
  dots below letters (ب ی ج).
- **R7 — Screen-reader voices.** Risk, to verify on devices. Persian voice support varies
  by platform. `lang="fa"` may switch to a voice that cannot read it, or none. Manual
  checks need at least NVDA (eSpeak has Persian) and VoiceOver on macOS and iOS.
- **R8 — Authoring and review.** Risk. Gap syntax (`[a|b::hint]`) inside RTL text shows
  mirrored and reordered in VS Code and in GitHub's diff view. The parser is unaffected
  (it reads logical order), but authors and reviewers will misread content in pull
  requests.
- **R9 — Persian's invisible mistakes.** Risk. Arabic ي/ك and Persian ی/ک look alike (in
  the middle of a word, identical). An author on an Arabic keyboard types Arabic yeh into
  Persian content; a learner on a Persian keyboard types Persian yeh and is marked wrong,
  with nothing visible to explain it. Same class as the Russian course's Latin `e`, which
  guard i exists for. Arabic-Indic and Persian digits are a smaller case (٤ ۴, ٥ ۵, ٦ ۶).
- **R10 — Bidi control characters in content.** Risk. Embedding and override controls
  (U+202A–202E) can make text display differently from what it is. Nothing rejects them
  today.
- **R11 — jsdom cannot lay out text.** Fact about the test stack. Component tests can only
  check attributes. Any claim about where something appears must come from Playwright.
- **R12 — A name clash.** Fact. Flashcards already has a `direction` option
  (target→native). The new concept should be called `dir` or `textDirection` everywhere.
- **R13 — Budget.** Fact. Headroom is 2.54 kB JS and 0.92 kB CSS (`TOOLING.md`, "Bundle
  budget"; ROADMAP's 2.82/1.04 is stale). Font rules must not land in the shared CSS of
  LTR courses.
- **R14 — Base URLs for fonts.** Fact. Hard constraint 3: a CSS `url()` to a `public/`
  file escapes the base when the file is absent at build time. A target-script font needs
  the same build-plugin route as Feijoa (`src/build/feijoa-fonts.ts`), or must ship
  through an npm package like Open Sans.

## 4. Proposed minimal design

All **Proposals**. Nothing in PRs 1–3 changes `course.json`.

- **P1 — One resolver, no `Intl` at run time.** `textDirection(code): 'ltr' | 'rtl'`, a
  pure function in `src/lib/`. Order: a script subtag in the code (`ku-Arab`, `pa-Arab`)
  looked up in a small table of RTL scripts (Arab, Hebr, Syrc, Thaa, Nkoo, Adlm); else
  the primary language looked up in a small table of languages whose default script is
  RTL. That table is vendored data, and its unit test checks it against
  `Intl.Locale(...).maximize()` in Node, at test time only. `TARGET_DIR` sits beside
  `TARGET_LANG` in `lang.ts`. No `direction` override in `course.json` until a real
  course needs one: an override is one more way to get it wrong (`fa` with `ltr`).
- **P2 — The direction boundary rule.** `dir` goes on the element that lays out course
  content as a line or block: a sentence line, a passage, an option label, a table cell,
  a target-language input. Never on inline segment spans between blanks. `dir="auto"`
  only where the language is genuinely unknown.
- **P3 — The result slot follows the answer region.** Engines already reserve a
  fixed-width grid column for the tick or cross. With `dir` on the row, it moves to the
  row's end: the left in RTL, with no extra code. Shapes unchanged; the screen-reader
  words unchanged. Needs teacher approval of examples first (§6).
- **P4 — Logical properties in course-content code, enforced.** Convert the content-side
  physical classes and rules to start/end. Add a guard that rejects physical sides in
  `src/exercises/**` and `src/lo/**`, with an allowlist whose every entry gives its reason
  (centring with `left: 50%` is not a side). Make `useHangUnder` direction-aware (R1).
- **P5 — Overlays.** Pass `dir` to Radix `Select` and its content; modals and hover cards
  take `dir` from `textDirection(theirLang)`.
- **P6 — Rich text: one new node.** A language span (`lang` plus the direction worked out
  from it), rendered as `<span lang dir>`, isolated from the text around it. The authoring
  syntax and its error messages are the spec's to settle. No arbitrary HTML, no `<bdi>`
  typed by authors, no hidden control characters.
- **P7 — Typography by script.** Tokens `--font-target`, with target size and line-height.
  `@font-face` added at build time by a base-aware plugin, only when the course's script
  needs it, so LTR courses ship identical CSS. Script font first in the target stack. No
  letter-spacing, uppercase or italic on Arabic-script target text.
- **P8 — One comparison policy.** A policy object per language, with optional per-exercise
  strictness, used by grading, `closestAlternative`, `classifyMiss` and `answerSegments`
  alike, so the hint can never complain about a difference the grading accepted. A
  marks-only miss in Arabic script gets its own neutral reason, never "accent". Diffs work
  on grapheme clusters (`Intl.Segmenter`); feedback appears only after a Check, never in
  the prerender, so segmentation differences between Bun and browsers cannot break
  hydration. Whether highlights are per cluster or per word is decided by rendering tests
  in all three browsers.
- **P9 — Guard i profiles.** `fa`: Arabic ي and ك in course text are problems. `ar`:
  Persian ی and ک are problems. Every course: bidi embedding and override controls
  (U+202A–202E) are problems. ZWNJ and ZWJ stay allowed.
- **P10 — Testing infrastructure.** A fixture RTL course (Persian, with Arabic and Hebrew
  fixtures) built as a second site in CI, one extra row in the browser matrix (relative
  base only), running the existing flows, axe and a new `rtl.spec.ts` with geometry
  assertions.

Later, not now: `course.json` changes for the landing copy's language (§6, D10), and
per-exercise comparison options (they come with P8's spec). Each schema change gets its
own schema tests.

## 5. Acceptance matrix and pull-request sequence

### Engines

Test layers: **U** unit, **C** component (attributes only, R11), **E** Playwright
geometry in three browsers, **A** axe, **M** manual (keyboard, screen reader, real
keyboards and devices), **T** teacher corpus.

| Engine          | Where `dir` goes         | RTL-specific checks                                                | Layers      |
| --------------- | ------------------------ | ------------------------------------------------------------------ | ----------- |
| select          | sentence line, row       | slot left of sentence; dropdown portal `dir`; keyboard in list     | C E A M     |
| inline-choice   | sentence line, row       | slot side; pill arrow keys swap in RTL (`ChoicePillGroup.tsx:146`) | C E A M     |
| inline-gap      | sentence line, input     | caret and typing; hanging hint (R1); `mr-4` to `me-4`              | U C E A M T |
| text-entry      | prompt, input            | typed diff by cluster; hint reasons; ZWNJ and yeh/kaf policy       | U C E A M T |
| typed-transform | prompt, input            | prompt may be English: per-field direction                         | U C E A M T |
| dictation       | input                    | Arabic punctuation policy (، ؛ ؟ « »); audio stays LTR             | U C E M T   |
| conjugation     | table, inputs            | column order; pronoun side; inputs                                 | C E A M T   |
| drag-fill-gaps  | sentence line, chip bank | chip flow; placement by tap and keys; slot side                    | C E A M     |
| word-order      | tile row (`<ol>`)        | first tile rightmost; answer array untouched; list numbering       | U C E A M   |
| phrase-reorder  | rows                     | `text-align: left` to `start`; order by keys                       | C E A M     |
| word-spot       | text line                | selectable words in reading order                                  | C E A M     |
| radio-quiz      | question, options        | radio at the option's start (right); slot side                     | C E A       |
| reading         | passage, questions       | text/image split side follows content                              | C E A       |
| line-match      | target column cells      | column order (decision); connectors (direction-safe); `text-left`  | C E A M     |
| memory-match    | card text                | badge `right:` (chrome or content?)                                | C E A       |
| flashcards      | target face              | target face RTL; prev/next stay chrome                             | C E A M     |

### Blocks and pages

| Item                      | RTL-specific checks                                     | Layers    |
| ------------------------- | ------------------------------------------------------- | --------- |
| Text block, rich text     | language span (P6); `pl-5`/`border-l-4`; tables; lists  | U C E A   |
| Vocabulary block          | sort parity (R4); hide-language toggle; letter headings | U C E A T |
| Tabs, media, listen-along | transcript RTL; scrubber stays LTR; tab labels          | C E A M   |
| Modals, hover cards       | `dir` from their own `lang` (P5)                        | C E A     |
| Sources, outcomes         | English chrome; RTL titles isolated                     | C E       |
| Landing page, header      | per-field language (R3); display font fallback          | C E A M   |

### Pull requests, in order

Each must keep every LTR check green and LTR pages unchanged. Estimates assume one
developer with Claude Code, the gate as it runs today, and teacher decisions available
when needed; they exclude review waiting time and teacher time.

| PR  | Content                                                                                                     | Depends on       | Estimate     |
| --- | ----------------------------------------------------------------------------------------------------------- | ---------------- | ------------ |
| 0   | Spec, teacher corpus skeleton, TODO entry with an E-number, ROADMAP fix                                     | —                | 1–2 days     |
| 1   | `textDirection`, `TARGET_DIR`, unit tests                                                                   | 0                | 0.5–1 day    |
| 2   | Logical-properties sweep in content code, new guard, direction-aware `useHangUnder`                         | 1                | 1.5–2 days   |
| 3   | RTL fixture course, CI row, `rtl.spec.ts` skeleton (P10)                                                    | 1                | 1.5–2.5 days |
| 4   | Sentence-with-gaps engines (select, inline-choice, inline-gap, drag-fill-gaps, word-spot)                   | 2, 3             | 2–3 days     |
| 5   | Typed engines and feedback: policy, cluster diff, neutral reasons (P8)                                      | 0 decisions, 3   | 3–5 days     |
| 6   | Ordering engines (word-order, phrase-reorder)                                                               | 2, 3             | 1–2 days     |
| 7   | Choice, reading, bilingual engines (radio-quiz, reading, line-match, memory-match, flashcards, conjugation) | 2, 3             | 2–3 days     |
| 8   | Overlays, rich-text language span, blocks, landing page                                                     | 2, 3             | 2–3 days     |
| 9   | Fonts and typography tokens (P7)                                                                            | 3, font decision | 1.5–2.5 days |
| 10  | Guard i profiles (P9)                                                                                       | 0                | 0.5–1 day    |
| 11  | Author guidance (COURSE_GUIDE, CONTRIBUTING, `add-lo` skill)                                                | 4–9              | 1 day        |
| —   | Pilot lessons in the course repos, real devices, teacher review                                             | 4–11             | 2–4 days     |

Roughly 20–32 working days in all. The widest range is PR 5, because it depends on how
many policy decisions the teachers make and how many rendering problems the cluster diff
shows.

**Release gates.** After PR 3: nothing is announced. From PR 4 on, the template's docs
list the engines supported in RTL, and only those. General RTL support is claimed only
when every row of the matrix passes, both pilot lessons have been reviewed by language
specialists on real devices, and the full gate passes in its normal, `DEBUG=1` and
base-path variants.

## 6. Decisions for Ped and language teachers

Routine choices (P1's tables, the guard's allowlist, the CI row) are not on this list.

- **D1 — The first pilot course** (Persian is the brief's proposal, with Arabic fixtures
  from the start), and its reviewers for Persian and Arabic.
- **D2 — The result slot on the left** for RTL answers (P3), approved from screenshots of
  three engines.
- **D3 — Column order in bilingual matching:** does English stay on the left with an RTL
  target column, or does the target column move to the right?
- **D4 — Comparison policy, per language,** with examples: short vowels (required,
  optional, or the point of the exercise); yeh/kaf variants; ZWNJ against a plain space
  (می‌خوانم / می خوانم); the three digit sets; which punctuation dictation ignores; hamza
  and madda; tatweel.
- **D5 — Hint wording** for an Arabic-script miss that only differs in marks: "vowel
  marks", "spelling", or no reason at all.
- **D6 — Emphasis** in Arabic-script text: what replaces italic (bold, colour, nothing).
- **D7 — Digits** in course content, Western or Persian/Arabic-Indic (interface numbers
  stay Western).
- **D8 — Fonts,** chosen from rendered samples: Vazirmatn against an Arabic-focused
  candidate, with fully vowelled Arabic and Persian ZWNJ text.
- **D9 — Transliteration and English-answer fields:** needed in the first release?
- **D10 — The landing copy's language:** is the heading always in the course language?
  It decides whether `landingCopy` needs a per-field language.
- **D11 — Release criteria and the devices and keyboards used for acceptance** (for
  example macOS Persian, Windows Persian Standard, iOS and Android keyboards).
