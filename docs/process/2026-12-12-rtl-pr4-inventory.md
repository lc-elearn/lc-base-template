# RTL PR 4: inventory of physical directional styling in course-content code

**Date:** 2026-12-12 · **Revision 2** (answers Codex's review of revision 1: R7, and the
inventory side of R1, R5 and R6) · **Checked at:** `main` `0b39510` · **Plan:**
[`2026-12-12-rtl-pr4-plan.md`](2026-12-12-rtl-pr4-plan.md) · **Spec:**
[`../specs/2026-12-08-rtl-design.md`](../specs/2026-12-08-rtl-design.md) §6.5

This is the evidence the plan is built on. It lists every physical (left or right) side
written into the code under `src/exercises/**` and `src/lo/**` at `0b39510`, what each one
is for, and what the plan proposes for it. Nothing here is a change: no code moves until
Ped approves the plan.

## How it was found

Everything below is reproducible from the review packet's `evidence/` folder: the scanner
(`scan.mjs`) and its raw output (`scan-raw.tsv`), every supplementary grep with its exact
command and output (`supplementary-greps.txt`), and the Tailwind and tailwind-merge
experiment (`tw-experiment.mjs`, output in `tw-experiment.out.txt`). Each runs from the
repository root at `0b39510` (the plan commits change only `docs/`).

1. **A scanner** (planning scratch, not committed) over every `.css`, `.ts`, `.tsx` and
   `.json` file in the two folders, reporting:
   - CSS declarations that name a side: `margin-`, `padding-`, `border-`,
     `scroll-margin-` and `scroll-padding-` with `-left` or `-right`; the corner radii;
     `left` and `right`; `text-align`, `float` and `clear` with `left` or `right`; `inset`;
     `translate`; side keywords in positions and origins;
   - Tailwind utilities that name a side (`ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`,
     `border-l`, `border-r`, `rounded-l`, `rounded-r`, `rounded-tl` and the other
     corners, `text-left`, `text-right`, `float-`, `clear-`, `origin-`, `bg-left`,
     `bg-right`, `space-x`, `divide-x`, `translate-x`), with any variants, a leading `-`
     and arbitrary values;
   - inline style keys (`marginLeft`, `paddingRight`, `left`, `textAlign` and the rest);
   - JavaScript that reads or writes physical geometry (`getBoundingClientRect`,
     `.left`, `.right`, `clientX`, `ArrowLeft`, `ArrowRight`).
2. **A second grep without the scanner's filter** for side utilities anywhere in source
   text, to catch class strings split across lines or built in templates.
3. **A grep for four-value shorthands** (`margin`, `padding`, `inset`, `border-radius`,
   `border-width`, `border-color`, `border-style`), because `padding: 0 1rem 0 2rem` sets
   two sides differently without naming either.
4. **Reading every hit in context**, and the Tailwind 4.3.1 and tailwind-merge 3.6.0 the
   repo pins, to check what each utility compiles to (below, "Tool facts").

Comments, prose strings (`"Match each item on the left…"`, `"[*right|wrong]"`), test files
and fixtures were separated from code. **Revision 2 correction:** revision 1's scanner
counted `*.fixture.ts` as shipped code (it matched only a `fixtures/` folder), so
`flashcards.fixture.ts:96` sat among the shipped hits. Fixed (`*.fixture.*` and
`*.test-helpers.*` now count with tests) and re-run: of 143 raw hits, **63** are on code
lines of shipped files, 30 in comments and 50 in tests and fixtures. Reading the 63 in
context leaves the findings below (the rest are prose strings, symmetric insets,
transforms and geometry reads). **No JSON in either folder holds styling**, and **no
`@apply`** appears in either folder (`supplementary-greps.txt`).

5. **Supplementary greps** for what the scanner's patterns do not name: arbitrary shadows
   (`shadow-[…]`), `@apply`, background, object and origin side utilities, camelCase style
   keys anywhere, `style={variable}`, `.style.*` writes and `setProperty`, side keywords
   in CSS values. Each command and its output is in `supplementary-greps.txt`. The one new
   finding is S1 below (ChoicePillGroup's hairline shadow).

## Tool facts the classification depends on

Checked against the pinned packages, not from memory. The command is
`node <packet>/evidence/tw-experiment.mjs` from the repository root; it prints the
versions, every compiled rule in emitted order, and the tailwind-merge results
(`tw-experiment.out.txt`):

| Fact                                                                                                                                                                                                                                                 | How checked                                     | Why it matters                                                                                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `border-s`, `rounded-s`, `text-start` compile to `*-inline-start` / `*-inline-end`                                                                                                               | `compile()` from `node_modules/tailwindcss`     | the logical replacements exist and mean what they say                                              |
| `space-x-*` and `divide-x` compile to `margin-inline-*` and `border-inline-*` in v4                                                                                                                                                                  | the same                                        | `ChoicePillGroup`'s `divide-x` is already logical: not a finding                                   |
| `float-start` compiles to `float: inline-start`                                                                                                                                                                                                      | the same                                        | available if a float ever appears                                                                  |
| `translate-x-*` compiles to `translate:` with a physical x                                                                                                                                                                                           | the same                                        | transforms stay out of the rule (plan, "What the rule does not cover")                             |
| `bg-left`, `bg-right`, `bg-left-top`/`bg-top-left`, `object-left`, `object-right`, `object-left-top`/`object-top-left` all exist and write the keyword `left` or `right`; `origin-left` writes `transform-origin: 0` and `origin-top-right` `100% 0` | the same                                        | these are side utilities by name, so guard j flags them (plan, "What fails")                       |
| `shadow-[-1px_-1px_0_var(--border)]` compiles to a `box-shadow` with a physical x offset                                                                                                                                                             | the same                                        | S1 below: shadows stay out of the rule                                                             |
| In the compiled stylesheet, physical `pl-*`/`pr-*` come **after** logical `ps-*`/`pe-*`                                                                                                                                                              | `compile()` with the theme, order of the output | on one element carrying both, the physical one wins                                                |
| tailwind-merge 3.6.0 keeps `pl-2.5` and `ps-3` together (`"pr-2 pl-2.5 pe-2.5 ps-3"` stays as written) but drops `pl-2.5` for a later `pl-3`                                                                                                         | `twMerge()` from `node_modules/tailwind-merge`  | converting an override of a physical shadcn base class to logical would silently lose the override |

The last two together are the trap behind finding T7–T8: shadcn's `SelectTrigger` writes
`pr-2 pl-2.5`; the select engine overrides with `pr-2.5 pl-3`. Rewriting the override as
`pe-2.5 ps-3` keeps both pairs, and the base's physical `pl-2.5` wins, so LTR padding
would shrink by 2px. The base sits in `src/components/ui/`, which is generated and outside
the guarded folders.

## Classification

Four classes, as Codex's brief asks:

- **Content**: course-language content that should follow its direction. Converted to
  logical in PR 4.
- **Chrome**: English interface that must stay where it is (spec §2: "the interface stays
  English; pages are mixed-direction, never mirrored"). Stays physical, allowlisted.
- **Physical by intent**: geometry where a side is not a reading direction (centring,
  symmetric insets, animation). Stays, allowlisted where the guard would see it.
- **Decision**: needs a decision, either Ped's now or a later engine PR's as the spec
  already assigns it. Stays physical in PR 4, allowlisted with the PR that decides it.

### CSS

| ID  | File:line                              | Selector                                   | Declaration                                    | Purpose                                                                                                                 | Class                           | PR 4 proposal                                           |
| --- | -------------------------------------- | ------------------------------------------ | ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------- |
| C1  | `flashcards/flashcards.css:82`         | `.flashcards-dot:where([data-result]) svg` | `left: 50%` with `translate: -50% -50%` (l.85) | centres the result icon in its progress circle                                                                          | physical by intent (centring)   | allowlist `centring`                                    |
| C2  | `flashcards/flashcards.css:246`        | `.flashcards-lang`                         | `left: 1.25rem`                                | the face's language name ("English", "Español"), interface text, top-left                                               | chrome                          | allowlist `chrome`; PR 11 confirms when faces get `dir` |
| C3  | `lib/flip-cue.css:11`                  | `.flip-cue`                                | `right: 0`                                     | "Tap to flip" corner, bottom-right                                                                                      | chrome                          | allowlist `chrome`                                      |
| C4  | `lib/flip-cue.css:20`                  | `.flip-cue`                                | `border-bottom-right-radius`                   | the same corner's rounding; paired with a physical `linear-gradient(to bottom right…)` and, in C7, a physical clip-path | chrome                          | allowlist `chrome`                                      |
| C5  | `lib/flip-cue.css:99`                  | `.flip-cue-sparks`                         | `right: calc(…)`                               | the corner's spark burst                                                                                                | chrome                          | allowlist `chrome`                                      |
| C6  | `lib/flip-cue.css:351`                 | `.flip-cue-shard`                          | `right: 0`                                     | the corner's exit animation shard                                                                                       | chrome                          | allowlist `chrome`                                      |
| C7  | `lib/flip-cue.css:355`                 | `.flip-cue-shard`                          | `border-bottom-right-radius`                   | the shard's rounding (with `clip-path: polygon(100% 0, …)`)                                                             | chrome                          | allowlist `chrome`                                      |
| C8  | `memory-match/memory-match.css:196`    | `.memory-card-audio`                       | `right: 0.4rem`                                | speaker badge on a face-up card                                                                                         | decision (spec §6.1 assigns it) | allowlist `deferred`, PR 13                             |
| C9  | `phrase-reorder/phrase-reorder.css:55` | phrase button rule                         | `text-align: left`                             | aligns the learner's phrase text                                                                                        | content                         | `text-align: start`                                     |

Paths are under `src/exercises/`. **Not findings** (the guard's rule passes them; listed
so the reviewer can see they were checked): `inset: 0` at `flashcards.css:194, 215`,
`flip-cue.css:344` and `memory-match.css:92`; `inset: 0.875rem 1.5rem 0` and
`inset: 0.4375rem 0.75rem` at `flashcards.css:157, 161` (three- and two-value forms set
left and right equal); eleven `translate()` and `rotateY()` transforms in `flip-cue.css`,
`flashcards.css` and `memory-match.css` (animation and 3D flips); every `border-radius`
in scope is a single value. **No four-value shorthand with unequal sides exists today.**

**Already logical** (no change; the spec's §6.1 line "`pl-5` and `border-l-4` to logical"
is already done): `TextBlock.tsx` (`border-s-4`, `ps-5`), `rich-text.css`'s hover card
(`inset-inline-start`, `inset-block-start`, `inline-size`), `conjugation.css:34`
(`text-align: end`), `HoverTerm.tsx`'s nudge (`style.insetInlineStart`).

### Tailwind utilities in TSX

| ID  | File:line                                   | Utility          | Element                                                              | Class                          | PR 4 proposal                              |
| --- | ------------------------------------------- | ---------------- | -------------------------------------------------------------------- | ------------------------------ | ------------------------------------------ |
| T1  | `inline-gap/InlineTypedGapExercise.tsx:165` | `mr-4`           | gap after a row's speaker (master audio), before the sentence        | content                        | `me-4`                                     |
| T2  | `inline-gap/InlineTypedGapExercise.tsx:177` | `mr-4`           | the same, per-row audio                                              | content                        | `me-4`                                     |
| T3  | `line-match/LineMatchExercise.tsx:373`      | `text-left`      | the prompt's text in its card                                        | content                        | `text-start`                               |
| T4  | `line-match/LineMatchExercise.tsx:465`      | `ml-auto`        | pushes the connector dot to the card's far side                      | content                        | `ms-auto`                                  |
| T5  | `line-match/LineMatchExercise.tsx:497`      | `text-left`      | the answer button's text                                             | content                        | `text-start`                               |
| T6  | `select/SelectExercise.tsx:108`             | `text-left`      | the sizer that widens the trigger to its longest option              | content                        | `text-start`                               |
| T7  | `select/SelectExercise.tsx:182`             | `pr-2.5`, `pl-3` | overrides shadcn `SelectTrigger`'s `pr-2 pl-2.5`                     | decision (generated primitive) | allowlist `primitive-override`, two tokens |
| T8  | `select/SelectExercise.tsx:210`             | `pl-3`           | overrides shadcn `SelectItem`'s `pl-1.5` (its `pr-8` holds the tick) | decision (generated primitive) | allowlist `primitive-override`             |

Paths are under `src/exercises/`. Every class string at T1–T6 is a plain literal or a
template literal with static utilities and an interpolated colour state; none goes through
`cn()` or tailwind-merge against a physical base, so the conversion is safe from the
merge trap. **Not findings:** `px-*`, `mx-*` (both sides equal), `divide-x` (logical in v4),
`-translate-y-px`, grid `col-start-*` (grid lines follow direction), and every `left` or
`right` in prose or comments.

### Inline styles

None in scope names a side. The scanner's hits are the flashcards option called
`direction` (a schema field, not CSS), and `reorder-animation.ts:61`'s FLIP transform
(below, G3).

### Shadows (found by the supplementary greps, revision 2)

| ID  | File:line                         | What                                                                                        | Class                                   | Proposal                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --- | --------------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S1  | `lib/ChoicePillGroup.tsx:101–102` | `PILL_ROW`'s `shadow-[-1px_-1px_0_var(--border)]`: a hairline to each pill's left and above | physical by intent (separator geometry) | no change; outside guard j's rule, which does not read shadows. The group's `overflow-hidden` clips the line at its own edge, so the lines between pills show. Under `dir="rtl"` the same left-hand line falls between each pill and the next one to its left, and the leftmost pill's line is clipped. That is reasoned, not measured: the connected row is inline-choice's, which is LTR-only in release 1 (spec §3). Whoever brings inline-choice to RTL checks it in a browser |

The other eight `box-shadow` declarations in scope are symmetric (zero x offset).

### JavaScript geometry and keys (outside a styling guard; recorded and routed)

| ID  | File:line                                    | What                                                                                                   | Effect in RTL                                                                                            | Where it is handled                       |
| --- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| G1  | `src/lo/rich-text/hover/HoverTerm.tsx:62–70` | measures overflow past the **right** viewport edge, then writes a **logical** `insetInlineStart` shift | in an RTL context the card opens leftward and can overflow the **left** edge, which this never measures  | PR 9 (hover cards); a finding, not PR 4's |
| G2  | `line-match/LineMatchExercise.tsx:183–190`   | connector end points from `getBoundingClientRect`, relative to the stage                               | none: the SVG is drawn in physical space from real positions (spec §6.3)                                 | PR 10 verifies the connector ends         |
| G3  | `lib/reorder-animation.ts:24–61`             | FLIP animation from physical position deltas                                                           | none: a delta is a delta                                                                                 | nothing to do                             |
| G4  | `inline-gap/useHangUnder.ts:20–25`           | hangs placed by physical `left`/`right` of a line                                                      | wrong for RTL (review risk R1)                                                                           | release 2 (spec §3, §12)                  |
| G5  | `lib/ChoicePillGroup.tsx:146–150`            | `ArrowRight` means next, `ArrowLeft` previous                                                          | in an RTL radio group users expect the reverse                                                           | PR 13 (radio-quiz), under §6.6            |
| X1  | `lib/instructions.ts:48`                     | line-match's English instruction says "on the left" and "on the right"                                 | under D3 an Arabic prompt column sits on the right, so the sentence is wrong                             | PR 10 (line-match)                        |
| L1  | `lib/ExerciseFooter.tsx:60`                  | `justify-end` is already logical                                                                       | the footer would flip if a `dir` ever reached it; today it cannot (direction is scoped to content, §6.6) | invariant for PRs 6–13; PR 7's checks     |

### Outside the guarded folders, rendered inside content

`src/components/ui/select.tsx` (generated shadcn, exempt from guards by precedent, guard f
header) writes `pl-2.5 pr-2` on the trigger, `pl-1.5 pr-8` and `right-2` on items, and
`text-left` on the value. The select engine (LTR-only in release 1, spec §3) and
line-match's mobile layout (release 1, PR 10, review risk R2) render it. PR 4 does not
touch it (plan decision P4-6).

## Totals

| Class                                | Count | Sites                             |
| ------------------------------------ | ----- | --------------------------------- |
| Content, converted in PR 4           | 7     | C9, T1–T6                         |
| Chrome, allowlisted                  | 6     | C2–C7                             |
| Physical by intent, allowlisted      | 1     | C1                                |
| Physical by intent, outside the rule | 1     | S1                                |
| Decision, allowlisted                | 4     | C8 (PR 13), T7 ×2 and T8 (select) |
| Routed to later PRs, not CSS         | 6     | G1, G2, G4, G5, X1, L1            |
| Nothing to do                        | 1     | G3                                |

Eleven allowlist entries (C1–C8 are eight; T7's two tokens and T8 are three).

## Build facts at `0b39510`

From `bun run build` on the clean baseline (also built with `BASE_URL=/course/`; both
copies kept for the PR's `dist-diff`):

- `main-*.css` 18.73 kB gzip (budget < 19 kB, headroom 0.27 kB); `main-*.js` 140.35 kB
  gzip (budget < 141 kB, headroom 0.65 kB). `docs/TOOLING.md` still records 140.11 kB from
  2026-12-11; the 0.24 kB since is PR 3's, unrecorded there.
- The main stylesheet carries `.text-left`, `.ml-auto`, `.mr-4`, `.pl-3` and `.pr-2.5`, and
  none of `.text-start`, `.ms-auto`, `.me-4`. **Revision 2 correction:** revision 1 said
  `.ml-auto` stays because shadcn uses it. It does not stay: `dropdown-menu.tsx` and
  `sidebar.tsx` are `@source not` in `src/index.css`, so line-match's T4 is the only
  scanned user of `ml-auto`, as inline-gap's T1–T2 are of `mr-4` (`utility-users.txt`,
  `git grep` over every scanned path). `.text-left` stays (alert, table and select are
  scanned); `.pl-3` and `.pr-2.5` stay (T7–T8).
- **Tailwind reads every scanned file's literals, tests included.** `src/index.css`
  excludes `docs/`, the debug folders and eleven unused shadcn wrappers, and nothing else.
  So a utility spelled in a test or a guard ships in `main-*.css`. Measured with the
  pinned `@tailwindcss/oxide` scanner (`tw-scan-guards.mjs`, output
  `tw-scan-guards.out.txt`): `src/guards/` alone yields 33 candidates that compile to
  rules. Four of them ship in the baseline `main-*.css` only because a guard file spells
  them (`git grep` in `guard-only-utilities.txt`): `.bg-[#ff0000]`, `.p-[24px]` and
  `.max-[640px]:block` from `token-integrity.test.ts`, and `.top-1/2!` from a comment in
  `layer-discipline.ts` (its real user, `tooltip.tsx`, is `@source not`). Guard j's test matrix
  would add dozens more physical utilities to production CSS (plan, R1 and decision
  P4-12).
- `dist-compare.ts` keeps a content digest on every hashed reference to a non-script
  asset, and compares scripts as bytes. So a changed `main-*.css` changes every page that
  links it, and a renamed lazy chunk changes every script that names it, `main-*.js`
  included, with no authored change in either (plan, "Build comparison").
- No prerendered page contains any T1–T6 element: the engines are lazy chunks
  (`LineMatchExercise-*.js`, `InlineTypedGapExercise-*.js`, `SelectExercise-*.js`) and
  phrase-reorder's stylesheet is its own chunk (`PhraseReorderExercise-*.css`).
