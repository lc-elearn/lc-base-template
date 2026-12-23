# TODO — the live worklist

**This file is the single source of truth for "what is next".** Start here in a new
session, on either machine.

| File                                  | Role                                                       |
| ------------------------------------- | ---------------------------------------------------------- |
| **this file**                         | what is still open, ordered, with a verify line each       |
| `LC_BASE_TEMPLATE_BUILD_HANDOVER.md`  | the numbered buildlist + tick history (steps 1–34)         |
| `2026-08-06-post-phase-d-handover.md` | state snapshot at end of Phase D, plus the §5 decision log |
| [`../ROADMAP.md`](../ROADMAP.md)      | larger work beyond this queue, each with its trigger       |

**Last updated:** 2026-12-23 · **HEAD:** see `git log` · **Suite:** 293 files · 4,211 tests green and 1 skipped
(Vitest) · 282 Playwright tests (94 × 3 browsers, `bun run test:e2e`; the 9 for the `home` mode not built skip) plus 294 on a `DEBUG=1` build (98 × 3, `e2e/debug/`) · CI green · `main` protected since 2026-10-21 (job E1).

Non-negotiable constraints for every job below live in
[`AGENTS.md` → "Hard constraints"](../../AGENTS.md) (they grew out of
`2026-08-06-post-phase-d-handover.md` §3). Read them before touching the build. In short:
nothing reachable from `vite.config.ts` may use `@/…` imports; never import
`load-lo-glob.ts` from a Node script; every URL goes through
`%BASE_URL%`/`resolveAsset()`/`resolveHomeHref()` and is verified with the default `./`
build served from a folder (`SERVE_PATH=/any/folder/ bun run test:e2e`) and under
`BASE_URL=/course/`; prerendered markup must equal the first client render.

**Verify gate — run before every commit:**

```bash
bun run format && bun run lint && bun run lint:css && bun run test:coverage && bun run build && bun run test:e2e
```

`bun run guards` (`vitest run src/guards`) is the fast subset — **872** tests, about 1.6s of test time — for
when you only want to know whether you broke a repo-wide invariant. It is a subset of
`bun run test`, never a replacement for the gate above. It stayed at 211 when §B landed
**on purpose**: the docs-freshness test lives in `src/docs/`, not `src/guards/`, because
that glob means "the spec guards' sweeps" (b–j; guard a runs in its colocated schema
tests) and a stale-tree check is not one of them.

**211 → 214 on 2026-09-11**, and the rise is the rule working rather than being bent.
All three tests are guard **d**'s own (`6310dad`, `6f4dd36`): the collector only ever
picked up a path whose value sat directly under an asset key as a STRING, so an image
authored as `image: { src, alt }` — the shape required once alt text is mandatory — was
walked straight past and the guard reported green having checked nothing. That is the
staleness `asset-existence.ts`'s own header warns about, so `src` joined `ASSET_KEYS`.
The outcomes block's OWN tests are not in this number: they live beside the code, which
is exactly what the paragraph above is about. **216 on 2026-11-11:** E57 added two of
guard **b**'s own (`7e85d63`): a set's exercises count as referenced, and a malformed set
is read without throwing. **254 on 2026-11-12:** E60 added guard **i** (text integrity)
and its 38 tests. **487 → 872 on 2026-12-13:** RTL PR 4 (E67) added guard **j** (logical
properties), its TypeScript reader and its allowlist checks. The growth from 254 to 487
between those dates was not logged here.

`bun run test` (Vitest), **not** `bun test` — Bun's own runner throws on the
`import.meta.glob` in `load-lo-glob.ts` and reports a false failure.

**Next (2026-11-02):** for the current commit see `git log main`. Section D is closed.
Done 2026-10-14 to 2026-10-16: **E9** (`ec86eb7`), **E10** (`fb73545`), **E11**
(`187dadc`), **E12a** (`cbda661`), **E12b**, **E15** (`fe43305`), **E4**
(`COURSE_GUIDE.md`), **E14** (README opener), **E5** (`DEPLOY.md`), **E13** (a and b,
with the follow-ups), **E17** (the example lesson hides itself) and the screen-reader
verdicts, **E7** (the Claude skills, 2026-10-16), **E18** (the palette preview, `fe57694`),
**E19** (the brand board, `2e2d828`) and **E20** (the image comparison slider,
`9498ab1`), **E21** (the flip cue retires, `1eccb86`) and **E22** (the flashcards done
card, `5f670b8`), both fast-forwarded 2026-10-16, and **E12c** (the `DEBUG=1` browser
suite, `aa10305`). The **graphify review** (2026-10-15, output not committed) fixed six stale
spec headers, five missing plan links and two `STRUCTURE.md` gaps; the import map
breaks no rule (nothing `vite.config.ts` reaches uses `@/…`; the two unmentioned
cross-folder imports, engine fixtures → `src/showcase/fixture-types.ts` and
`src/build/source-negation.ts` → `src/guards/asset-path.ts`, are harmless).

**Decided 2026-10-16: finish all template work before the organisation move.** What is
left, in order:

1. **Firefox on the work iMac — DONE 2026-10-20** at `e136469`: `bun run test:e2e`
   ran all 108 (36 in Firefox) and, after a `DEBUG=1` build, the debug suite ran all
   27 (9 in Firefox). Firefox is checked locally again; the MacBook Pro runs it too
   since 2026-11-03 ("Browser verification" below).
2. **E12d — DONE 2026-10-20** (`7295a12`): memory-match resized during "Show
   answers", sequence audio scrubbed while playing, and E19's brand board. It found
   **E23** (below), a Firefox scrubber bug, now next.
3. **E23 — DONE 2026-10-20** (`3e18c52`, on the MacBook Pro): the Firefox
   sequence-scrubber freeze, the Chromium two-drag race and a third bug the new test
   found (below). Firefox was not run locally (it will not start there); CI's Ubuntu
   Firefox leg is its check, or recheck on the work iMac.
4. **E24 — DONE 2026-10-20** (`216fa11`, on the MacBook Pro): one build works in any
   folder. Investigated first (below), then built: `./` is the default base, `BASE_URL`
   still fixes an address.
5. **E25 — DONE 2026-10-21** (PR 26, on the MacBook Pro): the second external review's
   three audio bugs and its stale CI check names (below).
6. **E1 — DONE 2026-10-21**: `main` is protected, the review's last point (below).
7. **E26 — DONE 2026-10-21**: a fourth debug page, Code style, renders `docs/STYLE.md`
   with real code examples (below).
8. **E27 — DONE 2026-10-21**: one file-naming rule in `src/`, enforced; the eleven
   camelCase modules renamed to kebab-case (below).
9. **E28 — DONE 2026-10-21**: the third external review's three defects, each kept as
   a regression test (below).
10. **E29 — DONE 2026-10-21**: a docs drift sweep; about 45 statements in the living
    docs brought back in line with the code (below).
11. **E30 — DONE 2026-10-21**: a roadmap beyond the queue, right-to-left first (below).
    **RTL spec (2026-12-08): architecture approved in principle 2026-12-09**:
    [`docs/specs/2026-12-08-rtl-design.md`](../specs/2026-12-08-rtl-design.md), with the
    §14 addendum, and the PR 1 plan
    [`2026-12-08-rtl-pr1-plan.md`](2026-12-08-rtl-pr1-plan.md). **PR 1 (language resolver
    and generated map) DONE 2026-12-10**: squash-merged as
    [PR 204](https://github.com/lc-elearn/lc-base-template/pull/204) (`16d1356`, which also carries the spec commits); all five CI checks green on
    its last head `bbcdaf7`. **PR 2 (language segments, rich-text spans, direction context,
    title audit) built 2026-12-11** on branch `claude/rtl-segments-d10926`; validated and
    source-reviewed 2026-12-11 (E67), and **merged 2026-12-11** as [PR 209](https://github.com/lc-elearn/lc-base-template/pull/209) (rebase-merged, `a105840`).
    **PR 3 (guard i: effective language, Arabic and Persian letter rules, bidi controls,
    reviewed teaching examples) merged 2026-12-12** as
    [PR 211](https://github.com/lc-elearn/lc-base-template/pull/211) (rebase-merged;
    `main` `8860339`; all five CI checks green). **PR 4 (logical properties and guard j)
    merged 2026-12-13** as [PR 213](https://github.com/lc-elearn/lc-base-template/pull/213) (rebase-merged; `main` `8113740`, tree
    `153fa1e`; CI and Pages green), from plan revision 2 (approved by Ped 2026-12-13
    after Codex's review)
    [`2026-12-12-rtl-pr4-plan.md`](2026-12-12-rtl-pr4-plan.md), with its inventory
    [`2026-12-12-rtl-pr4-inventory.md`](2026-12-12-rtl-pr4-inventory.md). **PR 5 (the
    `RTL_SUPPORTED` load-time gate) merged 2026-12-14** as [PR 217](https://github.com/lc-elearn/lc-base-template/pull/217) (rebase-merged;
    `main` `00b62c4`, tree `d5f43c9`, the approved tree; CI and Pages green; Codex's
    post-merge review passed), from plan revision 2
    [`2026-12-13-rtl-pr5-plan.md`](2026-12-13-rtl-pr5-plan.md). **PR 6 is in
    progress** on `claude/rtl-pr6-profiles`, not merged (E67). It, every later PR, publishing, M2 and M3 each need Ped's go-ahead.
    Tracked as **E67** (section E).
12. **E31 — DONE 2026-10-22**: the CULP syllabi as a read-only reference, and a
    `culp-syllabus` skill that checks a teacher's material against them (below).
13. **E32 — DONE 2026-10-22**: no generator; the CULP notes are supplied by hand and
    checked by a test (below).
14. **E33 — DONE 2026-10-23**: a drift check before the move; course repos get two
    rulesets, so the maintainer can merge their own template syncs (below).
15. **E34 — DONE 2026-10-23**: the fourth external review; blanks no learner could answer
    now fail the build, and Pause and stops hold in the playlist (below).
16. **E35 — DONE 2026-10-23**: blanks judged as the learner sees them, with one entity
    decoder; the play button cancels a play still loading (below).
17. **E36 — DONE 2026-10-23**: every debug page's nav lists all four debug pages and
    marks the current one (below).
18. **E37 — DONE 2026-10-23**: a fifth debug page, CULP syllabi, renders the syllabi
    folder's README, now with the hierarchy and the skill explained (below).
19. **E38 — DONE 2026-10-23**: CI's system-package install can no longer stall a
    required check until the job times out (below).
20. **E39 — DONE 2026-10-23**: the retiring flip cue picks from ten exits, all
    equally likely, instead of four (below).
21. **E40 — DONE 2026-10-23**: a sixth debug page, Claude skills, shows a card per
    skill in `.claude/skills/` with its recipe and the shared steps (below).
22. **E41 — DONE 2026-11-02**: lesson content is defined by path and purpose, not whole
    folders; the template's own files inside `lo-config/`, `public/images/` and
    `public/audio/` now need review (below). Merged (PR 47, `3aa1f6a`).
23. **E42 — DONE 2026-11-02**: every exercise type refuses, at load, answers and options
    no learner could use; repeated words are graded by what they show (below). Merged
    (PR 48, `e90611f`).
24. **E43 — DONE 2026-11-02**: course repositories take template updates as merge
    commits and do not require linear history; the template keeps its own rules
    (below). Merged (PR 49, `7059358`).
25. **E44 — DONE 2026-11-02**: the organisation plan closes the approval-after-changes
    gap, names the open approval decision, carries a full rules pilot, and publishing
    checks the exact release commit (below). Merged (PR 50, `69bc0ea`).
26. **E45 — DONE 2026-11-02**: each course's own settings (title, language, home-page
    text, logo and icon names) live in `course.json`, which its author edits without
    review; the rules stay core in `src/config/course.config.ts` (below). Merged (PR 51,
    `2a52ae2`). A docs drift check after it (E46) aligned CONTRIBUTING, COURSE_GUIDE,
    ORGANIZATION, BRANCH_PROTECTION, TOOLING and two skills with E44 and E45.
27. **E46 — DONE 2026-11-02**: a docs drift check aligned the live docs with E44 and E45.
    Merged (PR 52, `536eeda`).
28. **E47, E48 — DONE 2026-11-02**: the maintainer owns `lc-elearn` personally, with
    `pedbad-uol` as a recovery-only backup Owner invited first (ORGANIZATION step 1).
    Merged (PR 53, `7e4359c`; PR 54, `46a0765`).
29. **E49 — DONE 2026-11-02**: step 7, one team per course, all courses on one day; a
    course with no named author is the Language Centre's. Merged (PR 55, `c5e6436`).
30. **E50 — DONE 2026-11-02**: the update branch in the course repo, the R1–R12 pilot
    gate, recovery if `pedbad` cannot be used (below). Merged (PR 56, `0f0ada2`). A second
    drift check (E51) recorded the maintainer's review decision and aligned the rest; a
    review then corrected the Free-plan wording to GitHub's own statement (rulesets and code
    owners are documented for public repositories on GitHub Free for organizations), and
    R12 now tests the selected policy, with no bypass.
31. **Next — the organisation move**: E2 (`docs/ORGANIZATION.md` steps 1–9), with E1's
    rules carried into each course repo as step 6's ruleset A (E33), and E16 after.
    The maintainer's decisions are made (2026-11-02, ORGANIZATION "Decisions already
    made"); the rules pilot runs on the first course, once it exists. **Steps 1–5 DONE
    2026-11-04** (work iMac): `lc-elearn` exists with two Owners (`pedbad`, `pedbad-uol`),
    the template is `lc-elearn/lc-base-template` (moved from `d8008f8`), its protection
    read back unchanged; both Macs' clones point at the new address (step 3; the MacBook
    Pro switched 2026-11-04 evening). **Steps 6–7 DONE 2026-11-05**: `lc-spanish-essentials`, `lc-french-academic-reading` and
    `lc-german-basic` from `c2e6cbe`, their rules read back identical, one team each with Write
    on its own repo, the authors invited. The authors accepted and `pedbad` left the three teams (2026-11-06). **Still to do:** rules-pilot cases R1–R12
    on one course with a named author before authors merge independently (R13 is Spanish's first update pull request, prepared 2026-11-06 with French's and German's; R16 before deploying). **Course repos' starting commit:** whatever template
    `main` is on that day, once that commit's own push CI is green.
    **Decided 2026-11-04:** the template's two existing forks are ignored, neither is a
    course repo (`pedbad-uol/lc-base-template` is 0 commits ahead and 218 behind, so
    deleting it loses nothing). The authors' GitHub usernames are collected, kept outside
    this repo; each still confirms their Cambridge email is verified.

**Latest, 2026-12-23: a docs drift sweep; the queue's finished work is merged.** The living docs' file paths, commands, links, engine lists and status lines were checked against the code and GitHub, not every sentence; dated specs, plans and handovers were left as the record they are. No pull request or issue is open on the template. Merged since the entry below: E68 ([PR 225](https://github.com/lc-elearn/lc-base-template/pull/225)), the CSS budget ([PR 226](https://github.com/lc-elearn/lc-base-template/pull/226)), issue 223 ([PR 227](https://github.com/lc-elearn/lc-base-template/pull/227)), long popups ([PR 228](https://github.com/lc-elearn/lc-base-template/pull/228)), E69 ([PR 229](https://github.com/lc-elearn/lc-base-template/pull/229)) and keyboard focus ([PR 230](https://github.com/lc-elearn/lc-base-template/pull/230)). RTL PR 6 is in progress on its own branch (E67). **Next:** the course template updates, French first.

**Earlier, 2026-12-21: CSS budget raised 19 → 25 kB (maintainer).** E68 left `main-*.css` at 18.98 kB, 0.02 kB under the old cap. Docs only: the budget lives in `docs/TOOLING.md`, "Bundle budget", and nothing tests it yet (E67 follow-up).

**Earlier, 2026-12-21: lesson presentation fixes built (E68), since merged as [PR 225](https://github.com/lc-elearn/lc-base-template/pull/225).** Six changes from the maintainer's review of French Academic Reading PR 9 (_Reading Baudelaire_), built from `docs/specs/2026-12-21-lesson-presentation-design.md` with no separate plan: an emphasis colour for `<em>` and `<strong>` in lesson text; a one-line hover card with an arrow; captions for an intro image and a text block; the ☰ panel's full section names; an information icon before popup links; a long menu folded up to 1024px. A review found and fixed doubled panel names, emphasis leaking into controls and the card title, dark emphasis contrast on a table header, captions missing from the rich-text sweep and guard i, and a hover-card arrow covering its term. **Gate:** 4048 unit tests (279 files, 1 skipped), 228 browser tests (9 skipped), 183 debug browser tests. **Bundle (gzip):** `main-*.js` 140.89 kB, `main-*.css` 18.98 kB, shared chunk 44.30 kB; the CSS had 0.02 kB of headroom under the then 19 kB budget, since raised to 25 kB (above). **P6** (six sections at 768px) is covered by unit tests only: the example lesson has five sections. **Open:** the hover card's nudge at the viewport edge is not right-to-left aware (pre-existing, not part of E68). **Next:** a template update for French, so Richard can use captions in PR 9.

**Earlier, 2026-12-17: a 30-second limit for every unit test.** `stc25` reported that `src/lo/rtl-gate.wiring.test.ts`, and once a markup sweep, went over Vitest's default 5 seconds in a full run on WSL2, while passing alone and with `--testTimeout=30000`. `vite.config.ts` now sets `testTimeout` to 30 seconds. Issue 216's fix (PR 221) and the accessibility fixes (PR 220) are merged.

**Earlier, 2026-12-17: issue 216 fixed on `fix/course-language-test`.** One test in `src/guards/text-fields.render.test.tsx` hard-coded Spanish as the course language, so it failed in the German course and blocked its template update. It now uses the course's own language. The whole Vitest suite passes with `languageCode` set to `de` and to `ru`. Next: merge it, then the German course merges the template again and opens its update pull request.

**Earlier, 2026-12-14 (MacBook Pro, home): German PR 46 merged, six new exercises.** Team status read from GitHub: German PR 46 (`stc25`, "Exercise variety", 16 files, text only) adds a word-order and a typed-transform to unit 5, a word-spot to unit 7, a phrase-reorder to unit 8, the course's first radio-quiz to unit 9 and a typed-transform to unit 12, plus 7 footnote and gloss fixes from an audit of units 5 to 12. The maintainer's two wording points from 11 Dec (the unit 5 _kein_ footnote; _solltet_, not _sollt_, as the unit 9 _ihr_ option) were fixed in `1e6de20`. On 14 Dec the branch was updated with German main (PR 45, no overlap), the maintainer approved, the five required checks passed, and it merged (`0ace07b`). The German was read by two language models, not a native speaker. German now has no open pull requests or issues and is 38 template commits behind, mostly the RTL work. **Next:** German's template update after RTL PR 5 lands.

**Earlier, 2026-12-11 (work iMac): Again, Got it and the transcript toggle get their icons (template issue 184, item 4).** The last open item of issue 184 (`stc25`). `src/components/shell/control-glyphs.ts` now names **Again** (frown, the outline button's text colour) and **Got it** (smile, `text-success`, the Check look), the faces `RateButtons.tsx` shows, and **Show transcript** (eye) and **Hide transcript** (crossed-out eye), both `text-warning` for the amber toggle in `MediaPanel.tsx`. "Hide transcript" is looked up before the "Hide {language}" fallback, so it takes the amber rather than the vocabulary's primary. The flashcards' default instructions already bold Again and Got it, so their box shows the faces with no content change. Test first (`control-glyphs.test.tsx`). Also on 11 Dec: German PR 44 (10 Dec template update) approved and merged (`d2cf33b`); German is 3 template commits behind (PR 205 and two docs commits). **Next:** the maintainer reviews the pull request; merging it closes issue 184; courses get it with their next template update.

**Earlier, 2026-12-09 (work iMac): the select box merged (PR 203); a source's extract note no longer reads as a heading (PR 205, waiting on CI).** **Template PR 203** (the select box, entry below) rebase-merged at 14:23 UTC (`c08eebc`, `e321d17`). CI first failed an axe check in WebKit, dark mode, select dropdown open: the new muted placeholder on the hovered or open box measured 4.38:1; the placeholder now takes the full text colour there, as the chevron already did on hover (`e321d17`, plus a unit test written after the fix). **Template PR 205** (branch `fix/sources-note-not-heading`, auto-merge on, rebase): WAVE gave 9 alerts on a course page with a sources block. Four were "Possible heading": each citation's extract note ("This extract from p165, first 3 paragraphs.") was a short `<p>` set wholly in italic, which WAVE reads as a heading at a course's larger text size. `SourcesBlock.tsx` now renders the note as a `<small>` (`block`, same look) in its citation's list item; test first in `sources-block.test.tsx` (+1 test). The other five were "HTML5 video or audio": WAVE raises one for every `<audio>`/`<video>` as a reminder to check captions or transcripts; left as they are, since the transcripts answer it. At 15:00 UTC PR 205 was rebased on `main` after 203 merged; four of its five checks passed and "Browser tests (/course/, DEBUG=1)" was on its third attempt. **CI flake:** the browser jobs' "Install browser system libraries" step timed out six times today (PRs 202, 203, 205) before any test ran, each needing `gh run rerun <run> --failed`; worth making it sturdier (longer timeout or wider package cache in `.github/workflows/`). **Next:** check PR 205 merged (re-run the failed job if not); then sync `main` and remove the worktrees `../lc-base-template-select`, `../lc-base-template-sources` and `../lc-base-template-docs` and their branches. Re-run WAVE on a course page after the next template update, which carries PRs 200, 203 and 205. Small open point from PR 203: at 320px the full stop after a select box can wrap alone onto the next line.

**Earlier, 2026-12-09 (work iMac): the select box fits its longest option and says "Select answer".** Seen in the Russian set-expression lessons (Russian PRs 57 and 58, `select` `inline-passage`): the empty closed box was a fixed width with no placeholder, "как король с королевой" barely fitted once chosen, and the open list cut it off. Empty showed nothing because the engine passed `''` for no answer and its value renderer returned `null`, so base-ui's placeholder never appeared. `SelectExercise.tsx` now passes `null`, renders the placeholder itself (new UI string `selectPlaceholder`, "Select answer", muted, `data-select-placeholder`), and stacks invisible `aria-hidden` copies of every option and the placeholder in the value's grid cell, so the box is as wide as its longest option before and after a choice. More room between text and chevron; the open list is `w-max`, never narrower than the box nor wider than the screen. At 320px the box caps at its line and its text wraps inside it. Tests first: unit tests beside the engine and in `ui-strings.test.ts`, a new showcase fixture `select-long`, `e2e/debug/select-dropdown.spec.ts` (placeholder, nothing clipped closed or open, box width unchanged by a choice, no page scroll, at 1280 and 320px) and a placeholder check in `e2e/exercise-flows.spec.ts`. Full gate and the `DEBUG=1` suite green. **Next:** the maintainer reviews and merges the pull request; the next template update carries it to the courses with PR 200.

**Earlier, 2026-12-08 (work iMac): tabs keep still when one is selected (template PR 200); Russian and German PRs merged; Russian and French updates moved on.** **Template PR 200** (rebase-merged 11:49 UTC, `3171bca`, closes issue 193 from `Bagnall`, tests first): clicking a tab animated it 2px down onto the panel (shadcn's `transition-all` ran the active tab's `-mb-0.5` and padding change) and its bold label pushed the tabs to its right sideways. `TabSet.tsx` now gives every tab the active-tab geometry with transparent borders, so selection only changes colours (`transition-none`); an idle tab's hover background is clipped to the padding box with an inset `primary` shadow redrawing the rule; each label reserves its bold width with an invisible `::after` copy read from `data-label`. The issue's proposal used a second `aria-hidden` span, which put each label in the page's text twice and failed `e2e/exercise-set.spec.ts`. Two new tests in `e2e/tab-set.spec.ts`, both themes: no tab moves mid-transition or settled, and the rule stays unbroken under a hovered tab. **Russian:** PRs 54, 55, 58 and 59 merged (55 through 58, which built on it; 58 closed issue 56 and added alt text to the 20 dialogue pictures). With that, `sync-template` was prepared again from template `8a956c1` (`a6f57d3`, clean, full gate passed) and pushed; issue 60 opened for `Bagnall`. **German:** PR 40 (7 Dec template update) approved and merged; issue 39 closed. German's ruleset needs a code-owner approval, even for the template update. **French:** PR 6 reviewed (template code only, no course content) and approved; `Bagnall` merges it. **Spanish:** issue 19 nudged (`erb36`, no activity since 27 Nov). **Greek NT:** still no author; no issue opened. **Later the same day:** `Bagnall` merged French PR 6 and opened Russian PR 61 (8 Dec update, closes issue 60; head `a6f57d3`, template code only, same as template `8a956c1`); `erb36` opened Spanish PR 20 (7 Dec update, closes issue 19; head `b70a6cb`, template `8318ca5`, 100 files for 72 commits). Both reviewed against template `main`: their code differs only by PR 200 (not in them) and, in Spanish, the two `// pilot R5`/`R11` comment lines already on Spanish `main` in `src/main.tsx` (optional tidy, noted on the PR). Both approved. **German PR 43** (`stc25`, exercise instructions name the controls and say how to answer, 48 lesson files, no approval needed) merged with a merge commit (`460706a`); German has no open PRs. **Next:** `Bagnall` merges Russian PR 61 and `erb36` Spanish PR 20 (merge commit); the next template update carries PR 200 to the courses; Russian issue 50 may be done and needs checking; template issue 184 may be covered by PRs 187–189 and needs checking before closing.

**Earlier, 2026-12-07 (work iMac): accordion close flash fixed (template PR 198); four courses' template updates pushed, Russian held.** **Template PR 198** (rebase-merged 09:29 UTC, `8318ca5`, test first): an accordion could show its content again for a frame as it closed, mostly on older Windows laptops. Cause: the close tween's `finished` promise resolved and the browser could paint before React committed `setIsOpen(false)`, so the panel snapped back to full height. `LoAccordion.tsx` now holds the end frame (`fill: 'forwards'`), commits the close with `flushSync`, then cancels the tween; `LoAccordion.animation.test.tsx` (happy-dom, fake WAAPI) covers it. **Template sync from `8318ca5`** (merge on `sync-template`, full gate run per course): German (25 behind, `ec2f221`), Greek NT (36, `5992b25`), Spanish (71, `b70a6cb`) and French (160, `c6bfbdc`, built on its 16 Nov branch, no force push) merged cleanly, passed and are pushed. Issues: German 39 (`stc25`) and Spanish 19 (`erb36`) opened with the compare link; French issue 5 got a comment with the fresh link (`Bagnall`). Greek NT has no author with write access (only the maintainer's two accounts; `Bagnall`, `erb36`, `stc25` read only; CODEOWNERS `@pedbad`), so its branch is pushed with no issue. **Russian held** (10 behind): the merge is clean but the gate fails on PR 196's rule, the 20 empty-alt dialogue pictures in lessons 2 to 9; a comment on Russian issue 56 lists them for `Bagnall` and notes PRs 54 and 55 edit the same `lo.json` files. **Next:** authors open the German, Spanish and French update PRs (merge commit, maintainer approves); the maintainer decides who handles Greek NT's update; Russian's `sync-template` is prepared again once the alt text lands.

**Earlier, 2026-12-05 (work iMac): lesson 1 fixed as the example (Russian PR 57); exercise-tab pictures need alt text (template PR 196).** **Russian PR 57** (`c4f2bf3`, branch `lo-01-set-expressions-dialogue`, refs issue 56) is the worked example for lesson 1: both set-expressions exercises are `select` `inline-passage` with all 8 dialogue lines and the gap on its own line; the tab transcripts are removed (they gave the answer away); both pictures get alt text; dialogue 2 gets its own hint; and the section instructions drop the hand-written Check/Reset/Show answers sentence that the template already adds with icons. Full gate passed (249 browser tests) and the page was checked in a browser (the right choice ticks, "1 correct out of 1"). Merged at 13:31 UTC (`32779db`, merge commit); the live site showed the old one-line version until then, because Pages deploys from Russian `main`. **Maintainer's rule (alt text):** a picture in an exercise always has a description; `""` is not an option there. The template allowed it because `media-schema.ts` let a `portrait` be decorative on the grounds that the transcript carries the scene, which an exercise tab's optional transcript does not. **Template PR 196** (rebase-merged at 13:21 UTC, `f30236b`, test first): `SetTabMediaSchema` refuses an empty or blank `alt` on a portrait too, naming `image.alt`; the tabs block keeps its decorative portrait; `CONTRIBUTING.md` and the tab-exercises spec state the rule. German, Spanish, Greek NT and French have no exercise-tab picture without alt; Russian has 20 in lessons 2 to 9, which fail its build after its next template update until described. A comment on Russian issue 56 points `Bagnall` to PR 57 and corrects the issue's earlier "empty alt is fine if decorative". The reading engine's illustration (`reading-schema.ts`) still allows `alt: ""`: same rule, not yet changed. **Next:** `Bagnall` copies it to lessons 2 to 9 under issue 56; Russian's next template update carries PR 196.

**Earlier, 2026-12-05 (work iMac): Russian set expressions show one line, not the dialogue (Russian issue 56).** The maintainer compared lesson 1's "7. Set expressions" with the old course, where each dialogue was a passage with one dropdown inside it. In the Russian course all 22 set-expressions exercises (lessons 1 to 9: `14`–`15` in lesson 1, `15`–`16` or `15`–`17` in the rest) hold only the line with the gap, as `inline-choice`, and the rest of the dialogue sits in the tab's `media.transcript`. So the learner sees one sentence out of context, and Show transcript reveals the answer (lesson 1 dialogue 1: "Живут как кошка с собакой"). The template was not the limit: spec S5 (`docs/specs/2026-11-11-tab-exercises-design.md`) has the exercise's own lines be the text with the transcript optional; a line with no gap renders as plain text and is not scored (`src/exercises/lib/blank-checks.ts` refuses only an exercise with no gap at all); and `select` with `layoutMode: "inline-passage"` (showcase "select — inline passage") matches the old look. Russian issue 56, assigned to `Bagnall`, asks for each exercise to become `select` `inline-passage` with every dialogue line in order and the gap on its one line, shuffle and sampling off, and the transcript removed from that tab (audio and picture kept); also a hint of its own for lesson 1 dialogue 2 (it repeats dialogue 1's) and a look at the pictures' empty `alt`. No template change. **Next:** `Bagnall` opens the pull request; the maintainer checks one lesson in the browser against the old course before approving.

**Earlier, 2026-12-03 (work iMac): German PRs 16 and 19 approved and merged; Russian and Spanish status.** **German:** both heads checked before approval: every merge commit on them (19caeed, b6d530b on PR 16; 3198952, 8b913ff, 2d82aeb on PR 19) has the same tree as a fresh merge of its parents, so the only content changes are lesson 4's Tee sentence, now "aber Tee trinke ich [gern|lieber|*am liebsten]" with one right answer (f553f57), and the _heißer_ fix (9ac524b). Both approved on 2 Dec at 15:53 UTC, pinned to b6d530b and 2d82aeb, and merged the same day at 16:19 and 16:43 UTC (German `main` now `7d06215`). Still open, none needing approval: PRs 28 (friendlier grammar intros), 29 (alphabet listen-along, issue 25), 30 (softer paint texture on 91 pictures) and 33–36 (3:2 landscape section pictures). PR 30 changes 11 of the same image files as PRs 34–36, so whichever merges second will conflict on binary files and must be redone from the other's result. **Russian:** all nine lessons live; open PR 54 (section pictures for lessons 1, 2, 3, 5 and 6), green, for `Bagnall` to merge; the picture source is not stated. Issue 50 stays open: 8 of its 18 section pictures remain, and the bold control names are not done yet. **Spanish:** no open issues or pull requests; `main` `fa389c4` (27 Nov, PR 13 "test: pilot R5", two lines in `src/main.tsx`). Lessons: only `lo-01-test`. 65 template commits behind (23 of its own ahead), with no template-update issue yet. A cross-repository `compare` API call reported 0 behind; that is wrong for a repo made from the template, so count with `git rev-list` after fetching both. **Next:** `stc25` sets the merge order for PR 30 against PRs 34–36; `Bagnall` merges Russian PR 54; the maintainer prepares Spanish and Greek template updates and nudges French issue 5 when French is back in scope.

**Earlier, 2026-12-01 (work iMac): team status, then Russian and German reviews.** Status across the five courses: most waiting was on the maintainer (four Russian and five German pull requests); French has not started its 16 Nov template update (French issue 5, 153 commits behind); Spanish (64 behind) and Greek (29 behind) have no open template-update issue; template issue 184 waits on `stc25` to confirm items 1 and 2 shipped in PR 187. **Russian, all four approved, each pinned to its head commit:** PR 51, the 30 Nov template update (every one of its 35 files matches the template at `d06c299`; it lacks only PR 190's play-on and two TODO notes, which Russian does not use; closes Russian issue 47; to merge with a merge commit), and PRs 49, 52 and 53, new dialogue and reading pictures for lessons 1–6 and lesson 6's banner (WebP 1200 × 800, banner 2172 × 724 as on `main`; the three reading pictures were opened and their alt text matches). They cover the pictures half of Russian issue 50; the bold control names half waits on PR 51. `Bagnall` merges. **German:** PR 17 (lessons 10–11 drag-fill-gaps; the two unused clips gone), PR 26 (unit 11 pictures) and PR 27 (unit 12 pictures) approved; PR 27 carries a non-blocking note that lesson 12's section pictures are 1200 × 800 where lessons 10–11 use 720 × 720, to check at phone width. PR 16 had its three unused clips deleted, but a later commit turned lesson 4's radio-quiz into an inline-choice whose first sentence, "Tee trinke ich [gern|lieber|*am liebsten]", also accepts _gern_ in real German; changes requested, with a rewording that gives one answer. PR 19's _heißer_ sentence is fixed ("… als in England"); a comment asks for `main` to be merged in again before approval. The template allows exactly one right option per gap (`inline-choice-schema.ts`), so the fix is the sentence, not the engine. **Next:** `Bagnall` merges Russian 49, 51, 52 and 53; `stc25` merges German 17, 26 and 27, rewords PR 16's sentence and merges `main` into PR 19, after which the maintainer re-reviews both; open template-update issues for Spanish and Greek; nudge French issue 5.

**Earlier, 2026-11-30 (work iMac): a listen-along row press plays on to the end (E66, spec D5).** The maintainer, looking at German Basic lesson 1's Alphabet tab, asked that a click on a row jump the long player there and keep playing, not play only that letter. `useListenAlong` drops slice mode, the held row and D4's seek check: a row press (row click or speaker) sets the player to the row's start and plays on; the light and the speaker of the row being heard follow the time every animation frame while playing; pressing that speaker pauses. The pressed row is not scrolled to; later rows are. Tests first (`ListenAlong.test.tsx`, two red, then green). Spec header D5, `CONTRIBUTING.md`'s listen-along paragraph and the e2e header reworded. Full gate and the `DEBUG=1` suite green; **PR 190** passed its five checks and was rebase-merged (`2d8270a`, `1bf3fc2`). **German's alphabet measured, the same afternoon.** `u1_p-alphabet.mp3` (68.06 s) was fetched from the German repo and its pauses found from the loudness envelope (macOS `afconvert` to 16 kHz WAV, 10 ms RMS windows): exactly 30 sounds for the 30 letters at two thresholds, about 1.7 s apart, with the one longer pause (3.1 s) before Ä, so the recording covers Ä, Ö, Ü and ß; the name spelled aloud is a separate file (`u1_p-spell-schneider.mp3`). Each `start` is 0.1 s before its sound (A 0.12 … Z 56.51, Ä 59.98, ß 66.81), `end` 68.0. The replacement Alphabet tab (label, instructions, `listenAlong` with the 30 rows, then the Schneider player and the Üpsilon / ß note as `text`) parses with `TabSchema`; not checked by ear. Posted as **German issue 25**, assigned to `stc25`, with the JSON and the steps (replace the first tab of `lo-01-erster-kontakt/blocks/12-tabs/block.json`, click A, M, Y, Ä and ß to check). **Next:** the German author applies issue 25 and opens a pull request; the maintainer checks a few rows by ear when reviewing it; the next German template update brings PR 190's play-on (until then a row plays one letter and stops).

**Earlier, 2026-11-30 (work iMac): lesson text shows control icons too (template issue 184, item 3).** At the maintainer's request, after Russian's vocabulary intro named Semantic, Alphabetical and Hide Russian with no icons. The glyph list moved to `src/components/shell/control-glyphs.ts`, shared by the exercise box and `RichText`: a `<strong>` whose whole text names a control (now also Semantic, Alphabetical and any "Hide {language}") shows that control's glyph and stays on one line. Other bold text is unchanged. Test first. **Next:** courses bold the control names in their intros, e.g. Russian's vocabulary intro (`lo-01-marriage-family/blocks/02-vocabulary-intro`), after their template update.

**Earlier that day, 2026-11-30 (work iMac): the instruction box shows a speaker beside Listen and Play.** At the maintainer's request, `**Listen**` and `**Play**` in an instruction now carry the `Volume2` speaker in `--primary`, like the other button glyphs (`ExerciseInstructions.tsx`), and dictation's default copy bolds **Play**. Decorative, `aria-hidden` like the rest. Test first.

**Earlier that day, 2026-11-30 (work iMac): the instruction box keeps button names whole, and custom instructions keep the button help (template issue 184, items 1 and 2).** Bold button names no longer split across lines on a phone (`whitespace-nowrap` on the `<strong>` in `ExerciseInstructions.tsx`). Each engine's default copy is now its task plus `BUTTON_HELP[type]` (`src/exercises/lib/instructions.ts`), and an author's own `content.instructions` gets that button sentence added, with its icons, unless the text already names a button in bold. A set's own text over tabs of one engine does too; tabs keep their own text alone. This changes every course with custom instructions: German had 76 of 80 without the button help. Test first. Items 3 (button icons in intro text) and 4 (glyphs for Again, Got it and the transcript toggle) stay open on the issue for the maintainer's design call.

**Earlier that day, 2026-11-30 (work iMac): Russian takes the new banner art; an opt-in title backdrop for it.** The maintainer chose Russian PR 48 (new banners and cards) over PR 43 (Wilcox's originals without the title), with no extra credit needed. PR 48 was approved at `659b55e`, five checks green, and PR 43 was asked to close unmerged (this supersedes the earlier comments on both, and the "choice waits on the maintainer" line below). The new art has no light top-left corner, so at phone width the title ran over busy art (lessons 2, 4, 6 and 7). `hero.titleBackdrop: true` in `lo.json` now lays a `--hero-title-scrim` fade behind the title (78% white, unthemed; about 8.9:1 for the ink even over pure black). It is opt-in, so art that keeps the light-corner rule is unchanged. Test first (`LoHero.test.tsx`, `lo-schema.test.ts`); checked by eye on Russian lessons 2 and 6 at 375px and 1440px. Documented in `CONTRIBUTING.md` and the hero spec §5. **Next:** once Russian takes the template update, `Bagnall` adds `"titleBackdrop": true` to the lessons that need it.

**Earlier that day, 2026-11-30: the lesson rail drops its 01 to 12 numbers, for every course.** German PR 20 (`stc25`) removed them from German's copy of `LessonRail.tsx` and asked whether the template should do the same. The maintainer decided it should, for all courses, so the course and template files stay identical. `LessonRail` now shows each lesson's title alone, test first (`LessonRail.test.tsx`). Courses get it with their next template update; German PR 20 can close unmerged once this lands. The same day's team status and reviews: German PRs 21 to 23 (lesson 7 to 9 pictures) checked and ready to approve; German PR 19 (12 inline-choice sentences, 8 shown) needs one change, because in lesson 10 "Im Sommer ist es in Spanien [heißer]" marks the equally correct "heiß" wrong; Russian PRs 43 and 48 are alternatives (old banners without the title, or new art whose maker and licence are not stated), and the choice waits on the maintainer.

**Earlier, 2026-11-27 (work iMac): German PRs 16 to 18 and Russian PR 43 reviewed.** Team status read at about 14:00 UTC (template `main` `92a1121`): PR 11 was closed; `stc25` opened German PR 18 (template update from issue 15) and PRs 16 and 17 (lesson work); `Bagnall` pushed `f413230` to Russian PR 43. All four were checked against their files, with every media path in each lesson's parsed JSON compared with `public/`, and reviewed at about 14:30 UTC. **German PR 16** (`bcb3680`, lessons 3 to 8, one drag exercise per lesson): changes requested, because three removed word-order exercises left their clips unused (`u5_x-wo-kaffee`, `u6_x-wo-links`, `u8_x-wo-besucht`); the new drag-fill-gaps, word-order and word-spot items are sound. **German PR 17** (`9f3dbc2`, lessons 10 and 11): changes requested for the same reason (`u10_x-wo-portugal`, `u11_x-wo-bahnsteig`); each gap has one right tile. **German PR 18** (`7710ddb`): approved; next to `main` it changes only the typed-gap fix and the template's TODO, and it predates template PR 181, which German takes with the next update. **Russian PR 43** (`f413230`): approved; lesson 3's seated figures have their heads back and lessons 2 and 9 no longer fade a figure into the mist; the branch is behind `main`. **Next:** `stc25` merges PR 18 and deletes the five clips in PRs 16 and 17; `Bagnall` merges PR 43 and opens the update pull request from issue 47 (if updating a branch first drops its approval, the maintainer re-approves the new head).

**Earlier that day, 2026-11-27 (work iMac): team status; German PR 11 suggested for closing.** Team status read from GitHub after PR 179 (template `main` `a2a4e02`): nothing waits on the maintainer. **Russian:** PR 46 merged; issue 47 (update) waits on `Bagnall` to open its pull request; PR 43 still has changes requested; 12 template commits behind, all on `sync-template`. **German:** PR 10 merged too; issue 15 (update) waits on `stc25`; 7 behind, all on `sync-template`. PR 11 (transcript label fix) duplicates what PR 14 brought: German `main`'s `MediaPanel.tsx` uses the named `group-open/transcript:` and has `e2e/transcript-toggle.spec.ts`, and issue 12 is closed; PR 11 now clashes with `main`. A comment on PR 11 suggests `stc25` close it without merging. **Spanish:** no open work; 47 behind with no update prepared. **French:** issue 5 (16 Nov update) untouched, 136 behind, deferred as decided. **Greek NT:** no work yet; 12 behind.

**Earlier that day, 2026-11-27 (work iMac): template update ready for Russian and German (typed gaps fit their hints).** Template PRs 177 (`a73758b`) and 178 (`5161ea4`) were rebase-merged after `main` moved under them: PR 177 was updated onto `0fa9ba8`, and PR 178's TODO clash with that commit was resolved keeping both entries. **Russian:** new branch `sync-template` (`3aa768e`) merges template `5161ea4` into `main` `b0a7ef2` (PRs 44 and 45 in) with no clashes; full gate passed (2,976 unit tests, 249 browser tests). Issue 47, "Template update ready (27 Nov 2026, typed gaps fit their hints)", is assigned to `Bagnall`; its link's pull request closes #47. **German:** PR 14 (the 26 Nov update) and PR 5 (lesson 1 trim) had already merged, so `sync-template` (`4d07099`) merges template `5161ea4` and German `main` `4cedb36` with no clashes; full gate passed (2,991 unit tests, 267 browser tests). Issue 15, same title, is assigned to `stc25`; its link's pull request closes #15. **Next:** each author opens the pull request from their issue's link; the maintainer approves once its five checks are green; then each brings `main` into their open branches (Russian PRs 43 and 46; German PRs 10 and 11). German PR 11 duplicates the transcript fix that PR 14 brought, so it can likely close.

**Earlier that day, 2026-11-27 (work iMac): Russian PRs 44 and 45 merged, so lesson 1's new exercises reach Pages.** The maintainer saw the live Russian lesson 1 still using drag-and-drop for "2. Matching words" and showing all 18 sentences in "3. Multiple choice". Team status read from GitHub: both changes were only on PRs 44 and 45, unmerged, and Pages deploys from `main` only (last deploy `ecd184c`, PR 41). Both PRs were re-checked by script against `main`: all 27 matching-words exercises keep their 9 pairs, in order, as `{prompt, label}`; every footnote hint became its sentence's `explanation`, in order, in all nine lessons; lesson 1 in each equals the maintainer's example branch. **PR 44** merged (`af9130e`, merge commit; the repo allows only those). **PR 45** went behind `main` once 44 merged; its branch was updated (`46d5ffe`), passed its five checks and merged (`b0a7ef2`). Issues 39 and 40 closed with them; Pages redeployed from `b0a7ef2`. **Template PR 177** (`fix/gap-input-width`): the maintainer saw typed-gap hints cut off in Russian ("wedding", "is in love head over heels") and German. `widthCh` counted only the answer, not the hint shown in the box, and the input's padding and border took ~22px of its `Nch`; it now fits the longer of answer and hint, and the view adds `--gap-input-chrome` (`inline-gap.css`). Test-first, full gate passed. Courses get it with their next template update. Still open on Russian: PR 46 (approved, not merged) and PR 43 (changes requested, behind `main`); Russian is 8 template commits behind, with no update pull request yet.

**Earlier, 2026-11-26 (work iMac): the afternoon's reviews; German's template update is ready.** Team status re-read from GitHub at about 15:00 UTC: unchanged from the morning. **Template:** PR 170 was rebased onto `main` with PR 160's entry folded in as its own commit, passed the full gate and its five checks, and was rebase-merged (`e541818`, `541addc`); PR 160 was closed as folded in. **Russian:** PRs 44 (`077b163`) and 45 (`07501f7`) approved: all 27 matching-words exercises are now line-match with their pairs unchanged, and in all nine lessons each footnote hint became its sentence's `explanation`, in order, with `shuffle` and `sampleSize: 10`. Merging them should close issues 39 and 40. PR 46 approved at `ca70272`. PR 43 (`e9aafd9`): changes requested, because lesson 3's two seated figures lost their heads under the fill, lessons 2 and 9 fade a figure into the mist, and the branch is behind `main`. **German:** issue 12 is the template bug that template PR 153 fixed, which German lacked; German PR 11 makes the same change, and a reply on issue 12 says so. PR 7 rechecked and approved at `d28cc51`: all four text fixes are in `a6e3fda`; the ~35 new lesson 5–6 pictures are AI-generated and credited (OpenAI ChatGPT) in each Credits popup, with no branding; Am Telefon is a placeholder to be redrawn. German's update branch `sync-template` merges template `541addc` with no clashes; full gate passed (2,989 unit tests, 267 browser tests). Issue 13, "Template update ready (26 Nov 2026, transcript button and exercise hints)", is assigned to `stc25`; its link's pull request closes #13 and #12. German PRs 5, 9 and 10 (all green, up to date with `main`) were checked against their files, with every media path in each lesson's parsed JSON compared with `public/`, and reviewed at about 16:30 UTC. **PR 5** (`931b5e6`, lesson 1): changes requested, because `00-intro` still names the cut library and market-stall dialogues, the `lo.json` description the library, and the three cut dialogues' pictures are left unused. **PR 9** (`6e37d40`, lessons 2 to 4): changes requested, because in lesson 2's drag-fill-gaps exercise _keinen_ and _einen_ both fit the first gap, so correct German is marked wrong; the new lesson 2 banner and Dialogues picture are credited, with no branding or readable text. **PR 10** (`cb2698b`, lessons 10 to 12): approved; lesson 12's "Grammar check 3" will be the only check left once PRs 7 and 10 merge (non-blocking note). **Spanish:** a nudge posted on PR 13 (approved 20 Nov at `264eb24`, still unmerged). **Later, about 17:00 UTC:** this entry's first version merged as PR 174 (`6bab242`). `stc25` opened German PR 14 from issue 13 (`sync-template`, head `df1b1a7`, the commit the local gate ran on; closes #13 and #12) and merged PR 7; PR 14 was approved at `df1b1a7` with all five checks green, and is behind `main` only by PR 7's merge. Spanish PR 13 got a new commit, `3bcd842` ("test: pilot R11", one comment line in `src/main.tsx`), which dismissed the 20 Nov approval; re-approved at `3bcd842`, five checks green. **27 Nov, about 09:30 UTC:** Spanish PR 13 merged (09:14). `stc25` had pushed a fix for each point of the 26 Nov German reviews, and all three were re-checked against their files (every media path in each lesson's parsed JSON compared with `public/`: none missing, none unused) and approved. **PR 5** at `854ae31`: lesson 1's `00-intro` and `lo.json` description no longer name the library ("In der Bibliothek") or the market stall ("Auf dem Markt"), two of the three dialogues cut in `da59896`, and those three dialogues' pictures are deleted; the du/Sie note's "library and shop staff" is general advice and stays. **PR 9** at `cc512b8`: lesson 2's drag-fill-gaps exercise gives each gap one right tile (`1b7eca2`), and lesson 4's outcomes no longer promise an event programme. **PR 10** at `bb4c3e6`: lesson 12's check is now "Grammar check: the whole course", the only one left once it merges. All three, and PR 14, are green but behind German `main` since PR 7 merged. **27 Nov, about 13:00 UTC: the Greek NT course showed as a second Spanish card.** The course landing page builds each card from the repo's `course.json`, and `lc-greek-new-testament` still held the template's example text ("Cambridge Spanish — Level 1", `es`). Greek PR 1 sets "New Testament Greek", heading "Χαίρετε", subheading "Start reading the New Testament in Greek" (placeholders until the author is named), and `languageCode` `el`; merged with a merge commit (`50f0968`). `grc` was tried first and failed two browser-test jobs with React #418: no engine ships collation data for `grc`, so `Intl.Collator` fell back to each runtime's default locale, and on CI the Bun prerender and Chromium sorted the vocabulary differently. Template PR 181 makes the schema refuse a `languageCode` that `Intl.Collator.supportedLocalesOf` does not support (test first); every current course passes, but Latin (`la`) would be refused too and would need a decision. During PR 181's first gate run about 130 files under `docs/culp-syllabi/` were rewritten (tables reflowed, a front-matter date quoted), failing the CULP shape test; they were restored, Prettier ignores them correctly, and a step-by-step rerun left them untouched. Cause unknown; look again if it recurs. **Next:** `stc25` merges German PRs 5, 9, 10 and 14 and closes PR 11 unmerged (if updating a branch first drops its approval, the maintainer re-approves the new head). The Russian author merges PRs 44, 45 and 46 and fixes PR 43. Spanish gets a template update. PR 181 auto rebase-merges on green; the courses take it with their next template update. **Decided by the maintainer (26 Nov):** French stays deferred until Russian is deployed, since Russian is not fully finished; French (issue 5, no pull request yet) waits, and its update branch is refreshed to template `main` only after Russian is deployed. Still open: the Greek NT author (ask the maintainer), German's `listenAlong` snippet (E66), and the `DEBUG=1` suite count in this file's header.

**Earlier that day, 2026-11-26 (work iMac): the pixel-reading browser tests run in WebKit on Windows.** The Russian author reported on Russian PR 41 (the 24 Nov template update) that 5 WebKit tests failed locally on Windows with "Can't find variable: OffscreenCanvas": issue 156's tests (the active tab joins its panel, a rich-text table's corners) read the paint through `pixelsAt` in `e2e/support.ts`, which decoded the screenshot with `createImageBitmap` onto an `OffscreenCanvas`, and Playwright's WebKit build for Windows has no `OffscreenCanvas`. CI on Linux passed. `pixelsAt` now decodes into an `<img>` (`decode()`) and draws it on a plain `document.createElement('canvas')`, using neither API. Test first: `e2e/pixels-at.spec.ts` deletes both from the page and reads a swatch against a CSS colour and against one of its own points (red in all three browsers, then green). The readings are unchanged: decoded both ways, a full-page screenshot of the example lesson gave the same 3,686,400 channel values in Chromium, Firefox and WebKit, light and dark (a throwaway check, not committed). **PR 171** passed its five checks and was rebase-merged at 14:07 UTC (`9c0d432`); GitHub deleted its branch on merge; this note's merge record is PR 172 (`9ea4d29`). Russian PR 41 had already merged (13:57 UTC), so a comment there, its wording approved by the maintainer, tells the Russian author the fix is in the template as PR 171, that nothing is needed yet, and that the next template update brings it; it asks to hear if `bun run test:e2e` still fails on Windows after that. **Next:** the next template update carries it to the courses, so the Russian author's local run passes on Windows.

**Earlier that day, 2026-11-26 (work iMac): a fifth course repo, `lc-greek-new-testament`.** A colleague will adapt a 2014 New Testament Greek course to the template. Forked into `lc-elearn` from template `main` at `c084992` and set up as the other four (ORGANIZATION step 6, "Done 2026-11-26"): merge commits only, issues on, rulesets A and B copied from Russian with identical effective rules, Pages on (`https://lc-elearn.github.io/lc-greek-new-testament/`). Team `greek-new-testament` has Write on that repo only. **Next:** maintainer enables Actions on the website and runs `gh auth refresh -h github.com -s admin:org`; then the author is invited as Member into the team, accepts, and `pedbad` leaves the team; add the course to the people-and-courses register. Greek is LTR, so the template fits; New Testament texts are usually polytonic, so the first lesson checks that Open Sans (and the Feijoa fallback) render every accented letter, and any media from the 2014 course is checked against the licence rule before it is added.

**Earlier that day, 2026-11-26 (work iMac): the debug pages no longer scroll sideways at 320px.** Checking the five other debug pages after the header fix (below) found three that scrolled sideways at 320px: Claude skills by 96px, the sandbox by 20px, the code style guide by 13px. Two causes. Long inline code in the rendered docs (a repo path, a GitHub compare URL) is one unbroken word, so `src/sandbox/sandbox.css` now lets `.doc-prose` inline code and `.doc-path` break anywhere (code in a table cell stays whole, since the table scrolls in its own wrapper; a `<pre>` never soft-wraps). And the Claude skills page's card grid had an `auto` track, which an open recipe's code block widened to 600px; it is `grid-cols-1` (`minmax(0,1fr)`) now. Test first: `e2e/debug/debug-pages-narrow.spec.ts` opens every `<details>` on all six debug pages at 320px and asserts no page scroll (shown red on three pages, then on Claude skills alone after the CSS rule). **Next:** nothing for this.

**Earlier that day, 2026-11-26 (work iMac): the debug pages' header no longer pins on phones; the Pages deploy is live again.** At 320px the shared `DebugPageHeader` (title, description, theme switch and eight links, wrapped) stayed pinned over half the screen on every debug page. It now pins from 48rem (Tailwind's `md`) up only, and `src/debug.css` pads the page's scroll by the header's height (WCAG 2.4.11) from the same width, since below it nothing covers a target. Tests first (`DebugPageHeader.test.tsx`, both shown red). Checked in the browser: at 320px the header is `static` and scrolls away, with no sideways scroll; at 1024px it is `sticky` and the scroll padding is its height plus 1rem. **Pages:** the scheduled re-run on 25 Nov (11:27 UTC) failed again with "Found 0 artifact(s)"; a manual run that afternoon (45644596386) published, and the live showcase shows "inline-choice — radio pills (shuffled, explanations)", its notes appearing under wrong answers at 320px and on a desktop. **Next:** nothing for this.

**Earlier, 2026-11-25 (work iMac): Russian carries inline-choice explanations; lesson 1 is the example.** Template **PR 165** passed its five checks and was rebase-merged on 24 Nov at 14:59 UTC (`b56469e`; feature `f3656a5`). **Russian:** `sync-template` merges template `main` again (`5ddd13f`), adding PRs 164 (clearer drop targets) and 165 to the 24 Nov update; no clashes; full gate passed with `ru` (three WebKit tests first failed with "Could not connect to the server" because a parallel session's gate held port 4173, which `playwright.config.ts` fixes; they passed when re-run). Issue 38 has a comment listing the two additions; its link is unchanged. Branch `lo-01-multiple-choice` (`43a2b58`, on `sync-template`) turns lesson 1's `07-multiple-choice` footnote into 18 per-sentence `explanation`s (all nine footnotes split cleanly, one numbered hint per item, in order), adds `"shuffle": true, "sampleSize": 10` and one sentence to the instructions ("A hint appears under any sentence you get wrong."); full gate passed, and at 375px the hints showed under the wrong sentences only. **Issue 40** (assigned to the Russian author) asks for the same in lessons 2 to 9, after issue 38. The same 375px check showed a separate, older fault: a long inline-choice pill group runs past its card and the tick/cross overlaps it; template PR 166 fixed it, merged (the entry below). **Next:** the Russian author opens the update pull request from issue 38, then one from `lo-01-multiple-choice` (after `lo-01-line-match`'s), then follows issues 39 and 40; the maintainer approves each when green.

**Earlier that day, 2026-11-25 (work iMac): inline-choice's pill row wraps at phone widths.** Seen in Russian lesson 1's "3. Multiple choice" at 375px while checking the explanations: a blank's row of long options ("безнравственными | безнравственных | безнравственные") was wider than its sentence column, ran past the card and under the row's tick/cross, and some pills wrapped inside themselves. The row (`ChoicePillGroup` without `stacksWhenNarrow`, inline-choice's only) now wraps its pills onto further lines when its line has no room (`flex-wrap`, `max-w-full`); each pill draws its own hairlines left and above (a shadow the group's `overflow-hidden` clips at its edge, since `divide-x` draws none between lines) and grows to fill its line; row pills take `px-2.5` so "безнравственными" stays whole on a 320px showcase line, and a word still too wide hyphenates (`hyphens-auto`, by the option's `lang`) before it breaks anywhere. The group stays inline, so a sentence still reads as one while it fits. At 320 an option wider than the whole line ("с известным артистом") still runs to two lines inside its full-width pill: ordinary wrapping, as radio-quiz's list at 320. Tests first: `ChoicePillGroup.test.tsx`, and `e2e/debug/inline-choice-narrow.spec.ts` measures the showcase fixture and a new long-options one (`inline-choice-long`, lesson 1's sentences) at 320 and 375px, light and dark: no group past its column or under the result slot, no squeezed pill, no page scroll. **Next:** the template PR merges; the Russian update carries it.

**Earlier, 2026-11-24 (work iMac): inline-choice shows a sentence's explanation after a wrong Check.** The maintainer found two problems in Russian lesson 1's "3. Multiple choice" (inline-choice, 18 sentences): every learner saw all 18 in the same order, and all 18 grammar hints sat in one numbered `footnote` ("Hints: 1. на + Prep · 2. + Dat · …"), so each answer's hint showed up front. **Order and subset needed no template change:** in select and inline-choice `options.shuffle` already reorders the sentences as well as each blank's options (`prepare-choice-items.ts`), `sampleSize` keeps the first N of that order, and Reset re-seeds; `CONTRIBUTING.md` now says so (its table said only "the choices"). The maintainer chose 10 of the 18. **Hints:** inline-choice items gain an optional `explanation`, radio-quiz's existing field and rule: shown under the sentence, inside its card, only while Check has marked one of its blanks wrong (derived from the verdicts, so a re-answer or Show answers hides it). Both engines render it through a new shared `ItemExplanation` (maintainer's choices: name `explanation`, both engines, page language): no `lang`, so "+ Dat" is read in the page's voice; tied to the item's radiogroup by `aria-describedby` (ChoicePillGroup's new `describedBy`); no live region, since one Check can reveal many notes. The example lesson's and showcase's radio-quiz explanations were the only ones anywhere (no course used the field) and were Spanish; they are English now, as the convention. Tests written first (`ItemExplanation.test.tsx`, `InlineChoiceExercise.test.tsx`, `RadioQuizExercise.explanation.test.tsx`, the schema and pill-group tests; the browser test checks the accessible description). select and inline-gap are unchanged (inline-gap's `[answer::hint]` is a placeholder, a different thing). **Next:** the template PR merges; the Russian update carries it, with lesson 1's footnote turned into per-sentence `explanation`s and `"shuffle": true, "sampleSize": 10` as the example; lessons 2 to 9 follow via an issue to the Russian author.

**Earlier that day, 2026-11-24 (work iMac): drag-fill-gaps' empty gaps are easy to find.** The maintainer found Russian lesson 1's gaps hard to see in dark mode: their dashed outline was `--border`, 12% white there. Each gap is now outlined from `--muted-foreground` (70%), shows a decorative drop icon (lucide `SquareDashedMousePointer`, `aria-hidden`) while empty, and is at least 60% as wide as the longest tile where its line has room (`--drag-fill-gaps-longest`, the longest tile's character count, set on the exercise; counted, not measured, so the prerender matches the first client render). Tests written first (`DragFillGapsExercise.test.tsx`, `drag-fill-gaps-css.test.ts`). Measured in the showcase: a 21-character Russian tile («профессиональный рост») gets a 62%-wide gap; short words keep the 4.5em floor. **Next:** the next template update carries it to the four courses.

**Earlier that day, 2026-11-24 (work iMac): the template's Pages deploy is green again; the cause was on GitHub's side, not in the repo.** Every Pages run from `4abf7fd` (10:37 UTC) to the re-run for `a737e7f` (13:03 UTC) failed at Publish with "No artifacts named "github-pages" were found". Compared with the last green run (`eb77ba8`, 10:27 UTC), nothing on our side differed: the same action SHAs (`upload-pages-artifact` `fc324d3`, `deploy-pages` `368f825`, the inner `upload-artifact` `bbbca2d`), the same runner image (ubuntu-26.04, 20261116.202.1), the same token permissions, and a `dist` of about 930 KB (the green one was 936 KB; Pages allows 1 GB). `4abf7fd` itself only adds two lines to this file. In each failed run the upload finalized its artifact, and the REST API lists it under that run (`gh api repos/lc-elearn/lc-base-template/actions/runs/45376535661/artifacts` returns artifact 14911163429, not expired). But `deploy-pages` does not ask the REST API: it calls the Actions results service's `ListArtifacts` with the run's runtime token (`src/internal/api-client.js`, v5.0.1), and that call returned 0. So the results service did not see artifacts it had just accepted. One more sign it was the service: artifact 14911163429 (10:37) has a lower ID than the green run's 14911250521 (10:27). githubstatus.com posted no Actions incident. It cleared with no change here: the run for `f9058fc` (PR 162, 13:45 UTC, run 45406675517) found its artifact and published, and the live showcase now shows "line-match — match each English word to its translation". **No workflow change made:** the actions are pinned and correct, and a retry inside the job would not have helped an outage of more than two hours. **If it happens again:** check `gh run view <id> --log` for "Found 0 artifact(s)" after a successful upload, then re-run the failed run later, or run `pages.yml` by hand (`gh workflow run pages.yml`). **Next:** nothing for Pages.

**Earlier that day, 2026-11-24 (work iMac): line-match takes a text prompt in place of a picture (PR 161); Russian update and lesson 1 example pushed.** The maintainer found Russian lesson 1's "Matching words" (three `drag-fill-gaps` tabs, English word — [Russian]) harder to use than line-match's drawn connectors, but line-match required an `image` per item. Now an item carries exactly one of `image` and `prompt` (a short text in the learner's language, shown on the left card where the picture was); the schema rejects neither, both, or a blank prompt. A second showcase fixture, `line-match-words`, shows it. Tests written first (`line-match-schema.test.ts`, `LineMatchExercise.test.tsx`). Guard h then caught a latent bug: the phone layout built each dropdown's `id` from the item key, so a key with a space ("la relación", "содержать семью") split the label's `for`; the id is now the row's position. **PR 161** passed its five checks and was rebase-merged at 12:28 UTC (`a737e7f`; feature `435aab8`, this note's first version `752ffbc`). **Russian:** `sync-template` merges template `a737e7f` (20 commits since the 19 Nov update: PR 151's row audio, E66's listen-along block, PR 153's transcript button, issue 156's two fixes, lesson cards in a new tab, PR 161), no clashes; full gate passed with `ru` (2,948 tests, 246 e2e). Issue 38, "Template update ready (24 Nov 2026, line-match word pairs)", assigned to the Russian author with the pull request link. On top of it, branch `lo-01-line-match` (`354fcbd`) turns lesson 1's `04`–`06-matching-words-*` into line-match (`prompt` English, `label` Russian; `options.shuffle` dropped, as line-match always shuffles) and rewords section 2's instructions; full gate passed. Lessons 2 to 9 each have the same three exercises, all clean 9-pair lists; issue 39 asks the Russian author to convert them after lesson 1, leaving the `reconstruct` gap texts alone. **Pages:** the template's Pages deploy has failed since `4abf7fd` (10:37 UTC) at Publish, "No artifacts named "github-pages" were found", though Upload succeeds and the workflow is unchanged since the last green run (`eb77ba8`); githubstatus.com reported all systems operational. So the live showcase did not yet show `line-match-words`; re-running the run for `a737e7f` failed the same way, so it is not a one-off. **Next:** the Russian author opens the update pull request from issue 38; the maintainer approves it when green; then the author opens one from `lo-01-line-match` and follows issue 39. Fix the Pages deploy (E-level, not yet triaged) so the live showcase carries `line-match-words`. The maintainer's list of what is "not fully complete" in Russian lesson 1 is still to come.

**Earlier that day, 2026-11-24 (work iMac): German PR 7 reviewed, changes requested.** Team status read from GitHub at midday (template `main` `b583a68`): the issue 156 fix merged as PR 158, with PR 159 citing its `main` hashes. **German PR 7** (trim lessons 5 to 9, head `313e845`, up to date with `main`, five checks green) checked against its files, not its description: only `lo-config/` and `public/` in lessons 5–9; every clip and image the five lessons name exists, none is left unused, and none of the 74 deleted files (73 clips, 1 image) is still named. Changes requested (11:59 UTC) on text that still promises what the trim cut. Lesson 5: the grammar check of units 1 to 5 is still announced in `lo.json`, `00-intro`, `01-outcomes` and `16-intro`; `12-vocabulary`'s summary still lists **Teller, Gabel, Löffel** (the dialogue "Eine Gabel, bitte" still uses **die Gabel**). Lesson 7: `lo.json` and `00-intro` still name train and café scenes, and `lo.json` still says "make appointments". Lesson 6: `lo.json` still says "enjoy a Christmas market". Not blocking, as on `main` before: lesson 6 promises "buy tickets" with no dialogue that does, and lesson 9 promises "read a short leaflet" and says Marco cooks, neither in the lesson. **Open elsewhere:** German PR 5 (green, never approved) is behind `main` again since PR 8; Spanish PR 13 (approved 20 Nov) waits on its author to merge; Russian and Spanish are 19 template commits behind, German 8, with no update issue open yet; French stays deferred (issue 5, 108 behind). **Next:** the German author fixes PR 7's text and brings PR 5 up to date; the maintainer rechecks PR 7 and approves PR 5; one template update for Russian, Spanish and German (PRs 153 and 158 for all three; PRs 151 and 154 too for Russian and Spanish); French: ask whether the 17 Nov deferral is lifted, now Russian is complete.

**Earlier that day, 2026-11-24 (work iMac): template PR 153 merged; issue 156 fixed test-first.** Team status read from GitHub at the start: template PR 157 had merged (10:27 UTC) and German PR 4 too (10:04 UTC, approved at `7b42744`), so German PR 7 now targets `main` (147 files, no CI yet, behind); German PR 5 (head `2387a80`, green, not approved) is behind `main` again since PR 4 landed. **Template PR 153** (the transcript button names its own state inside a card) was rebased onto `main`, passed its five checks and was rebase-merged at 10:37 UTC (`a224298`, `4abf7fd`). **Issue 156** (Bagnall, 23 Nov): both causes confirmed in the code and fixed on `fix/tab-join-and-table-corners`, one commit each. The active tab (`TabSet.tsx`) has no bottom border now, so no mitre notches its bottom corners; 2px of padding keeps its height (`7643cbf`). `.rich-text-table-scroll` lost its `border-radius`, which clipped the table's outer borders at the corners (`bdcad1a`). Both tests read the paint, not computed styles, through two new helpers in `e2e/support.ts` (`pixelsAt`, `expectPixels`), at `deviceScaleFactor: 1` (WebKit's project runs at 2, where an edge on a fractional position downsamples to a blended row). Each failed in Chromium, Firefox and WebKit before its change. The table test runs in light mode only: dark mode's `--border` is translucent and is painted twice where two borders overlap. **Next:** the maintainer reviews and merges the issue 156 pull request; the next template update carries PRs 153 and the 156 fix to all four courses. German's author merges `main` into PRs 5 and 7; the maintainer approves PR 5 and reviews PR 7. French: ask whether the 17 Nov deferral is lifted, now Russian is complete.

**Earlier that day, 2026-11-24 (work iMac): German PR 8 (the 23 Nov update) approved and merged.** The German author opened PR 8 from issue 6's link (23 Nov 15:50 UTC, `Closes #6`, head `0e9b36a`, five checks green). The maintainer approved it on 24 Nov, pinned to `0e9b36a`, the branch the full check had run on. The author merged it at 09:20 UTC with a merge commit (`main` `7890cf4`), which closed issue 6. German now has template `2c85be4` (rich-text row audio, PR 151; E66, PR 154). PR 7 now trims lessons 5 to 9 (head `6877eef`, still stacked on PR 4, no CI). Docs check: `docs/ORGANIZATION.md`'s status banner had stopped at 11 Nov, so it now points here. **Next:** the German author merges `main` into PRs 4 and 5. The maintainer approves PR 5 (rechecked at `8c9a283`, never approved) and re-checks PR 4's approval (`b49ebfb`). Then PR 4 merges, PR 7 is retargeted at `main` and reviewed. The maintainer measures the Alphabet tab's starts in `u1_p-alphabet.mp3` and posts the `listenAlong` snippet (E66). Triage template issue 156.

**Earlier, 2026-11-23 (work iMac): German's update branch refreshed to template `2c85be4`.** Team status read from GitHub at the start. **German:** on issue 6 its author held the update pull request back and asked for `sync-template` to include PR 151 (`92871f6`), so lessons 1 to 12's 419 one-speaker table rows and 4 list items play on a row click. The maintainer merged template `main` (`2c85be4`) into `sync-template` (merge `0e9b36a`, no conflicts, course `main` unchanged since `14c74f3`), so the update now also carries E66 (PR 154), PR 145 and PR 148. Full gate passed on the branch (180 e2e). Pushed; a reply posted on issue 6 with a new pull request link, and the issue retitled "Template update ready (23 Nov 2026, row audio and listen-along list)". German PRs 4 (approved at `b49ebfb`) and 5 (rechecked at `8c9a283`, a comment, not an approval) are still open; PR 7 is stacked on PR 4 and runs no CI until retargeted. **Template issue 156** (opened 12:44 UTC by the Russian author): the active tab does not join its panel and `.rich-text-table-scroll` clips a table's outer corners; untriaged, not in German's update. **Russian:** all nine lessons merged (20 Nov), nothing open, 11 template commits behind. **French:** still deferred (17 Nov decision), issue 5 not started, 100 behind. **Spanish:** PR 13 approved, waiting on its author to merge. **Next:** the German author opens the update pull request from issue 6; the maintainer approves it when its five checks pass; the `listenAlong` snippet for German's Alphabet tab (E66's next step) has not been posted yet; triage issue 156.

**Earlier, 2026-11-20 (work iMac): the listen-along list block (E66, PR 154).** A new block type, `listen-along`, for German Basic lesson 1's Alphabet tab and every list like it: one recording, and a start time per row that only the app reads (option A, decided from a mock-up the maintainer approved). While the long player plays, the row being heard is lit (visual only); dragging the progress bar moves the light; nothing is lit in trailing audio after `end`. A click anywhere on a row (E62) or on its speaker moves the long player to that row and plays only its slice. From 8 rows the list is two tables, side by side on a wide screen. A tab can hold one as `listenAlong`, after its `media`. Settled with the maintainer before the spec: both hosts (block and tab field), columns automatic, start times by hand until a silence-detecting helper (a second PR, DEBUG-only page), optional `headings` and a required `caption`, and German's tab converted by its author from a ready JSON snippet posted in the next update's issue. Built test-first: `listen-along-timing.ts`, `listen-along-schema.ts`, `useListenAlong.ts`, `ListenAlong.tsx`, `ListenAlongBlock.tsx`, `listen-along.css`, the `listenAlongRow` UI string, a showcase fixture whose audio is the template's eight flashcard words joined into one 8.8 s file, and `e2e/debug/listen-along.spec.ts` (15 tests, shown red with the row click and the split disabled). A real-playback check in Chromium, Firefox and WebKit on macOS found that Firefox and WebKit fire `play` before `seeking`, so a row's slice played on; the hook now tells its own seek by target time (spec deviation D4, pinned by a unit test). Deviations D1–D4 are in the spec's header. Gate on the branch: 2,892 unit passed, 1 skipped; 174 e2e passed, 9 skipped; 129 debug e2e passed. Spec `docs/specs/2026-11-20-listen-along-design.md`, plan `docs/process/2026-11-20-listen-along-plan.md`; merged as `cc2a2f5` and `be0d526` (rebase, 20 Nov). **Next:** the next template update carries E66 to the courses; the maintainer measures the starts in German's `u1_p-alphabet.mp3` and posts the `listenAlong` snippet in that update's issue (first check whether the recording covers Ä, Ö, Ü and ß); the start-time helper as a second PR.

**Earlier that day, 2026-11-20 (work iMac): row audio in rich-text tables (PR 151); Spanish PR 13 approved for pilot R5.** Team status read from GitHub at the start: nothing had changed since 19 Nov 15:12 UTC. **Template PR 151** (`92871f6`, rebase-merged 09:39 UTC, closes issue 140, the German author's first Template request): a `<tr>` or `<li>` in authored rich text (`src/lo/rich-text/RichTextEntries.tsx`) that holds exactly one speaker plays it when clicked or tapped anywhere on the row, through E62's `src/audio/row-clip.ts`; a row with two speakers is left alone (a row-wide click cannot know which was meant, decided while building); a row with none is unchanged. Tests written first: five in `RichTextEntries.test.tsx` and a phone-tap browser test, `e2e/rich-text-row-clip.spec.ts`, on the example lesson's conjugation popup, which passes in chromium, firefox and webkit and was shown to fail without the change. The E62 spec and `docs/STYLE.md` record it. **Spanish PR 13** ("test: pilot R5", one comment line in `src/main.tsx`, head `264eb24`, five checks green, blocked on the maintainer's review): approved 09:21 UTC, pinned to `264eb24`; merge state clean. Evidence under E2. **Next:** the Spanish author merges PR 13, then opens R5's `package.json` half; the German author merges PRs 4 and 5, opens the update pull request from issue 6, and retargets PR 7 at `main`; the next template update carries PR 151 (Spanish and Russian 7 template commits behind, German 21); Russian's author merges the lesson PRs. French stays deferred.

**Same day: the transcript button named the wrong state inside a card (template bug, branch `fix/transcript-toggle-label`).** Reported by the maintainer from Russian and German: with the transcript closed, the button still read "Hide transcript" with the eye-off icon. The cause was in the template, which both courses carry unchanged (`src/lo/blocks/MediaPanel.tsx`, same blob in both repos): the toggle picked its label with an unnamed `group-open:`, which Tailwind v4 compiles to "any open `.group` above", and `LoAccordion` is an open `<details class="group">`. So every transcript in a `card` block or an exercise set showed "Hide" while its section was open; the example lesson's tabs are `plain`, which is why it never showed there. Fix: the toggle is a named group, `group/transcript`, and its labels use `group-open/transcript:`. Tests written first: one in `MediaPanel.test.tsx` and a browser test, `e2e/transcript-toggle.spec.ts`, which wraps the example's tab B transcript in an open `details.group` and passes in chromium, firefox and webkit; shown to fail without the change. **Next:** merge the pull request; the next template update carries it to the courses.

**Earlier, 2026-11-19 (work iMac): footer social links corrected (PR 146); the update prepared in all three courses.** Comms reported that the LinkedIn icon pointed at a page nobody manages; an audit of all five accounts followed. The links have one source, `footerConfig.social` in `src/config/footer.config.ts`, read by both `FooterSocial` and the lesson rail, so there was nothing to consolidate. PR 146 (`b2653d9`, rebase-merged): LinkedIn moves from the unmanaged `linkedin.com/company/university-of-cambridge-language-centre/` to the University's `linkedin.com/school/university-of-cambridge/`, since the Language Centre runs no LinkedIn account (langcen.cam.ac.uk links none); Instagram moves from the University's `instagram.com/cambridgeuniversity/` to CULP's `instagram.com/camb_uni_language_programmes/`, the handle the Language Centre's Facebook page names. Facebook (`facebook.com/uclangcen/`), X (`x.com/uclangcen`) and YouTube (`youtube.com/cambridgeuniversity`) were already right; no `twitter.com` link remained. Labels: `X (Twitter)` became `X`; the two links to main-University accounts became `YouTube (University of Cambridge)` and `LinkedIn (University of Cambridge)`. Verified against the live accounts on 19 Nov; the French Basic app had already been fixed separately. **Courses:** `b2653d9` merged with `--no-ff` into `sync-template`, clean in all three. Russian: into the existing branch, so it joins the open update pull request (PR 36, from issue 35). German and Spanish: new branches from each `main`, 14 template commits behind, so each also takes long answers stacking (PR 141) and the steadier browser test (PR 138). **Pushed, same afternoon:** German (gate green, e2e 177 passed) and Spanish (gate green, e2e 177 passed, `651a292`) pushed; "Template update ready (19 Nov 2026, social links and long answers)" opened as German issue 6 (assigned `stc25`) and Spanish issue 11 (assigned `erb36`), each link pre-filling the title and `Closes #N`. Russian (`3155120`) pushed into PR 36 at the Owner's word, with a comment to its author, although the local gate was not green: Firefox's `e2e/pages.spec.ts` "no failed requests" test failed on and off on lesson dialogue audio with `NS_ERROR_PARSED_DATA_CACHED` (a different `.mp3` each run, `lo-03` and `lo-04`; one run of four passed; Chromium and WebKit always passed), while CI on PR 36's previous head passed all four browser jobs. Not caused by the footer change, which touches no audio; not yet shown on the course's `main`. **Next:** PR 36's CI on `3155120` decides; the maintainer re-approves PR 36 once its five checks pass, and approves German's and Spanish's pull requests once their authors open them from issues 6 and 11; each author merges with a merge commit, then merges `main` into their open branches (Russian now includes PR 37). Possible template follow-up: let the page test ignore Firefox's `NS_ERROR_PARSED_DATA_CACHED` on media requests. **Update, 14:49 UTC:** Russian PR 36 merged (14:01 UTC, `ad9400e`); the authors still merge `main` into Russian PRs 27–30, 33, 34 and 37. Template PR 148 (`511bff8`, rebase-merged 14:38 UTC) is that follow-up: `e2e/support.ts` excuses Firefox's `NS_ERROR_PARSED_DATA_CACHED` on media requests only. Template PR 145 (`6ae9158`, 14:43 UTC): a lesson card on the landing page opens its lesson in a new tab (`LoCard.tsx`, `target="_blank"`, `rel="noopener noreferrer"`, the screen-reader note "(opens in a new tab)"), decided by the maintainer. This note merged as PR 147 (`994c43b`, 14:49 UTC), rebuilt as one commit on `main` after PR 143 (German's note) merged first. Spanish PR 12, opened by its author from issue 11, checked (base and head in the course repo; head `651a292`, the `sync-template` merge of the course's `main` `d7e66c3` and template `b2653d9`; 15 template files, no `lo-config/`, `public/` or `course.json`; five checks green), approved pinned to `651a292`, and merged by its author with a merge commit (14:48 UTC, `493e345`); issue 11 closed. German: no pull request from issue 6 yet. **Next:** German's author opens the update pull request from issue 6, then the maintainer checks and approves it; German PR 4 and PR 5 wait on their author's fixes. **Update, 15:04 UTC: German's fixes checked and PR 4 approved.** At 14:52 UTC the author pushed PR 4 (`3d1921e`, `b49ebfb`, plus six commits of new lesson 4 pictures) and PR 5 (`8c9a283`) and listed each fix. Checked against the files on both heads, not taken from the comment: every point of both reviews fixed (no old wording left; `Geh|Gehe`-style alternatives in both lesson 6 exercises, `Zuerst|Zunächst`, a weil/obwohl/wenn and werden note in lesson 7, Austria's four zones until 1955, the Stammtisch line in lesson 1's du tab, Grüezi glossed, nouns capitalised); `rooms-plant.webp` and 16 more images the lesson 2–4 trims left unused deleted on PR 4, the four on PR 5; four clips regenerated; nothing outside `lo-config/` and `public/`; five checks green on each. The maintainer approved PR 4 pinned to `b49ebfb` (15:01 UTC), asking the author to confirm the branding check covers every image in lessons 1–12, not only lesson 4 (he kept the image prompts outside the repo); PR 5 got a comment, all four points fixed. Lessons 5–12 are not trimmed yet; the author sends that separately. **Next:** the author merges PR 4 and PR 5 with a merge commit and opens the update pull request from issue 6; the maintainer checks and approves it; triage template issue 140 (row audio in rich-text tables), which needs no lesson change.

**Earlier that day, 2026-11-19 (work iMac): German's lessons 2–12 and lesson 1's trim reviewed; the author's questions answered.** After lesson 1 merged (PR 3, 17 Nov, `324484c`) its author opened PR 4, "lessons 2-12" (17 Nov, head then `c8759c5`: 11 lesson folders, 150 images, 1,278 clips regenerated with Azure AI Speech on a paid tier), and PR 5, "trim lesson 1 towards one hour" (18 Nov, `7f9ce81`: the Culture section, the der/die/das block, the Consonants tab and the kommen exercise removed, 27 files deleted). Both are content only (`lo-config/lo-*`, `public/images/lo-*`, `public/audio/lo-*`, no template file), every lesson's Credits popup names the AI tools and CC BY-NC 4.0, and the five checks are green. Lesson folders have no code owner, so neither needs the maintainer's review; the author asked for one. **Reviewed 18 Nov** (two agents read the German, about 2,500 items; 11 findings re-checked by hand, all real): PR 4 **changes requested** (13:58 UTC): 10 errors, mostly in grammar explanations (an exercise where "Sie lesen" is also right, _am liebsten_ said never to come first, _laufen_ listed as a → ä, _Töchter_ as umlaut + -e, _gegenüber_'s position, "the ch in Mittag", a du/Sie mismatch, quantity words said to take no plural, _Husten_ as "scht", lesson 9's intro naming the wrong character), five answer keys with a second right answer, and smaller slips; PR 5 a comment (13:59 UTC): three points lost their explanation with the cut (the Stammtisch du question, _Grüezi_, nouns capitalised) and four images are unused. The author's questions on PR 3 answered (14:03 UTC, wording approved by the maintainer): lesson audio stays in git, as in every course; AI images and voices meet CONTRIBUTING's rule, with the tool and prompt kept outside the repo and no Cambridge branding (the author to confirm); lesson 1 on the preview counts as the sample; content CC BY-NC 4.0, holder the Language Centre. Template issue 140, the author's first Template request (row audio in rich-text tables), arrived without its label: issue forms do not apply labels for an author with read access only. **Decided 2026-11-19 by the maintainer:** authors keep read access on the template, and the maintainer adds the label when triaging. **Checked 19 Nov:** PR 4 has seven more commits (lessons 2–4 trimmed, new banners for lessons 2 and 3, head `d4657ab`, checks green), but none of the review points is fixed yet. **Rechecked later on 19 Nov** against the files: no new commit on PR 4 (`d4657ab`) or PR 5 (`7f9ce81`), every point of both reviews still in place, and the author has not yet confirmed that no image carries Cambridge branding (PR 3). **Next:** the author fixes PR 4 and PR 5; the maintainer rechecks and approves PR 4; the author merges both with a merge commit; triage issue 140 and the author's four other requests once filed. **Template, same day:** PR 145 (open) makes a lesson card on the landing page open its lesson in a new tab (`LoCard.tsx`, `target="_blank"`, `rel="noopener noreferrer"`, the screen-reader note "(opens in a new tab)"); decided by the maintainer.

**Earlier that day, 2026-11-19 (work iMac): long answers stack (PR 141); the Russian update branch is ready.** Template PR 138 (`3684027`, merged 2026-11-18 14:03 UTC) makes `e2e/exercise-set.spec.ts` wait for the tab switch to settle before it picks an answer in Part 2, which WebKit sometimes did too early. PR 141 (`2c62ed2`, merged 09:04 UTC): when any answer in a reading or radio-quiz exercise is longer than 30 characters, every question in that exercise shows its answer buttons one above the other instead of side by side, at every width (`src/exercises/lib/long-options.ts`, `ChoicePillGroup`'s `stacked`, class `choice-pills-stacked`); Russian lesson 1's reading «Что такое неравный брак?» (`16-reading`, longest answer 54 characters) is the case it was made for. **Russian:** PR 26 merged (12:22 UTC on 18 Nov). Template `2c62ed2` was merged with `--no-ff` into a new `sync-template` from the course's `main` (`fecb7ee`), as `58619f6`: clean, 13 files, no `lo-config/`, `public/` or `course.json` change; gate 2,848 unit passed, 1 skipped; e2e 195 passed, 9 skipped; pushed, no pull request yet. Russian PR 27 (tidy lessons 1–4) renames lessons 1–4's word-bank title from "Vocabulary organised semantically" to "Vocabulary", as lessons 5–8 already have it, and deletes 248 files from `public/audio/lo-01`–`lo-04` (235 alphabetic-list recordings, six `.ogg` dialogues whose `.mp3` stays, and seven semantic-list files no lesson names). Checked on its head: no file outside `public/` on it, on `main` or on PRs 28–30, 33 or 34 names a deleted file; all 460 recordings that lessons 1–4 name still exist, and every recording it keeps is named. The French pilot evidence of 6 Nov is recorded under E2. **Update, 10:09 UTC:** this note merged as PR 142 (`fd0a663`); Russian issue 35, "Template update ready (19 Nov 2026, long answers stack)", is open and assigned to the author, its link pre-filling the pull request title and `Closes #35` (the first wording said "a list" and was corrected the same morning: the answer buttons stack, as on a narrow phone). **Next:** the Russian author opens the update pull request from issue 35, the maintainer approves once the five checks pass, the author merges with a merge commit and then merges `main` into PRs 27–30, 33 and 34 (PR 27 is behind `main` since PR 26); the author merges PR 27 and the lesson PRs. German PR 4 waits on its author. French stays deferred.

**Earlier, 2026-11-18 (work iMac): Spanish PR 8 (the 16 Nov update) approved; pilot R1, R2, R13 and R14 seen on Spanish.** Its author opened PR 8 from issue 7 (09:42 UTC, `Closes #7`, head `5bddf76`); `CODEOWNERS` requested the maintainer's review. Checked on a fresh clone: base and head both in the course repo; `5bddf76` is the merge pushed on 16 Nov (20:50 UTC), with no commit after it, its parents the course's current `main` (`d375696`) and template `7e31d8e`; that merge is the only commit that is not the template's; no course-owned file changed (`lo-01-test`, its audio and image); every other file is identical to `7e31d8e`; 11 files (`PageLayout.tsx` and `TabSet.tsx` for PRs 129 and 130, their two e2e specs, docs); the five checks green on `5bddf76`. Approved at 12:26 UTC, pinned to `5bddf76`; merge state clean. Once merged, Spanish is 5 template commits behind, all docs. The rules-pilot evidence, read from GitHub the same day, is under E2, and R1, R2, R13 and R14 are marked passed in ORGANIZATION's pilot table. **Next:** its author merges PR 8 with a merge commit (issue 7 closes; Pages is on, so the merge publishes the preview by itself); its author removes `lo-01-test` (lesson, audio, image) in a lesson-only pull request before a real `lo-01`.

**Earlier that day, 2026-11-18 (work iMac): Russian PR 32 (the 16 Nov update) merged; PR 26 approved.** **Update, 12:21 UTC:** the author merged PR 32 at 11:04 UTC, then merged `main` into PR 26 (`c0f2498`, parents `0521d43` and `bce34e6`); neither skill file changed since review, CI 5/5, so the maintainer approved PR 26 at 12:21 UTC and the author merges it. PRs 27–30, 33 and 34 are green and mergeable (lesson-only, no approval needed). Spanish PR 8 (its 16 Nov update) was approved later that day (above); German PR 4 (lessons 2–12) is green and needs no approval. French was not checked (deferred, below). The morning's record follows. Russian PR 32 approved; PR 26 reviewed, approval deferred. The author opened PR 32 from issue 31 (`Closes #31`, head `989c1b1`). Reviewed: its 11 files (`PageLayout.tsx` and `TabSet.tsx` for PRs 129 and 130, their two e2e specs, eight template docs) are identical to template `7e31d8e`; no `lo-config/`, `public/` or `course.json` change; the template came in as a merge commit (`d4a650b`, parents `68ce460` and `7e31d8e`) and the course's newer `main` as a second merge (`989c1b1`); CI 5/5. Approved by the maintainer at 11:02 UTC; the author merges with a merge commit, then merges `main` into PRs 26–30. PR 26 (`0521d43`, `.claude/skills/check-learning-object/`: `check.mjs` keeps only the card-and-banner check, `SKILL.md` says why) loses no coverage: the stray-accent check it drops is guard i's rules 2 and 4, the Latin-letter check rule 3, and invalid JSON fails the lesson load; guard i is on the course's `main`; CI 5/5. **Approval deferred by the maintainer** until the author merges `main` into it, because ruleset B dismisses an approval on a new push; then check that the new commit is only that merge, CI green, and approve. PRs 27–30 are lesson-only, green and mergeable with no approval needed (lesson folders have no code owner); before the author merges #27 (tidy lessons 1–4, deletes recordings from `public/audio`), check that it removes only recordings no word bank uses. New since: PR 33 (lesson 8, Happiness and success) and PR 34 (lesson 7, Free time), CI running. **Rule (maintainer, 2026-11-18), every repo:** before asking the maintainer to approve, merge or post, give a short summary: what happened, exactly what is approved (files, what changes for students and what does not), the checks run and their result, and what happens next and who does it.

**Earlier, 2026-11-17, end of day: French deferred.** Decided by the maintainer: no work on French (`lc-french-academic-reading`) until Russian is complete. Do not check French issue 5 or its update branch, and do not switch its Pages on, until the maintainer says French work (more French lessons) has started; then its author merges the update from issue 5 and the organisation Owner switches Pages on as for German. **Next (resume from work, 2026-11-18):** Russian first: the author opens the pull request from issue 31 and merges `main` into PRs 26–30; the maintainer reviews Russian PRs 26–30 (26 blocked, review requested) and German PR 4 (lessons 2–12); Spanish's author opens the pull request from issue 7; the maintainer approves each once the five checks pass, and the authors merge with a merge commit.

**Earlier, 2026-11-17 evening: German's preview live.** The organisation Owner switched Pages on for `lc-german-basic` (`gh api -X POST repos/lc-elearn/lc-german-basic/pages -f build_type=workflow`, 20:00 UTC); its update's merge run had skipped while Pages was off, so `pages.yml` was run once by hand (run 44164671631, green), then the landing page's `publish.yml` (run 44164850737, green). https://lc-elearn.github.io/lc-german-basic/ answers 200, `ui-showcase.html` there answers 404, and the German Basic card is on https://lc-elearn.github.io/ ("1 lesson": `main` holds `lo-01-erster-kontakt` only; lessons 2–12 are in PR 4). Three of four courses now have a preview. **Next:** the authors open the pull requests from Spanish issue 7, French issue 5 and Russian issue 31, the maintainer approves once the five checks pass, the authors merge with a merge commit; after French's merge the organisation Owner switches its Pages on the same way; the maintainer reviews Russian PRs 26–30 and German PR 4.

**Earlier, 2026-11-17: the 16 Nov template update (`7e31d8e`) goes to all four courses; German is up to date.** Template `7e31d8e` (PR 129, a header link lands its section on the first click; PR 130, no line under the active tab in dark mode; docs PRs 126–128) was merged with `--no-ff` into each course's `sync-template`, each through the full gate, and pushed. Spanish (`lc-spanish-essentials`, erb36): 9 template commits, `5bddf76` (e2e 177 passed, 9 skipped), issue 7. French (`lc-french-academic-reading`, Bagnall): its first update since `43094ee`, 75 template commits (E62, E63, E65's `pages.yml`, the two fixes), a fresh branch from `main`, `b37dcad` (e2e 171 passed, 9 skipped), issue 5. Russian (`lc-russian-basic-vocabulary`, Bagnall): 9 template commits, `d4a650b`; its author then merged PR 22 (lessons 2–4 as one word bank, approved by the maintainer after the gloss fixes, 14:33 UTC), so `main` was merged into `sync-template` as `989c1b1` (clean, lesson files only; gate 2,838 unit passed, 1 skipped; e2e 195 passed, 9 skipped), issue 31, whose step 4 asks the author to merge `main` into PRs 26–30 afterwards. German (`lc-german-basic`, stc25): its unopened `sync-template` of 9 Nov was extended to `18df187` (e2e 171 passed, 9 skipped); the author merged it as PR 2 (`ef8c4f3`, 14:06 UTC), issue 1 closed, and German is 0 commits behind. Each issue is assigned to its author and its link pre-fills `Closes #<its number>` (wording approved by the maintainer). **Open on the courses:** Russian PRs 26–30 by the author (26 is blocked, review requested from the maintainer; 27–30 green, no review yet); German PR 4, lessons 2–12 (1,871 files, green, no review yet). **Next:** the authors open the pull requests from Spanish issue 7, French issue 5 and Russian issue 31, the maintainer approves once the five checks pass, the authors merge with a merge commit; the organisation Owner switches Pages on for German now (off as of 19:50 UTC; its update brought `pages.yml`) and for French after its merge, each time running `pages.yml` and the landing page's `publish.yml` once by hand; the maintainer reviews Russian PRs 26–30 and German PR 4.

**Earlier, 2026-11-16 evening (work iMac): Spanish's template update merged; Spanish and Russian previews live.** Spanish PR 6 (the 13 Nov update, opened by its author from issue 4) was behind `main`, which had moved with the author's two pilot lessons (PRs 2 and 5, `lo-01-test`), and ruleset A requires an up-to-date branch: **Update branch** (merge) gave `dbcad5a`, CI 5/5, then the maintainer approved and merged it with a merge commit (`d375696`, 19:24 UTC); issue 4 closed. Russian's update had already merged as PR 25 (`68ce460`, 15:13 UTC, by its author). Pages switched on for both by the organisation Owner (`gh api -X POST repos/lc-elearn/<repo>/pages -f build_type=workflow`; Spanish with its author's yes on issue 4). **Gotcha:** the push run of the merge that brought `pages.yml` had already skipped (Pages was off), so each preview needed one run of `pages.yml` by hand: Spanish run 43939233428, Russian run 43939514105, both green. https://lc-elearn.github.io/lc-spanish-essentials/ and https://lc-elearn.github.io/lc-russian-basic-vocabulary/ answer 200. Both courses are now 6 template commits behind, all docs. The landing page still listed only the template at 19:34 UTC: its last refresh was 15:05, before Pages was on, and its hourly `cron` had been running only every 4 to 9 hours (GitHub delays schedules on a quiet repo). `publish.yml` run by hand (run 43941072197, 19:36 UTC): both cards are on https://lc-elearn.github.io/. DEPLOY, ORGANIZATION step 6 and the spec no longer promise "within the hour". **Next:** the maintainer re-reviews Russian PR 22 (the author fixed the nine glosses in `63a2253` and merged `main` in, but did not re-request review, so the Request changes still blocks it); German (issue 1) and French as before.

**Earlier that day, 2026-11-16 (work iMac): Russian PR 22 (lessons 2–4 as one word bank) sent back for lost glosses; lesson 1's lost gloss fixed (PR 24).** PR 22 (`vocabulary-word-bank-2-4`, `64caf05`, by the author) is content only (nine files under `lo-config/`, no engine, block type or `src/` change) and meets E63: no repeated word, `усло́вия` and `вре́дный` written once under two topics, every topic declared and used, each `only` matching the 2015 list the word came from, every recording present; CI 5/5. Compared field by field with the two 2015 lists it replaces, it loses information: 9 words are in both lists with different glosses, and the word bank keeps the semantic gloss and drops the A–Z one (lesson 2: разрешено́ "permitted", повыша́ть/повы́сить "to increase"; lesson 4: положи́тельные эмо́ции "positive emotions", отрица́тельные эмо́ции "negative emotions", засто́лье "feast", and four that differ in punctuation or case). The same check on lesson 1 (our commit `3a95a09`, merged in PR 21) found one: глава́ семьи́ lost "head of the family". Fixed by the maintainer in PR 24 (`e312305`, merge commit, 12:36 UTC; lesson folders have no code owner, so no approval was needed; course gate 2,834 unit passed, 1 skipped; 186 e2e passed, 9 skipped). PR 22 review posted as **Request changes** (11:03 UTC): the author reads each lesson's two 2015 lists side by side with the new word bank, chooses or combines each pair of glosses, and corrects the PR description, which says no gloss changed. Not blocking, noted in the review: recordings no longer referenced stay in `public/` and ship in the build (lesson 1: 32, lesson 2: 49, lesson 3: 72, lesson 4: 78); the topic headings are new and need a native speaker's check; the block title "Vocabulary" may suit all four lessons. **Rule (maintainer, 2026-11-16):** restructuring content must not lose information. Compare old and new field by field (term, gloss, recording, `only`, topic); where two 2015 sources disagree, list every difference instead of keeping one side, and the author checks the 2015 original side by side. Issue 23 (course previews) still has no pull request; the Russian course's Pages is off, so it is not on https://lc-elearn.github.io/, which lists only repos with Pages on. French (`lc-french-academic-reading`, same author) has no 13 Nov update issue; not acted on. **No course has Pages on yet**, and the maintainer cannot change that alone: `pages.yml` is in `.github/` (code owner `@pedbad`, no self-approval, no admin bypass), so each author has to open their update pull request first; switching Pages on before that would put a card on the landing page that links to a 404. **Reminders posted (maintainer-approved wording, facts only):** Russian issue 23 (open the update PR; revise PR 22) and German issue 1 (update waiting since 9 Nov, 173 template commits behind). Spanish issue 4 not reminded again: already nudged the same day. Template PR 125 (organisation profile README, from another session) is green but behind `main`. **Next:** the author revises PR 22; the author opens issue 23's pull request, the maintainer approves, the author merges it with a merge commit, then Pages is switched on (ORGANIZATION step 6) and `pages.yml` and the landing page's `publish.yml` are run once by hand; a later PR removes the unused recordings from all four lessons.

**Earlier, 2026-11-13 (MacBook Pro, home): GitHub Pages previews (E65) live for the template and the landing page; three course syncs waiting on their authors.** PR 122 merged with Rebase and merge at 17:13 UTC (`main` `3371438`): `pages.yml`, `src/build/debug-pages-in.ts`, `scripts/check-no-debug-pages.ts`, the DEPLOY and ORGANIZATION notes, spec and plan (gate on the branch: 2,818 unit tests passed, 1 skipped; 162 e2e passed, 9 skipped). Pages is on for the template (source: GitHub Actions); run 43470844920 succeeded and https://lc-elearn.github.io/lc-base-template/ serves all 8 pages (home, `example.html`, the six debug pages) with relative asset paths and no console errors. The new public repo `lc-elearn/lc-elearn.github.io` is live at https://lc-elearn.github.io/: the landing page with the template card, `robots.txt` `Disallow: /`, a noindex meta, an hourly refresh (`publish.yml`), 40 tests. Review changed three rules beyond the spec: only a repo's own data problem skips it (missing or invalid `course.json`, no commits on the default branch, a second template repo); any other API failure (403, 429, 5xx, network) fails the run so the last good page stays up; and if no course is readable while some were skipped, the build fails (`src/guard.ts`) instead of publishing an empty page. Its README notes that GitHub pauses scheduled workflows after 60 days without commits. **Gotcha:** GitHub switches Pages on by itself for an `<org>.github.io` repo, in legacy (branch) mode, and published the README; its legacy build finished after the first Actions deploy and overwrote it. Fix: `gh api -X PUT repos/lc-elearn/lc-elearn.github.io/pages -f build_type=workflow`, then run `publish.yml` again. **Course syncs** (template `3371438` merged into each `sync-template`, each through the full gate, pushed): Russian (`lc-russian-basic-vocabulary`, Bagnall) 9 template commits, `cdab732`, issue 23 (gate 2,838 unit passed, 1 skipped; e2e 185 passed, 9 skipped; one Firefox test on the accommodation page failed once on an mp3, `NS_ERROR_PARSED_DATA_CACHED`, then passed 3 of 3 reruns: flaky, unrelated); Spanish (`lc-spanish-essentials`, erb36) 66 commits (E62, E63, E65), `1501af7`, issue 4; German (`lc-german-basic`, stc25) its unopened `sync-template` of 9 Nov got the 66 new commits merged in at `e6124b4` (plain push, no force), comment added to issue 1. Spanish and German have no lessons of their own yet. French is not synced: its author has not started. The maintainer cannot open these pull requests: ruleset B needs the code owner (`@pedbad`) to approve and GitHub forbids self-approval; opening them from the backup account `pedbad-uol` was considered and declined (ORGANIZATION "If `pedbad` cannot be used" calls that self-approval). **Next:** each author opens their pull request (Russian on Monday), the maintainer approves, the author merges with Create a merge commit, then the organisation Owner switches Pages on per course without asking the author (decided 2026-11-16) and the card appears on the landing page.

**Earlier that day, 2026-11-13 (work iMac): the long-term fix and Russian lesson 1's word bank go to the Russian course.** PR 120 (the fix below) merged with Rebase and merge at 11:04 UTC: `c6dac30`, then this TODO note as `b2fd49b`. A fresh Russian `sync-template` (`3a95a09`) merges template `b2fd49b` with `--no-ff` on `main` `5d2f5f8` (clean; only the four template files changed), then adds one course commit, `feat(lo-01): show the vocabulary as one word bank` (maintainer decision): the two 2015 lists (semantic, 55 terms; alphabetical, 63) become one vocabulary block with topics, letter headings and the self-test, 86 entries. Terms in both lists are written once and keep the semantic recording; the 23 only in the semantic list are `only: "topics"`, the 31 only in the alphabetical list `only: "alphabetical"` with their own recording; `03b-vocabulary-alphabetic` is removed. The four topic headings (Marriage and weddings, Family roles, Divorce, Society and attitudes) are new, since the 2015 list has none, and the issue asks the author to check them. Near-duplicates that differ only in spacing or wording between the two lists (`(с +Instr)` and `(с + Instr)`) stayed separate entries. Full gate passed in the course with its own lessons: 2,829 unit tests and 1 skipped, coverage bars met, the build, 180 e2e with 9 skipped. Issue 20, "Template update ready (13 Nov 2026, vocabulary fix and lesson 1 word bank)", assigned to its author, its link pre-filling `Closes #20` (wording approved by the maintainer). **Next, in order:** (1) the author opens the pull request from issue 20's link, the maintainer approves once the five checks pass, and the author merges it with a merge commit; (2) the author merges `main` into PR 8 and `lo-04-2015-shape`; (3) lessons 2–4 as one word bank each, the same way; (4) the same template update for Spanish, French and German. **Still open:** each Russian lesson's `<h1>` overlaps the title lettering drawn into its hero art; the hero has no option to keep the title off the image (`LoHeroSchema`: `src`, `alt`).

**Earlier that day, 2026-11-13 (work iMac): a long vocabulary term no longer pushes the glosses out.** Found by previewing Russian lesson 1 as one word bank (local only, not pushed to the course): item 52, _относи́ться/отнести́сь (к + Dat) КАК (…)_, made the term column (`max-content`) wider than the block, and the accordion's clipped edge cut the English glosses off by about 50px. The column is now `fit-content(50%)` beside `minmax(0,1fr)` (`src/lo/blocks/VocabularySections.tsx`), so a term longer than half the block wraps; every vocabulary block, word bank or plain list, gets it with the next update. New e2e test in `e2e/vocabulary-word-bank.spec.ts` (fails before the fix: glosses 897px past the edge). Full gate passed: 2,814 unit tests and 1 skipped, coverage bars met, the build, 162 e2e with 9 skipped. **Since:** merged as PR 120, and sent to the Russian course; see the paragraph above.

**Earlier that day, 2026-11-13 (work iMac): the Russian course's template update is ready.** Template `24c96cc` (E62, E63, the hidden-word fix, PR 117's docs and PR 118's several topics) was merged with `--no-ff` onto the Russian course's existing `sync-template` (`77773a5`, on top of `71a03c8`, the unopened text-check update of issue 17) and pushed, so issue 17's link now brings both. The merge was clean and changed no course file. The full gate passed in the course with `ru` and its own lessons: 2,829 unit tests and coverage, the build, 177 Playwright tests passed with 9 skipped (one failure in a first run did not recur in two reruns), 114 on `DEBUG=1`. A first merge, of `a4e7a8b`, failed the build on lesson 2's repeated _условия_ and _вредный_, which is what PR 118 fixed. A comment on issue 17 says what the link now brings (wording approved by the maintainer). **Next, in order:** (1) the course's author opens the pull request from issue 17's link, the maintainer approves once the five checks pass, and the author merges it with a merge commit; (2) the Russian lesson 1 worked example (spec §7) on a branch for the author; (3) the same update for Spanish, French and German.

**Before that, 2026-11-13 (work iMac): two word-bank changes found against the real 2015 Russian content (maintainer decision), merged as PR 118 (`24c96cc`).** (1) The duplicate-term rule now applies only to a word bank (`topics` declared or any `only`); a plain `items` list may repeat a term again, so the Russian course's lesson 2 builds as in 2015 (W3). (2) An entry's `topic` may be a list of ids, so a word taught under two topics (2015 units 2 and 9) is written once and shown under each; A–Z shows it once. Self-test reveals are tracked per entry (revealing one copy of a multi-topic entry reveals both; plain-list entries that share a spelling stay independent), and focus goes to the copy pressed. Spec §11.

**Earlier, 2026-11-13 (work iMac): E62 and E63 merged, the hidden-word fix too, template issue 108 closed.** Tap anywhere on a row to hear it (E62) is PR 114 (`b7fbdf0`, 2026-11-12 20:59 UTC, rebase merge); the vocabulary word bank (E63) is PR 115 (`0d0a8f3`, 2026-11-12 22:24 UTC); and PR 116 (`7a15d2f`, 2026-11-13 01:17 UTC) fixed the self-test so that hiding a side no longer moves the other column: a hidden word stays as an invisible, `aria-hidden` placeholder (spec §11, `e2e/vocabulary-word-bank.spec.ts`). Issue 108 was closed as completed on 2026-11-13 01:18 UTC, after a reply explaining what was built. The old behaviour is kept (W3): a vocabulary block with only `items` is still one sortable list with Semantic and Alphabetical buttons, second press reversing, as French uses it. What an existing course sees after its next template update: the button group is announced "Choose a view" (was "Sort the vocabulary"); A to Z ignores leading punctuation; `lang` sits on a span around the term, not on the `<dt>`; an unknown key on an entry fails the build. **Open, not started:** **E64**, the pressed-toggle hover contrast (below). **Next:** a template update (a `sync-template` branch and an issue) for the four courses, Russian first; then the Russian lesson 1 worked example (spec §7) on a branch for the course author; lessons 2 to 4 follow it.

**Last of that day, 2026-11-12 (work iMac): one word bank per lesson (E63) built, then merged (PR 115, `0d0a8f3`).** The vocabulary block is now a word bank: each word or phrase written and recorded once, shown by topic (`topics`, `topic`) and A to Z (`only` keeps an entry to one view), with optional centred letter headings from the course language's collation and an optional self-test (`Hide {language}` / Hide English, Reveal word by word). Off by default: a block with only `items` renders as before. Block `options` are now checked per block type at load, and a block's `labels` reach its renderer. An unknown key on an entry now fails the build, naming the entry and the key (maintainer decision; Russian lessons 1–4 were checked first). The A–Z sort now ignores punctuation, so existing courses' entries that start with punctuation sort by their first letter. Two more changes reach existing courses' vocabulary blocks: the speaker's visible name now comes from the `vocabularyListen` string, and `lang` moved from the `<dt>` to a span around the term text. The example lesson shows all of it. Answers template issue 108, differently from what it asked (W4: no `sort: false`). Spec and plan: `docs/specs/2026-11-12-vocabulary-word-bank-design.md`, `docs/process/2026-11-12-vocabulary-word-bank-plan.md`. Full gate on the branch: 2,797 tests passed and 1 skipped, coverage bars met, 153 e2e passed with 9 skipped, 114 debug e2e passed; bundle JS 134.61 → 137.22 kB, CSS 18.01 → 18.05 kB (budgets 140 / 19). **Not fixed here, its own task:** a pressed (filled) `buttonVariants` toggle under the mouse is 3.54:1 in light mode (`hover:bg-primary/80`), every such toggle, not only this block's. **Since:** merged as PR 115 (`0d0a8f3`, 2026-11-12 22:24 UTC), see the 2026-11-13 paragraph above. The first half of this paragraph is the state on the branch; the pressed-toggle contrast it names is now E64.

**Later yet, 2026-11-12 (work iMac): tap anywhere on a row to hear it (E62) built, then merged (PR 114, `b7fbdf0`).** A row that carries its own recording now plays it when clicked or tapped anywhere on the row, not only on the small speaker: the vocabulary block and six engines (inline-gap, text-entry, phrase-reorder, drag-fill-gaps, word-spot, line-match on phones), all through one helper, `src/audio/row-clip.ts`. The speaker stays the keyboard path; flashcards and memory match are unchanged, since a tap there turns the card. The row hover now snaps instead of fading (D8), which also removes the vocabulary block's old fade; text-entry's table rows keep shadcn's own fade, as before. Spec and plan: `docs/specs/2026-11-12-row-click-audio-design.md`, `docs/process/2026-11-12-row-click-audio-plan.md`. Full gate on the branch: 2,694 tests passed and 1 skipped, coverage bars met, 138 e2e passed with 9 skipped, 114 debug e2e passed. **Since:** merged as PR 114 (`b7fbdf0`, 2026-11-12 20:59 UTC); the word bank (E63) then reused the helper.

**Even later, 2026-11-12 (work iMac): a team-status skill (E61) merged.** The maintainer's periodic look across the courses is now a Claude skill, `.claude/skills/team-status/`: ask "team status" in the template and it reports one table of open issues, open pull requests (CI, review, why one is blocked), merges in the last 14 days, each course's drift behind the template, and who each item waits on. Read-only. Merged as PR 111 (`15fb48f`). Its first run, the same day: Spanish PRs 2 and 3, French PR 4 and Russian PR 16 green and waiting on the maintainer's review; Russian PR 8 blocked until approved again; German's issue 1 with no pull request yet; template issue 108 (vocabulary block request) not triaged. **Next:** the courses take the skill with their next update, where it stops and points to the maintainer (E61 below).

**Later again, 2026-11-12 (work iMac): guard i (E60) merged.** A ninth guard, text integrity (`src/guards/text-integrity.ts`), fails a lesson whose text holds a mistake an editor does not show: an accent stored as a separate mark, a mark with no letter under it, a Latin letter inside a Russian word, and, for a `ru` course, a stress mark off a vowel. Built from the Russian course's `check-learning-object` script, which needed it by hand. Run over every course first: no hit today, and the 33 stray marks of Russian lesson 2 before its fix are caught. Merged as PR 109 (`1e201e8`). **Update branches pushed the same afternoon**, each merging template `43094ee` with `--no-ff` and each passing the full gate and the `DEBUG=1` suite first: Spanish `5054059` and French `68523ca`, the heads of PR 3 and PR 4, whose approvals the push reset (case R11), and German `88a3d80`, on top of the `sync-template` each already had (2,640 tests, 138 e2e with 9 skipped, 111 debug e2e); Russian a fresh `sync-template` from `main` `7a255b1` (`71a03c8`; 2,655 tests, 156 e2e with 9 skipped, 111 debug e2e). All four merges were clean, and no course file changed; Spanish, French and German now match template `43094ee` exactly. A comment saying the same link now also brings this update, its wording approved by the maintainer, went on Spanish issue 1, French issue 3 and German issue 1; Russian has issue 17, "Template update ready (12 Nov 2026, text check)", assigned to its author. **Next, in order:** (1) Once the checks pass on the new heads, the maintainer approves Spanish PR 3 and French PR 4 again and their authors merge them with a merge commit; German opens its pull request from issue 1's link. (2) Russian's author opens the pull request from issue 17's link and, once it merges, merges `main` into PR 8 and PR 16; then `check-learning-object` can drop its accent, Latin-letter and missing-file checks, keeping the card-and-banner rule (E60 below).

**Later still, 2026-11-12 (work iMac): Russian lesson 4 (PR 8) approved.** The 10 Nov hold asked for the dropped typed-answer alternatives back; its author restored lesson 4's four on PR 8 (`5ae3544`: в кругу семьи, говорят тосты, состоятельные, богатые), lesson 3's three in PR 11 and ten more in lessons 1 and 2 in PR 12, and listed lessons 1–3's vocabulary alphabetically first in PR 13, as lesson 4 does; PRs 11, 12 and 13 are merged, `main` `7a255b1`. Checked before approving: PR 8 adds no engine and no block type. Its 16 exercises use five engines the exercise showcase already proves (`flashcards`, `drag-fill-gaps`, `inline-choice`, `inline-gap`, `reading`), and its blocks are lessons 1–3's (`intro`, `outcomes`, two `vocabulary`, `tabs`, `sources`). The one new piece is the course's own `check-learning-object` skill, a script that finds stray stress accents and Latin letters inside Russian words, which no template guard checks (it caught lesson 2's `(на ́ Acc)`). Not raised with its author yet: its missing-file check repeats guard d, and the reason it gives (guard d blind on Windows until PR 86) no longer holds; and its line in `STRUCTURE.md`, a template file, may conflict at the next update. Head `9d85f07` contains the 11 Nov update (`e3f16be`), so lesson 4 loads under E59's check on option keys, and the five checks are green on it. Approved at 11:51 UTC, pinned to `9d85f07`, replacing the "changes requested". It cannot merge yet: it is behind `main`, the course's rules require an up-to-date branch, and the push that brings it up to date dismisses the approval (case R11). Lessons 1–4 are still not in the 2015 shape: the parts of each exercise stand as separate exercises (14 in lesson 4) rather than exercise sets (E57), and the credits are a section with a `sources` block, not the footer popup (E56). **Next, in order:** (1) Its author merges `main` into PR 8; once the checks pass on the new head, the maintainer approves it again and the author merges it with a merge commit. (2) The author rebuilds lessons 1–4 in the 2015 shape (the 11 Nov step 2), in one pull request after PR 8 merges.

**Later, 2026-11-12 (work iMac): Spanish's update approved, German begins, and a rule for AI-made media.** Spanish's author opened PR 3 from issue 1's link (10:50 UTC, `Closes #1`): pilot case R13. The same checks as French: six merge commits are the only commits that are not the template's (`c1e06d4` to `af192c0`, one per template update from `7bfb378` to `41f1e56`), the course's `main` is still `c2e6cbe` with no lesson of its own, so no lesson file changed, the branch's tree is identical to template `41f1e56`'s, only a merge commit is offered, and the five checks are green on `af192c0`. Approved at 11:25 UTC, pinned to `af192c0`. R13 passes once its author merges it and `git merge-base --is-ancestor 41f1e56 origin/main` exits 0. German's author has the lessons and `course.json` on a local branch, uncommitted, and asked first about media made with AI tools (synthetic speech from a consumer read-aloud service, generated images styled on old course headers), the course's icons, where the scripts that build the lessons belong, and a change to `vite.config.ts`. The maintainer's reply, drafted the same day (not yet sent when this was written): take the update from issue 1 before any lesson; regenerate or record the audio; images allowed under the new rule, sample first; keep the template's icons; scripts outside the course repo; the `vite.config.ts` change as a Template request. **New rule:** CONTRIBUTING's media rule now covers media made with an AI tool: allowed only when the tool's terms let us publish its output, credited as AI-generated in the lesson's Credits popup, with no Cambridge branding, its tool and prompt recorded outside the repo, and a sample shown to the maintainer before a course's first.

**Update, 2026-11-12 (work iMac): Russian's update merged, French's approved, and pilot R1 opened.** Read on GitHub that morning. **Russian:** PR 10 (typed answers, E54) merged on 11 Nov (09:48 UTC) with a merge commit, `main` `b21e00e`. From issue 14's link its author opened PR 15, "Template update (11 Nov 2026, exercise sets and credits)" (`Closes #14`), at 09:21 UTC; `CODEOWNERS` requested the maintainer's review the same second. Checked before approving, on a fresh clone: base and head both in the course repo; head `6282270`, the merge pushed on 11 Nov, with no commit after it; its parents the course's current `main` (`b21e00e`) and template `40419ee`; no course-owned file changed (`course.json`, lessons 1–3, their images and audio); every other file identical to template `40419ee`; the five checks green on `6282270`. Approved at 10:11 UTC, pinned to that commit; its author merged it at 10:16 UTC with a merge commit, `e3f16be` (parents `b21e00e` and `6282270`), so `40419ee` is in the course's `main` and issue 14 closed. Russian has `40419ee`, not `41f1e56` like the other three: the difference is docs and one code comment, so it comes with the next update rather than a push that would dismiss the approval. Lesson 4 (PR 8) stays on hold under the maintainer's "changes requested" (10 Nov); PRs 11, 12 and 13, the author's own lesson fixes, are green and need no review. **French:** the same checks on PR 4: the only commits that are not the template's are the four merges (`459c73c`, `316cc50`, `220dd76`, `3b31f60`, one per template update since 9 Nov), the course's `main` is still `5fed0d5`, the branch's tree is identical to template `41f1e56`'s, and the five checks are green on `3b31f60`. Approved again at 10:14 UTC, pinned to `3b31f60` (the re-approval case R11 expects). French has no lesson of its own yet, and its `course.json` is still the template's Spanish default (its title, `languageCode` `es`); its author sets it before the first lesson. **Spanish:** its author opened PR 2, "test: pilot R1" (11 Nov, 09:29 UTC): one commit adding `lo-config/lo-01-test/` and one placeholder audio file under `public/audio/lo-01-test/`. The five checks passed, no review was requested, and it can merge: R1's expected result so far. R1 passes when its author merges it unaided, and ORGANIZATION's R1 row stays "pending rollout" until then. Spanish's update pull request (R13) is not opened. **German:** nothing open; its update pull request is not opened. **Next, in order:** (1) Its author merges French PR 4 with a merge commit; check it with `git merge-base --is-ancestor 41f1e56 origin/main`. (2) Russian's author merges `main` into PRs 8, 11, 12 and 13; lesson 4 has not yet loaded under E59's check on option keys, so watch PR 8's CI. (3) Spanish's author merges PR 2, and the maintainer records R1's evidence; Spanish and German open their update pull requests from issue 1's link.

**Update, 2026-11-11 (work iMac): exercise sets and footer credits (E56–E59) go to the courses.** Template issue 97, from the Russian course's author (filed 10:03 UTC, before E56 and E57 existed), asked for exercise groups in one accordion, blocks among exercises and a lesson Credits link, after the maintainer's review of lesson 1 asked for the 2015 layout. E56 and E57 already cover it: a set tab's `media` holds each dialogue, so blocks among exercises are not needed; stacked flash cards were not built, and a set of three tabs stands in. A fresh Russian `sync-template` (`6282270`, merging template `40419ee` with `--no-ff` on `main` `b21e00e`, clean) passed the full gate and the `DEBUG=1` suite (2,617 tests, 156 e2e with 9 skipped, 111 debug e2e) and was pushed, with issue 14, "Template update ready (11 Nov 2026, exercise sets and credits)", assigned to the author. A reply on issue 97 maps each request to E56 or E57, shows lesson 1 in the 2015 shape, and closed it; both texts approved by the maintainer. **Later the same day**, template `41f1e56` (E56–E59 and the docs fixes of PR 103) went onto Spanish, French and German, merged with `--no-ff` on top of the `sync-template` each already had (no new branch or issue), each passing the full gate and the `DEBUG=1` suite first (2,602 tests, 138 e2e with 9 skipped, 111 debug e2e): Spanish `af192c0`, French `3b31f60`, German `33e577d`. All three merges were clean. A comment saying the same link now also brings this update, its wording approved by the maintainer, went on Spanish issue 1, German issue 1 and French issue 3. French PR 4 took `3b31f60` as its head, which reset the maintainer's approval (ORGANIZATION step 6, case R11). **Next, in order:** (1) The author opens the pull request from issue 14's link, the maintainer approves, and the author merges it with a merge commit. (2) The author merges `main` into the open branches (PR 8, 11, 12, 13) and rebuilds lessons 1–3 in the 2015 shape: three sections, one set per tabbed accordion, the credits as a popup. (3) Once French PR 4's checks pass on `3b31f60`, the maintainer approves it again and its author merges it; Spanish (R13) and German still open theirs from issue 1's link, which now brings this update too.

**Update, 2026-11-11 (work iMac): typed-answer alternatives (E54) and the one-lesson course (E55) go to the courses.** **Done 2026-11-10, recorded here:** the Russian course's author merged its PR 4 (15:15 UTC, `6617e55`), then lessons 1–3 as PR 5, 6 and 7 (`main` `bf86884`); lesson 4 is PR 8, open, waiting for E54. E54 (`d3b1cde`) went onto a fresh Russian `sync-template` (`3112b25`) with issue 9, "Template update ready (10 Nov 2026, typed answers)", from which the author opened PR 10 on 11 Nov (09:05 UTC). **Update branches pushed 2026-11-11**, each merging template `d33ecb5` (E54, E55 and the docs since) with `--no-ff` on top of the `sync-template` each already had (no new branch or issue), each passing the full gate and the `DEBUG=1` suite first: Spanish `1aa9318`, French `220dd76` and German `2be7b44` (2,478 tests, 111 e2e with E55's nine `home: "lesson"` tests skipped on a landing build, 105 debug e2e), and Russian `d4ba9ab` (2,493 tests with its own lessons, 129 e2e, 105 debug e2e). All four merges were clean: no course file overlaps the template's changes. French's PR 4 and Russian's PR 10 took the new commits as their head. The push dismissed the maintainer's approval of French PR 4 (ORGANIZATION step 6, case R11); once the checks passed on the new heads, the maintainer approved French PR 4 and Russian PR 10 (09:40 UTC). No new issue was opened. A comment saying the same link now also brings this update, its wording approved by the maintainer, went on Spanish and German issue 1, and a note on Russian PR 10 lists the author's steps after it merges (step 2 below). E55 applies to no course yet: none has exactly one lesson of its own. **Next, in order:** (1) Their author merges French PR 4 and Russian PR 10 with a merge commit; Spanish (R13) and German still open theirs from issue 1's link, which now brings this update too. (2) Once PR 10 is merged, Russian's author restores the seven `|` alternatives in lessons 3 and 4 (lesson 4 on PR 8), checks lessons 1 and 2 against the 2015 units, and merges PR 8.

**Update, 2026-11-10 (work iMac): the CEFR grid goes to the courses, and a Windows fix follows.** **Done 2026-11-09, recorded here:** the Russian course's author took the 9 Nov update in both their courses: PR 2 in each, which they opened, the maintainer approved (14:31 UTC) and they merged with a merge commit (14:37 UTC; French `main` `5fed0d5`, Russian `4a93a61`). These are the first template updates merged in a course by step 9's route; R13 (Spanish's) has not run. **Update branches pushed 2026-11-10**, each merging template `0ca46ea` (E52) and each passing the full gate first (2,382 tests, 108 e2e): German (`f9077f0`) and Spanish (`626bb2a`) on top of their unopened `sync-template`, with a comment on each course's open issue 1; French (`459c73c`) and Russian (`bc0c3d1`) on a fresh `sync-template`, each with a new issue 3, "Template update ready (10 Nov 2026)", assigned to their author, who opened PR 4 in both that morning ("Template update (10 Nov 2026)", `Closes #3`). Russian's issue 3 was closed by hand (09:24 UTC) while its PR 4 is still open. **Template issue 85**, from the same author on Windows 11: `bun run guards`, and so the pre-push hook, fails on Windows (backslash paths). The fix is E53, PR 86, merged with Rebase and merge (11:24 UTC) as `0409ff9` once its CI passed; on `main` it has a new SHA, so use `0409ff9`, not the branch's `95aac09`. Until a course has it, authors on Windows use WSL; the two Windows guides in the shared folder said so that morning, and both carry Russian's update link. **Done later the same day:** `0409ff9` went onto `sync-template` in all four courses, merged with `--no-ff` on top of the branch each already had (no new branch or issue), each passing the full gate first (2,386 tests, 108 e2e): German `47b6737`, Spanish `9549723`, French `316cc50`, Russian `09be8e2`. All four merges were clean, and French's and Russian's PR 4 took the new commit as their head. A comment saying the same link now also brings the Windows fix, its wording approved by the maintainer, went on German issue 1, Spanish issue 1, French issue 3 and Russian PR 4 (its issue is closed). The maintainer approved both PR 4 (11:48 UTC) once their checks passed on the new commit; neither is merged yet. Issue 85 closed when PR 86 merged. PR 88 (`987c823`, `8ed9ef7`) switched the five inline path conversions to `toPosixPath()` and added ROADMAP item 8, a Windows CI job; no change in behaviour, so it waits for the next update to reach the courses. **The guides in the shared folder:** the WSL notice came out of both Windows guides (the maintainer's decision, before PR 4 merged); their section 0 now says that until the update is merged, `git push` from PowerShell is refused, and merging it needs only the browser. The Mac GitHub guide lists Russian's update link, not "nothing to do there". **Next, in order:** (1) The author merges each PR 4 with a merge commit; German and Spanish still open theirs from the issue's link (Spanish's is R13). (2) Once both PR 4 are merged, the Windows guides' section 0 can drop its PowerShell line. (3) The maintainer may post a one-line comment on issue 85 (closed) pointing its author to PR 4.

**Update, 2026-11-09 (work iMac): template tests now follow the course's language.** The Russian course's author found that four template tests fail once `course.json` sets a `languageCode` other than `es` (Russian is the first course to do so): `FlashcardsExercise.test.tsx` expected "Spanish" and `block-renderers.test.tsx` expected `lang="es"`, though the components already read `TARGET_LANG`. Reproduced on `main` with `"ru"`: exactly those 4 failed, 2,373 passed. Their patch, applied unchanged with `git am` (they stay the author), derives the expected code and name as the components do; the full suite passes with both `es` and `ru`. Merged as PR 78 (`f45a1c8`, then this note as `2687c8f`; its tree is the one PR CI tested). **Update branches pushed 2026-11-09**, each merging `2687c8f` with a merge commit and each passing the full gate first (2,377 tests, 108 e2e): `lc-russian-basic-vocabulary` got a new `sync-template` (`4fb1cd1`), also tested with `"ru"`. Spanish (`a0b8226`), French (`c3dd13f`) and German (`c56bc7f`) had the 2026-11-06 `sync-template` still unopened, so the new merge went on top of it as a plain push. One pull request per course now brings both `7bfb378` and `2687c8f`, from the same link. All merges were clean. **Next:** each author opens their course's pull request (`https://github.com/lc-elearn/<course>/compare/main...sync-template`; Spanish's is still R13), the maintainer approves, and the author merges with a merge commit; the Russian author then merges `main` into the open lesson branch. **Decided later the same day: update notices are GitHub issues, not email.** Issues were off on all four courses (forks start that way, though ORGANIZATION already planned a pinned "Deployments" issue per course); switched on, and issue 1, "Template update ready (9 Nov 2026)", opened in each course and assigned to its author, its pull request link pre-filling `Closes #1`. ORGANIZATION step 6 (switch Issues on, and read it back), step 9, COURSE_GUIDE and the sync recipe now say so; a template problem is an issue on the template. All five repos are public, so course issues are too. **Done later the same day:** a **Bug report** issue form on the template (`.github/ISSUE_TEMPLATE/bug-report.yml`, label `bug`), and blank issues switched off (`config.yml`, the maintainer's decision), so New issue offers only the two forms; COURSE_GUIDE's "When you are stuck" sends authors to it. The template now deletes a pull request's branch when it merges (repo setting, E33's open note). The first update pull requests were all named "Sync template", after the branch; the issue's link now also fills in a dated title, "Template update (9 Nov 2026)" (ORGANIZATION step 9, the sync recipe), from the next update on. Known edge, left as is: the language name goes into `new RegExp(...)` unescaped, so a name with brackets, such as "Serbian (Latin)", would break those two assertions.

**Update, 2026-11-06 (work iMac): a fourth course.** `lc-russian-basic-vocabulary`, forked from `bfa98f5` (push CI run 42234696595 green) and set up as ORGANIZATION steps 6–7 ("Done 2026-11-06" there). Read back identical to `lc-spanish-essentials`: merge settings, rulesets A and B, the effective rules on `main`, no `CODEOWNERS` errors. Team `russian-basic-vocabulary` with Write on that repo only; its author is the French course's author, who keeps the French team. No `sync-template` needed: it already has the lesson-image fix and the update-link docs.

**Update, 2026-11-06 (work iMac): course day, part 2.** All three authors accepted. Read back: each team holds its author alone (`pedbad` removed from the three teams, keeping admin on every repo as Owner), each author has Write on their own course and read elsewhere, and no invitation is pending. **Sync fork tested:** at 09:40 UTC the Owner pressed **Sync fork → Update branch** on `lc-french-academic-reading`. Ruleset A refused it (rule suite 4947813258: A's `pull_request` and `required_status_checks`, 5 of 5 expected, failed, as did B's `pull_request`; `non_fast_forward` and `deletion` passed; before `c2e6cbe`, after `0488f82`), and `main` stayed at `c2e6cbe`. This is evidence for step 9's "never Sync fork", beside pilot R10; no rules-pilot case has run yet. The lesson-image fix below merged as PR 74 (`7bfb378`). **Decided 2026-11-06 by the maintainer, as Owner:** the update to `7bfb378` is prepared in all three courses at once, not after R13 as ORGANIZATION's pilot gate says, so no author waits to add a lesson image; each takes step 9's route (the author opens the pull request, the maintainer approves, the author merges), and Spanish's still counts as R13. **Update branches pushed 2026-11-06:** `sync-template` (merging `7bfb378`) is on `lc-spanish-essentials` (`c1e06d4`), `lc-french-academic-reading` (`7510654`) and `lc-german-basic` (`3c1806d`); each author opens their course's pull request from `https://github.com/lc-elearn/<course>/compare/main...sync-template`. **Next:** the authors open those pull requests (Spanish's is R13), the author handoff on the pilot course, then R1–R12.

**Update, 2026-11-06 (work iMac): a lesson image needed the maintainer.** Rehearsing the
rules pilot on a local copy at `c2e6cbe`, before any case ran on GitHub, showed that any
image in a course's own lesson folder (`public/images/lo-01-test/hero.svg`) failed
`Lint, test, build`: `src/sandbox/app-assets.test.ts` required every image under
`public/images/` to be listed in `src/sandbox/app-assets.ts`, which `CODEOWNERS` gives the
maintainer. Every lesson with a picture would have waited for a code-owner review, against
the promise that a lesson-only pull request merges on green CI, and R2 would have failed.
**Fixed:** `isCourseLessonImage()` leaves a course's own lesson images (an `images/lo-*`
folder other than the example's, the `CODEOWNERS` boundary) out of that comparison; the
template's images, the example's and loose files are still listed. Shown on the same local
copy: a lesson image passes, a loose `public/images/` file still fails. The course repos
take the fix through step 9 (pilot R13), before R2.

**Update, 2026-11-05 afternoon (work iMac): course day, ORGANIZATION steps 6–7.** One step
at a time, each change approved before it ran and read back after. Starting commit `c2e6cbe`
(PR 72), its push CI (run 42010809276) green on all five jobs. Created in `lc-elearn`:
`lc-spanish-essentials`, `lc-french-academic-reading` and `lc-german-basic`, true forks of the
template (several forks into one organisation work, so no fallback); merge commits only,
head branches deleted, not a template, Actions enabled on the website (there is no API for
the fork button); rulesets A and B with empty bypass lists. Step 6's read-back is identical
across the three repos, `CODEOWNERS` errors none, the template's own settings unchanged;
GitHub's two added ruleset defaults are recorded in step 6. Teams `spanish-essentials`,
`french-academic-reading` and `german-basic`, each with Write on its own repo only; each
author invited as Member into their team (pending acceptance; who is in which team is kept
outside this repo). A colleague's old personal fork of the template was deleted by its owner.
The author guides gained a diagram of the checks, on the computer and then in CI, before the
checks step. ORGANIZATION step 6 no longer counts four courses. **Next:** the authors accept;
read back members, repo teams and invitations; remove `pedbad` from the three teams; the
author handoff; rules-pilot R1–R12 on one course before anyone merges alone.

**Update, 2026-11-05 (work iMac): the planned courses.** Three course repos are planned:
`lc-spanish-essentials`, `lc-french-academic-reading` and `lc-german-basic`, each with a
named author (who writes which is kept outside this repo); more will follow. `lc-french`
is no longer planned, and `lc-spanish`, `lc-english` and `lc-portuguese` were only
examples. **Naming rule:** `lc-<language>` for a language's one course,
`lc-<language>-<course>` when it has, or may have, several; the team is the same name
without `lc-` (ORGANIZATION "Decisions already made" and step 7). The French pilot
checklist is now [`COURSE_PILOT_CHECKLIST.md`](COURSE_PILOT_CHECKLIST.md), for whichever
course comes first. Nothing created on GitHub yet. **Guides:** the 2026-11-04 split is
done. The shared OneDrive folder "Projects - LANGCEN_Language Centre - Projects/github/" holds the
author guides (the Mac GitHub guide and the two Windows guides) and the people-and-courses register (`LC-eLearning-People-and-Courses.md`, which replaced `github-usernames.txt`); the
Maintainer guide is kept privately by the maintainer, not in the shared folder (moved
2026-11-05);
the old `projects/github-lc-elearn-guide/` folder is gone. PR 71 (`4209795`) recorded the
MacBook Pro switch.

**Update, 2026-11-04 evening (MacBook Pro): MacBook Pro switched.** ORGANIZATION step 3
done on this Mac, one step at a time: the clone at `~/Sites/lc-base-template` was clean
(`main` at `d8008f8`, nothing unpushed, no stash, no other branch); backed up first to a
`ditto` copy and a verified bundle in `~/Sites/` (both named
`lc-base-template-before-org-macbook-2026-11-04`, same SHA, `fsck` clean); tools checked
(Git 2.55.0, Bun 1.3.1, `gh` 2.101.0, Node 22.19.0) and `gh` logged in as `pedbad`;
`main` fast-forwarded to `c954c13` (no dependency changed); `origin` set to
`https://github.com/lc-elearn/lc-base-template.git`, fetched through it, and `gh`'s
default set to `lc-elearn/lc-base-template`. No local branch besides `main`, so none to
delete. **Both Macs are now switched.** The Feijoa font files are not in this clone
(`public/fonts/feijoa/` holds only its README), so local builds here use the Open Sans
fallback.

**Update, 2026-11-04 (work iMac): ORGANIZATION steps 1–5 done.** Following the GitHub
guide (OneDrive) one step at a time: steps 1–9 on the iMac (clean `main` at `d8008f8`, a
Finder copy and a verified bundle in `~/Sites/`, tools and `gh` account checked, CI run
41748325782 green on all five jobs), then `lc-elearn` created (Free, **LC eLearning**),
`pedbad-uol` added as Owner and read back, member privileges Read with repository
creation off (read back), the template transferred and read back (same SHA, 765 commits,
public template, Actions on, old address redirects), the iMac's `origin` and `gh` default
switched, protection read back unchanged, and the old address updated in the repo (PR 66,
merged as `c0855fe`, its push CI run 41823158944 green). **Tonight, MacBook Pro:** the guide's steps 1–9, then 20–21
(the `origin` URL and `gh` default); never create a repo named `lc-base-template` under
`pedbad`. **Found, not in any doc before:** the template has two forks,
`pedbad-uol/lc-base-template` (created 2026-10-12, probably a test: keep or delete after
checking it holds nothing needed) and a colleague's personal fork (created 2026-09-25, last
pushed 2026-10-21: does that course belong in `lc-elearn`?; its owner deleted it 2026-11-05). **Still to do before the
course day:** the authors' GitHub usernames (the request went out 2026-11-04), whether
anyone uses Windows, and the day itself. Tell the colleague who deploys from the template's ZIP the new
address (the old ZIP link redirects, but only while no `pedbad/lc-base-template` exists),
and check they add the Feijoa fonts, which the ZIP never holds (`DEPLOY.md` step 3).
Every rules-pilot case is still pending rollout.

**Later the same day (work iMac):** PR 67 (`ce4d43c`) recorded PR 66; PR 68 (`1c2aee7`,
push CI 41844764245 green) names `lc-elearn/<course-repo>` in `COURSE_GUIDE.md` and
`DEPLOY.md`. Every merged branch deleted; only `main` remains. The OneDrive folder now
holds only the three guides (handovers are emailed, not stored there). **The guides are
stale:** a read-only review found the main GitHub guide still describes the move as future
(steps 1–24, section O); the two Windows guides have no drift. **Decided:** the guides
hold only current instructions, no history, since no developer has them yet. Next guide
session: split the main guide into a maintainer guide (course repos, rulesets, teams,
invitations, pilot, template updates; the author table) and a Mac developer guide (with a
new tool-install part to match the Windows guides), back up the folder first. **No memory
sync between the Macs** (claude-mem is local to each); this file and the handover prompt
are the shared record.

**Update, 2026-11-04 (MacBook Pro):** `pedbad-uol` now has a passkey
(`github-pedbad-uol`, added 2026-11-04, synced through iCloud Keychain), tested by
signing out and back in with it, so both Owner accounts have one, and its recovery codes
are saved in the password manager, apart from `pedbad`'s: ORGANIZATION step 1's
preparation is done for both accounts. "Security keys" (a
second factor) was left unset on purpose: the passkey covers it, and a hardware key stays
an optional extra (ORGANIZATION step 1). PR 63 merged (`16c565b`, push CI green). All 16
merged branches were deleted from GitHub after checking each PR's merge commit is on
`main`; only `main` remains, and each PR page can restore its branch. **Still to do
before the day:** collect each author's GitHub username (with
their Cambridge email verified); ask whether anyone uses Windows; choose the day. Nothing
exists on GitHub yet; every rules-pilot case is pending rollout. The 2026-11-03 note below
is kept as it was written.

**Handover, 2026-11-03 (work iMac → MacBook Pro at home):** `main` is at `01e3827`,
after PR 60 (display name **LC eLearning**; LC means Language Centre), PR 61 (the
macOS Firefox privacy fix) and this handover, PR 62. CI is green on `01e3827`. On the
MacBook: `git switch main && git pull --ff-only`; no dependency changed. **Decided today:**
both Owner accounts sign in with a passkey on the Mac (ORGANIZATION step 1); `pedbad`
has one, `pedbad-uol` does not yet. **Working documents, not in the repo:** three HTML
guides in the maintainer's OneDrive (`projects/github-lc-elearn-guide/`, so both Macs
see them; corrected 2026-11-03, they are not on a Desktop), dated 2026-11-03: the GitHub guide (organisation
setup and the Mac developer tutorial) and two Windows companions (PowerShell, WSL). They
replace the v0.7.2 bundle (pamphlet, overview, CHANGES, CHECKLIST), which predates PR 60
and is superseded. The guides name the course authors, so they stay out of this public
repo. Checked against the repo on 2026-11-03 and corrected the same day (the backup Owner
invited first, the passkey required, R16 before the first deployment, `is_template` read
back, one branch and commit style: `lo-NN-slug`, `feat:`). Proposed, not decided: after
the move, bring the colleague setup into the repo as markdown, once the Windows routes
have been tried on a real Windows machine. **Still to do before the day:** add and test
the `pedbad-uol` passkey and save its recovery codes; collect each author's GitHub
username (with their Cambridge email verified); ask whether anyone uses Windows; decide
whether to delete the merged branches still on GitHub (`e41`–`e53`, `docs/firefox-macos-note`,
`docs/handover-2026-11-03`);
choose the day. Nothing exists on GitHub yet; every rules-pilot case is pending rollout.

**Handover, 2026-11-02 evening (MacBook Pro → work iMac):** `main` holds everything from
today, E41–E51, PRs 47–58 and this one; no open PRs, nothing unpushed. On the iMac:
`git switch main && git pull --ff-only`, then `bun install` (no dependency changed today,
so it should be quick). **Where the organisation move stands:** every maintainer decision
is made (ORGANIZATION "Decisions already made"); nothing exists on GitHub yet, no
organisation, fork, team or invitation. **Next:** choose the day of the move and follow
ORGANIZATION steps 1–9, starting with inviting `pedbad-uol` as backup Owner. All rules-pilot
cases (R1–R16) are pending rollout. The reader-facing pamphlet and overview (v0.7.1) are
**not in the repo**: they are on the MacBook's Desktop (`lc-elearn-docs-v0.7.1/`, with a
zip) and attached in that Claude session; copy the zip across if you want them at work.
Claude's memory notes (claude-mem) are local to the MacBook, so on the iMac this file and
ORGANIZATION are the record.

**Handover, 2026-10-20 (work iMac → MacBook Pro):** `main` is at `649e8ae` and matches
GitHub; CI is green there; no open PRs, and only `main` exists on GitHub. The one
leftover local branch on the iMac, `claude/e20-compare-slider-d7384f`, is already
squash-merged (PR #19) and holds nothing unsaved. On the MacBook: `git switch main && git
pull --ff-only`, then `bun install` only if `package.json` or `bun.lock` changed.

`main` is protected, so a PR merges by "Rebase and merge" once its CI is green
(`CONTRIBUTING.md`, "How a change reaches `main`"). The rebase gives every commit a new
hash on `main`, so cite the hash on `main` (`git log --oneline origin/main`) or the PR,
never the branch's.

- **`sources` block (§F5) is DONE** (2026-10-12, late): renderer, schema, example in
  `lo-00-example`'s new Sources section, CONTRIBUTING and llms.txt. Built with the
  tdd-guard **muted locally** (its API credit ran out; `Credit balance is too low`).
  Since 2026-10-14 the guard is **off by default** (§E3), so there is nothing to
  re-enable. Browser: checked
  2026-10-13 on the card layout (`81300b0`) at 320, 375, 768, 1024 and 1440 in light
  and dark: no horizontal scroll, cards stack below 1024 and sit two-up from 1024, and
  axe scoped to `#sources` reports no violations at any width.
- **Tabs on phones (§F3) is DONE** (2026-10-13): below the block's `@3xl` width the tab
  row gives way to the shadcn `Select`. It cost 21.8 kB of JS, and the maintainer
  raised the JS cap to 140 kB (`docs/TOOLING.md`, "Bundle budget").
- **After the organisation move (item 31 above), ask the maintainer what is next.**
  Candidates: §F2 (the remaining tabs-panel entries), §F6 (further components), or a
  Deferred item. The §E2 queue (`2026-10-12-team-workflow-handover.md` §3, "Next, in
  order") is done up to its last item, the move itself (E8, E4, E7, E5).
  **Budget first:** the headroom is in `docs/TOOLING.md`, "Bundle budget" (about 1 kB of
  CSS on 2026-10-16), so any new rule in `main-*.css` needs a lever before it lands (a
  lazy per-feature sheet imported by the component that needs it).

**Browser verification:** first choice since 2026-10-14 is the repo's own suite,
`bun run build && bun run test:e2e` (Chromium, Firefox, WebKit; `docs/TOOLING.md`,
"Browser tests"); add a spec there rather than a one-off script. For an ad-hoc look,
the in-app browser pane stays hidden (no window focus, so focus events never fire and
transitions stall): drive the installed Playwright browsers from a throwaway spec in
`e2e/` that you delete afterwards. The Playwright MCP needs a browser extension that
is not installed. **Known, 2026-10-16:** on the MacBook Pro (macOS 27.0.1) Playwright's
Firefox 155 (`@playwright/test` 1.63) will not start, "Could not find profile folder",
even by hand and outside the sandbox, so the local suite runs 72 of 108 there and CI's
Ubuntu run is the Firefox check. Still so on 2026-10-20 after
`bunx playwright install --force firefox` (a fresh v1543 download), both inside a
Claude Code session and from the maintainer's own Terminal. Not the temp folder either:
with `TMPDIR` pointed at a folder under `~` or under `/private/tmp`, Playwright made the
profile there and Firefox still could not find it, while `firefox --version` runs. The
work iMac runs Firefox fine (all 108, and the 27 debug specs, 2026-10-20) on macOS
26.6.2, the same arm64 and the same Playwright, so macOS 27 is the likely cause (both
versions from the maintainer's machine audit). Recheck on the next Playwright upgrade.
**Fixed 2026-11-03 — not macOS 27, not Playwright:** macOS privacy protection
blocks `~/Library/Application Support/Firefox` (the installed Firefox's folder;
`ls` on it says "Operation not permitted", outside the sandbox too). Firefox opens it
before the `-profile` folder, so every launch failed. A copy given its own folder name
(`Profile=` in an `-app` ini) started; the same copy without it did not. Full Disk
Access for the app that runs the tests fixed it: 36 of 36 Firefox specs pass on the
MacBook Pro (`docs/TOOLING.md`, "Browser tests").

---

## A. Guards — 0 of 10 open — all ten guards live

Guards **a** (config-schema, 19), **b** (naming + render-mirror, 20), **c** (asset-path,
21), **d** (asset-existence, 22), **e** (registry, 23), **f** (token integrity, 24),
**g** (CSS layer discipline, 25), **h** (semantic DOM, 26), **i** (text integrity, E60,
added 2026-11-12) and **j** (logical properties, E67's PR 4, added 2026-12-13) are all
done. **Section A is
closed** — nothing here is open, and the per-guard notes below are kept only because each
records a rule that is narrower than the spec sentence it came from, and that is worth
reading before touching the guard or the code it protects.

The ritual every one of them followed, the ninth (i) and tenth (j) included: **write a
deliberately-broken fixture first, prove the guard blocks it, then make the real repo
green** — and plant a real violation in source once, to see how many other test files stay
quiet. A guard that was never seen to fail is a guard that might be asleep.

**Guards a–g read SOURCE; h reads RENDERED output** and is the only one that does. It
still needs no `dist/` — see §A-h.

### A-h — guard h (semantic DOM) — **DONE 2026-09-07, `99cd77d`**

`src/guards/semantic-dom.ts` + `html-source.ts` (the rendered-markup reader) +
`rendered-markup.tsx` (the 26 documents it validates), 84 tests. Half of guard h was
already live and CI-enforced before any of it: `eslint-plugin-jsx-a11y` is wired into
`eslint.config.js`. What this added is the half spec §95/§309 names — a checker over
rendered output — because jsx-a11y reads one JSX file at a time and every §17 clause is a
property of the ASSEMBLED page.

**The surface was already clean.** Both pages match §17 exactly, all 15 engines are clean,
and the one real defect (`SpeakerSvg` with no `aria-hidden`) was fixed in `1ce0275` before
the guard existed. So the expensive half was NOT flagging correct code:

- **A control can be named by a `<label for>`, and 17 are.** shadcn's select trigger is a
  `<button>` with a placeholder and no text; `select` and `line-match` give it an
  `sr-only` label, which is legal because `<button>` is labelable. A name rule that knows
  only `aria-label` and text content flags every blank in the repo.
- **An `aria-hidden` control needs no name** — Base UI's five visually-hidden mirror
  `<input>`s exist so a styled select submits with a form.
- **A `<table>` is judged by its headers, not its looks.** `dictation`'s two `<th>`s are
  `sr-only`, which reads as a layout table and is the opposite. The check is "has a `<th>`
  or `<caption>`, and is not `role="presentation"`".
- **`tabindex="-1"` is not a defect** — it is on `main` (skip-link target) and all four
  section `h2`s (lesson-nav focus targets), deliberately.
- **A fragment is not a page.** 24 of the 26 documents are single engines with no `h1` and
  no landmarks; `conjugation` legitimately opens at `h3`. The page-scope rules apply only
  to pages.

**Three decisions, all taken against the obvious answer:**

1. **No jsdom, so no axe-core.** It would reverse the deliberate node-env choice recorded
   in `docs/TOOLING.md` for the whole suite, and the suite already renders to strings. A
   string is all a §17 checker needs. axe's WCAG rule coverage remains a separate later
   decision, not a side effect of this one.
2. **No new dependency either** (this reversed the survey's first answer, which preferred
   `html-validate`). There is **zero `dangerouslySetInnerHTML` in the repo** — all four
   grep hits are comments saying so — so every byte of markup is React-emitted and the
   "w3c" half of "w3c + a11y" is guaranteed by construction: React cannot emit unclosed
   tags or invalid nesting. What is left is bad SEMANTICS, and no off-the-shelf ruleset
   expresses "one `<article>` per accordion" or "`section` count == `h2` count".
3. **All 15 engines, not the 2 a default build prerenders.** `example.html` prerenders
   `select` and `radio-quiz`; the other thirteen live behind `DEBUG=1` (the flag was named
   `SHOWCASE` until 2026-09-08; both names still work) and appear in no
   built page. A guard over the pages alone would have covered 2 of 15 while reading as
   though it covered the lot — guard d's staleness lesson exactly.

**It needs no `dist/`, which is why it passes on a clean checkout.** The pages are rendered
in process from the same component trees `scripts/prerender.tsx` uses, with the same loader
— and the result is BYTE-IDENTICAL to the body it writes into `dist/` (23007 and 7324
bytes, verified against a fresh build). Reading `dist/` would be strictly worse even when
it exists, because a stale `dist/` validates last week's markup and passes. The `<head>`
is the only thing `dist/` adds and it carries no §17 surface; `<html lang>` is checked in
the source `index.html`.

**Native-first was narrowed to what rendered output can decide**, and the lint route was
tried and rejected rather than assumed: `jsx-a11y/prefer-tag-over-role` is not in
`flatConfigs.recommended`, and enabling it fires 16 times — every hit `<p role="status">`,
the result slot every engine renders, which it wants as `<output>`. That swap changes
nothing an assistive technology does. What guard h keeps is the real defect: an
interactive ARIA role that cannot take focus, or has no name.

**Verified by re-planting the `1ce0275` defect.** `bun run lint` passed CLEAN on it — so
jsx-a11y offers no coverage there — and **84 other test files stayed green**, which is the
proof the failure was otherwise silent. It fired on 5 engine fragments no test had ever
covered, which is decision 3 paying for itself. Two other plants (a section `h2` → `h4`,
and the nav toggle's `aria-label` stripped) were caught by guard h AND by the colocated
`PageLayout.test.tsx` / `Header.test.tsx`, so they are not evidence for h — worth knowing:
the shell is well covered, the engines' markup was not.

Floors assert both pages, all 15 engine keys against `EXERCISE_TYPE_KEYS`, 24+ fixtures and
plausible control/icon/id/heading totals, so a renamed fixture or a moved page fails loudly.

### A-f — guard f (token integrity) — **DONE 2026-09-07, `df6c987`**

`src/guards/token-integrity.ts` + 27 tests, plus `src/guards/css-source.ts` — the
stylesheet reader f and g share. The survey banked in this section was the expensive
half; the code fell out of it.

What the rule turned out to be, since the naive reading is wrong three separate ways:

- **px is a PROPERTY ALLOWLIST, not the blanket ban spec §138 reads as.** Legitimate on
  `border*`, `outline*`, `box-shadow`, `backdrop-filter`, `perspective`, `transform`,
  and in a `@media` prelude. 44 of the repo's 52 sites are 1–4px hairlines and focus
  rings where rem would actively be wrong.
- **A px inside a token-referencing `calc()` is allowed.** The four
  `calc(var(--radius) ± 4px)` sites go THROUGH the token — a derivative offset, not a
  bypass. This was the survey's biggest reversal, and a guard without it would have
  flagged four correct sites on day one.
- **A px in a custom property is allowed; a hex in one is not.** Naming a raw value is
  what a token IS, so `--hairline: 1px` is a component-level token (§136). Layer 1 is
  `palette.css` alone, so `--card-tint: #f0f0f0` is still the drift this guards.
- **Hex is banned everywhere except `src/styles/palette.css`.** One file-scoped
  exemption matching that file's own header, not a per-value allowlist.
- **`src/components/ui/` is exempt from the markup half.** shadcn regenerates it. A
  bracket group followed by `:` is a Tailwind VARIANT, so `min-[980px]:hidden` reads as
  the media query it is.

**Mechanism was decided, not inherited: Vitest.** Stylelint's
`declaration-property-unit-allowed-list` cannot express the token-referencing `calc()`
exemption and cannot see the TSX half at all, and a split rule would have made
`bun run guards` a half-truth. Nothing was added to `stylelint.config.mjs`; its comment
now records why, so nobody re-adds it.

**Repo was already clean**, as surveyed. Verified by planting `padding: 24px` in
`home.css` and `color: #cdd2d8` in `flashcards.css` — 82 other test files stayed green,
which is the proof the failure was otherwise silent — then `p-[24px]` and
`style={{ color: '#ff0000' }}` in `LineMatchExercise.tsx`, with `min-[980px]:block` on
the same line correctly ignored. Floors assert 15 stylesheets, 100+ markup files, 50+ px
sites and `palette.css`'s own 17 primitives, so a rename fails loudly (guard d's lesson).

### A-g — guard g (CSS layer discipline) — **DONE 2026-09-07, `69c254b`**

`src/guards/layer-discipline.ts` + 21 tests. Where f protects the chain's VALUES, g
protects its ability to be overridden at all: an unlayered rule beats every layered one
whatever its specificity, and one `!important` inverts layer order on top of that, making
the order mean the opposite of what it reads as.

**The `@layer` half — the one thing the survey could not verify — now holds.** "The file
contains `@layer`" was never the check: all 15 files already grep positive, and a file can
open a layer, close it, and carry on with bare rules underneath. Guard g tracks brace depth
and the enclosing at-rule per block, and finds **169 selector rules, every one inside a
layer, and zero real `!important`**. No live bug found.

Four structures a naive depth counter gets wrong, each decided in the module header:

- **Statement at-rules are legal unlayered.** `@import` is REQUIRED to come first, so
  `index.css`'s five could not be layered even in principle; `@charset`,
  `@custom-variant` and a bare `@layer a, b;` have no block, so none is a rule.
- **Descriptor at-rules are legal unlayered AND their inner blocks are not rules.**
  `@font-face` and `@theme inline` are exactly what `index.css` holds at top level.
  `@keyframes` is the trap — a `0% { … }` step has a percentage where a selector goes.
- **`:root` blocks ARE ordinary rules and ARE checked.** Custom properties cascade by
  layer too, so an unlayered `:root` beats a layered one. `palette.css` and all four
  token files wrapping theirs in `@layer base` is load-bearing, not habit. This is the
  case most likely to be waved through as "just variables"; it is not.
- **`@media` is transparent to the cascade and must be looked THROUGH, both ways.**
  Nested inside a layer its rules stay layered (all nine in the repo — flagging them
  would flag correct code); at top level it layers nothing.

**Comment stripping is the whole `!important` half** — all six matches in the repo are
exercise-engine file headers PROMISING "no raw hex, no `!important`". Third guard in a
row to turn on this (c, f, g), which is why `stripComments()` is now exported from
`asset-path.ts` rather than copied a fourth time.

**Scope is CSS only.** Tailwind's trailing-`!` modifier appears in `src/components/ui/`
(`top-1/2!` in `tooltip.tsx`), but that is generated shadcn expressing utility precedence
inside Tailwind's own layer — not a rule escaping the layer system — so extending g to
markup would buy an exemption and no signal.

Verified by planting an unlayered `.lo-shell` rule in `shell.css` and
`border-radius: 999px !important` in `word-order.css`. Both blocked with truthful
`file:line` while 83 other test files stayed green — and **`bun run lint:css` passed CLEAN
on both**, so stylelint offers no coverage here at all, which settles the mechanism
question for g as well as f.

### A8 — wire the guards up (buildlist 31) — **DONE 2026-09-07**

`bun run guards` = `vitest run src/guards`. 127 tests in ~0.4s against the full suite's
~2s. It did NOT need to wait for f–h: a path glob picks up a new guard the moment its
file lands, so nothing has to be edited when one does. A hand-kept list is the thing that
goes stale — the same argument guard e makes for a schema convention over a central map.

Two things settled while closing it, both written up in `docs/TOOLING.md`:

- **Guard a is deliberately outside the script.** Config-schema is not a sweep — the Zod
  schemas run inside `assembleLo` on every load, in the app itself. Its contract tests
  are colocated (`src/config/lo-schema.test.ts`), and every LO on disk is parsed
  end-to-end by `lo-rich-text.test.ts`, which loads them all through `loadLo`.
  `bun run test` covers both; `bun run guards` covers the six sweeps.
- **No CI step was added**, contrary to what this section used to say. CI runs
  `bun run test`, a strict superset — a guards step would re-run the same tests for
  no extra signal.

**Convention to keep:** every guard's scanner module lives in `src/guards/`. That is what
makes the glob honest — f and g joined with no edit to the script, and h goes there too.

---

## B. Docs — 0 of 2 open — closed 2026-09-08

Both jobs are done: **B1** the three missing books (29) and **B2** `bun run docs:tree`
(30). **Section B is closed** — nothing here is open. Kept only for the two claims the
old §B made that turned out to be wrong, because both are the kind of thing a future
session would otherwise re-derive or repeat.

**Correction 1 — `French-Basic-2026` is NOT on this machine.** §B said it "has a working
`AGENTS.md` to crib from"; `ls ../French-Basic-2026` finds nothing here. It may exist on
the other machine or under another path — it was not located. `AGENTS.md` was therefore
written from this repo's own conventions and
`2026-08-06-post-phase-d-handover.md` §3, and **nothing in it is attributed to that
repo**. The same claim appeared in §C1 about `debug-sandbox.html` and was **wrong there
too** — see §C.

**Correction 2 — `public/llms.txt` already existed, and §B never mentioned it.** It
already ships in the build as `dist/llms.txt`. Two AI-facing files with overlapping
purpose and no stated boundary is exactly the drift the guards exist to prevent, so the
split is now written down in `AGENTS.md`: **`llms.txt` describes the DEPLOYED SITE** to
agents consuming it and ships; **`AGENTS.md` describes the REPOSITORY** to agents editing
it and does not ship. Update `llms.txt` when the site's pages or engines change; update
`AGENTS.md` when a repo rule changes.

**One decision worth not re-litigating:** `DESIGNER.md` was a **promotion** of
`src/styles/README.md`, not a fresh document — that file is now a pointer stub, so there
is one copy of the theming rules. Do not re-expand the stub.

## C. Dev artifacts — 0 of 2 open — closed 2026-09-08

Both jobs are done: **C1** the debug sandbox (16, `c5dd291`) and **C2** the docs hub
(18, `4029c9a`). **Section C is closed** — nothing here is open. What is kept below is
the two claims the old §C made that turned out to be wrong, plus the four decisions
worth not re-litigating.

**Correction 1 — `French-Basic-2026` is still NOT on this machine.** §C1 said it "already
ships one (`debug-sandbox.html`) — copy the shape rather than inventing it". `ls
../French-Basic-2026` finds nothing here, exactly as in §B. The sandbox was therefore
designed from this repo's own conventions — `src/showcase/` for the page shape,
`DESIGNER.md` for what a designer needs, spec §14 for the docs hub — and **nothing in it
is attributed to that repo**. Two sections in a row have now carried this claim; treat
any future reference to that repo as unverified until an `ls` says otherwise.

**Correction 2 — buildlist 17's "12 engines, 18 fixtures" is not current.** Counted
2026-09-08: **15 engines** (`src/exercises/lazyRegistry.ts`) and **24 fixtures** across
`src/exercises/*/*.fixture.ts`. The buildlist line is a Phase B historical record and
stays as written, with a dated note beside it. Do not quote the old numbers as current.

**Four decisions worth not re-litigating:**

- **One flag, not two.** `DEBUG=1 bun run build` emits BOTH debug pages; a plain build
  emits neither. The dev server serves both regardless of `rollupOptions.input`, so a
  deploy carrying one debug page and not the other has no use case, and two fail-closed
  rules would be two things to keep in step. `SHOWCASE=1` stays recognised as an alias so
  the dated records that document it stay true. Rule and tests:
  `src/build/build-entries.ts`.
- **Markdown renders at BUILD time.** `markdown-it` is a devDependency and never reaches
  a bundle. `fetch()` would need the docs copied into `public/` — a second copy of the
  single source §14 forbids — and `?raw` would ship a parser to the browser. A Vite
  plugin (`sandbox-docs-plugin.ts`) serves the rendered docs as `virtual:sandbox-docs`,
  so dev and build render the same way. Full write-up: `docs/TOOLING.md`.
- **`html: false`, so raw HTML in a doc is escaped.** The docs are repo-authored, so the
  risk today is nil — the default is sanitised anyway, because provenance is an argument
  about today's content and a renderer outlives it. **Amended 2026-10-13:** that escaped
  STRUCTURE's `<!-- docs:tree -->` markers into visible text, so a paragraph made only of
  HTML comments is now dropped, as GitHub does (`drop_comment_paragraphs`).
- **`src/sandbox/`, not `src/showcase/`.** The showcase is one thing: fixtures through
  `ExerciseHost`. Folding a token reference, a type specimen, an icon sprite and a docs
  hub into it would leave a folder whose name described a quarter of its contents. The
  two pages link to each other instead.

**The sandbox is not in `public/llms.txt`'s Pages list, deliberately** — it is not a page
of the deployed course. Both debug pages ARE named in that file's Notes, with their
opt-in status, so an agent reading it does not mistake their absence for a broken link.

**Where its docs live:** `DESIGNER.md` "How to read the sandbox" (spec §14 names that
file as its home), `STRUCTURE.md`'s `src/sandbox/` row, README's build section,
CONTRIBUTING's command table, `AGENTS.md`'s two new house rules, `docs/TOOLING.md`'s two
new decision entries.

## D. Design & accessibility polish — 0 of 21 open — closed 2026-10-12

Design and a11y come before branch protection **by decision 2026-09-09**: a footer that
ships internal build chatter and two dead links is a defect on every page of a live
course, and adding collaborators does not fix it. Branch protection is now §E.

- **D1 — the footer colophon.** **DONE 2026-09-09/10** except `BackToTopButton`, which
  moved to D4 and is now built too. Spec:
  `docs/specs/2026-09-09-footer-colophon-design.md` (r2). The
  french-lo-1 footer is ported — lockup, LC/CC/eLearning imprint marks, social row,
  licence line — all driven by `src/config/footer.config.ts`, whose `href` refine
  rejects any bare fragment, so **`href: '#'` now fails the build** and the first §5.7
  edge is closed by construction. Contrast measured from rendered pixels in both
  themes (light 9.05 / 13.07 / 7.55, dark 7.15 / 8.71 / 6.48 — all clear AA 4.5:1);
  no horizontal overflow at 320 · 375 · 768 · 1024 · 1440.
- **D4 — `BackToTopButton`.** **DONE 2026-09-10**, `683d1ce`. Shipped deliberately
  unmounted; **D2 has since mounted it** (`8e3c49f`), so the component and its mount
  are both closed. Handover: `2026-09-10-backtotop-handover.md`. The
  reference's `IntersectionObserver` was **deleted, not repaired**: it watched its own
  container, so for an in-flow element it re-implemented scrolling, and removing it
  killed two defects outright (the `duration-[3600ms]` fade and the `opacity-0` +
  `pointer-events-none` + `tabIndex={-1}` hidden state that sat in the accessibility
  tree). What shipped is a plain `<button onClick>`.

  **THE FADE WAS ASKED FOR BACK on 2026-09-10, AND THE OBSERVER CAME WITH IT.** Two
  attempts failed first, and both failures are worth keeping because each looked
  right:

  1. `afe06af` — a CSS `view()` timeline, no JS, exactly what this row had advised.
     Measurably wrong: a view timeline is POSITIONAL, so an element already inside the
     viewport at load sits past `entry 100%` and never animates. Three of the four
     buttons on the example LO are on screen at load, so three of four never faded.
  2. `81947e6` — an observer again, but revealing ONCE and disconnecting. The fade
     then plays inside the first second of load and never again however far you
     scroll, which reads as no animation at all.

  `008b082` is the one that works: `useRevealWhileInView` toggles `data-seen` BOTH
  ways, so the button fades out as it leaves and back in as it returns — the
  reference's own behaviour, and the repetition is what makes the effect visible.
  3600ms in, 300ms out, the reference's asymmetry. So D4's observer decision IS
  reversed, not just its effect decision; what stays fixed is the rest — no
  `pointer-events-none`, no `tabIndex={-1}`, the button focusable and clickable at
  every point in the fade, and the hiding armed in `index.html` before first paint so
  JS off, no observer or reduced motion all leave a plainly VISIBLE button.

  Also fixed: the unguarded smooth
  `scrollTo` (now `src/lib/scroll-to-top.ts`, `behavior: 'auto'` under reduced motion),
  duplicate accessible names across ~5 buttons per LO (a **required** `sectionId` prop
  feeds `aria-describedby` — guard h does not compare button names, but it DOES fail on
  a dangling reference), the missing `:focus-visible` ring once you leave
  shadcn's `Button`, the redundant `Tooltip`, and `type="button"`. Bundles are
  byte-identical to the previous commit, because nothing imports it yet.
  The keyboard pass, both themes and the five widths transferred to D2 with the mount
  and are **done** there. The in-browser reduced-motion check is the one item neither
  job could complete — see D2's row for why, and what stands in for it.

  **THE FADE ITSELF IS STILL UNOBSERVED, and that is why it took three goes.** A
  hidden Browser pane delivers no `IntersectionObserver` callbacks and does not
  advance transitions, so the one thing that would have shown each attempt failing —
  watching it — was never available. Everything around it WAS measured: the CSS
  resolves to opacity 0 armed-and-unseen, 1 armed-and-seen, 1 unarmed; arming happens
  before paint and the built `<html>` tag carries no class; computed
  transition-duration is 3.6s arriving and 0.3s leaving; and the delivery fallback
  fires and reveals when no callback arrives. **Get a human to look at any animation
  this pane cannot run.**

- **D5 — the budget breaches. CLOSED BY DECISION: JS 2026-10-05, CSS 2026-10-06.**
  The maintainer raised the CSS budget from < 15 kB to **< 17 kB** gzipped (2026-10-06),
  so `main-*.css` at 15.97 kB is within budget with about 1 kB of headroom; current
  figures in `docs/TOOLING.md`. The maintainer raised the JS budget from < 80 kB to **< 100 kB
  gzipped** rather than re-architect for it, so `main-*.js` at 97.13 kB (`6b5b821`) was
  **within budget, with 2.87 kB of headroom** at the time. The budget lives in ONE place —
  `docs/TOOLING.md`, "Bundle budget" — and the measurements below are kept as the
  dated record they are: where they say "< 80 kB" or "< 15 kB", that was the budget at
  the time.

  **Re-measured 2026-09-10 at `8e3c49f`.** `main-*.js`
  is **95.99 kB gzipped against a < 80 kB** microsite target, and CSS is **20.10 kB
  against < 15 kB**. §D's whole footer + back-to-top programme cost **+0.23 kB
  gzipped** between them, so it moved neither breach materially — the causes are
  upstream of §D, as the baseline measurement already said.
  **Re-measured 2026-09-11 at `2592827`**, after the `outcomes` block: `main-*.js`
  **96.62 kB** gzipped and CSS **20.32 kB**. The block cost **+0.43 kB** of JS (one
  lucide icon plus the renderer) and **+0.10 kB** of CSS (utilities only, no
  stylesheet) — so it moved neither breach materially, and neither breach is closed.
  Both PRE-DATE §D — measured at baseline by stashing the footer work — and the §D
  handover's "`main-*.js` is ~39kb raw today" is stale by roughly 7×. This also means
  the deferred **per-LO chunking** trigger below ("~a dozen LOs") is already met at ONE
  LO, by a different cause, so that row's wake-up condition is wrong as written.

  ### D5 — what is actually IN the bundle (measured 2026-09-14 at `d272093`)

  **Measured, not guessed** — this row's own warning is that guessing at bundle work
  is how you spend a day for 2 kB. Method: `bunx vite build --sourcemap` to a scratch
  dir, then sum each module's `sourcesContent` length out of `main-*.js.map` and group
  by package. **These are SOURCE bytes, so they RANK contributors — they are not a
  gzipped breakdown, and no figure here may be quoted as one.** Totals below are the
  real build's gzip numbers; the percentages are the ranking.

  `main-*.js` 298.27 kB raw / **96.61 kB gzipped** (< 80 kB), CSS 120.77 kB raw /
  **20.36 kB gzipped** (< 15 kB).

  **Re-measured 2026-09-14 at `f7afa0f`, after the whole §D7 rail programme:**
  `main-*.js` **97.08 kB gzipped**, CSS **20.65 kB**. Seven commits — the rail, the
  removed top bar, `ThemeToggleButton`, the icon swap and the colour-transition sweep —
  cost **+0.47 kB of JS and +0.33 kB of CSS between them**, so neither breach moved
  materially and neither is closed. The number that matters here is the one NOT spent:
  importing the vendored `src/components/ui/sidebar.tsx` instead of hand-rolling would
  have cost **+21.06 kB gzipped on its own** (96.83 → 117.89), because of its fan-out
  into Sheet, Tooltip, Button, Input, Separator and Skeleton. That measurement is what
  chose the approach. `sidebar.tsx` still has ZERO importers.

  | share | module                 |
  | ----- | ---------------------- |
  | 55.6% | `react-dom`            |
  | 18.5% | `@base-ui/react`       |
  | 4.1%  | `@base-ui/utils`       |
  | 4.0%  | app `components/shell` |
  | 2.2%  | app `lo/rich-text`     |
  | 1.6%  | app `lo/blocks`        |
  | 1.6%  | app `components/home`  |
  | 1.3%  | `lucide-react`         |

  Three facts that should shape whatever is decided:

  - **Base UI is ~23% of main, and FOUR wrappers put it there**: `ui/button` (4
    importers), `ui/input` (3), `ui/switch` (1 — the theme toggle), `ui/dialog` (1 —
    the rich-text modal). `ui/select` is NOT among them: it is already lazy and sits
    in its own chunk (69.54 kB raw / 25.06 kB gzipped), so the select engine is not
    the problem and splitting it again buys nothing. The dialog is the interesting
    one — it ships on every LO page but only renders once a reader clicks a modal
    link, so it is the clearest candidate for deferring.
  - **`react-dom` is 55.6% and is not negotiable** while the page hydrates as one
    React tree. Any route to < 80 kB either shrinks the other 44% to almost nothing,
    or changes how much of the page is React at all. These pages are PRERENDERED, so
    there is a real islands-shaped question underneath this row — that is an
    architecture decision, not an optimisation, and it needs a spec.
  - **Seven shadcn wrappers have no importer** — `tooltip`, `tabs`, `sidebar`,
    `sheet`, `separator`, `navigation-menu`, `badge`. With no importer Rollup should
    already exclude them, so deleting them is FILE HYGIENE, NOT BYTES. **Verify that
    before counting any saving from it** — the attribution above cannot tell you
    whether a module was excluded or merely small. **Verified 2026-09-14, and it is
    half right: free for JS, 5.30 kB gzipped for CSS. The count is also wrong — the
    dead set is ELEVEN. See the CSS attribution below.**

  ### D5 — the CSS bundle, attributed (measured 2026-09-14 at `ffbe141`)

  The row above asked for the equivalent of the JS attribution and it is done. **This
  one is better than the JS one**: Vite emits no `.css.map`, so the `sourcesContent`
  trick does not transfer, but the built CSS is a flat list of top-level constructs that
  can be split by brace depth and measured directly. These are OUTPUT bytes, not source
  bytes — a real breakdown of the shipped file rather than a ranking.

  Gzip does not decompose, so the third column is MARGINAL gzip: recompress the file
  with that construct deleted, and subtract. It answers "what would removing this save",
  which is the question worth asking, and the column therefore does not sum to the
  total. Raw totals below are Vite's own reported figures; the internal marginal
  numbers come from `gzip -9` and run ~1.2% under Vite's, so do not mix the two columns.

  **As shipped: 124.33 kB raw / 20.97 kB gzipped, against a < 15 kB budget.**

  | raw B  | marg. gz | n   | construct           |
  | ------ | -------- | --- | ------------------- |
  | 87,809 | 12,406   | 1   | `@layer utilities`  |
  | 12,968 | 2,631    | 1   | `@layer components` |
  | 8,882  | 1,759    | 1   | `@layer base`       |
  | 5,221  | 1,771    | 13  | `@font-face`        |
  | 4,995  | 547      | 79  | `@property`         |
  | 2,111  | 483      | 1   | `@layer properties` |
  | 1,675  | 472      | 1   | `@layer theme`      |
  | 600    | 133      | 3   | `@keyframes`        |

  **`@layer utilities` is 70.6% of the file and it is 100% Tailwind-generated.** The
  repo's own CSS writes into `base` (tokens, palette) and `components` (every component
  and engine stylesheet) and puts NOTHING in `utilities` — checked, not assumed. So the
  hand-written CSS this repo actually maintains is the 12,968-byte `components` row:
  **2.6 kB gzipped, or 13% of the bundle.** 115 kB of authored, heavily-commented source
  minifies to that. There is no saving to chase in the repo's own stylesheets.

  ### D5 — the finding: ELEVEN dead shadcn wrappers cost 5.30 kB gzipped of CSS

  Tailwind v4 has no `@source` directive here — `src/index.css` is a bare
  `@import 'tailwindcss'` — so it auto-detects and **scans files on disk. It does not
  care what imports what.** Rollup's dead-code elimination and Tailwind's scanner
  disagree completely: a component nothing imports still emits every utility its class
  strings mention. The `data-*` and `group-data-*` variant families alone are 20.2 kB
  raw across 123 rules, and one of them is literally `data-[slot=navigation-menu-…]`.

  **The dead set is eleven files, not the seven recorded above**, because deadness is
  transitive and the earlier count stopped at direct importers. `sidebar.tsx` has zero
  importers AND is the only importer of `tooltip`, `sheet`, `separator` and `skeleton`,
  so those four die with it; `card`, `textarea` and `label` were simply missed. Computed
  as a fixed point rather than by eye: **`badge` `card` `label` `navigation-menu`
  `separator` `sheet` `sidebar` `skeleton` `tabs` `textarea` `tooltip`**. Seven survive
  — `alert` `button` `dialog` `input` `select` `switch` `table`.

  **Measured by moving all eleven aside, rebuilding, and restoring** (tree verified
  clean after):

  | build          | CSS raw   | CSS gzip     | JS raw    | JS gzip      |
  | -------------- | --------- | ------------ | --------- | ------------ |
  | as shipped     | 124.33 kB | **20.97 kB** | 299.93 kB | **97.13 kB** |
  | eleven removed | 82.25 kB  | **15.67 kB** | 299.93 kB | **97.13 kB** |
  | delta          | −42.08 kB | **−5.30 kB** | 0         | **0**        |

  `@layer utilities` falls 87,809 → 46,149 raw and 819 → 506 rules. `components` and
  `base` do not move a byte, which is the control: the repo's own CSS is untouched, so
  the saving is entirely Tailwind output for markup that ships to nobody.

  **JS is byte-identical, confirming the row above was right about Rollup** — and wrong
  to generalise it to "not bytes". It is not bytes in the bundle it was looking at.

  **This closes 89% of the CSS breach on its own** — 5.97 kB over budget becomes 0.67 kB
  over — by deleting files nothing imports. It is the cheapest 5 kB on this row by a
  wide margin and it needs no spec. Note what re-adding one costs: `shadcn add sidebar`
  puts 5.30 kB of CSS back before a line of markup uses it.

  ### D5 — DECISION 2026-09-14: the eleven wrappers stay

  **The files are kept**, by the maintainer's decision on the day: `src/components/ui/`
  is a vendored shadcn surface and having a wrapper already present is the convenience
  it exists for. Deleting eleven of them to save 5.30 kB trades that away permanently
  for a budget that is not currently gating a release.

  **That trade turns out to be false, and the alternative is measured, not proposed.**
  Tailwind v4 takes `@source not "…"`, which removes a path from the scan while leaving
  the file on disk. Tested by adding one line per dead wrapper to `src/index.css` and
  rebuilding: the output is **`main-CNLtVVlr.css`, 82.25 kB raw / 15.67 kB gzipped —
  the same content hash as the delete experiment**, so it is not merely the same size,
  it is byte-identical CSS. JS unchanged at 97.13 kB.

  So all three properties hold at once: the wrappers stay where `shadcn` expects them,
  the 5.30 kB does not ship, and re-enabling one is deleting a single line rather than
  re-vendoring a component. **Nothing was applied** — `src/index.css` was restored and
  the tree verified clean. This row records the option as measured and available, and
  the call on whether to take it is open.

  **Two things to know before taking it.** The negation list is a second place that
  encodes which wrappers are unused, so it goes stale exactly like the seven-file count
  in this row did — whoever applies it should decide whether a guard pins the list
  against the real import graph, or whether a comment pointing here is enough. And the
  saving is contingent on those files staying unused: the moment one is imported, its
  `@source not` line silently strips utilities the live component needs, which fails as
  missing styles rather than as an error.

  ### D5 — APPLIED 2026-09-15, `94a3341`, with the guard. CSS half closed.

  Both caveats above were answered by taking the guarded option: eleven `@source not`
  lines in `src/index.css`, and `src/build/source-negation.test.ts` pinning the list
  against the real import graph. **CSS 124.33 kB raw / 20.97 kB gzipped → 82.47 /
  15.69.** JS unchanged at 97.13 kB. `DEBUG=1 bun run build` clean too, so no debug page
  reaches a negated wrapper. Suite 1008 → 1025; **`bun run guards` still 214**, because
  the check is in `src/build/` — that glob means the eight spec guards, and a staleness
  check over a config list is not one, the same call that put docs-freshness in
  `src/docs/`.

  **Against the < 15 kB budget: 5.97 kB over becomes 0.69 kB over.** The breach is NOT
  closed and stays open on this row. What changed is its size and its character — the
  remaining gap is in utilities the live components actually use, so the next 0.69 kB
  costs design decisions, not deletions.

  **0.22 kB raw of the predicted saving did not arrive**, and the honest reading is that
  the measurement predicted 82.25 and the build produced 82.47. The likely cause is that
  the two new files are themselves under `src/` and so are in Tailwind's scan — INFERRED,
  not measured. It is 20 bytes gzipped and was not worth another build to confirm.

  **The guard caught two faults in its own walk before it ever ran green**, which is the
  argument for writing it first. It read import statements out of its own test's fixture
  STRINGS — `sidebar` went live off a fixture and took four wrappers with it
  transitively — and it would have read an import out of a COMMENT, since
  `LessonRail.tsx` names `@/components/ui/sidebar` in the §D7 rejection note. Today that
  note uses backticks and slips past a quote-anchored match; a reworded one would not.
  Both are pinned by their own cases now, and comments are stripped with guard c's
  existing stripper rather than a second copy. **Guards c, f, g and now this make four
  checks in a row whose correctness turned on stripping comments first.**

  **Both directions were planted and observed failing before the commit** — an import of
  a negated wrapper, and a deleted negation line — each firing with the file named.

  **One placement bug worth keeping.** The directives first went in after the Tailwind
  imports but BEFORE the font and token ones, which CSS treats as invalidating every
  later `@import`. Stylelint's `no-invalid-position-at-import-rule` caught it. The block
  now sits below the last import, and `index.css`'s own header already warned about this.

  **One lead in the residual, NOT a recommendation.** `@font-face` is 13 faces / 2
  families — inside the two-family rule — but ten are Open Sans unicode-range subsets:
  cyrillic-ext, cyrillic, greek-ext, greek, hebrew, math, symbols, vietnamese, latin-ext,
  latin. Subsetting is correct practice and the FILES are only fetched when needed, but
  all ten DECLARATIONS ship. A latin+latin-ext-only course would save most of that
  1.74 kB gz — and this is a TEMPLATE, so dropping Greek or Cyrillic is a decision about
  which courses it can serve, not an optimisation. Left open deliberately.

  **SUPERSEDED 2026-10-05 — no JS spec is needed.** This paragraph used to say the JS
  half's next step was a spec choosing between deferring the dialog, dropping Base UI
  wrappers for native elements, or hydrating islands, to close a ~17 kB gap. The budget
  was raised to < 100 kB instead (see the top of this row), so none of those is
  scheduled. They stay on record here as the options, should the budget ever tighten.

- **D2 — the `BackToTopButton` mount.** **DONE 2026-09-10**, `97a5b4b` + `8e3c49f` +
  `1a5500b` (the mint restyle).
  **SCOPED DOWN BY DECISION on the day:** the row used to read "nav + landing-page
  polish", and the polish half was cut — D2 became the mount and nothing else, now §D6.
  One button per `<section>` in `PageLayout` (four on the example LO), one on
  `CourseHome`'s Lessons section and only when there are lessons. D4's deferred
  verification is **done**: 320 / 375 / 768 / 1024 / 1440 with no overflow and a 12px
  inset from the content edge at all five, both themes, keyboard reachable in natural
  tab order, every `aria-describedby` resolving to a real heading. Contrast computed
  from rendered pixels: arrow 10.36:1 on the mint at rest, 6.64:1 on the hover, and a
  3.22:1 rim against the light page — the fill itself is only 1.43:1 there, which is
  why the rim exists.

  **TWO MEASUREMENT TRAPS TO ADD TO D4's LIST, both of which produced confident wrong
  numbers here.** (1) `color-mix` and `oklab()` come back from `getComputedStyle`
  UNCONVERTED, so a naive `match(/[\d.]+/g)` reads `oklab(0.70 -0.07 -0.01)` as an RGB
  triple and every contrast figure downstream is fiction. Paint the value on a 1x1
  canvas and read `getImageData` instead. (2) `resize_window` with preset `desktop`
  while the Browser pane is HIDDEN leaves the tab at **zero width** — `innerWidth: 0`,
  every section 0px wide — so geometry reads as nonsense (a 12px inset measured as
  -36px) without erroring. Always set an explicit width before measuring layout.
  (3) A HIDDEN PANE DOES NOT SAMPLE A `ViewTimeline` either: computed opacity stays at
  its end value and `getComputedTiming().progress` is `null` at every scroll position,
  so a scroll-driven animation reads as "not working" when it is merely not being
  drawn. Verify the animation's SHAPE through `getAnimations()` — timeline type, fill,
  computed keyframes — and leave the visual progression to an eyeball. (4) Not a pane
  trap but the same shape: `window.scrollTo({behavior: 'auto'})` means "use the
  computed `scroll-behavior`", which is now `smooth` document-wide, so it silently
  does nothing while rAF is frozen. Pass `'instant'` to move the scroll in a probe.

  **One check could NOT be made in-browser** — the Browser pane exposes no way to
  emulate the OS reduced-motion preference, so the `behavior: 'auto'` path rests on
  `scrollToTop`'s unit tests plus the confirmed presence of the
  `@media (prefers-reduced-motion: reduce)` block in the CSSOM. Do that one by hand if
  you ever want it observed rather than inferred.

- **D6 — nav + landing-page polish. CLOSED 2026-10-06** — every row below is shipped
  or closed by decision. The half cut out of D2, never specced as a whole.
  Surveyed 2026-09-10, so these are found, not speculative:
  - **Two navs differ CORRECTLY — this row was a false alarm. Closed 2026-09-14.**
    It read "two navs hold different a11y standards": `LessonSideNav` (now
    `LessonRail`, §D7) has
    focus-move-in, a Tab trap, `inert` when closed, Escape + focus restore, while
    `Header`'s mobile panel has Escape and `hidden` only. True, and not a defect —
    the survey compared a DIALOG with a DISCLOSURE. That panel is a slide-over
    that covers the page and scroll-locks it, so a trap is right. `Header`'s panel is
    an in-flow `<div>` after the toggle with no backdrop and nothing inert behind it,
    so a trap would STRAND a keyboard user who can see, and legitimately wants to
    reach, the page behind. `hidden` also beats `inert` here: the slide-over needs
    `inert` only because `display: none` cannot animate its slide, and this panel does
    not animate. **Fix was documentation, not code** — the panel now carries the
    reasoning so the next reader does not re-derive it, plus tests pinning the
    no-trap contract.
  - **Header scroll-spy — SHIPPED 2026-10-06. Closed.** The active nav link now follows
    the section on screen, in the desktop nav and the mobile panel, with
    `aria-current="location"` (was `page`). A followed link wins at once and holds
    until its smooth scroll settles (150 ms debounce, no `scrollend` — Safari lacks it
    in the floor), so there is no flicker; the last section lights at the page bottom;
    nothing is lit on the hero. Spec `docs/specs/2026-10-06-header-scroll-spy-design.md`,
    plan `docs/process/2026-10-06-header-scroll-spy-plan.md`. A passive scroll listener,
    not an observer — the spec's §4 says why. Rules are pure and unit-tested
    (`src/lib/sectionInView.ts`, `src/lib/jumpHold.ts`); `src/hooks/useScrollSpy.ts` wires.
    **A parity bug fixed on the way:** `useState(currentHashId)` read the hash during the
    first client render, so `/example.html#grammar` hydrated with NO link marked —
    silently, since production React neither patches nor reports attribute mismatches.
    State now starts at `''` and the hash is read in an effect; a test pins it.
    **Verified on the built site (2026-10-06):** loading `#grammar` marks Grammar after
    hydration; at each section's landing position the matching link is marked; the hero
    marks none; the bottom marks Exercises; a click on Exercises from the top holds
    Exercises through every intermediate position; the hash and focus never change on
    scroll. **How:** the Browser pane was hidden, so it dispatched no `scroll` events —
    each position was set with `scrollTo` and a synthetic `scroll` event dispatched,
    which drives the real listener but is NOT a human scrolling. **Human-confirmed
    2026-10-06:** the maintainer scrolled the built page and the highlight follows
    (handover trap 6).
    **Bundle:** `main-*.js` 97.29 → 97.80 kB gzipped (+0.51 kB); CSS unchanged.
    It does NOT contradict §D4's "delete the observer" — that
    observer watched ITSELF to answer a question scrolling already answers; a spy
    watches OTHER elements to answer one the DOM cannot.
  - **Two headers, two shapes — CLOSED BY DECISION 2026-10-06.** The LO header is
    full-width, sticky, blurred, its brand a link, and it holds the nav landmark;
    `CourseHome`'s is `max-w-6xl`, static, its brand a `<p>`, and its landmark lives in
    `LessonRail`. **The maintainer decided they need not match.** The standing rule
    instead: **both stay fully accessible and both emit valid HTML and CSS.** What
    enforces that today, and what does not, is in
    `docs/process/2026-10-06-header-a11y-audit-handover.md` — the follow-up audit.
  - **Header a11y + validity audit — DONE 2026-10-06.** Both headers, on the BUILT site,
    at 375 and 1440, light and dark: eight cells, every check in the handover's §3.
    **How:** the Browser pane was hidden, which freezes the document timeline
    (`visibilityState: hidden`, `document.timeline` not advancing), so every colour
    read after a theme flip was a transition stuck at t=0 — it reported dark nav links
    at 1.28:1 that are really 6.68:1. The matrix was therefore run in headless Chromium
    (`playwright-core` and the cached `chrome-headless-shell`, from the session
    scratchpad — **nothing added to the repo**; the no-axe decision in
    `docs/TOOLING.md` stands): axe-core 4.10.2 from cdnjs, real Tab / Shift+Tab /
    Enter / Escape key presses, contrast painted on a 1x1 canvas against the composited
    ground, `emulateMedia({ forcedColors: 'active' })`. HTML: `html-validate`
    (`standard` preset — spec validity, not the house-style `recommended` one) run once
    from the scratchpad, at the maintainer's choice over uploading to the W3C.

    **Found and fixed** (one branch, each with a test that failed first):
    1. **LO brand and nav links had a 2.88:1 focus indicator** in light — the base
       layer's `outline: auto` in `ring/50`, under SC 1.4.11's 3:1.
    2. **Four controls had NO focus indicator under forced colours** — the LO menu
       toggle, the LO theme switch, the rail panel's close button and its lesson links
       all drew a box-shadow ring over `outline-none`, and forced colours drops
       `box-shadow`. Fix for 1 and 2 together: one indicator,
       `src/components/shell/focus-outline.ts`, the Tailwind spelling of the
       2px-solid-`--ring`-offset-2px outline the plain-CSS chrome already used. Every
       control in both headers now draws it: min 7.08:1, and present in forced colours.
    3. **LO theme switch OFF state failed 1.4.11** in light — track 1.88:1 on the
       header, thumb 1.8:1 on the track. Now `muted-foreground`: 6.31:1 and 6.06:1.
       Overridden in `ThemeToggle`, not in `src/components/ui/` (the shadcn CLI owns
       it). Dark, where the switch is ON, was already 7.68:1 / 10.36:1.
    4. **The `LessonRail` panel behaved modally but was announced as nothing** — focus
       in, Tab trapped, page scroll-locked, yet a screen reader's virtual cursor could
       walk out into the page behind, which is not inert. Now `role="dialog"`,
       `aria-modal="true"`, named by its own "Lessons" title.
    5. **`<h3>` inside `<span>` on every landing card** (`LoCard`) — the one spec
       error html-validate found. The wrappers are `<div>`s; both were already
       `display: block`, so nothing moved.
    6. **LO menu toggle squeezed to 26x36 at 375** by the wrapping brand title — over
       2.5.8's 24px, but not the square it is drawn as. `shrink-0`: 36x36.

    **Passed as found:** axe 0 violations in all eight cells, panels closed and open
    (5 `color-contrast` "incomplete" per cell — text over the blurred / backdropped
    grounds axe cannot composite; measured by hand instead). Text contrast: brand
    14.66 / 9.45, nav link 7.69 / 6.68, active link 12.40 / 7.68, rail lesson link
    9.19 / 6.88, panel title 6.38 / 5.34 (light / dark). Keyboard: LO disclosure opens
    on Enter, Tab walks into it, Escape closes and returns focus to the toggle; rail
    panel moves focus in, traps Tab both ways, Escape restores focus, panel back to
    `inert`, scroll lock released. Targets: all ≥ 32px except the LO switch's 32x18
    visual, whose `::after` extends the hit area to 56x34. **No colour strands on a
    theme flip** (§D8's failure shape): every header and rail colour lands on the new
    theme within 1.5 s, both directions, on a live timeline. Validator: 0 errors on
    both pages after fix 5.

    **Recorded, not fixed, with reasons:** the LO toggle's border (1.88 / 1.45) and the
    rail theme track's border (1.9 / 1.44) are under 3:1, but neither is what
    identifies the control — the glyph (14.66 / 9.45) and the thumb (10.77 / 5.93)
    are, and those clear it. The header's bottom border is decoration.

    **CSS validation — run 2026-10-06, as a follow-up.** No Java on the machine, so
    the W3C `vnu.jar` was out; `csstree-validator` 4.0.1 (spec grammars from mdn-data)
    was run once from the scratchpad over all seven built stylesheets — nothing
    uploaded, nothing added to the repo. **One error:** an unknown property `icon`, from
    a PHANTOM utility — Tailwind v4 auto-detects sources across the whole repo, and a
    code example in `FUTURE_PROJECTS.md` (`Click [icon:CircleCheck] …`) became
    `.\[icon\:CircleCheck\]{icon:CircleCheck}`. Fixed with `@source not "../docs"` in
    `src/index.css`, which also dropped ten other utilities only docs prose mentioned
    (`grid-cols-2`, `rounded-2xl`, `md:flex-row`, …), each confirmed unused outside
    `docs/`. Every `class="` left in the docs sits in a code span, so the debug docs hub
    loses nothing. **Validator: 0 errors**, production and `DEBUG=1` builds.

    **Not run:** reduced motion is still not emulable in the pane (§D4). A
    screen-reader pass of the new `aria-modal` was dropped by the maintainer
    (2026-10-06).
    **Bundle:** `main-*.js` 97.80 → 97.86 kB gzipped; `main-*.css` 15.87 → 15.95 kB,
    then 15.80 kB after the docs scan exclusion.

  - **`Header` to plain CSS — DONE 2026-10-06.** It was ~240-character inline Tailwind
    strings while §D1 had moved the footer to plain CSS. **The maintainer picked plain
    CSS** for the core chrome. `src/components/shell/header.css`, `@layer components`,
    flat `site-header-*` classes, tokens only; a test now fails if a Tailwind utility
    reappears in the header's markup, and the focus-outline and toggle-size tests read
    `header.css` instead of class strings. **Parity was measured, not eyeballed:** a
    full computed-style dump of all 13 header elements in 20 states (375 / 1440, light
    / dark, panel open, hover, active link, keyboard focus) before and after. The only
    differences are the intended ones — links no longer transition `color` and the
    toggle transitions only `background-color`, because the old `transition-colors`
    named base-state token colours, the §D8 shape. One trap found on the way:
    `--radius-sm` and `--font-heading` are `@theme inline`, so they are NOT runtime
    variables and `var(--radius-sm)` in plain CSS resolves to nothing — the expressions
    are written out. a11y re-run: axe 0, focus outline ≥ 7.68:1 and present in forced
    colours, disclosure keyboard flow unchanged.
    **Bundle — it did NOT help §D5:** `main-*.css` 15.80 → 15.97 kB (+0.17), because
    nearly every utility the header used is still used elsewhere, so the plain rules are
    added bytes rather than moved ones; `main-*.js` 97.86 → 97.70 kB (−0.16, the class
    strings leaving the bundle). The choice was for one styling strategy, not for size.
  - **The landing page reads sparse at 1440 with one LO — CLOSED BY DECISION
    2026-10-06.** Hero, then a single card in a wide grid. The maintainer's call: not a
    design job. Every LO folder adds its own card, so the grid fills as the course's
    lessons are built. Do not redesign it for the one-LO case.

- **D3 — the `no-preference` motion sweep. REJECTED, closed 2026-09-14.** The repo uses
  the `reduce` override shape — motion in the base state, `transition: none` under
  `@media (prefers-reduced-motion: reduce)` — and it stays that way. The candidate was
  the mirror image: no motion in base, added back under
  `@media (prefers-reduced-motion: no-preference)`. Both are correct on a browser that
  supports the query; they differ only on one that does not, where the `reduce` shape
  ignores the override and animates at a reader who asked for stillness, while
  `no-preference` ignores the opt-in and animates at nobody. That is the whole case for
  the sweep, and it is the reason the footer spec (§4.6, [R2]) called `no-preference`
  "strictly safer".

  **That browser is not in this repo's support floor, and the floor is checkable rather
  than remembered.** `package.json` declares no `browserslist`, so Vite 8's default
  target applies: `chrome111`, `edge111`, `firefox114`, `safari16.4`, `ios16.4`
  (`ESBUILD_BASELINE_WIDELY_AVAILABLE_TARGET`). `prefers-reduced-motion` shipped in
  Chrome 74, Edge 79, Firefox 63 and Safari 10.1 — every browser we build for is more
  than thirty versions past it. The population the safer shape protects is empty, and
  the day it stops being empty is the day the build target moves, which is a deliberate
  edit to `vite.config.ts` and the right place to reopen this.

  **The cost was also understated twice over.** The row said three files; there are
  **seven**: `index.css:148`, `shell.css:58`, `footer.css:360`, `back-to-top.css:186`,
  `home.css:480`, `memory-match.css:190`, `flashcards.css:191`. `back-to-top.css`
  arrived with §D4 after this row was written; the two exercise files were always there
  and were simply missed. And two of the seven are not a transition sweep at all — the
  flip-card engines use `reduce` to switch RENDERING STRATEGY, not to slow motion down.
  `flashcards.css` and `memory-match.css` drop the 3D transform and `display: none` the
  hidden face, cross-fading through the state attribute instead (both file headers say
  so). Inverting those means the base state becomes the non-3D fallback and
  `no-preference` carries the entire flip — a restructure of two engines, not a moved
  declaration.

  **Zero → zero benefit against seven files, two of them structural. Not worth it.** The
  "one commit or none" constraint still holds and is the reason this closes as a
  decision rather than drifting half-done: a mixed idiom is worse than either shape used
  consistently. `footer.css`'s own comment carried the promise of this sweep and now
  carries the decision instead.

- **D7 — the landing page's left rail. DONE 2026-09-14.** The header's "Lessons"
  button — which sat BEFORE the course title and read as though it were the page's
  subject — is replaced by `LessonRail`: a 48px strip pinned to the viewport's left
  edge, permanently visible, expanding into the panel `LessonSideNav` already owned.
  Ported from french-lo-1's landing page, including the collapsed strip's stack of
  social icons partway down it.

  **Decisions taken** (both put to the maintainer rather than assumed):
  - **Landing page only**, as in the reference. LO pages keep their own header nav:
    §17 allows one nav landmark per page and theirs owns it, their header is
    backdrop-blurred (which would make it the containing block for the fixed panel and
    trap it inside the bar), and the rail lists every LO — an index, which belongs on
    the index page.
  - **Social links go in the rail**, read from `footerConfig.social`, never a second
    list. Same sprite `<use>` route as `FooterSocial`, whose `brand-*` symbols are
    `fill="currentColor"` and so follow the theme with no dark-mode rules. Accepted
    cost, recorded rather than overlooked: the five account names are now announced
    twice on this page, which is ordinary for chrome repeated top and bottom.

  **The three risks, and how each was actually closed**
  1. **Prerender/hydration parity.** Closed by hand-rolling: nothing in the collapsed
     rail reads a cookie, measures a viewport or needs `useIsHydrated`. VERIFIED rather
     than reasoned — `.lesson-rail`, `.lesson-nav-backdrop` and `#lesson-nav-panel` are
     byte-identical between `dist/index.html` and the hydrated DOM, and the console is
     silent. The one diff anywhere in `#root` is Base UI's switch adding an `id` to its
     own label, which predates this work.
  2. **Bundle.** MEASURED BOTH WAYS before choosing. Importing `src/components/ui/sidebar.tsx`
     in `collapsible="icon"` mode: `main-*.js` **96.83 → 117.89 kB gzipped, +21.06 kB**,
     from its fan-out (Sheet, Tooltip, Button, Input, Separator, Skeleton) rather than
     the rail. Hand-rolled: **96.83 → 96.99 kB, +0.16 kB** (CSS +0.19 kB). That
     measurement is what decided the approach, not taste. `sidebar.tsx` keeps its zero
     importers.
  3. **Mobile.** Moot once hand-rolled — no `Sheet`, so no second Base UI dialog and no
     second mobile nav pattern. The rail exists at every width down to 320, where it is
     48px of 320 and the card grid is single-column anyway.

  **One mechanism, not two.** The rail is fixed and always there; expanding ALWAYS
  overlays, at every width. French's expanded sidebar pushes content sideways, which
  would mean pushing on desktop and overlaying on mobile — and branching the focus trap
  and scroll lock on viewport needs `matchMedia`, i.e. exactly the JS-measured
  breakpoint that disqualified shadcn's component. The panel covers the rail when open,
  so the social stack hides itself with no rule saying so.

  **`LessonRail` is rendered from inside `<header>`, and that is a constraint.** Guard h
  caught the first shape — the rail as a grid column beside the header — with
  `nav-outside-header`: §17 puts the primary nav in the header's subtree. It is
  `position: fixed`, so where it sits in the DOM and where it is painted are two
  different questions, and `.home-shell` pads the page out of its way with `:has()`
  rather than a flag duplicating the rail's own empty-course condition.

  **A defect found on the way, fixed here.** A `transition` that lists `color` where
  `color` is also declared in the base state from a token leaves the computed value
  pinned to the OLD token when the theme swaps: measured, the rail's icons stayed
  `#232830` on the dark rail (1.46:1) until the transition was removed, then snapped to
  `#eceef1`. Both rail rules now transition only compositor-friendly properties, which
  is the repo's own rule anyway. **`.footer-social-link` has the identical defect and is
  NOT fixed here** — different component, different concern; its icons currently render
  the light theme's colour on the dark footer.

  **Follow-up, same day — the top bar is gone (WAVE pass).** The landing page's bar held
  one title and one toggle, and both found better homes: `courseTitle` is now an
  `<hgroup>` eyebrow above the `<h1>`, and the theme control is `ThemeToggleButton`, a
  compact `aria-pressed` toggle at the foot of the rail. `<header>` STAYS as an unstyled,
  zero-height wrapper — §17 puts the primary nav inside it — and must never be given a
  background, border or `backdrop-filter`, which would give its fixed children a
  containing block. `<hgroup>` is what answers WAVE's two "possible heading" alerts: both
  paragraphs are subtitles of the h1, not headings, and the outline stays h1 → h2 → h3.
  `LessonRail` now renders its strip unconditionally so an empty course keeps its theme
  control; only the menu button and the panel depend on there being lessons. WAVE's
  "redundant link" is NOT fixed and is not a defect: it is the panel's lesson link and
  the card's link to the same LO, adjacent in link order only because the demo course has
  exactly one lesson — with several, the panel's last link is LOn and the grid's first is
  LO1. Suite 1003 → 1007.

  **WAVE pass, same day — what it caught and what it was wrong about.** Re-scanned after
  the bar came off: 0 errors, 0 contrast errors. Of the three alerts, two were real and
  one is not.
  - **Both "possible heading" alerts cleared.** The course title's went with the bar.
    The hero subheading's survived the `<hgroup>`, because that check is a STYLING
    heuristic — short text set larger than body copy — and never looks at the ancestor
    that says what the element is. Dropping `.home-hero-subheading` from `1.125rem` to
    `1rem` cleared it (`2c2b0ed`), confirmed by re-scan. Promoting it to a real heading
    was REJECTED and the reasoning is in the CSS so it is not reopened: it introduces no
    section, and every heading is a promise to a reader navigating by heading that
    content follows; it would also have to be a second `<h2>` claiming peerage with
    "Lessons", which guard h's heading-order check would fail.
  - **"Redundant link" is NOT a defect and is deliberately unfixed.** It is the rail
    panel's lesson link and the card's link to the same LO, adjacent in link order only
    because the demo course has exactly ONE lesson. With several, the panel's last link
    is LOn and the grid's first is LO1. It also predates the rail — `LessonSideNav` sat
    in the same place with the same links. Removing it means dropping either the panel's
    list or the card grid.

  **Icon and sizing corrections (`093bb6d`, `f7afa0f`).** The toggle's hamburger became
  lucide's `panel-left`, matching the reference's `SidebarTrigger`: a hamburger is the
  convention for a menu that drops or slides OVER the page, and this opens a panel
  pinned to an edge. The accessible name stays "Lessons" rather than the reference's
  "Toggle Sidebar" — that names what the panel contains, not the widget it is built
  from. Separately, the social marks were rendering 40% larger than their neighbours
  (28px box with the svg at `100%`, against 32px boxes holding 20px glyphs) because the
  rule had imported `.footer-social-link`'s "THE BOX IS THE ICON" reasoning, which is
  right in the FOOTER — marks flush-aligned in a row — and wrong in a vertical stack of
  inset glyphs. All three rail controls now share one 2rem box and one 1.25rem glyph
  held in custom properties on `.lesson-rail`; the target GREW to 32px, so SC 2.5.8 has
  more headroom than before, not less.

  **A repo-wide defect found from this work, fixed separately (`185c9de`).** See the
  entry below it: nine rules across eight files transitioned a colour declared in their
  base state from a token, which strands the computed value on the previous theme.

  **Verified:** both themes; 320 / 375 / 768 / 1024 / 1440 with no overflow and the rail
  48px at x=0 in every one; prerender parity as above; Escape closes and restores focus
  to the toggle; focus moves into the panel on open; Tab wraps last→first; scroll lock
  on and off; `inert` keeps the closed panel's links out of the interactive tree;
  targets 32px (toggle) and 28px (social), both clearing WCAG 2.2 SC 2.5.8's 24x24.
  Suite 995 → 1003. Guard h green across its 26 documents.

- **D8 — NEVER TRANSITION A TOKEN COLOUR DECLARED IN A BASE STATE. Closed 2026-09-14,
  `185c9de`.** A property that is declared in a rule's BASE state from a `var(--token)`
  AND named in that rule's `transition` never lands on the new value when the theme
  swaps the token: in Chrome the computed value stays pinned to the previous theme's
  colour indefinitely. The dark footer was rendering its social icons in the LIGHT
  theme's colour because of it, unnoticed.

  Isolated rather than guessed — `el.style.transition = 'none'` makes a stuck element
  snap immediately to the correct value. Nine rules across eight files: `.footer-social-link`,
  `.audio-container`, `.back-to-top` (border only), `.lo-card`, `.memory-card-back`,
  `.drag-fill-gaps-tile`, `.drag-fill-gaps-slot`, `.phrase-reorder-token`,
  `.word-order-token`.

  **The sweep needs two things a naive one misses**, both of which hid a real hit:
  group declarations BY SELECTOR rather than by rule (`.footer-social-link`'s
  `transition` is on a rule it shares with `.footer-mark`, its `color` is on its own
  rule 40 lines later), and treat the `border` shorthand as declaring `border-color`
  (`.lo-card`).

  **One hit is a legitimate false positive and must stay:** `.back-to-top` keeps its
  `background-color` transition, because `--accent` is `var(--cam-blue)` in BOTH token
  blocks and so has no second value to strand on. Its BORDER was the real bug — the
  rule's own comment says it should "darken on the light page and lighten on the dark
  one", which the transition was silently preventing.

  A hover-only token colour is safe; the base-state declaration is what strands. This
  also happens to be the repo's own rule that motion stays on compositor-friendly
  properties, so there was never a reason to transition these.

  **Verified** with `body` and `h1` as controls, colours painted on a 1x1 canvas:
  `.footer-social-link` 35,40,48 → 236,238,241 (was stuck); `.audio-container`
  84,96,114 → 181,189,200; `.back-to-top` border 100,153,148 → 181,235,225; `.lo-card`
  border 181,189,200 → 255,255,255; `.back-to-top` background invariant as intended.
  Footer social contrast 13.07:1 light, 8.71:1 dark.

  **The remaining five are now verified too (2026-09-14), and the earlier note here
  undercounted them.** It said "the four exercise-token rules"; `.memory-card-back` is a
  fifth, and it is not a token rule. They render only on `exercise-showcase.html`, which
  is opt-in, so `DEBUG=1 bun run build` was needed to reach them. Measured on that page
  with `body` and `h1` as controls, all five switch:

  | rule                       | light       | dark       |
  | -------------------------- | ----------- | ---------- |
  | `.drag-fill-gaps-tile` bg  | 255,255,255 | 61,66,73   |
  | `.drag-fill-gaps-slot` bg  | 255,255,255 | 61,66,73   |
  | `.phrase-reorder-token` bg | 255,255,255 | 61,66,73   |
  | `.word-order-token` bg     | 255,255,255 | 61,66,73   |
  | `.memory-card-back` bg     | 179,191,195 | 86,112,113 |

  All four token borders move 181,189,200 → white as well. One honest limitation of the
  probe: `--border` in dark is a `color-mix()` carrying alpha, and painting it on a 1x1
  canvas and reading three channels drops that alpha — so the dark border figure is the
  colour component, not the composited appearance. The value CHANGING is what this test
  is for, and it changes.

  **The symptom this bug had, for whoever meets it again:** it only shows on a theme
  toggle WHILE an exercise is on screen. A fresh load in dark is fine — the element gets
  the dark value with no transition running to strand it. Toggle mid-exercise and the
  tiles, chips and card backs kept their light surfaces while their text correctly went
  light: near-white chips on a dark page. One gesture reaches it, which is probably why
  it survived this long.

- **D9 — the LO hero banner. DONE 2026-10-05, `fddb8e2`…`e4c9fe0`.** Spec:
  `docs/specs/2026-10-05-lo-hero-banner-design.md`; plan:
  `docs/process/2026-10-05-lo-hero-banner-plan.md`. Every LO page now opens on a
  full-bleed `LoHero` directly under the sticky header, holding the page's one `<h1>`
  (first on a solid `--card` panel; the panel was removed later the same day). The art comes from an optional `hero: { src, alt? }` in
  `lo.json`, decorative unless `alt` is given; without `hero` the banner is a
  `--hero-band` band (`var(--primary)`), so every LO opens the same way.

  **One decision taken during the build, against the plan's stop-and-ask:** React 19's
  server renderer hoists a `<link rel="preload" as="image">` for EVERY non-lazy `<img>`
  — probed with and without `fetchPriority` — so the only way to avoid it is lazy-loading
  the page's LCP image. Accepted. In the prerender it lands at the top of `#root`, and
  hydration skips it: the built page hydrates with a silent console. `LoHero.test.tsx`
  pins the preload so a React upgrade that changes it is noticed.

  **Verified:**
  - **Widths:** 320 · 375 · 768 · 1024 · 1440 with no overflow. The hero sits flush under
    the header, is 224px tall at its 14rem floor and 448px at its 28rem cap, and the
    panel's leading edge equalled the `<h2>`s' at every width. **Superseded the same
    day at the maintainer's request (`8cad626`, then the flush-left commit):** the title
    moved to the hero's top-left, then flush left at the header's 1rem inset directly
    under the course brand, matching french-lo-1. The `<h2>` column stays centred.
  - **Contrast:** first measured on the `--card` panel (14.81:1 light, 8.71:1 dark).
    **Panel removed same day at the maintainer's request:** the title now sits on the
    art in `--hero-title-ink`, one dark ink in both themes because the `<img>` does not
    theme. Worst pixel under the title on the placeholder: 12.38:1 at 1440 (both themes),
    5.67:1 at 375 where it crosses a bubble stroke. Authoring rule added to
    CONTRIBUTING: keep the title's top-left corner light. The band uses
    `--primary-foreground` on `--primary`. **Follow-up the same day:** an a11y checker
    flagged the title in dark mode. It was right: checkers read the CSS background, and
    the image box had none, so they saw dark ink on the dark page (about 1:1) — which is
    also what a reader gets if the image fails to load. The box now carries
    `--hero-art-ground` (Cambridge Light Blue, unthemed): 13.07:1 in both themes and with
    the image hidden.
  - **Build:** `BASE_URL=/course/` resolves the art to
    `/course/images/lo-00-example/hero.svg`. Guard d was planted with a missing `src`
    and seen failing.

  **Bundle (`docs/TOOLING.md`, "Bundle budget"):** `main-*.js` **97.29 kB** gzipped (was
  97.13) and CSS **15.84 kB** (was 15.69). So the CSS breach on §D5 grows from 0.69 to
  **0.84 kB over**, and JS keeps 2.71 kB of headroom. Suite 1025 → 1047.

  **Spec correction:** §10 said to add `--hero-band` to `DESIGNER.md`. That file lists no
  component tokens (not even `--footer`), so the token is documented where it is defined,
  in `tokens.css`, and the spec now says so.

- **D10 — a11y follow-ups surfaced 2026-10-06. DONE 2026-10-06, `f4ca45e`…`a82ef49`.**
  Four findings from the day's axe runs, left alone then to keep each change one concern.
  Handover: `docs/process/2026-10-06-a11y-followups-handover.md`. All confirmed on the
  BUILT site first (`DEBUG=1 bun run build` + `preview`, axe 4.10.2 in headless Chromium,
  nothing added to the repo).

  1. **`word-spot` tokens, axe `target-size` — DECIDED: SC 2.5.8's inline exception
     applies. No change.** The four flagged tokens are `a` and `le` and `e.` (part-words:
     `escu|ch|a`, `le|ch|e.`) and `la` (a whole word mid-sentence). All are 34px tall;
     only width fails (15–20px), and width is the glyphs' own. The reasoning:
     - The exception covers a target that "is in a sentence or its size is otherwise
       constrained by the line-height of non-target text". Every token sits in a
       `<p class="word-spot-line" lang="es">` of running Spanish — that is the exercise.
     - Padding or a gap between part-words would split the word on screen and show the
       learner where the segment boundaries are: the answer. The text layout is the task.
     - A pseudo-element hit area (the LO theme switch's `::after`) cannot help: tokens
       abut, so widening one covers its neighbour and a tap becomes ambiguous.
     - axe cannot apply the exception itself: its "inline in a text block" check needs
       non-target text around the target, and here every glyph is a target.
     - **Not one token "stands alone"** — no line in the engine renders a token outside a
       sentence. Trigger to reopen: a word-spot mode that renders isolated tokens (a word
       list rather than lines), or the maintainer wants a larger `.word-spot-line` font,
       which would lift every token past 24px at the cost of a design change.
     - **The fifth `target-size` node was NOT word-spot**, and the handover had folded it
       in: the flashcards speaker, 22px, sitting ON the full-card flip button — overlap
       rules out the spacing exception, so a real failure. Memory-match's speaker (20px,
       overlaying its card) had the same shape, unflagged only because the showcase deals
       cards face down. **Fixed `f4ca45e`:** the speaker button never renders under 24px
       (one floor in `CircularAudioProgressAnimatedSpeakerDisplay`); both callers ask
       for 24.
  2. **Sandbox `<h1>` ×5 — FIXED `0d2325a`.** Confirmed: the page's own plus each doc's
     `# Title`. Worse than the count: every doc heading sat ABOVE the `<h3>{file}` it
     lives under. `docs-markdown.ts` now renders markdown level + 3 (`#`→h4 … clamped at
     h6); the `.md` sources are untouched. Built page: one `<h1>`, no skipped level, sizes
     unchanged. The test runs guard h's outline rule over each real doc as DocsSection
     places it — the sandbox is outside guard h's sweep, which is how this shipped.
  3. **Sandbox `<pre>` scroll regions — FIXED `a2eee2b`, NOT by wrapping.** 9 blocks at
     1440, 14 at 375. Wrapping was the suggested fix and is wrong here: STRUCTURE's trees
     and DESIGNER's token-flow diagram are column-aligned, and a wrapped tree misreports
     nesting. Each `<pre>` is now `tabindex="0" role="region"` with a unique name
     (`DESIGNER.md code sample 3 (bash)`, so no `landmark-unique`) and a focus ring — the
     RichTextEntries table-scroll pattern. Keyboard scroll confirmed in full Chromium
     (headless-shell does not scroll on arrow keys — a tooling quirk, not the page).
  4. **Dark swatch contrast — FIXED `a82ef49`, at the token.** All 28 nodes were one pair:
     `--muted-foreground` on `--muted`, 4.47:1 in dark, in all four token files. Not a
     sandbox bug — the first lesson with helper text on a muted surface would have
     shipped it. Dark `--muted-foreground` is now Slate 2 mixed 94% with white in oklab
     (4.67:1). New `src/styles/token-contrast.test.ts` holds every `SEMANTIC_SWATCHES`
     pair × 4 token files × light/dark to 4.5:1, with a small resolver calibrated against
     the `#494d55` Chromium painted. CSS 16.53 → **16.55 kB** (budget < 17).

  **Re-run after:** `debug-sandbox.html` zero violations, both themes;
  `exercise-showcase.html` only the four word-spot tokens above, both themes; `index` and
  `example` zero contrast failures, both themes. Suite 1129 → 1239.

  **Known false positive — WAVE "Possible heading" ×5 on `exercise-showcase.html`
  (decided 2026-10-06, maintainer's call: record, no change).** WAVE flags a `<p>` under
  50 characters in large type. The five are the 18px exercise sentences: three
  `word-spot-line` and two `drag-fill-gaps-line`. None is a heading, and a sentence of
  running text IS a paragraph. They are Alerts, not Errors (WAVE: 0 errors, 0 contrast
  errors). Swapping `<p>` for `<span>` was costed and rejected:
  - `lang="es"` could not move up to the `<li>`, which also holds the speaker button with
    its English label, so it would have to be a `<span lang="es">` anyway.
  - It would cost screen-reader paragraph navigation (NVDA's `P`) and say less than the
    truth, only to quiet a guess.
  - It is whack-a-mole: other engines' sentences are `<p>` too and escape only by being
    under 18px or over 50 characters, so the next short large-type sentence (or a real
    lesson's fixtures) brings the alert back.

  Reopen if WAVE's alerts are made a gate, or if a real heading is ever styled as a `<p>`.

- **D11 — one content width, a reading measure, and breakout. CLOSED 2026-10-06
  (`b0c3d42`).** Handover: `docs/process/2026-10-06-content-width-handover.md`.
  `src/styles/layout.css` holds four tokens, pinned by `src/styles/layout.test.ts`:
  - **`--frame-width: 72rem` + `--frame-gutter: clamp(1rem, 4vw, 2rem)`**, read by one
    `.page-frame` box on `.lo-content`, both debug pages' `<main>` and the debug
    header's inner row. Content column 1088px; header and content edges now match on
    both debug pages (the showcase's were 232 vs 360px apart at 1440).
  - **`--measure: 60ch`, not the 68ch handed over — measured.** `ch` is the width of
    "0", wider than the average Open Sans glyph: 68ch gave lesson prose ~83 characters
    per line, 60ch gives ~74 (maintainer's decision). On TEXT only: rich-text
    paragraphs and lists, `.doc-prose`'s text children, outcomes text, the reading
    passage, sandbox intros and palette notes (Tailwind's 65ch `max-w-prose` is gone,
    so there is one measure). `<pre>`, tables, images, the vocabulary list break out.
  - **`--exercise-track: 48rem`** on a wrapper in `ExerciseHost`, for every engine. At
    the full 1088px every row engine stretched (conjugation inputs ~800px wide, Check a
    column away). Flashcards (30rem) and memory-match (32rem) were already capped —
    the handover's 1088 × 725px card worry did not apply.
  - **The LO header and hero title stay full-bleed**, by the recorded 2026-10-05
    decision (`lo-hero.css`), not moved to the frame as the handover proposed —
    maintainer's call.
  - **The intro block spans the column** (follow-up, maintainer's call): at the measure
    it left an empty band beside it, above the outcomes image. `.rich-text-full` on
    `IntroBlock` lifts the measure; ~140 characters per line at 1440 is the accepted
    cost. Other prose keeps 60ch.

  Built site (`DEBUG=1`), before → after:

  | Page / width                  | Before                   | After                                   |
  | ----------------------------- | ------------------------ | --------------------------------------- |
  | sandbox `<pre>` overflow 1440 | 9 / 22                   | **0 / 22** (0 at 1024, 1280)            |
  | sandbox `<pre>` overflow 375  | 14 / 22, focusable       | 13 / 22, focusable, arrow-scrolls       |
  | LO prose, chars per line      | max 143 (≥ 1024)         | **median 74, max 79**                   |
  | showcase, chars per line      | max 90 (reading passage) | median 74, max 78                       |
  | sandbox, chars per line       | max 154 (palette notes)  | median 69, max 80                       |
  | column at 1440 / 1280         | 992 · 720 · 976px        | 1088px everywhere; 144 / 64px each side |

  No horizontal page scroll on any page at 320 · 375 · 768 · 1024 · 1280 · 1440, either
  theme. axe: zero violations on all three pages, both themes. CSS 16.55 → **16.67 kB**
  gzip (budget < 17), JS 100.21 kB.

- **D12 — exercises use the page width, alerts and buttons polished. DONE 2026-10-07/08**
  (`cb98d5d`…`5376189`), one maintainer instruction at a time. A first attempt (an
  instructions rail plus per-engine container-query layouts) was built and **reverted
  unmerged** — the maintainer's call; the spec for it is gone with the branch.
  - **Instruction box spans the column** in every exercise; only the engine stays on the
    48rem track (`ExerciseHost`).
  - **Full-width engines** — `FULL_WIDTH_TYPES` in `ExerciseHost.tsx`: select (rows and
    inline passage), inline-choice, radio-quiz, inline-gap, typed-transform, dictation,
    line-match, memory-match, conjugation, reading. typed-transform's and dictation's inputs grow with the
    table (749 / 990px at 1440) — the maintainer's call, written into the comment so it
    is not "fixed" back. line-match: two equal halves, a 6rem gutter for the lines, one
    subgrid row per pair so both columns end together. memory-match: the 32rem deck
    centres (`align-self`).
  - **conjugation + reading** (`db4e238`, `dacdf79`; 2026-10-08). Measured on the DEBUG showcase:

    | Width | conjugation input (one column) | reading passage / questions, before → now |
    | ----- | ------------------------------ | ----------------------------------------- |
    | 320   | 22px                           | 238 / 238, stacked (unchanged)            |
    | 375   | 67px                           | 293 / 293, stacked (unchanged)            |
    | 768   | 431px                          | 657 / 657, stacked (unchanged)            |
    | 1024  | 684px                          | 910 / 910 → **430 / 464, side by side**   |
    | 1440  | 812px (876px on an LO page)    | 1038 / 1038 → **511 / 511, side by side** |
    | 1920  | 812px                          | 1038 / 1038 → **511 / 511, side by side** |
    - **conjugation: one column at the full width**, inputs growing with it like
      typed-transform's — the maintainer's call (2026-10-08). A two-column paradigm
      (yo / tú / él | nosotros / vosotros / ellos from a 44rem container) was built,
      verified and **dropped unmerged**; do not bring it back as a "fix".
    - **reading: one passage card holding text + image, questions full width**
      (maintainer, 2026-10-08, `09945e4` + `f6909ed` + `c16e781`; it replaced a passage-beside-
      questions layout from `dacdf79`, and a first cut with the image outside the card,
      which left an empty band under the text). Optional `content.image` `{ src, alt }`,
      the outcomes block's contract and 3:2 contain box. The grey card holds both, so
      it runs as tall as the row. From a **55rem** exercise width (container query in
      the lazy `reading.css`; main CSS unchanged) the card splits: text left, image
      right, top-aligned. The image runs **edge to edge** (it meets the card's border,
      the rounded corners clip it, only the text is padded) and its column is half the
      card's outer width less the outcomes block's 1.5rem gap, so on a 1088px LO column
      it is **532 × 355, exactly the intro's**. Stacked it spans the card's top, up to
      877 × 585 just below the breakpoint. Questions run full width below. No image:
      the text keeps the card. Only the text is `lang`-tagged; an authored alt is in
      the UI language. Tab walks question 1 → 4.
    - axe on all three fixtures, both themes, empty and after Check: zero violations.
      No horizontal scroll at any width.

  - **flashcards study stage** (`3679fae`, option A from a mockup, maintainer
    2026-10-08). The deck is a 36rem stage centred under the instruction box — it was
    135px left of centre on the 48rem track. Toolbar: **one circle per card** in place
    of "Card 1 of N" (empty, then a happy face for Got it or a sad face for Again,
    latest rating wins, current card ringed; an sr-only status says it in words) and a
    two-option "Spanish to English | English to Spanish" switch. Card 576×384 at desktop (238×208 at 320):
    language label per face, the prompt kept small above the answer on the back, a
    flip hint, up to two spare cards stacked behind. One fixed-height action row: Show
    answer, then Again | Got it (282px each). Restart / Reset progress quiet and
    right-aligned behind a hairline. Rules in the lazy `flashcards.css`; main CSS
    unchanged. Centred (offset 0) at 320–1920, no horizontal scroll, axe zero in both
    themes after a full pass.
  - **Hand cursor on every enabled button** (`81c942c`): Tailwind v4's preflight
    resets buttons to `cursor: default`; one base rule in `app.css` restores the
    pointer for enabled buttons and `role="button"`. Built sandbox 38 / 38, showcase
    149 / 149; disabled controls keep the arrow. CSS 17.95 → 17.98 kB.
  - **Speakers doubled** (`f6b11ba`, `cf8c65b`): every circular speaker 27 → 54px
    (flashcards 28 → 56, memory-match 24 → 48); a speaker inside a line of text
    (rich-text prose, list items, table cells) stays at 36px so the line keeps its
    rhythm. Sizes are a JS prop, so no CSS cost. memory-match's 48px was not measured
    on the built site (its speakers did not render in the sweep).
  - **Rows centre on the bigger speakers** (`035f2d7`): typed-transform and dictation
    (`TextEntryRuntime`) drop their `align-top` cells for TableCell's own
    `align-middle` and render the speaker `inline` (it sat 3px high on the text
    baseline); the vocabulary gloss is `self-center`; rich-text table cells are
    `vertical-align: middle` (the Listen column was 29px off). Every speaker row
    measured 0px off centre on the built showcase and example LO.
  - **Placeholder images state their size** (`f6af9b7`…`47cf9bf`): one placeholder per
    image slot, each printing a small top-right plate in the info alert's style — the
    slot and the size to supply (2×), the largest size it is shown at (measured on the
    built site, 320–2560px), and its own path under `public/`. The outcomes block and
    the reading fixture got their own files; `lo-placeholder.svg` stays the lesson
    card's. The table lives once, in `src/build/placeholder-labels.test.ts`, which also
    rejects `--` inside an SVG comment (a comment naming a CSS token broke all six
    images once). How a designer uses it: `DESIGNER.md`, "Job 4".
  - **Vocabulary summary + sort** (`c475fe9`, after french-lo-1's PhraseTable):
    `content.summary { lead, items[] }` renders as an info `Callout` with a ticked
    list, 8px below the accordion header (`7f6d491`); Semantic | Alphabetical buttons
    sit above the terms (from two items up) — authored order, then by term in the
    course language ignoring case and accents, a second press reversing it (Z→A).
    Pure ordering in `vocabulary-sort.ts`. Native buttons styled by `buttonVariants`,
    so Base UI's button primitive stays out of `main-*.js`. Took JS to 110.08 kB, over
    the old line: the budget went to < 120 kB (`9d0224c`, `docs/TOOLING.md`).
  - **Section intros** (`378ffa8`, `8f947a0`, `5376189`): an `intro` block (the
    introduction's ruled quote) now opens Vocabulary (`05-intro`, text only), Grammar
    (`06-intro`) and Exercises (`07-intro`, a section's blocks render before its
    exercises). `intro` takes an optional `content.image { src, alt }`: the outcomes
    split (text left, picture right from `lg`; on a phone text first until §D13 put the
    picture on top) in the same
    3:2 contain box, so the picture is the introduction's size at every width (532 ×
    355 at 1440, 959 × 639 at 1023, 343 × 229 at 375). Each image has a labelled
    placeholder. Like every block, an intro is shown by listing it in the section's
    `blocks` in `lo.json`.

  - **Alerts:** info `Callout` is `--callout-info` (Cambridge Light Blue in light; the
    primary tint in dark); every alert icon 2rem.
  - **Row verdicts** (`ResultSlot`, 10 engines): lucide `circle-check-big` / `circle-x`
    at 2rem.
  - **Reset contrast:** new `--destructive-text` (crest red mixed toward `--foreground`):
    3.81 → 5.48:1 light, 2.74 → 5.08:1 dark; hover tints ≥ 4.59:1. axe on the showcase
    after Check: zero contrast failures, both themes.
  - **Sandbox Buttons section** above Alerts: every `Button` variant and size (a
    `Record` over the cva keys, so a new one will not compile unlisted), icon-only,
    the real `ExerciseFooter`, and "Colours the app uses" labelled with tokens. The
    footer's looks live in `src/exercises/lib/exercise-buttons.ts`, shared by both.
  - **Transcript toggle** (`MediaPanel`): `--transcript-toggle` (`--amber-soft`, slate
    ink 7.2:1, `--warning` outline) and an open/close slide in `media-panel.css`
    (`::details-content` + `interpolate-size`; instant without support or under reduced
    motion). **The slide was not watched running** — the browser pane was hidden; see
    §D14.
  - **Cascade-layer order** (`0b2eb8f`): under `DEBUG=1` a shared chunk
    (`ModalProvider-*.css`) linked before `main-*.css` named `components` before
    Tailwind's `base`, so base's reset beat component margins and paddings on the debug
    pages and the debug-built LO. Each HTML entry now declares
    `@layer properties, theme, base, components, utilities;` first
    (`src/build/layer-order.test.ts`). The plain build was never affected. After the
    fix: 52 / 52 non-zero component margin/padding rules apply across the three
    debug-built pages.

  Each step verified on the built site (375 and 1440 at least, no horizontal scroll).
  Budget: `docs/TOOLING.md`.

- **D13 — exercise width, the rest. DONE 2026-10-08** (`54b664b`…`181d0e4`), one
  change per branch, each verified on the built site at 320–1920 with axe in both
  themes (zero violations on the example LO, the showcase and the sandbox, transitions
  settled first). Budget after all of it: JS 110.47 kB, CSS 17.66 kB
  (`docs/TOOLING.md`).
  - **Intro image on top on a phone** (`54b664b`): `flex-col-reverse` below `lg`, so the
    DOM keeps the text first for a screen reader; `lg:grid` restores the split. 288 × 192
    at 320, 343 × 229 at 375, 707 × 471 at 768 (all on top); side by side from 1024
    (468 × 312), 532 × 355 at 1440 and 1920. Both intros (`06-intro`, `07-intro`).
  - **Accordion bodies have 8px of top padding** (`5106807`): `pt-2` on LoAccordion's
    body wrapper. The vocabulary summary dropped its own `mt-2`; the accordion's
    instructions box passes `mt-0` (the primitive's `mt-2` stays for plain blocks, which
    have no accordion body around them). Every accordion on the example LO: 8px from
    header to first child at 320–1920 (the grammar note was 16px before the `mt-0`).
  - **Every engine spans the column; the 48rem track is gone** (`b2cbb41`): word-spot,
    word-order, phrase-reorder and drag-fill-gaps were the last on it. Chips, tiles and
    slots are fixed-width, so their rows just lengthen; phrase-reorder's phrase buttons
    grow with their `1fr` column (289 / 416 / 480px at 768 / 1024 / 1440), as
    typed-transform's inputs do. With no engine left on it, `FULL_WIDTH_TYPES`, the
    host's wrapper `div`, `.exercise-track` and `--exercise-track` were removed. Do not
    bring back a shared cap to "fix" a wide row; each engine owns its layout.
  - **Narrow phones** (`1c57985`, `9e0de04`). All three are container queries at
    **30rem** in the engines' lazy CSS (as reading.css), so `main-*.css` went down,
    not up:
    - conjugation: the pronoun takes its own line above the input. Input 22 → 152px at
      320, 67 → 207px at 375; from 30rem the pronoun | input | verdict row, unchanged
      at 768+ (431 / 684 / 812px). `conjugation.css`.
    - radio-quiz and reading: a block-level `ChoicePillGroup` (`stacksWhenNarrow`)
      stacks its answer buttons one above the other instead of wrapping inside each
      pill, hairlines between options; the connected row from 30rem. **Since PR 141
      (2026-11-19)** an exercise with any answer over 30 characters keeps every group
      stacked at every width (`long-options.ts`). inline-choice's group, inside a sentence,
      never stacks; **since 2026-11-25** it wraps its pills onto further lines when its
      line has no room. At 320 one long option ("Son las dos de la tarde") still runs to
      two lines inside its full-width list item — ordinary wrapping, not the squeezed
      pill. `choice-pill-group.css`.
    - phrase-reorder (found in this sweep): at 320 the speaker | prompt | phrase columns
      left each phrase button 78px and "¿Cómo estás?" ran out of it. Below 30rem the
      phrase sits under its prompt (172px at 320). Click-to-swap verified stacked.
  - **Destructive button** (`181d0e4`): the vendored variant letters its label in
    `--destructive-text`, so the sandbox's plain Destructive samples pass (axe: zero
    contrast hits, both themes) and Reset's override is gone. Tested in
    `exercise-buttons.test.tsx`, not beside `button.tsx`: the `@source not` guard reads
    every file in `src/components/ui/` as a wrapper.
  - **Visual checks, by measurement** — the browser pane was hidden all session, so
    screenshots came back stale and animations stalled; every figure here is a DOM
    measurement on the built site, not a picture.
    - Vocabulary block: summary 8px under the header, sort buttons, 54px speakers, axe
      clean both themes.
    - Section intros: sizes above.
    - memory-match speaker: **48 × 48**, bottom-right of a matched card, 6px inset
      (119px card at 1440, 113px at 320).
    - Placeholder plates at 375: all six fully inside their image (hero 171–366 ×
      36–65 of 375 × 224; outcomes and both intros 7.1px text; reading 6.3px; tab
      portrait 5.8px; tab figure 3.2px; lesson card 8.7px). Readable on a desktop, a
      zoom on a phone.
  - **Explained, not a bug (2026-10-08):** the 27 dark-theme `color-contrast` hits on
    inline-gap's empty inputs (1.46:1, `#232830`) are axe catching `transition-colors`
    mid-flight: the theme was switched by script and axe ran ~100ms later, inside the
    inputs' 150ms colour transition, which a hidden browser pane also stalls. The same
    12 hits appeared on conjugation's inputs. Waiting for the transitions to finish
    gives zero on inline-gap and conjugation, both themes. With the pane hidden,
    `await animation.finished` never resolves: call `finish()` on
    `document.getAnimations()` instead, then run axe.

- **D14 — found while closing §D13. DONE 2026-10-12.**
  - **Watch the transcript slide DONE 2026-10-09:** seen running in a headed Chromium
    with window focus (Playwright; the browser pane is hidden). Sampled every frame
    on the example LO's grammar tab B: open 44 → 140px and close 140 → 44px, each
    300ms ease-out, in both themes; the text stays painted through the close and is
    hidden only once it ends (`content-visibility … allow-discrete`). With reduced
    motion on, open and close are instant in both themes. No change needed.
  - **memory-match speaker over the word DONE 2026-10-08:** each card is a container;
    under 10rem the 48px speaker scales to 0.75 (36px, above the 24px minimum target)
    from its bottom-right corner. Clear of the word at every measured size: 36px on
    113 / 141 / 117px cards (320 / 375 / 600), 48px from 155px up. The speaker's own
    160ms transform transition animates the change; with the browser pane hidden it
    stalls, so `finish()` animations before measuring.
  - **memory-match card size DONE 2026-10-08** (maintainer): the deck was 32rem wide at
    every width and went 2 → 4 columns at a 48rem viewport, so cards shrank as the
    screen grew (≈ 250px mid-size, 119px at 1440). Now 2 columns below a 30rem exercise
    width, 4 from there (container query), capped at 65rem: 113 / 141 / 117 / 155 / 219
    / 251 / 251px at 320 / 375 / 600 / 768 / 1024 / 1440 / 1920. Lazy
    `memory-match.css`; main bundles unchanged. axe clean both themes (`2cac630`).
  - **Hero placeholder plate under the title DONE 2026-10-09** (`abc5a3e`; maintainer:
    bottom-right on a narrow banner). Top-right, the plate ran under the example
    title's first line at 320–375, and at 480 and 768 too (the earlier note, "clear
    from tablet up", was wrong): the title ends at 446px and the plate started left of
    that until the banner was about 860px wide. Below 1024px it now hangs from the
    bottom-right corner; from 1024 top-right as before. Drawn once in `<defs>`, placed
    twice with `<use>`. Verified at 320 / 375 / 768 / 1023 / 1024 / 1440 / 1920, both
    themes: clear of the title, image loads, no sideways scroll, axe clean.
    Placeholder only; real artwork has no plate.
  - **Typed-answer feedback in a visible browser DONE 2026-10-09** (§D15; maintainer's
    calls: bold + underline, hang under). Seen in a headed Chromium, both themes:
    - **The `<mark>`** (`6f165e8`) was invisible: `bg-callout-info` is a 10% wash in
      dark, and behind one narrow letter (`l` in `llamo`) a 3px sliver even in light.
      Now `.answer-diff` (lazy `answer-feedback.css`): bold, a 0.15em `--primary`
      underline, an opaque `--primary` 16% tint over the card, 0.1em inline padding.
    - **The line under an inline-gap blank** (`9ff073e`) widened the blank's box
      (62px input → 149–212px), so the sentence jumped right; middle-aligned, a taller
      box (answer + key) also rode up past its neighbour and two lines overlapped.
      Now it hangs without widening the blank (`.gap-hang`, `contain: inline-size`,
      capped at 14rem) and the blank sits on the baseline; `placeHangs`
      (`hang-under.ts`, pure, tested) keeps it inside the row and wraps it short of
      the next wrong blank's line. No max width beyond the 14rem cap was needed.
    - Measured at 320 / 375 / 768 / 1024 / 1440 / 1920, both themes, two wrong blanks
      on one line: the blank stays at its input's width, the next word does not move,
      every line inside its row, none overlapping, no sideways scroll, axe clean of
      it. Between two close blanks the first line wraps narrow (111px at 1024).
  - **Check button hover contrast DONE 2026-10-09** (`b29db0c`): the solid success
    button's hover, `hover:bg-success/90`, faded the green toward the card: white on
    `#358962`, 4.28:1 (axe, light theme, the pointer resting on Check). The hover now
    pulls `--success` toward `--foreground`, away from its label in both themes:
    6.02:1 light (white on `#23704b`), 6.62:1 dark (dark blue on `#78cda9`); at rest
    5.11 / 6.05:1. The mix is `--check-hover` in a lazy `exercise-buttons.css`, behind
    a short `hover:bg-(--check-hover)`; as an arbitrary utility it cost main 0.04 kB.
    Measured with the pointer resting on Check at 320 / 375 / 1440, both themes: axe
    clean.
  - **A hover term in the debug pages DONE 2026-10-09** (`737ab59`): the showcase's
    rich-text reference gains a paragraph with a plain link (to `debug-sandbox.html`)
    and a hover term, and a card declared beside it, parsed as the loader parses
    `hover.json`; `RichTextShowcase` wraps the section in a `HoverProvider` and shows
    the card's `hover.json` source. The sandbox's Typography section renders the same
    paragraph under **Links**. The fixture is renamed `rich-text.fixture.ts`, like every
    other fixture: guard c skips `*.fixture.*` (authored paths, resolved at render),
    and the link's `href` is one. Verified on both pages at 320 / 375 / 768 / 1440,
    both themes: the href resolves to `/debug-sandbox.html` in a new tab; hover opens,
    leaving closes, focus opens, Escape closes; the card stays 16px inside the
    viewport; axe clean of it. Main bundles unchanged (debug-only code).
  - **Sandbox at 320 scrolls sideways DONE 2026-10-12** (`0c2f2b6`; found 2026-10-09
    while verifying the above): the Alerts section's
    `<code>src/components/shell/Callout.tsx</code>` ran 10px past the viewport (scroll
    width 339 on 320) and was the page's only unclipped overflow. It takes `break-all`,
    as the sandbox's other path `<code>`s do; no CSS cost. Scroll width now equals the
    viewport at 320 / 375 / 1440. Debug page only.
  - **Sandbox Docs hub at 375 DONE 2026-10-09** (`135fc25`): two rendered tables
    (Preset, Font) scrolled sideways with no keyboard stop — axe
    `scrollable-region-focusable`. Each table now sits in a focusable, named region
    (`<file> table N`, `docs-markdown.ts`) that does the scrolling, as code blocks do;
    the `<table>` keeps its role, and its look (content width) is unchanged. Verified
    at 320 / 375 / 768 / 1024 / 1440 / 1920, both themes: axe clean on the whole
    sandbox; an overflowing table takes focus and scrolls with the arrow keys.

- **D15 — feedback under a wrong typed answer. DONE 2026-10-08** (maintainer's three
  calls: hint first, capitals ignored by default, accent-only misses still wrong). The
  old line was a character diff weaving the attempt and the answer into one string
  (`gtererger` → `los gatos` rendered "losgaterergeros"): it named no error, was noise
  on a far miss, and gave the answer away on the first try.
  - **First wrong Check:** a hint naming the kind of error, no answer — accent ("Almost.
    Check the accents."), ending ("Close. Look at the ending."), missing letters, close
    ("Check the spelling"), far ("Not quite. Try again."). Far = similarity
    2·LCS/(|a|+|b|) below 0.6.
  - **Second wrong Check on that answer:** "Answer:" and the answer as authored, in the
    course language; on a close miss the differing letters sit in a `<mark>` (Cambridge
    Light Blue, `bg-callout-info`, maintainer 2026-10-08), said in
    words for a screen reader; a far miss shows the answer plain. A one-line key under
    the first marked answer in an exercise. Editing an answer clears its line; misses
    are counted per answer until Reset. Show answer still fills the inputs.
  - **Capitals** no longer count by default; `options.caseSensitive: true` makes them
    count. Accents always count. Dictation still ignores sentence punctuation.
  - Code: `src/exercises/lib/answer-feedback.ts` (pure: classify, similarity, marked
    segments, `gradeTypedAnswers`) and `AnswerFeedback.tsx`; the four engines
    (inline-gap, conjugation, typed-transform, dictation) grade through it. `TextDiff`
    is gone; `charDiff` stays as the alignment underneath. Messages are UI strings
    (`hintAccent` … `answerKey`), so an exercise can reword them in `labels`.
  - Verified on the built showcase: each engine hint → answer, line cleared on edit;
    axe zero in both themes with seven lines showing; no overflow at 320. Budget: CSS
    17.66 → 17.61 kB (the diff's utilities left), JS 110.47 → 110.48 kB.

- **D16 — plain links in rich text. DONE 2026-10-09** (`d347a79`, `98e5f69`). The
  maintainer wanted the example LO's introduction to point at the debug sandbox and
  the exercise showcase; rich text only allowed `<a>` as a popup link.
  - `<a href>` without `data-modal-target` is now a `link` node. The href must be an
    http(s) URL or a path relative to the site (resolved through `resolveAsset`, so it
    carries `BASE_URL`: `/course/debug-sandbox.html` under a sub-path). `javascript:`,
    `data:`, root-absolute and `..` paths fail at load. A popup link is unchanged.
  - Always a new tab (`rel="noopener noreferrer"`), a lucide `ExternalLink` icon
    (aria-hidden) and an sr-only "(opens in a new tab)" (UI string `opensInNewTab`).
    Shares `.modal-link`'s rules in `rich-text.css`, plus one icon rule.
  - The example intro's new sentence links both debug pages. They exist only under
    `DEBUG=1`, so in a plain build the links 404; accepted (maintainer): the example LO
    is copied, never deployed.
  - Verified on the built site: both links 200 and open in a new tab, 13px icon, axe
    zero in both themes. Budget in `docs/TOOLING.md`.

- **D17 — hover cards. DONE 2026-10-09** (`dd14a03`; maintainer's calls: hover, focus and tap;
  content in `hovers/<id>/hover.json`; amber). A term with more to say, authored as
  `<span class="hover-term" data-hover-target="id">…</span>` in any rich text.
  - **One class, reused:** `.hover-term` (rich-text.css): bold, `--hover-term`
    (`--amber-deep` light, 6.0:1; `--amber-soft` dark, 7.2:1), dotted underline (a
    link's is solid), `cursor: help`.
  - **Content:** `hovers/<id>/hover.json`, declared in lo.json's `hovers[]` like
    `modals[]` (render-mirror guard b covers the folders). Optional `title`, `path`
    (shown in words and drawn as a `└──` folder tree, the file highlighted) and
    `content` lines of INLINE rich text only: the card sits inside a paragraph. A
    card cannot hold another hover term; popup links in it must resolve.
  - **Behaviour** (`hover-card.ts`, pure, tested): mouse hover opens and focus opens;
    it stays open while either holds, so the pointer crossing a focused term does not
    close it (leaving closes after 150ms so the pointer can cross into the card). A
    pointer press (tap, click) toggles and pins; Enter and Space toggle what the
    reader sees, so they close a card focus opened. Escape closes from anywhere and it
    stays closed until a trigger starts again (WCAG 1.4.13). A disclosure button: `aria-expanded`, `aria-controls` only while
    open; the tree is `aria-hidden`, the path is in words.
  - **Hand-built, not Base UI Popover:** that would bring floating-ui into main
    (≈12–15 kB, over the JS headroom). The card is placed under the term and moved
    left by its offset (not a transform, which still widened a phone's page) when it
    would cross the layout viewport's edge less 16px.
  - Found on the way: `intro` blocks were never scanned by the repo-wide rich-text
    guard (`lo-rich-text.test.ts`), so their links went unchecked; now they are.
  - Verified on the built site: press opens and closes, hover opens and leaving
    closes; the card at 16–359px on a 375px screen, no sideways scroll; axe zero in
    both themes with the card open. Budget: CSS 17.90 / 18 kB, the main sheet is
    nearly full (`docs/TOOLING.md`).
  - **By keyboard, DONE 2026-10-09** (`a099070`). First run with real window focus: a
    headed Chromium driven by Playwright (the browser pane is hidden, so focus never
    fires there). Tab onto the term opens it, Tab away closes it, Escape closes it,
    axe zero in both themes with it open. Two defects fixed: Enter on a card focus
    had opened pinned it silently (no visible change, `aria-expanded` already true);
    and with focus on the term, the pointer crossing it and leaving closed the card.
    The reducer now tracks hover and focus apart; a click's `detail === 0` tells a
    keyboard press from a pointer one. **Touch:** emulated iPhone tap opens and pins,
    a second tap closes, a tap elsewhere closes (the button loses focus); card at
    16–374px on a 390px screen, no sideways scroll. Budget: JS 112.30 → 112.40 kB.

- **D18 — progress meter. DONE 2026-10-09** (`93f0545`; maintainer's calls: port
  french-lo-1's ProgressDots, a per-course icon with a dot by default). The `n / M`
  line after Check became `ProgressMeter` (`src/exercises/lib/`) in the nine engines
  that had it: select, radio-quiz, inline-choice, inline-gap, conjugation, text-entry
  (typed-transform, dictation), line-match, reading, drag-fill-gaps.
  - **A meter, not a map:** one slot per answer, the first `correct` filled, so it
    fills as the count rises; no wrong state (each row keeps its own tick or cross).
    Shown from the start, so the goal shows before the first Check. When every answer
    is right the slots hop once, staggered, under `prefers-reduced-motion:
no-preference` only.
  - **Slots:** a dot — empty a ring in `--muted-foreground` (french's empty tortoise
    was a 35% ghost), filled solid `--success` — or the course's icon when
    `course.config` sets the new optional `progressIcon`, drawn as a CSS mask in the
    same two colours (a mask cannot draw french's true outline).
  - **Words:** the slots are `aria-hidden`; the `progressCorrect` UI string ("{correct}
    correct out of {total}", both placeholders required by the schema) is a
    `role="status"` line. It replaces the old "Correct!" swap.
  - Verified on the built showcase: 17 meters at 320 / 375 / 768 / 1024 / 1440 / 1920,
    both themes, none overflowing, no sideways scroll, axe clean on the meters; the
    hop runs on an all-correct inline-gap.
  - **Was open for the maintainer, all DONE 2026-10-09:**
    - **Show answer and the meter DONE 2026-10-09** (`511c3cf`; maintainer: count only
      the student's own correct answers). Revealing had filled the meter and played
      the hop ("5 correct out of 5" the student did not earn). The blank engines
      commit a reveal through `commitReveal` (`scoring.ts`), which keeps the keys it
      filled in `ScoringState.revealed`; the meter shows `countOwnCorrect`. A revealed
      key never counts until Reset, even if edited and checked again. The engines
      that lock once revealed (word-order, phrase-reorder, drag-fill-gaps,
      memory-match, word-spot) freeze the student's count at the reveal
      (`ownAtReveal`). Verified on the built showcase, all 22 meters: after Show
      answer each reads the student's own count with no `data-complete` (no hop);
      conjugation with one right reads "1 correct out of 6" with all six rows filled.
      Main bundles: JS 112.27 → 112.26 kB, CSS unchanged.
    - **memory-match, word-order, word-spot, phrase-reorder DONE 2026-10-09**: the
      meter too, as in french-lo-1 (pairs found; words / phrases in place; words
      spotted). memory-match's unlabelled tries count and word-spot's misses count
      went with their status lines, as in french. 22 meters on the showcase at all six
      widths, both themes, axe clean. **Live counts DONE 2026-10-09** (`acdcb3a`;
      maintainer: count only on Check): word-order and phrase-reorder counted pieces
      in place as they moved, so a shuffle could open at "1 correct out of 7". The
      meter now shows the count at the last Check (`checkedCount`); moves after it
      leave it alone, and Show answer keeps it. Verified on the built showcase over
      four loads: opens at 0, a swap leaves it, Check sets it, the reveal keeps it.
    - **Many answers:** slots wrap onto more lines (no segmented bar beyond ~12, as
      first suggested); fine at the showcase's 2–5.
    - **Flashcards** keeps its own positional per-card dots, on purpose.

- **D19 — flashcards polish. DONE 2026-10-12** (maintainer's calls throughout).
  - **Flip cue** (`239d335` … `43f1562`): a 7rem `--flip-cue` (Warm Blue) triangle in
    the front's bottom-right corner, the lucide `SplinePointer` (1.75rem) centred over
    "Tap to flip" in `--flip-cue-foreground` (Dark Blue, 6.4:1). The triangle is the
    hint's own background, a diagonal gradient. Picked from four mock-ups (corner
    with words beside it, in D's colour; then bigger, words inside).
  - **Rating buttons** (`RateButtons.tsx`): Again carries `Frown`, Got it `Smile`, the
    faces their progress circles show.
  - **Progress circles** (`ba685e9`, `9907be8`): a rated card shows its face alone (a
    ring around lucide's already-circular face drew two circles); slots are the
    progress meter's 1.5rem icon size with its 2px muted ring; each face is centred
    on its slot, spanning the ring's diameter. When every card is Got it the row hops
    as the meter does (`flashcards-hop`, no-preference motion only).
  - **No Show answer** (`0064c70`): the card is the flip control (a button). Again /
    Got it are laid out from the start, `visibility: hidden` until the flip.
  - **Reset and saved progress** (`ba685e9`, `022611c`): Restart became the shared
    Reset (`EXERCISE_BUTTONS.reset`); it starts the round again and KEEPS the saved
    schedule (`srs`). A separate ghost **Clear saved progress** button (`ClearProgress.tsx`),
    only on `srs` decks, asks in place ("This forgets which cards you found hard."
    Clear / Cancel) before wiping it; focus moves to Cancel and back.
  - **Instructions** (`5e930f4`): say to tap or click the card and name Reset; an
    `srs` deck adds `SAVED_PROGRESS_INSTRUCTIONS` (`instructions.ts`, via
    `savesProgress(config)` in `ExerciseHost`). An author override still wins.
  - Budget: CSS 17.89 → 17.91 kB (the `--flip-cue` pair); everything else is in the
    lazy `flashcards.css`.
  - **Seen in a browser 2026-10-12** (headed Chromium, showcase's srs deck, storage
    cleared): Again / Got it are `visibility: hidden` before the flip and visible
    after; the rating row, footnote and footer keep their positions through the flip.
    Clear saved progress asks in place (keyboard and mouse), focus goes to Cancel,
    then back to the button on Cancel or Clear; Cancel keeps the saved key, Clear
    removes it. The instructions carry the saved-progress sentence. No sideways
    scroll at 320 / 375 / 768 / 1024 / 1440 / 1920 in either theme; axe clean in both
    themes, with the confirm closed and open; no console errors. No change needed.

- **D20 — the flip cue on memory cards, and memory-match's footer. DONE 2026-10-12**
  (`7d9f72e`, `e53e954`, `77399b8`, `f0019e7`, `d4e9449`, `f8b471b`; maintainer's
  calls throughout).
  - **Shared corner:** `FlipCue` (`src/exercises/lib/`, lazy `flip-cue.css`) is the
    flashcards' "Tap to flip" triangle, used by both engines. `--flip-cue` is now
    Cambridge Light Blue (Warm Blue was too harsh), its icon Dark Blue (11.1:1). On a
    memory card's face-down side it is a quarter of the card wide, never under 2.5rem,
    with the icon alone at half the triangle (40 / 20px on a 113px phone card, about
    63 / 31px on a 251px one); the words do not fit that small, so they are hidden.
  - **Instructions:** both flip engines bold **Tap to flip**, with the plain pointer in
    `--primary` (a tinted box read as a stray green square), and add "(or click …)".
    Memory-match now also names **Show answers**: "Matched pairs stay face up. After two
    misses you can select Show answers to see every pair; select Reset …".
  - **Memory footer:** the game renders the shared `ExerciseFooter` (Check is now
    optional there): Show answer (Eye, primary tint) then Reset (RotateCcw,
    destructive), right-aligned, as in every engine. Show answer appears after two
    misses (french-lo-1's rule, `canShowMemoryAnswers`), not after the first turned
    pair; it still animates the cards into their pairs. Note: the button says "Show
    answer" (ui-strings) while every engine's instructions say "Show answers".
    **Resolved in §D21** (`3462076`): the default label now reads "Show answers".
  - Seen in a headed Chromium: phone and desktop, both themes; two misses then Show
    answer, all 4 pairs matched; axe clean (after the theme transition settles), no
    console errors. Budget: CSS unchanged; JS 112.26 → 112.50 kB.

- **D21 — Show answers, as in french-lo-1. DONE 2026-10-12** (`3462076` and the
  commit after it; maintainer's calls).
  - **Label:** the default reads **Show answers** (french-lo-1's footer default, and
    what every engine's instructions already said); a `labels.showAnswer` override
    still wins.
  - **When it appears (audited against french-lo-1), now one rule:** Show answers
    waits for `options.showAnswersAfter` failed tries (a whole number from 1; the
    schema refuses anything else), then shows while anything is wrong;
    `allowShowAnswers: false` still removes it. A failed try is a Check with anything
    wrong (`commitCheckPress` counts `failedChecks`; re-grading on an edit does not),
    a missed pair (memory-match) or a wrong click (word-spot). Omitted, each engine
    keeps French's number: **1** for select, inline-choice, radio-quiz, inline-gap,
    line-match, dictation, typed-transform, conjugation, reading and word-spot
    (word-spot used to offer it after any click); **2** for word-order,
    phrase-reorder, drag-fill-gaps and memory-match. Flashcards have none (the flip is
    the reveal). One function, `canRevealAnswers` (`reveal.ts`), for every engine.
  - Seen in a headed Chromium: inline-gap offers Show answers after the 1st wrong
    Check, word-order after the 2nd (not the 1st), word-spot after the 1st wrong
    click; each goes once used; no console errors. An author's `showAnswersAfter`
    was not set on a showcase fixture, so the override is covered by tests only.

---

## E. Before sharing with other developers

- **E1 — branch protection (buildlist 34).** **Deferred by decision 2026-09-03**: `main`
  takes direct pushes while this is a single-maintainer build. Trigger = a second person
  gets push access. Setup and the solo-lockout to avoid: `docs/BRANCH_PROTECTION.md`.
  Do **not** enable `Require approvals: 1` + `Do not allow bypassing` with one
  collaborator — GitHub forbids self-approval and the merge button locks permanently.
  **DONE 2026-10-21, brought forward** by the second external review (E25): with `main`
  open, a direct push landed before CI looked at it. Solo version: PR required with **0
  approvals**, the five checks green and up to date, admins included, linear history, no
  force-push or deletion. A direct push was refused (`GH006`) the same day. The workflow
  is in `CONTRIBUTING.md` ("How a change reaches `main`"). Raise approvals to 1 and turn
  on code-owner review only after a second collaborator and a `CODEOWNERS` naming them.
- **E2 — team workflow and the `lc-elearn` organisation.** Decided 2026-10-12: one public
  repo per course inside the organisation, colleagues write to their own course only,
  code needs the maintainer's approval and content does not, the maintainer deploys (since 2026-10-16 a colleague builds and
  uploads, by `DEPLOY.md`: E5). The
  move was deferred by decision until 2026-11-04, when ORGANIZATION steps 1–5 were done
  (PR 66, `c0855fe`). Plan: `docs/ORGANIZATION.md`. Context, the ordered
  next steps (all done but the move: E8, E4, E7, E5) :
  `2026-10-12-team-workflow-handover.md`; its open questions were decided 2026-11-02
  (ORGANIZATION, "Decisions already made"). **Decided 2026-11-02 (after E44):** P1 with
  path 1 and an empty bypass list; `lc-elearn`; merge commits
  only; the maintainer owns the organisation personally (no institutional owner),
  with two Owner accounts, `pedbad` and `pedbad-uol` as a recovery-only backup; members in one team per course; template updates when there is something to
  share, prepared on an update branch in the course repo and opened by its author
  (E50), the maintainer's own review of a branch they prepared being enough; a pinned "Deployments" issue per
  course; course settings in `course.json` (E45). All in ORGANIZATION.md, "Decisions
  already made". **Record here** each rules-pilot
  case (R1–R16) with its evidence; each stays pending rollout until seen.
  **Pilot evidence, Spanish** (`lc-spanish-essentials`; A is its author, `erb36`; M is
  `pedbad`), read from GitHub on 2026-11-18; no merge-box screenshots were taken. **R1
  seen** (PR 2, `test: pilot R1`, opened 11 Nov): `lo-config/lo-01-test/` and one
  placeholder audio file, 16 files; no review requested and none given; the five checks
  green on its head, `d930345`; A merged it with a merge commit, `a67b692`, 16 Nov 14:42
  UTC. **R14 seen** on the same pull request: the branch was opened before R13's merge;
  A ran `git merge main` (`d930345`, parents `909fad0` and `9e3cd61`, 14:26 UTC), which
  merged cleanly, and the five checks reran green. **R2 seen** (PR 5, `test: pilot R2`):
  `public/images/lo-01-test/hero.svg` and the `lo.json` line naming it, on a course with
  `7bfb378` in `main`; no review requested; the five checks green on `057dc41`; A merged
  it, `698ea69`, 15:24 UTC. **R13 seen** (PR 3, the first update): no lesson file
  changed (the course had none); the repo allows merge commits only (squash and rebase
  off); merged with a merge commit, `9e3cd61` (parents `c2e6cbe` and `5054059`), by M on
  13 Nov 14:35 UTC (R13 allows M or A);
  `git merge-base --is-ancestor 41f1e56 origin/main` exits 0, as does the same for `43094ee`, the head's template commit.
  **Seen in passing, not R11:** M's approval on `af192c0` (12 Nov) was dismissed once
  the branch moved to `5054059`, and M approved again on 13 Nov; R11 needs A to push
  after the approval. **R5, first half seen** (PR 13, `test: pilot R5`, opened 19 Nov
  14:57 UTC): one comment line in `src/main.tsx`; `CODEOWNERS` requested M's review and
  the merge was blocked until it came; the five checks green on `264eb24`; M approved
  pinned to `264eb24` on 20 Nov 09:21 UTC, and the merge state turned clean. R5 passes
  once A merges it and the `package.json` half behaves the same. **Still pending:** R15 (no live Spanish course is deployed yet;
  the Pages preview publishes on every merge by design and is not the live site), R3–R12
  and R16.
  **Extra evidence beside R10, French** (`lc-french-academic-reading`; not a pilot case,
  and R10 itself is still pending): on 2026-11-06 at 09:40 UTC M, as organisation Owner,
  pressed **Sync fork → Update branch**. Refused (rule suite 4947813258): ruleset A's
  `pull_request` and `required_status_checks` (5 of 5 expected) failed, as did B's
  `pull_request`; `non_fast_forward` and `deletion` passed. `main` stayed at `c2e6cbe`.
  This is why step 9 says never Sync fork.

**Found in the pre-handover check (2026-10-13).** E3, E4, E5 and E6 are done.

- **E3 — TDD guard off by default. DONE 2026-10-14** (maintainer's decision). The
  committed `.claude/settings.json` ran `bunx tdd-guard` before every Claude
  `Write`/`Edit` and failed closed without credit, so it would have blocked every
  colleague and course repo. The hook is gone from the committed file; opting in is a
  snippet in the gitignored `.claude/settings.local.json` (`docs/TOOLING.md`, "TDD
  guard"), now ignored in the repo's own `.gitignore`, not only the maintainer's global
  one. `AGENTS.md` states the test-first rule instead, and the coverage rule in CI is
  the free enforcement. Why the credit fails: each check is a headless Claude call;
  `claude -p` alone returns `Credit balance is too low` on the maintainer's ADTIS
  Claude Team login while interactive Claude Code works — a billing question for the
  ADTIS admin, not for the repo. **Disclosed:** on 2026-10-13 the F3 edits
  (`22b637d`) were written through the shell while the guard was on at home, so it
  never checked them; test-first was followed by hand (tests written and seen failing
  first).
- **E4 — the colleague guide. DONE 2026-10-15:** [`COURSE_GUIDE.md`](../../COURSE_GUIDE.md),
  linked from the README's docs table, CONTRIBUTING's sibling docs and
  `ORGANIZATION.md` step 8. It opens with the media rule in bold, then setup, the three
  folders a colleague may edit, the daily loop and how a template update arrives;
  CONTRIBUTING is linked, not copied. Repo URLs are placeholders
  (`<organisation>/<course-repo>`) until the organisation move (E2) names them;
  the organisation half became `lc-elearn` on 2026-11-04. Was:
  a short page for the course-repo colleague (handover §3 item 2).
- **E5 — deploy route, and Feijoa. DONE 2026-10-16.** Decided by the maintainer: a
  colleague builds each course on their own machine from `main`, with their own licensed
  Feijoa files and `BASE_URL` set to the course's folder, and uploads what is inside
  `dist/`. Addresses change between servers, so no target is fixed in the repo; one build
  fits one address. `DEPLOY.md` is the step-by-step, with the checks before going live
  (fonts in, path in, no debug pages, a browser checklist, the optional full test run).
  Checked while writing it: a `/courses/spanish-1/` build with all three files puts
  Feijoa and the path in every page, `vite preview` under the same `BASE_URL` serves it,
  and with one file missing the build warns `Feijoa: … missing`. CI's zip route was not
  taken. Was: "Release → zip in CI" is the preferred route
  (handover §3 item 4), but Feijoa is not committed (licence), so a CI-built zip ships
  the fallback font. Decide: build on the maintainer's machine, or give CI the fonts
  from a private place. Deploy targets per course are still open too (handover §4).
  **Feijoa only when present — DONE 2026-10-15.** Found by E12a: the site always
  requested Feijoa (the `@font-face` in `app.css`), so wherever the files were missing
  browsers made failing font requests, and under `/course/` the URL also escaped the
  base (Vite rewrites a CSS `url()` only for a file that exists at build time). This
  turned `main`'s first `e2e` CI run red at `/course/`. Now the `feijoaFonts()` Vite
  plugin (`src/build/feijoa-fonts.ts`) adds the rules as an inline `<style>` only when
  all three files exist, URLs under the real base. The spec's allowance shrank to the
  Bold cut's Firefox "table discarded" notice, which only appears where the files
  exist; fixing that file is optional. The deploy route closed with `DEPLOY.md` (above).
- **E6 — content folders ownerless in `CODEOWNERS`. DONE 2026-10-14.**
  `/lo-config/`, `/public/images/` and `/public/audio/` sit after the `* @pedbad` line
  with no owner (`ORGANIZATION.md` step 5), so a content-only PR needs no approval once
  branch protection requires code-owner review (E1); CI still validates it. CONTRIBUTING's
  green path now says which content skips review. Course repos inherit the file.
  **Narrowed by E41 (2026-11-02):** by path and purpose, never whole folders.
- **E7 — Claude skills that ship with the repo. DONE 2026-10-16** (spec
  `docs/specs/2026-10-16-claude-skills-design.md`, plan in `docs/process/`). Seven
  skills (the five below plus `change-theme` and `build-for-upload`), `lc-reviewer`,
  and a **Template request** issue form. Decided with the maintainer: the three code
  skills open with "Where am I" (the `origin` name: `lc-base-template` or a course
  repo) and then "Test first"; in a course repo they switch to request mode, check the
  existing types, interview the colleague and, on their OK, file the issue on the
  template (address from `upstream` or the fork's parent, never fixed). One look for all
  courses. COURSE_GUIDE tells colleagues how to ask. `src/docs/claude-skills.test.ts`
  keeps the frontmatter and the two opening steps (seen failing first, 11 of 15);
  `md-links` checks their links. **Proved by hand in a scratch clone** (the maintainer
  chose this over helper agents): at the first red `bun run test`, the engine skill
  (a true/false engine) and the block skill (a `note` block) had only a new test file,
  the theme skill (a fourth preset) only a changed `token-presets.test.ts`; with
  `origin` renamed to `french-1`, the engine skill drafted the issue outside the repo
  and `git status` stayed empty (not filed). Merged as PR #15 (`e8785a2`), after one
  review: the "Where am I" rule now also needs no `upstream` remote and not a fork
  (`.claude/skills/README.md`), and request issues carry a made-up sample because
  template issues are public. The `template request` label was created 2026-10-16.
  `lc-reviewer` keeps `Bash` (for `git diff`); only its instructions and the usual
  permission prompts keep it read-only (the maintainer's choice). **Keep the template's
  repo name `lc-base-template` in the organisation move** (E2): Step 0 reads it.
  Was: (maintainer, 2026-10-14; the idea is handover §3 item 3). Task recipes in
  `.claude/skills/`, so every course repo inherits them and a template sync updates
  them: `add-lo`,
  `add-exercise-engine`, `add-block-type` (a new content component, like `tabs` or
  `sources`), `sync-from-template`, `before-pr`; plus a reviewer in
  `.claude/agents/lc-reviewer.md`. **Every skill that writes code opens with the
  test-first step**: write the test beside the code, run `bun run test`, see it fail,
  only then write the code. With the TDD guard off by default (E3), the skills and
  `AGENTS.md` are what keep Claude test-first, and CI's coverage rule checks the
  result. Skills **link** to `AGENTS.md`, `CONTRIBUTING.md` and the engine recipe
  (`src/exercises/reading/`) rather than copying them. Verify: each skill run from a
  fresh clone produces a failing test before any implementation file.
- **E8 — coverage rule in CI. DONE 2026-10-14** (`c0872bd`, tests `0f21c44`). Built as
  measured below with the proposed bars (logic 80%, views 20%, glue none):
  `bun run test:coverage`, CI's test step, the verify gate in AGENTS and here;
  `html.ts`'s browser branch and `course.config.ts`'s `progressIcon` rule gained tests
  (1689 tests); the three wiring files are excluded by name. Verified: green on the
  tree, and throwaway untested logic and view files fail it while an untested hook
  does not. Two Vitest traps found and written up in `docs/TOOLING.md`, "Coverage".
  The measurement, as taken: (handover §3 item 1). The
  free enforcement now the TDD guard is off. Measured on `31f3b91` in a scratch clone
  (`package.json`/`bun.lock` untouched): `@vitest/coverage-v8@4.1.10` (must match
  Vitest), `include: src/**/*.{ts,tsx}`, 1686 tests green. Overall 71.4% of lines, but by
  group:

  | Group                                                                                                           | Files | Lines | Per-file min |
  | --------------------------------------------------------------------------------------------------------------- | ----- | ----- | ------------ |
  | **logic** (grading, schemas, config, `src/lo`, `src/build`)                                                     | 102   | 96.4% | 11.8%        |
  | **views** (`.tsx`)                                                                                              | 63    | 54.8% | 20.8%        |
  | **browser glue** (`src/hooks/`, `src/audio/`, `use*.ts`, `reorderAnimation.ts`)                                 | 10    | 25.9% | 0%           |
  | excluded: tests, fixtures, `src/components/ui/` (vendored shadcn), `main.tsx`, sandbox / showcase / ui-showcase | 59    | —     | —            |

  **Proposed per-file bars (lines), confirm when building:** logic **80%** (the
  maintainer's global testing rule); views **20%** — all pass today, and a new component
  with no test at all scores 0% and fails, which is the point; browser glue **none yet**
  (counted and reported; testing it needs a DOM environment, a separate decision).
  Logic below 80% today: `src/exercises/lib/html.ts` (62.5%, 8 lines) and
  `src/config/course.config.ts` (75%, 4 lines) — one small test each; `lazyRegistry.ts`
  (11.8%), `src/build/lo-dev-pages.ts` (27.3%) and `src/build/sandbox-docs-plugin.ts`
  (50%) are wiring — exclude by name with the reason beside each. Views at 30% would
  already fail 5 files, at 50% 13.

  **To build (~1 h):** add the devDependency; the two tests; `coverage` block in
  `vite.config.ts` (provider v8, the include/exclude above, `thresholds` with
  `perFile: true` and glob entries per group, lines only to start); `--coverage` on the
  CI test step only, not the pre-push hook; TOOLING section and a CONTRIBUTING line
  ("new code needs a test beside it, or CI fails"). Verify: CI green on `main`, and a
  throwaway untested `.ts` file under `src/lib/` turns it red.

**From the external engineering evaluation (2026-10-14, at `98e3109`)** — a review the
maintainer brought in; it is not in the repo. Each finding below was re-checked against
the code the same day. Four hold; its claim that strict TypeScript is off does not
(TypeScript 6.0.3 turns `strict` on by default — probed: with no setting it rejects an
implicit `any` and `null` as a `number`). Its central point stands: 1689 passing tests
coexisted with a broken keyboard flow, because component tests render static markup and
never press a key. **Order: E9–E11 before the handover, E12 just before or after it
(E12a done 2026-10-14, E12b 2026-10-15, E12c 2026-10-16, E12d 2026-10-20), E13 before real learners.**

- **E9 — radio keyboard: arrows changed the answer, focus stayed put. DONE 2026-10-14**
  (`ec86eb7`). `src/exercises/lib/ChoicePillGroup.tsx` `handleKeyDown` called
  `onSelect(next)` but never moved focus, so the next arrow press started from the old
  pill again: focus A, Right, Right selected B twice. Affected radio-quiz, reading and
  inline-choice. Fixed with a ref per pill: focus follows the selection, with wrap,
  Home/End and the roving tab stop kept. Tested by `e2e/choice-keyboard.spec.ts` in
  Chromium, Firefox and WebKit (selection AND the focused element after repeated
  arrows, both directions, wrapping); seen failing, 18 of 18, before the fix.
- **E10 — rich text accepts invalid interactive nesting. DONE 2026-10-15** (`fb73545`,
  review fixes after it). Opening a link, popup link, hover term or audio icon while
  another is open now fails at load, naming both ("a hover term inside a popup link …
  put them side by side"); emphasis in either direction still parses, and a malformed
  `<span>` keeps its own clearer message. The rich-text spec says so. Was: the parser
  checked each tag alone, never what it sat inside:
  `<a>` inside `<a>` parses to nested links, and an audio span inside a hover term
  renders a button inside a button. Fix: reject interactive-inside-interactive (links,
  popup links, hover terms, audio) with an author-facing message, as the parser already
  does for banned tags. Pure logic, Node tests. Verify: both examples fail to parse with
  a clear message; valid combinations (`<strong>` in a link, a link in `<em>`) still
  pass. (The review's "a comment claims React guarantees valid nesting" was not found;
  `RichText.tsx` claims only inline-safe output, which stays true.)
- **E11 — write `"strict": true` explicitly. DONE 2026-10-15.** In `tsconfig.app.json`
  and `tsconfig.node.json`; `tsconfig.e2e.json` now `extends` the node config, so it
  inherits `strict` with no copy to drift (a probe implicit `any` in `e2e/` fails).
  Already the TypeScript 6 default, so `tsc -b` output is unchanged. Optional
  follow-up: `noUncheckedIndexedAccess`, measured first.
- **E12 — a browser interaction suite in CI**, in three parts. Turns the hand-run
  Playwright checks of 2026-10-13 into required CI checks; the biggest gain in
  confidence.
  - **E12a — browser suite foundation. DONE 2026-10-14** (`cbda661`; spec
    `docs/specs/2026-10-14-browser-tests-design.md`). Playwright against the BUILT site
    in Chromium, Firefox and WebKit: `index.html` and `example.html` load with no
    console or uncaught error and no failed request, and pass axe (WCAG 2.2 A + AA);
    plus E9's keyboard spec (`ec86eb7`). CI runs it at `/` and `/course/`. How to run it and
    what it deliberately skips: `docs/TOOLING.md`, "Browser tests".
  - **E12b — exercise flows and axe in open states. DONE 2026-10-15** (helpers
    `bbd0637`, flows `6737464`, axe `c6c3d3f`; spec
    `docs/specs/2026-10-15-exercise-flows-axe-design.md`). `select` and `radio-quiz` go
    through answer → Check → edit → Show answers → Reset, and Tab / Shift+Tab move
    between questions from nothing selected; each test was seen failing against a
    planted break. axe now runs with every `<details>` open, each popup open, a select
    dropdown open and the hover card open, in light and dark, and both pages as loaded
    in dark: no violations. Narrow viewports were left out by decision. **One
    exclusion, WebKit only:** Base UI's focus-guard sentinels (why, and when to remove
    it: `BASE_UI_FOCUS_GUARD` in `e2e/support.ts`). **Decided and done 2026-10-16:** an
    exercise's per-question tick or cross was `aria-hidden`, so a screen reader heard
    only the progress count. `ResultSlot` now adds the verdict in screen-reader-only
    words (the course's `correct` / `incorrect` labels) to every graded row; the icon
    stays decorative. Engines with their own marking (`AnswerFeedback`) already spoke.
  - **E12c — the debug pages in CI. DONE 2026-10-16** (`aa10305`). Specs in `e2e/debug/`, run only
    against a `DEBUG=1` build, and a `DEBUG=1` leg per base path in CI's `e2e` job: a
    showcase clip playing and failing, E18's palette preview, E21's flip cue and E22's
    done card. What each covers and how to run it: `docs/TOOLING.md`, "Browser tests".
    Each case was seen failing against a planted break (three turns made four, the
    failure callback dropped, the preset applied on the sandbox only, the done card
    unwrapped, the fade lengthened, Clear's restore removed). `preset-preview.spec.ts`
    now fails, instead of skipping, if a normal-suite run finds the debug pages in
    `dist/`. Passes in Chromium and WebKit at `/` and `/course/`; Firefox runs in CI
    (the MacBook cannot start it).
  - **E12d — the rest of the debug-page cases. DONE 2026-10-20** (`7295a12`), in
    `e2e/debug/`: `memory-match-reveal`, `sequence-scrub` and `palette-board`; each
    seen failing against a planted break; 47 passed and 1 fixme at `/` and
    `/course/`. As planned, from a second review (below):
    **memory-match** — click and resize during the 620 ms "Show answers" FLIP reorder,
    then assert every card is back in the grid with no stray inline transform;
    **sequence audio** — scrub quickly while playing, then assert the shown time and
    the playing position agree. From E19: the brand board shows real HEX values after
    load and passes axe.
  - Found while building E12a: LoCard's fade-in made axe flaky, so the spec waits for
    running, finite, visible animations before axe (WebKit had never-settling finished
    transitions in closed `<details>`). The font allowance and the `vite preview`
    fallback limit are in `docs/TOOLING.md`, "Browser tests".
- **E13 — before real learners: flashcard progress identity, and failure fallbacks.**
  (a) **DONE 2026-10-15.** A deck's progress is kept under the course's base path plus
  its LO and exercise folder names (`lo-03-food/02-flashcards`), handed down as a
  `progressId` through `ExerciseHost`; each card is kept by its target word, which the
  schema now requires to be unique per deck. The maintainer chose folder names over an
  authored id, so renaming a folder (inserting a lesson renumbers the rest) or moving
  the base path starts a deck afresh, and fixing a target word restarts that one card
  (CONTRIBUTING says so). Card ids can be built-in names (`constructor`), so the
  scheduler and the progress circles read own keys only. The "saves your progress"
  instruction line now needs a `progressId` too.
  Policy: storage moved to `v2` and ignores `v1` entries, with no migration, as nobody
  had saved progress. A deck with no `progressId` saves nothing; the showcase passes
  one per card. Was: `storageKey()` hashed the card content, so a typo fix lost the
  deck's progress, two identical decks shared it, and `|` in a field could collide two
  fingerprints.
  (b) **DONE 2026-10-16.** `ExerciseErrorBoundary` wraps each engine in `ExerciseHost`:
  a chunk that fails to load, or an engine that throws, becomes "This exercise could
  not load" with a **Reload the page** button, logged, and the other exercises keep
  working (`e2e/exercise-failure.spec.ts`). Reload, not an in-place retry, because
  `React.lazy` keeps a failed import. Audio now follows the play outcome: a refused
  `play()` clears the clip, calls `onError` once and warns; a refused `resume()` warns
  and tells subscribers "not playing", and the speaker icon shows paused
  (`clipStatus.ts`); a play interrupted by a pause is not a failure. Was: no error
  boundary, and `resume()` did `play().catch(() => {})` after announcing "playing".
  Proved in a browser for a failed chunk, including Reload bringing the exercise back;
  an engine that throws while rendering relies on the same React boundary, untested.
  **Follow-ups, done 2026-10-16:** if a crash drops focus to the page, focus moves to
  the notice (never stolen from elsewhere); a pause or resume from outside the page
  (media keys, a phone call) reaches the speaker, which shows paused or playing; a clip
  that cannot play says "Sound unavailable" and dims, still clickable to retry.
  Since E12c a browser test plays a clip to its end and checks "Sound unavailable"
  (`e2e/debug/showcase-audio.spec.ts`). The outside pause and resume stay untested in a
  browser; their pure rule, `clipStatus.ts`, is unit-tested.

**A second review (2026-10-14), checked the same day and mostly not actionable.** Of its
nine claims: uncaught `play()` promises — false, all six calls catch (the real issue is
the silent catch, E13b); listener leaks — mostly false (`once: true`, `useAudioClip`
cleans up); `any` in `render-mirror.ts`/`prerender.tsx` — false, only the word in
comments; jsdom mocks of `ResizeObserver`/`AudioContext` — false, the suite is Node with
no such mocks; line-match layout thrashing — its fix (rAF-batched measuring) is already
in place and there is no scroll listener; scroll spy without IntersectionObserver — a
documented choice (spec §4); `SequenceAudioController`'s `liveStateRef` — no such name.
Taken: flashcard keys need the LO + exercise id (E13a, as above), and the two
interaction cases now in E12. Do not follow its priority list as written.

**From a third review (2026-10-14)**, which judged the repo as a generic public starter
rather than the Language Centre's course factory; the maintainer took three small items
(about 30 min together) and set the rest aside.

- **E14 — README opener: who this is for, and the branding rule. DONE 2026-10-15**:
  a "Who this is for" paragraph under the badges names the branding files and where they
  are wired, says Feijoa is never committed, and links `LICENSE`. Was: the repo is public
  and flagged as a GitHub template, and it commits Language Centre branding
  (`public/logo.svg`, `public/images/footer/lc-logo-*.svg`, `elearning-logo-*.svg`).
  Open the README with one short paragraph: this is the Cambridge Language Centre's
  course template, public so its CC BY-NC content can be shared; outside users must
  replace the branding (and Feijoa is never committed). Link `LICENSE` rather than
  restating it. Keep the template flag: `ORGANIZATION.md` relies on it.
- **E15 — pin the Node version. DONE 2026-10-14** (`fe43305`). `bun run` hands Vite,
  Vitest, ESLint and Prettier to Node when Node is installed, and nothing pinned which
  Node: no `engines` field, no `.nvmrc`, and CI used whatever `ubuntu-latest` ships.
  Now `.nvmrc` is 22, `engines.node` is `>=22.12`, and both CI jobs run
  `actions/setup-node` from `.nvmrc`, so local and CI resolve the same runtime.
  **Verified 2026-10-15:** CI's "Set up Node" resolved `.nvmrc` as 22 and ran v22.23.3
  (CI run 38719802857).
- **E17 — the example lesson in course repos. DONE 2026-10-16.** Decided by the
  maintainer: authors copy `lo-00-example` for every lesson and never edit or delete it,
  because ~30 test files and every browser spec run on it and template updates change
  it. It hides itself, with no switch to remember: `buildLoIndex()` leaves it out once
  `lo-config/` holds another lesson, so a course's home page never shows it, and its
  page is still built (unlinked) for the browser tests. CONTRIBUTING, COURSE_GUIDE,
  README, AGENTS and DEPLOY say so.
- **E18 — a palette preview in the debug sandbox. DONE 2026-10-16** (`fe57694`). Asked for by the
  maintainer during E7. Scope agreed the same day, wider than first written: the
  sandbox's **Preview preset** drop-down lists every `tokens-variant-*.css` by itself
  (a designer's file such as `-d-french` included) and injects the chosen file's text
  in one `<style>`; the choice is kept in the viewer's localStorage and applied, with a
  "Previewing palette: … · Reset" label, on every page of the dev server and of a
  `DEBUG=1` build. Preview only: the real switch stays `DESIGNER.md` Job 2. A normal
  build carries none of it: the `presetPreview()` Vite plugin adds its script only
  under the debug flag (unit-tested both ways), and `e2e/preset-preview.spec.ts` scans
  `dist/` and loads the course pages with a stored choice. `token-presets.test.ts` now
  wants at least three presets, not exactly three, so a fourth file passes. Docs:
  `DESIGNER.md` "Preview a palette" (and how to add one), `DEPLOY.md` "Demo build for
  the team" (`DEBUG=1 BASE_URL=/demo/`, never the live address), the `change-theme`
  skill. Checked by hand in Chromium on a `DEBUG=1` build: sandbox, home, example
  lesson, both showcases, Reset, light and dark. Since E12c the CI browser case is
  `e2e/debug/palette-preview.spec.ts`.
  **Follow-ups, 2026-10-16 (maintainer):** a loud **Z · Test** preset
  (`tokens-variant-z-test.css`, cherry / crest / purple / indigo from `palette.css`, AA
  in both themes) so the preview is obvious on every page; `token-presets.test.ts` fails
  if `tokens.css` ever holds it, and `token-contrast.test.ts` now wants at least four
  token files, not exactly four, as E18 meant. **Bug found while trying it:** a page
  that did not know the chosen preset (a tab opened before the file was added) deleted
  the shared choice, so the drop-down seemed to do nothing in every tab. Now it shows
  the real colours and leaves the choice (`chosenPreset`, tested).
  **Layout, 2026-10-16 (maintainer):** the picker is a narrow column — label above the
  drop-down, then the samples (ring chip, "Button", and four icon-only buttons: default,
  secondary, outline, destructive) and the hint below. The debug header now has two
  rows: title, page tools and the theme switch (top right again) on the first, the nav
  on its own row below, on all three debug pages (`PresetPicker.test.tsx`,
  `DebugPageHeader.test.tsx`).
- **E19 — the sandbox's Colour section as a brand board. DONE 2026-10-16** (`2e2d828`).
  A proportion bar, a card per primitive (name, job, live HEX/RGB, contrast badge, token
  fold) and each semantic role shown in use, values read live from the page once
  mounted, names only in the catalog; the bar runs largest share first (`b1fd540`). After
  review the first read moved into the store's subscription, so no probe is added during
  render and a late preset is still caught. Checked by hand in
  Chromium, light and dark, with presets C and Z; automated since E12d
  (`palette-board.spec.ts`). Design:
  [`2026-10-16-palette-brand-board-design.md`](../specs/2026-10-16-palette-brand-board-design.md).
- **E20 — the sandbox's light/dark image pairs as a comparison slider. DONE 2026-10-16**
  (`9498ab1`). Each `-black`/`-white` and `-light`/`-dark` pair in the Images section is one
  wide tile: the dark-ground image underneath, the light-ground one clipped over it with
  `clip-path`, a handle that starts at 50%, "Light" and "Dark" chips, and a native range
  input (named "Compare light and dark: <name>") that pointer drag also sets. Pairs come
  from the file names; `image-pairs.test.ts` fails if a variant's other half is missing.
  Two new tokens, `--mark-ground-light` and `--mark-ground-dark`, the same in both themes
  (`af6f63d`), also fix the dark theme hiding every footer mark on a flipped ground. Found
  by hand: without `preventDefault` on pointerdown the browser moved focus back to
  `<body>`, so the arrow keys stopped working after a drag. Checked by hand in Chromium:
  drag, arrow keys, Tab focus ring, light and dark, 375px and 1440px. Design:
  [`2026-10-16-image-compare-slider-design.md`](../specs/2026-10-16-image-compare-slider-design.md);
  plan: [`2026-10-16-image-compare-slider-plan.md`](2026-10-16-image-compare-slider-plan.md).
- **E21 — the "Tap to flip" corner retires after three turns. DONE 2026-10-16**
  (`1eccb86`). A learner's suggestion (maintainer, 2026-10-16): once three cards are
  turned in a flashcards or memory-match exercise, its `FlipCue` corners leave with a
  random weighted exit — peel 35%, pop 35% (with sparkles), wave 15%, tuck 15% — 70 ms
  apart across a memory grid, and the instruction box fades out its pointer glyph,
  keeping the words **Tap to flip**. Flashcards count front-to-back turns and play the
  exit on the next front, since the third turn shows the back. Saved per exercise under
  its `progressId` (`flip-cue:v1:`); the turn count is not. `ExerciseHost` owns the phase
  (`useFlipCue`) and shares it through `FlipCueContext`; the store is read with
  `useSyncExternalStore`, so the prerender still shows the cue. Flashcards' **Clear saved
  progress** brings the corner back (maintainer, 2026-10-16); a hard refresh does not. Reduced motion: one plain
  fade, no delay, no sparkles (CSS only, tested in `flip-cue-css.test.ts`, which also
  holds the CSS durations to `FLIP_CUE_EXIT_MS`). Checked by hand in Chromium on the dev
  server's exercise showcase: both memory decks and the flashcards deck, a reload after
  retiring. The example lesson has no flip exercise, so the turns are played on the
  showcase (`e2e/debug/flip-cue.spec.ts`, since E12c). Checked again 2026-10-16 with Playwright against the dev server, in dark
  and light: the third flashcards turn plays a random exit (`peel` seen) and fades the
  pointer glyph (`flip-cue-fade`, 0.9 s), the corner detaches, a reload keeps it gone,
  and Clear saved progress (then its in-place **Clear**) brings it back; under reduced
  motion the exit is `flip-cue-fade` at 0.4 s with no delay; a memory grid's third turn
  retires all eight corners (peel, wave, tuck and pop all seen). Design:
  [`2026-10-16-flip-cue-retire-design.md`](../specs/2026-10-16-flip-cue-retire-design.md);
  plan: [`2026-10-16-flip-cue-retire-plan.md`](2026-10-16-flip-cue-retire-plan.md).
- **E22 — a finished flashcards deck keeps a card in place. DONE 2026-10-16.** On the
  last rating the deck used to vanish (an early return without the card), and the page
  jumped up by a card's height (maintainer, 2026-10-16). Now `DoneCard` takes the card's
  place in the same frame (`flashcards-css.test.ts` holds the size): a success icon,
  **Deck complete**, the count and "Select **Reset** to play again". It is not a control
  and has no flip corner. The rating row stays laid out and hidden, and the live region
  says "Deck complete — N cards learned." It eases in, or appears at once under reduced
  motion. Checked by hand in Chromium: the Reset button does not move. Checked again
  2026-10-16 with Playwright in dark: the Reset button's top moved 0 px on every turn and
  at completion, and the done card reads clearly on the dark card surface. The ease-in
  itself was not measured. In CI since E12c (`e2e/debug/flashcards-done.spec.ts`).
- **E23 — the sequence scrubber freezes after a drag in Firefox. DONE 2026-10-20**
  (`3e18c52`; found by E12d). Firefox sends one more `input` event after `pointerup`
  (order seen: `pointerup`, `lostpointercapture`, `input`, `change`), so `changeScrub`
  in `SequenceAudioController.tsx` set `scrubTime` again after `endScrub` cleared it:
  the readout and thumb stayed at the drop point while the audio played on. Now an
  `input` outside a drag is ignored. Same area, also fixed: (1) two drags a few
  milliseconds apart left the old time on the scrubber in Chromium — a seek still
  waiting on metadata kept its listener, so both seeks' starts ran on the newer clip
  (the wait-free spec failed 3 of 3 on the old code, passes 5 of 5 in Chromium and
  WebKit now; the spec's two-frame wait is gone); (2) `handleLoadedMetadata` credited
  the previous clip with a new clip's length after every cross-clip seek, skewing the
  timeline whenever clips differ in length — invisible in e2e because the three
  showcase clips are all 0.7 s. Pinned by `SequenceAudioController.test.tsx`, the
  suite's one happy-dom test (`docs/TOOLING.md`, "Config"). **Left open:** arrow keys
  on the focused scrubber did not seek before and now do nothing (the guard ignores
  `input` outside a drag); keyboard seeking is a separate change. **Done in E25.**
- **E24 — one build that works in any folder. DONE 2026-10-20** (`925f850`..`bc556bc`).
  Addresses keep changing, and every build used to fit one address. The investigation
  built once with `BASE_URL=./`, copied that build into `/a/` and `/deep/b/` and ran the
  browser suites against each: 98 of 104 passed in Chromium and WebKit, the six failures
  from three causes, now fixed test-first. (1) The header logo and the progress meter's
  icon passed their image through a CSS custom property, and a relative `url()` in one
  resolves against the stylesheet that reads it (`assets/`), not the page: both now set
  `mask-image` inline (`src/lib/mask-image.ts`). (2) Flashcards progress and the flip
  cue keyed their saves by the base path, which is `./` for every course in a relative
  build, so two courses on one server would have shared them: `storageScope()` takes the
  folder from the page's address. (3) The default itself, in `src/build/build-base.ts`,
  read by `vite.config.ts` and by `resolveAsset()`'s fallback (the Bun prerender). The
  browser tests serve a `./` build from `SERVE_PATH` (`vite preview --base`); CI's rows
  are now `./` served from `/any/folder/` and the `/course/` fixed build, each with and
  without `DEBUG=1`. **Not verified:** Feijoa under `./` (its files are not on the
  MacBook Pro; its rule sits in the page, so `./fonts/…` should resolve correctly), and a
  real server's redirect of `…/folder` to `…/folder/`, which a `./` build needs (DEPLOY.md
  step 8 checks it after upload).
- **E25 — the second external review: three audio bugs and stale check names. DONE
  2026-10-21** (branch `fix/audio-controller-state`). The review ran the 1,996 unit tests
  (all pass, 78.46 % line coverage) and reproduced three bugs in
  `SequenceAudioController.tsx`, each now pinned by a failing-first test. (1) Keyboard
  seeking did nothing: E23's guard dropped every `input` outside a drag. Now only
  Firefox's late `input` is dropped, recognised by carrying the exact drop value; any
  other `input` (a key, assistive tech) seeks at once. The step went from `0.01` to
  `any`, so an arrow moves 1 % of the timeline and PageUp 10 % (measured in Chromium and
  WebKit), not 10 ms. A new case in `e2e/debug/sequence-scrub.spec.ts` presses PageUp
  and an arrow; it failed on the old code. (2) A refused `play()` (autoplay blocked)
  left the button on "Pause audio": the rejection was swallowed. `startPlayback` now
  puts it back to play, except on an `AbortError` (a newer load or pause replaced the
  request). (3) A pause from outside (a media key, `AudioManager.stopAll`) left the
  label stale: the element's own `pause` and `play` events now set the state, skipping
  the `pause` a browser fires as a clip ends, which `handleEnded` answers. Also fixed:
  `docs/BRANCH_PROTECTION.md` and `docs/ORGANIZATION.md` named three checks, two of them
  gone since E24's matrix; CI reports five. **Not verified locally:** Firefox (it will
  not start on the MacBook Pro); CI's Firefox leg is its check, and it passed on PR 26.
  Branch protection followed with the five names (E1).
- **E26 — a Code style debug page. DONE 2026-10-21** (maintainer's request). The style
  guide (`docs/STYLE.md`, PR 25) gained real code examples taken from `src/` — named
  functions, props interfaces and `z.infer`, import order, a header comment, a recovered
  `console.warn`, a browser read in an effect, test names — and a fourth debug page,
  `code-style.html` (`src/code-style/`), renders it, linked after "UI showcase" in the
  nav every debug page shares. Rendered, not copied: `virtual:sandbox-docs` now also
  exports `CODE_STYLE_DOC_PAGE`, so the markdown stays the one source. Because the
  guide sits on its own page, `docs-markdown.ts` learned that links cross pages: the
  guide's links to a hub doc open `debug-sandbox.html#…`, and a hub doc's link to
  `docs/STYLE.md` (AGENTS.md has one) now opens the page instead of rendering as dead
  text. Its headings render one level down (`#` → `h2`) under the page's `h1`, styled by
  `.doc-page-prose`. Same fail-closed `DEBUG=1` entry as the other three; DEPLOY.md's
  upload check now names it. **Left as is:** the example lesson's intro still says
  "All three" debug pages, since AGENTS.md forbids editing `lo-00-example`.
- **E27 — consistent file names before the move. DONE 2026-10-21** (maintainer's
  request: be consistent before the organisation move, when no course repo yet has to
  absorb a rename). STYLE.md had said to leave "about twenty" camelCase modules; there
  were eleven. All renamed with `git mv` (history follows), tests beside them:
  `clip-status`, `lazy-registry`, `heading-id`, `jump-hold`, `prefers-reduced-motion`,
  `scroll-to-top`, `section-in-view`, `char-diff`, `exercise-scaffold`,
  `prepare-choice-items`, `reorder-animation`. Functions keep their names. Two misses a
  path-only rewrite would have left: `.github/CODEOWNERS` (its `lazyRegistry.ts` rule
  would have stopped matching) and the coverage glob `!(use*|reorderAnimation)` in
  `vite.config.ts`, caught by `test:coverage`. **Enforced:** `src/build/file-names.test.ts`
  fails any file or folder in `src/` (vendored `components/ui/` aside) that is not
  kebab-case, a `use…` hook or PascalCase, with optional lowercase dot qualifiers
  (`course.config.ts`). Not a ninth guard: like docs-tree, it runs in `bun run test`,
  and the locked list stays the eight spec guards.
- **E28 — the third external review, before the move. DONE 2026-10-21**, PR 31 (merged
  by rebase, so look the commits up by title in `git log`, not by the hashes below, which
  are the branch's), fixed in the review's priority order, each reproduced first and kept
  as a regression test.
  1. **Broken exercises passed the checks** (`714e1cb`). The loader checked only the
     loose envelope; content waited for the engine, at render. `src/exercises/exercise-schemas.ts`
     maps every type to its full schema (an exhaustive Record, so a new engine fails to
     compile without one), and the Node reader checks every exercise with it, so the
     build and the dev server's lesson page both stop naming the lesson, the file and
     the field (`content.items`). The browser reader skips it on purpose: built pages
     are already checked, and the schemas cost 2.3 kB of `main` (`docs/TOOLING.md`,
     "Bundle budget"). `e2e/pages.spec.ts` now finds every lesson from `lo-config/`.
     Acceptance run by hand: a lesson with `"content": {}` failed `bun run build` and
     answered 500 in dev; corrected, the build and the page checks passed (18 of 18).
  2. **A lesson named `index` was overwritten** (`2998963`). `src/build/page-names.ts`
     reserves `index` and every debug page, built or not; `loSlugsByFolder()` rejects
     them, and Vite's `buildStart` (before `dist/` is emptied or written), each dev page request and
     the prerender all go through it. The prerender now renders every page in memory
     and checks its files against what Vite wrote before writing any, so a bad lesson
     no longer leaves `example.html` behind. Checked by hand: `lo-01-index`,
     `lo-01-code-style` and a second `-example` each fail the build and the dev server.
  3. **The playlist ignored playback state in the gap** (`64797ab`). The advance timer
     lives in a ref: a pause keeps the target clip and drops the timer, resume plays it
     once, a new clip or unmount cancels it, and the timer re-checks before it starts
     anything. Every state change goes through `changePlayState`, and the last clip
     reports `stopped`. Six DOM tests on fake timers; four failed before the fix, and
     the duplicate-`ended` one was tightened until it did. **Known edge, not fixed:**
     another player starting during the gap (`AudioManager.stopAll`) pauses an element
     that is already paused, so no event reaches the controller and the next clip
     still starts after the gap. Fixing it needs an `AudioManager` change. **Fixed in
     E34** (2026-10-23): AudioManager now stops each player through the player's own
     pause.
  4. **Found by CI on the way (PR 31):** the runner has no sound device, so Firefox there
     never played a clip (`NS_ERROR_DOM_MEDIA_MEDIASINK_ERR`). `e2e/debug/sequence-scrub.spec.ts`
     had passed on `main` only because the stale gap timer from item 3 jumped the player
     to a later clip. CI now starts a PulseAudio null sink first (`docs/TOOLING.md`,
     "Browser tests"). A first guess, that Firefox fires `pause` on `load()`, was
     committed and reverted: the trace never showed it.
- **E29 — docs drift sweep. DONE 2026-10-21** (one docs PR, before the move). About 45
  statements across the living docs no longer matched the code: names from before E27,
  branch hashes the merge replaced, the old fast-forward rule, and "open" or "next"
  lines for work since done. Found by a path/script scan of every doc plus a read of
  each doc against the code, and fixed in one docs PR (PR 32). Dated records were left
  as written, by rule. The Firefox skip on the clip-plays test in
  `e2e/debug/showcase-audio.spec.ts` is gone: with the CI sound device (E28), Firefox
  plays the clip, and both `DEBUG=1` jobs ran all 60 tests with none skipped. **Still so:** block
  content is checked at render, not at load; only exercises are checked at load (E28).
- **E30 — a roadmap beyond the queue. DONE 2026-10-21** (maintainer's request).
  [`docs/ROADMAP.md`](../ROADMAP.md) holds the larger work, each item with why, where
  it stands, what it touches and its trigger: right-to-left languages first (Persian
  and Arabic have no `dir`, font or grading support yet), then other scripts, template
  releases, a Moodle package, per-lesson chunking and speech or AI exercises.
  `FUTURE_PROJECTS.md` stays where it is with a "historical" banner, because code
  comments and specs cite its items by number.
- **E31 — the CULP syllabi and a `culp-syllabus` skill. DONE 2026-10-22**
  (maintainer's request, branch `feat/culp-syllabi`). The Language Centre's CULP syllabi
  are in [`docs/culp-syllabi/`](../culp-syllabi/README.md): 124 documents in 20
  languages, generated from PDF outside the repo, read-only, and kept byte-identical by
  `.prettierignore` (its README is the one file written here). Course developers are
  not linguists, so a read-only skill tells them what a CULP level covers and whether a
  teacher's material sits at it. Design:
  [`docs/specs/2026-10-22-culp-syllabus-skill-design.md`](../specs/2026-10-22-culp-syllabus-skill-design.md).
  Proved by hand with two fresh agents (design §7): both answers held against the notes,
  and the run led to four small changes in the skill. Five Spanish notes carried
  `document_language: en`, which the README says is left out for English: fixed in E32.
- **E32 — the CULP notes without a generator, checked by a test. DONE 2026-10-22**
  (maintainer's decision, branch `feat/culp-syllabi-checks`). The PDF converter was a
  one-off: from now on the maintainer supplies new or corrected notes as Markdown files,
  and they go in by pull request ([`docs/culp-syllabi/README.md`](../culp-syllabi/README.md),
  "Adding or updating notes"). The generator wording is gone from the README, the skill,
  `.prettierignore`, `.gitattributes` and STRUCTURE.md, and the five Spanish lines are
  removed by hand. `src/docs/culp-syllabi.test.ts` checks every note (fields, file name,
  level against the README's table, dates, links both ways, hubs and index, no email or
  HTML, and the README's numbers), written failing first against a stub. Four faults
  planted in memory in the real notes were each named, with nothing else flagged.
  It cannot tell a staff member's name from other words; an email address, yes.
- **E33 — a drift check before the move, and course repos that do not lock the
  maintainer out. DONE 2026-10-23** (maintainer's request, branch
  `docs/e33-course-rulesets`). The 31 living docs, checked against the code (named
  paths and scripts, counts, the bundle budget, the CI check names), held three wrong
  statements. ROADMAP §1 said the answer normalisers NFC-normalise and nothing more
  (they also fold apostrophes and spaces, and dictation drops Latin punctuation but not
  Arabic), and counted five physical-side CSS rules (there are eleven, plus seven
  Tailwind classes). ORGANIZATION step 6 left out the E1 rules this file said it
  carried, and its one ruleset locked the maintainer out of their own template syncs:
  the sync skill is the maintainer's, a sync touches code, code-owner review was
  required, and GitHub never counts an author's approval. Step 6 is now two rulesets:
  A, E1's rules with no bypass; B, code-owner review that an Organization admin can
  bypass for pull requests only. Step 9 drops the Sync fork button, which ruleset A
  refuses. Written from GitHub's docs, not yet tried: step 6's three test PRs on the
  first course are the proof, the third a maintainer sync that must still wait for its
  checks. Left to the maintainer, as repo settings: deleting head branches on merge is
  off (turned on 2026-11-09 by the maintainer, after two merged branches were left
  behind), and squash merges are allowed although pull requests rebase-merge.
- **E34 — the fourth external review: answers no learner could give, and a playlist
  that would not stay paused. DONE 2026-10-23** (maintainer's request, branch
  `fix/e34-answers-and-audio` from `main` at `f0c6a71`; the review read `71f65e6`, and
  no app code changed between). Its three defects were each reproduced first.
  (1) **A blank no learner could answer built green.** `Yo [soy|eres|es]`, with no `*`,
  built (a copied lesson wrote `repro.html`) and graded every option wrong; two `*`
  silently kept the first; Show answers on an unmarked blank marked it correct with
  nothing selected. Inline-choice shares the syntax and the gap, and inline-gap took
  `[::hint]`, an empty answer. The checks are in `src/exercises/lib/parsing.ts`, read
  through the engine's own parser (one option splitter for both, the parser's own
  `BLANK_REGEX` for brackets): exactly one `*`, no empty or repeated option, brackets
  that pair up, an answer before `::` that is not a choice pasted in, and a blank
  somewhere in each exercise. Options are judged as written, never decoded: the views
  re-run the schemas in the browser, where every entity decodes, and in Node only
  `&apos;` does, so a decoded verdict could pass the build and fail the page. The three
  schemas run them at load (`src/exercises/lib/blank-checks.ts`), so the build and the
  dev page refuse the lesson, naming file, blank and sentence. Seen failing first: 20
  parser tests, 11 schema and reader tests. By hand, the same copied lesson now stops
  `bun run build` (exit 1) before any page is written. For authors: CONTRIBUTING,
  "Blanks in a sentence". **Now refused, as a side effect:** a lone `[` or `]` in a
  sentence, which used to show as text; there is no way to write one (CONTRIBUTING says
  so). **Accepted on purpose:** a one-option blank, `[*es]`, answerable if pointless.
  **Still so:** drag-fill-gaps and word-spot check only that their `[word]` blanks
  exist, by regexes of their own.
  (2) **Pause did not cancel a track still loading**, and (3) **a stop from another
  player did not reach a playlist in its gap** (E28's known edge, closed). One approach
  for both: the controller keeps what the learner asked for last, and a clip that
  finishes loading plays only if that still says play; AudioManager registers each
  player with its own stop, the controller's `pause`, so a stop from anywhere cancels
  the gap and a pending start, not only the element. Unmount drops the waiting
  listener; a media key counts as the learner's latest ask; a clip that fails to load
  drops its waiting start. Ten happy-dom tests on held-back metadata and fake timers,
  each seen failing (a play after Pause, two plays from one resume, a stale play after
  unmount, the next clip after a stop in the gap…; the stopped-player case by taking
  its guard out). Of three AudioManager tests, one could fail first; the other two
  assert a stop is not made, which the old code never made either. A read-only review
  (`lc-reviewer`) found the media-key, load-error, decoding and pasted-choice cases
  above, all fixed here. Browser
  coverage: the debug suite (sequence scrub, showcase audio) passes in Chromium and
  WebKit; Firefox runs in CI. **Not shown yet:** a colleague doing this from the guide
  alone. [`COURSE_PILOT_CHECKLIST.md`](COURSE_PILOT_CHECKLIST.md) (then named
  `FRENCH_PILOT_CHECKLIST.md`) is prepared for the first course, not run.
- **E35 — a fifth review: answers checked as written, and a first play that could not be
  cancelled. DONE 2026-10-23** (maintainer's request, branch
  `fix/e35-decoded-answers-and-audio-cancel` from `main` at `6c084de`, the commit the
  findings were read at). Both reproduced first.
  (1) **The checks read the written text, the learner the decoded one.**
  `decodeHtmlEntities` decoded every entity in the browser but only `&apos;` in Node, so
  inline-gap's `[&nbsp;]` (an answer that decodes and trims to nothing) and select's
  `[*é|&eacute;]` (two identical options, one graded correct) both built; the prerender
  also printed `&eacute;` where the hydrated page printed `é`. The decoder is now the
  `entities` package's HTML5 decoder in every environment (named, decimal and hex,
  decoded once; no table of our own), and the blank syntax is still read before it, so
  an encoded `|`, `*` or bracket is text. The checks judge the decoded option or answer
  through `normalizeAnswer`, as grading does: an option or answer that shows as nothing,
  and two options that look the same, are refused; a capital or an accent still makes
  two options differ, and so, as with typed answers, an apostrophe's shape does not. By
  hand: two copied lessons, one per blank, built on `6c084de` and stop `bun run build`
  (exit 1) on the branch, naming file, blank and sentence. **Reverses E34's note:** a
  bracket can now be shown as text, as `&#91;` or `&#93;` (CONTRIBUTING). **Cost:** the
  decoder adds about 15 KB gzipped to the lazy `parsing` chunk (all JS 219 → 235 KB).
  (2) **The first play could not be cancelled.** While the first clip loaded the button
  still said Play, so a second press asked again. The controller now holds the waiting
  play as UI state: the button says "Cancel playback" and goes through `pause()`; the
  parent hears nothing until a clip plays, and a play cancelled from stopped leaves the
  player stopped. A read-only review (`lc-reviewer`) found two more ways to lose or keep
  the wrong state, both fixed: a seek while the play waited cancelled it, and a pause
  from outside left the button on Cancel. Eight happy-dom tests, each seen failing, and
  one real-browser test (`e2e/debug/sequence-scrub.spec.ts`) that holds the clip with
  `page.route`: it failed in Chromium on the old controller and passes in Chromium,
  Firefox and WebKit. **Open, not fixed here (older than E35):** a row's speaker pressed
  again while its clip loads restarts the load instead of cancelling it
  (`useRowAudio.playRow`); and drag-fill-gaps shows its tile word undecoded
  (`[caf&eacute;]` reads `caf&eacute;`, `drag-fill-gaps-grading.ts`).
- **E36 — one nav on every debug page, the current page marked. DONE 2026-10-23**
  (maintainer's request, branch `feat/debug-nav-current-page` from `main` at `b3ec2aa`).
  Each debug page's header listed the OTHER debug pages and left its own out, so the list
  changed shape from page to page. `DebugPageHeader` (already the one header all four
  share) now lists Exercise showcase, Debug sandbox, UI showcase and Code style, then
  Course home and the repo, in that order everywhere, and marks the page you are on with
  `aria-current="page"`. **It stays a link:** one shape and one tab order on every page,
  and a screen reader hears "current page" within the set rather than an entry that is
  missing. Its highlight is the theme's accent pair (`bg-accent`, `text-accent-foreground`,
  no underline, semibold), keyed on `aria-[current=page]:`, so the look cannot disagree
  with the attribute. Tests first: the header's unit tests (same list on all four, exactly
  one current) and the three pages' own, and `e2e/debug/debug-nav.spec.ts`, which opens
  each page and checks the list, the one current link and that its fill differs.
- **E37 — a CULP syllabi debug page. DONE 2026-10-23** (maintainer's request, branch
  `feat/culp-syllabi-page`, stacked on E36's `feat/debug-nav-current-page`). A fifth
  debug page, `culp-syllabi.html` (`DEBUG=1` only, `src/culp-syllabi/`), renders
  `docs/culp-syllabi/README.md` the way Code style renders `docs/STYLE.md`: built from
  the markdown, so the README stays the one source. Its nav link sits after Code style,
  before Course home. The notes themselves are not rendered (the Language Centre's,
  shared for reference only). The README gained a tree of the folder's hierarchy (index
  → hubs → notes, and the links between notes), what each kind of file is for, and a
  section on the `culp-syllabus` skill; no new counts, so `checkReadmeCounts` still
  owns every number. **One renderer fix:** a doc's relative link is now read from that
  doc's own folder, as GitHub reads it (`../STYLE.md` in the README is `docs/STYLE.md`);
  a root doc's links resolve as before. Wired like Code style: `DEBUG_ENTRY_FILES`,
  `virtual:sandbox-docs`, the CSS scan split, the coverage exclusion, the theme script
  (now seven copies). Tests first: the renderer, the plugin's watch list, the reserved
  slug, the CSS split, the entries, the header (seven links), the page, and
  `e2e/debug/culp-syllabi.spec.ts` (axe in both themes, and its CONTRIBUTING link opens
  the sandbox there).
- **E38 — CI's system packages, bounded. DONE 2026-10-23** (maintainer's request,
  branch `ci/e35-apt-stalls`; numbered E35 there and renumbered at its rebase, since
  `main` had taken E35–E37 meanwhile). While it waited, four more jobs stalled the same
  way on 2026-10-23 (PR 41, `main` twice, PR 42), and PR 42, a second attempt at the
  same fix made without knowing of this one, was closed for it. On 2026-10-22/23 the `e2e` job's "Install browser system
  libraries" step ran into the job's 15-minute timeout six times in four runs (PRs 36
  and 37), each a cancelled required check waiting on `gh run rerun --failed`. The log
  of one: the package lists came at 11.5 MB/s, then `Need to get 119 MB of archives`
  (181 packages) trickled from `azure.archive.ubuntu.com` at 50–100 kB/s, never
  failing; healthy runs of the same step took 24–46 s. apt falls back to the runner's
  second mirror only on an error, never on slowness. The fix, in `ci.yml`: one step
  installs the browsers' libraries and PulseAudio on every run (the browser-cache miss
  no longer uses `--with-deps`, and the sound-device step only starts PulseAudio); the
  downloaded `.deb` files are cached, keyed by runner image version, with
  `apt-get autoclean` so the cache does not grow; each try runs under `timeout` as root
  (so it stops apt, not only sudo) for 120 s, three tries inside the step's eight
  minutes; a failed try drops the Azure mirror, so the next fetches from
  `archive.ubuntu.com`, keeping the packages already downloaded. Rejected: the
  Playwright container image (a pull of its own, Firefox as root, PulseAudio still from
  apt, and a tag to keep in step with `@playwright/test`), and a hand-kept package list
  (every job runs all three browsers, so it saves nothing and drifts). Test first:
  `src/docs/ci-workflow.test.ts` (new devDependency `yaml`, the 2.9.0 already in the
  lockfile) failed three of four before the change: apt reached from one step only,
  each try's limit fitting the step's and the step's the job's, and the cache read by
  that step. Its fourth test holds the five check names to
  `docs/BRANCH_PROTECTION.md`'s list; it passed before and after, and failed when a
  matrix name was changed by hand. Step timings from CI: in the pull request.
  **Revised 2026-12-09 (PR 204):** a healthy install now takes 116–126 s, 90 s of it the
  dbus-broker trigger, so 120-second tries cut healthy installs off; and apt runs dpkg in
  its own session, so the stopped try left dpkg holding the lock and the recovery's
  `dpkg --configure -a` failed at once. Now two tries of 210 s inside the step's nine
  minutes, a bounded wait (at most 90 s) before the second try until no dpkg or apt
  process is left (failing explicitly otherwise), and `DPkg::Lock::Timeout "60"` for
  apt. No lock file is ever removed; a last failed try still fails the step.
- **E39 — the retiring flip cue picks from ten exits. DONE 2026-10-23** (maintainer's
  request, branch `feat/flip-cue-ten-exits`). E21's four exits (peel, pop, wave, tuck,
  weighted 35/35/15/15) gain six, chosen from a demo of ten: **fold** (folds over its
  diagonal like a dog-ear), **flip** (turns over like the card), **wipe** (wiped back into
  the corner), **spin** (pinwheels away), **shatter** (trembles, then two shards fly apart
  as the corner vanishes) and **melt** (squashes into the bottom edge). The maintainer
  asked for all ten, one picked at random each time, so every weight is 10. The shatter's
  shards, like the pop's sparkles, sit beside the cue, so memory-match now gives both its
  card-scaled `--flip-cue-size`; the sparkles had used the 7rem default there since E21.
  Reduced motion is unchanged: one plain fade, with the shards hidden too. Tests first:
  `flip-cue-exits.test.ts` (weights and picks), `flip-cue-css.test.ts` (each exit's
  keyframes and duration, the shards, reduced motion) and `FlipCue.test.tsx` (two shards
  for the shatter only); `memory-match-css.test.ts` holds the shared size, and
  `e2e/debug/flip-cue.spec.ts` accepts the new names. Checked in
  Chromium on the dev server's showcase: a memory grid's third turn, with the random
  source forced, plays all ten exits with their keyframes, durations and 70 ms stagger,
  and frozen mid-way the shards are card-sized. Design:
  [`2026-10-16-flip-cue-retire-design.md`](../specs/2026-10-16-flip-cue-retire-design.md) §2.
- **E40 — a Claude skills debug page. DONE 2026-10-23** (maintainer's request, branch
  `feat/claude-skills-page`). The eight skills sit in a hidden folder and were listed
  only in README's table and CONTRIBUTING, so a course author had no way to see what
  Claude can do for them. `claude-skills.html` (`DEBUG=1` only, sixth in every debug
  page's nav) has one card per folder holding a `SKILL.md`: its `name` (as `/name`, how
  to call it) and `description` from the frontmatter, and the rest of the file as the
  recipe in a closed `<details>`. The folder's README, the steps several skills share,
  renders after the cards. Nothing is registered: `src/build/claude-skills-docs.ts` walks
  the folder, so a course repo's own skills appear too, and a `SKILL.md` without a name
  or a description stops the build, naming the file. The docs renderer gains a
  `DocSource` for files its registry does not list, so a recipe's links resolve from its
  own folder (`../README.md#where-am-i` stays on the page; `../../../AGENTS.md` opens the
  sandbox). Tests first: the reader (a throwaway repo, and every real skill folder
  present), the renderer's `DocSource`, the plugin's watch list, the page (cards,
  disclosures, jump menu, outline, theme script), the header (eight links) and
  `e2e/debug/claude-skills.spec.ts` (axe in both themes with a recipe open, and the
  shared-steps link). Checked in Chromium on the dev server, light and dark. At 800 px
  the eight nav links now wrap to a second row.
- **E41 — lesson content defined by path and purpose, before the organisation move.
  DONE 2026-11-02** (maintainer's request, branch `chore/e41-content-path-policy`). E6
  made `lo-config/`, `public/images/` and `public/audio/` ownerless as whole folders, so
  in a course repo the template's own files inside them would have merged without
  review: the example lesson and its media, the footer's institutional marks, the
  line-match shapes, the reading placeholder, the card placeholder, the showcase's demo
  audio, and any loose file. **Documented:** the policy table is `COURSE_GUIDE.md`,
  "What you may edit", one row per path and purpose. CONTRIBUTING's green path, its card
  image (now in the lesson's own `public/images/lo-NN-slug/`, never loose),
  ORGANIZATION's decisions and step 5, BRANCH_PROTECTION's count (23 owner rules) and
  the French pilot checklist point to it. **Implemented:** `.github/CODEOWNERS` leaves
  only `/lo-config/lo-*/`, `/public/images/lo-*/` and `/public/audio/lo-*/` ownerless,
  then names `@pedbad` on the example lesson's three folders and the five shared-media
  paths (the last matching line wins). **Tested:** `src/docs/codeowners.test.ts`, written
  first and failing 16 of its cases against the old file, reads the file with
  `src/docs/codeowners.ts` (GitHub's documented subset of gitignore: last match wins, no
  `!` or `[ ]`) and checks it against the policy as a predicate, for every file actually
  in the three folders (so it holds in a course repo, where authors have added lessons)
  and for 31 named paths. GitHub's CODEOWNERS errors API reports nothing on the branch.
  **Not tested:** that a course repo's rules then enforce it; that is the organisation
  pilot (a lesson-only pull request merges without review, one touching the example
  waits).
- **E42 — answers no learner could use, refused in every exercise type. DONE 2026-11-02**
  (an external review of `f3a09be`; branch `fix/e42-answer-checks` from `main` at
  `3aa1f6a`). Reproduced first, on `3aa1f6a`: radio-quiz accepted `["*sí", "sí"]` (two
  options showing `sí`, one graded wrong), `["*", "no"]` and a blank option;
  typed-transform and dictation accepted `"answer": " "`, which grading skips; dictation
  accepted `"¿?"`, which its grading strips to nothing. E34/E35 had covered only the
  three engines with `[…]` blanks (select, inline-choice, inline-gap). **The matrix**
  (`src/exercises/answer-validation.test.ts`, as cases): choice labels in their own field
  (radio-quiz, reading radio questions and its true/false labels, line-match,
  memory-match) must show as something and look different; typed answers
  (typed-transform, conjugation) must survive `normalizeAnswer`, and dictation's
  `normalizeForDictation`; word-order and phrase-reorder cards, and drag-fill-gaps and
  word-spot `[…]`, must not be blank; flashcards has no grading. Judged as written,
  since these fields reach the page as React text: `&eacute;` is not `é` here, unlike in
  a blank. Spacing and apostrophe shape fold, capitals and accents stay (E35's rule).
  **Found while inspecting, fixed here:** word-order, phrase-reorder and drag-fill-gaps
  graded a card by which one it was, so in `la casa de la abuela` the two `la` cards
  swapped were marked wrong; they now grade by what the card shows, and the starting
  shuffle never already looks solved. Line-match and memory-match no longer accept two
  words alike behind different ids. Conjugation's `answerMode: "choice"` (the view shows
  only a notice) is refused until built. **Documented:** CONTRIBUTING, "Answers in their
  own fields" (the rules, each message and its fix); COURSE_GUIDE points to it; the
  Deferred row for choice mode. **Implemented:** `src/exercises/lib/answer-checks.ts`
  (two questions, plain messages naming question, row or item from 1) used by eleven
  schemas, and the three graders. **Tested:** the matrix (20 cases, 16 failing first),
  five grading cases (each failing first), the conjugation schema test updated for the
  refusal; two throwaway lessons, a radio-quiz with two `sí` and a typed-transform row
  of one space, each stopped `bun run build` (exit 1) naming file, question or row and
  reason, and were removed. **Deliberate exceptions:** prompts, explanations and other
  non-answer text are not checked; flashcards are not graded; conjugation's per-row
  `options` are not checked while choice mode is refused; drag-fill-gaps still shows a
  tile's word undecoded (E35's open note).
- **E43 — template updates keep the template's history in a course. DONE 2026-11-02**
  (an external review of `f3a09be`; branch `docs/e43-course-sync-history` from `main` at
  `3aa1f6a`). ORGANIZATION step 6 put "Require linear history" in course ruleset A,
  step 9 merged `upstream/main` into a sync branch, and CONTRIBUTING, which courses
  inherit, said "Rebase and merge": so a sync could only be squashed or rebased, and the
  course would lose the template's commits. **Proved locally, in a throwaway template and
  course** (plain git, not GitHub): with merge commits, a second update to the same
  shared file merged with no conflict, the course's lesson survived both, and both
  template commits stayed ancestors of the course's `main`
  (`git merge-base --is-ancestor`); with the first update squashed, the template commit
  was no longer an ancestor and the second update conflicted on a file the course never
  edited; a real course edit to the shared file still conflicted, and was kept.
  **Documented:** ORGANIZATION step 6 (ruleset A without linear history; a new item 4,
  the merge settings) and step 9 (Create a merge commit, update by merge, how to check,
  how to recover a squashed sync without rewriting history or `merge -s ours`);
  BRANCH_PROTECTION says it is the template's and names the one difference; CONTRIBUTING
  marks "Rebase and merge" as the template's rule; the `sync-from-template` skill merges
  with a merge commit and resolves a clash by reading both sides, no longer taking the
  template's file by default. **Settings for each future course repository** (nothing
  changed on GitHub here): ruleset A = restrict deletions, require a pull request (0
  approvals), require the five status checks (up to date), block force pushes, empty
  bypass list, and no linear history; ruleset B = code-owner review, bypass as step 6
  says; Allow merge commits on, squash and rebase off, delete head branches on. The
  template's own protection is unchanged. **Not verified:** GitHub's rulesets and merge
  buttons on a real course; that is the organisation pilot.
- **E44 — the organisation plan, checked against GitHub's own rules. DONE 2026-11-02**
  (an external review of the organisation documents; branch
  `docs/e44-review-release-pilot` from `main` at `7059358`, inspected with read-only
  `gh api` the same day). **Found:** course ruleset B had no stale-approval dismissal, so
  an author could push more core changes after the maintainer's approval and merge on it;
  ORGANIZATION presented the maintainer's ruleset-B bypass as settled, though it belongs
  to every organisation Owner and lets one merge a colleague's core PR unreviewed too;
  the first-course check was three PRs; DEPLOY built "`main` when the latest run is
  green", which does not prove the commit being built passed (a PR's checks ran on its
  branch; CI cancels an older run on `main` when a newer push arrives), with a plain
  `bun install`; the French pilot still set `BASE_URL` (stale since E24); COURSE_GUIDE
  had authors stage whole content folders and update only `main` after a template update.
  **Verified in GitHub's documentation** (2026-11-02): stale approvals are dismissed when
  pushed commits affect the diff, or the merged-in base adds changes, with no exception
  listed for code owners; "the most recent reviewable push" is a different rule; authors
  cannot approve their own PRs; a ruleset's bypass is per ruleset and per role; bypasses
  show in Rules → Insights; `CODEOWNERS` is read from the base branch. **Not stated
  anywhere:** rulesets on the Free plan, and that bypassing ruleset B leaves ruleset A's
  checks enforced; both are pilot cases. **Documented:** ORGANIZATION step 6 (ruleset B
  dismisses stale approvals; bypass list empty until decided; "Who approves core
  changes", P1 or P2 and paths 1–3 with their consequences, an open item in "Still to
  decide"), step 9 (who prepares an update, a clean tree first, squash "can" conflict,
  `git merge --abort` qualified, each open branch updated after `main`), "The rules
  pilot" (R1–R16: who, change, expected, evidence, status, all pending rollout) and
  "What is proved, and how" (files, inspected settings, proposed settings, behaviour);
  DEPLOY steps 1, 2 and 9 (the release commit's own five checks by `gh api`,
  `--frozen-lockfile`, a record with the way back; the CI workflow has no deployment
  step, and anything outside the repo is unverified); COURSE_GUIDE (stage the lesson's
  own folders; update each open branch); the French pilot checklist; the sync skill.
  **Inspected:** the template's classic protection matches `BRANCH_PROTECTION.md`; CI
  passed on `7059358` itself; no environments, deployments, Pages site or webhooks; the
  account's installed GitHub Apps could not be listed (unverified). **Not changed:** any
  GitHub setting. **Not tested:** every rules-pilot case, which needs a course repo.
- **E45 — course settings an author can edit, before the first course. DONE 2026-11-02**
  (maintainer's decision, pamphlet §22; branch `feat/e45-course-settings-file` from
  `main` at `7059358`). `src/config/course.config.ts` held both the rules for a course's
  identity and one course's values, in a core-owned folder: an author could not change
  their own course's title without review, and a template update that touched the rules
  edited the file every course had edited. **Implemented:** the values move to
  `course.json` at the repo root, imported and checked by `parseCourseConfig`, which
  throws `course.json is invalid:` with each fault and its field; the schema is now strict,
  so a misspelt key is named instead of ignored. `.github/CODEOWNERS` leaves
  `/course.json` without an owner; `course.config.ts` stays the maintainer's. A new
  setting is added as optional, with a default, so no course must edit its `course.json`
  to take an update. **Tested:** three new cases in `course.config.test.ts` (the values
  come from `course.json`; a blank title names file and field; a misspelt key is
  refused) and one in `codeowners.test.ts`, all failing first; `bun run build` with a
  blank title and a misspelt key stopped (exit 1) with `✖ Unrecognized key:
"courseTitel"` and `✖ Too small … → at courseTitle`, and the file was restored.
  **Documented:** COURSE_GUIDE ("What you may edit", a row and a paragraph), README,
  STRUCTURE, CONTRIBUTING, TOOLING, ROADMAP, the CULP syllabi README and the logo's
  comment point to `course.json`. The logo and icon files themselves stay the
  maintainer's. **Not tested:** that a course repository's rules let an author merge it
  without review (rules pilot, R1 pattern).
- **E50 — the update route, the pilot gate and recovery, after a review of v0.5. DONE
  2026-11-02.** The website route (a pull request from the template's `main` into a
  course's `main`) is withdrawn: with "up to date" required, updating it would write
  course changes into the template. Step 9 is an update branch inside the course repo,
  prepared by the maintainer or an authorised colleague and opened by the author.
  The pilot gate before authors merge independently is R1–R12 (R13 is Spanish's first update pull request, prepared 2026-11-06 with French's and German's; R16 before deploying), with every course repo's rules read back. Step 6 gives the
  merge-settings command and the read-back; the Free plan is stated as expected
  availability, confirmed by read-back. New section "If `pedbad` cannot be used":
  account and organisation recovery kept apart, what the backup Owner can and cannot
  do, and a deliberate, recorded ruleset change as the only exception (untested).
  Display name **LC eLearning** (corrected 2026-11-03: LC means Language Centre;
  the `lc-elearn` handle is unchanged). **Not tested:** all of it; no organisation exists.
- **E52 — the CULP programme specifications out, the CEFR grid in. DONE 2026-11-09**
  (maintainer's request, branch `refactor/culp-cefr-grid`). The 21 programme
  specifications (the `*_PS.pdf` sources, 2011–2012, `*-programme-spec.md` here) were
  out of date and are deleted, with every link to them: the `programme_spec` line in 28
  syllabi, the "Programme specifications" table in seven language hubs (their document
  counts with it) and the index's column. The maintainer supplied the Council of
  Europe's CEFR self-assessment grid, now
  [`docs/culp-syllabi/european-framework-assessment.md`](../culp-syllabi/european-framework-assessment.md):
  its body byte-identical to the file supplied, with a three-line frontmatter added
  (`doc_type: cefr-grid`) so the index can link it and the test can read it. The README,
  the `culp-syllabus` skill and the design spec (a dated "since" note) now read a
  level's meaning from the grid's rows for the note's `cefr`, never inferred. The
  test lost the programme-spec checks and gained `checkCefrGrid` (the grid has all six
  levels in all five skill tables, the index lists it, every `cefr` value is A1–C2),
  written failing first. 103 documents remain.
- **E53 — the guards and tests pass on Windows. DONE 2026-11-10** (issue 85, PR 86,
  `0409ff9`). The Russian course's author found, on Windows 11, that
  `bun run guards`, and so the pre-push hook, failed on a clean `main`, with four more
  tests: Node's `path.relative` and `path.join` return backslashes there, and guard d's
  `lo-config/` check, the three "is watched like the hub docs" tests and "registers every
  doc as a watched file" compared those paths with `/` strings. Linux CI cannot see it.
  Their diagnosis and fix, applied here: `toPosixPath()` (`src/build/posix-path.ts`)
  gives guard d's `source` and the paths those tests compare forward slashes; the plugin
  still hands Vite native paths. Its colocated test builds the Windows path with
  `path.win32`, so the conversion is checked on any OS; written failing first. A sweep of
  `src/` for other native paths compared with `/` strings found none (`token-integrity`
  already accepts either separator, and five places already converted inline; later the
  same day those five call `toPosixPath()` too, a refactor with no change in behaviour). **Tested:** on Windows by the author, with this fix: 2377 of 2377 tests, 214 of
  214 guards; here, the full gate on macOS. **Not tested:** this branch on Windows. Until
  a course takes it (step 9), authors on Windows use WSL. A Windows CI job, which would
  catch a removed `toPosixPath()` call, is ROADMAP item 8.
- **E54 — typed answers accept more than one form. DONE 2026-11-10** (PR 90, merged
  as `5662951`; spec
  [`2026-11-10-typed-answer-alternatives-design.md`](../specs/2026-11-10-typed-answer-alternatives-design.md),
  plan [`2026-11-10-typed-answer-alternatives-plan.md`](2026-11-10-typed-answer-alternatives-plan.md)).
  `|` means "or" in any typed answer, in inline-gap, typed-transform, dictation and
  conjugation; the first is preferred and Show answers fills it in. A wrong answer is
  hinted at and revealed against the closest form, and the reveal lists the others under
  "Also accepted:" (new UI string `alsoAccepted`). The build refuses an empty alternative
  and one accepted twice, compared as grading compares them; "twice" is checked on the
  exercise envelope, the only schema that sees `options.caseSensitive`. Found by the
  Russian course: lessons 3 and 4 dropped seven alternatives the 2015 units accepted;
  course PR 8 (lesson 4) waits for this. **Verify:** the gate in AGENTS.md, and
  `DEBUG=1 bun run build && DEBUG=1 bun run test:e2e`
  (`e2e/debug/typed-answer-alternatives.spec.ts`). **Next:** each course takes it with
  its next update; the Russian course then restores the dropped alternatives in lessons
  3 and 4, checks lessons 1 and 2 against the 2015 units, and merges PR 8.
- **E55 — a course of one lesson, with no landing page. DONE 2026-11-11** (PR 92, merged
  as `cd14265`; spec
  [`2026-11-10-standalone-lesson-design.md`](../specs/2026-11-10-standalone-lesson-design.md)).
  A new `course.json` setting, `home`: `"landing"` (the default, today's behaviour) or
  `"lesson"`, which makes `index.html` the one lesson's page. The build refuses
  `"lesson"` when there is more than one lesson, and says to switch. `<slug>.html` is
  still written, so the lesson keeps one address when the course later gains lessons.
  Plan: [`2026-11-10-standalone-lesson-plan.md`](2026-11-10-standalone-lesson-plan.md). **Next:** each course takes it with its next update; a one-lesson course sets
  `"home": "lesson"` in `course.json`.
- **E56 — a per-lesson Credits link in the footer. DONE 2026-11-11** (PR 98, merged as
  `bf016ac`; spec
  [`2026-11-11-footer-credits-design.md`](../specs/2026-11-11-footer-credits-design.md),
  plan [`2026-11-11-footer-credits-plan.md`](2026-11-11-footer-credits-plan.md)). After the
  2015 Russian lessons: `"credits": "<modal id>"` in `lo.json` ends the footer's © line
  with a "Credits" button (new UI string `credits`) that opens that popup. The build
  refuses an id `modals` does not list. Popups, and only popups, may now have entries that
  are each one `<h3>` (the dialog title is the h2); page prose refuses it and says why, the
  one written exception to rich-text spec §14. Per lesson only, the maintainer's decision:
  the landing page's footer is unchanged. `lo-00-example` has a placeholder credits popup
  (paragraph, Team heading, role lines, Voices list), so a copied lesson starts with one
  to fill in or delete. **Verify:** the gate in AGENTS.md, and
  `DEBUG=1 bun run build && DEBUG=1 bun run test:e2e`; `e2e/footer-credits.spec.ts` and
  the credits state in `e2e/axe-open-states.spec.ts`. **Next:** each course takes it with
  its next update; the Russian course sets `credits` per lesson from the 2015 units.
- **E57 — exercises in tabs: the exercise set. DONE 2026-11-11** (PR 99, branch
  `feat/e57-tab-exercises`; spec
  [`2026-11-11-tab-exercises-design.md`](../specs/2026-11-11-tab-exercises-design.md),
  plan [`2026-11-11-tab-exercises-plan.md`](2026-11-11-tab-exercises-plan.md)). After the
  2015 Russian lessons' exercises 6 and 7: a section's `exercises` list in `lo.json` may hold a set
  (`title`, optional `instructions`, two or more `tabs` of `{ exercise, media? }`), shown
  as one accordion, one instruction box and the tabs block's tab UI (now shared as
  `TabSet`), each panel the tab's media then its exercise. The maintainer's decisions: a
  set sits among the exercises, not in a tabs block (S1); one box above the tabs, the
  engine's default copy only when every tab uses one engine (S2); a tab has no box unless
  its exercise.json writes one (S3); Check, Reset, Show answers and score per tab (S4); tab
  audio may come without a transcript (S5); every engine allowed and proven in a tab
  (S6, all 15 pass); an exercise used once per lesson, plain refs included (S7);
  `lo-00-example` and the exercise showcase show it (S8). **Verify:** the gate in
  AGENTS.md, and `DEBUG=1 bun run build && DEBUG=1 bun run test:e2e`;
  `e2e/exercise-set.spec.ts` and `e2e/debug/exercise-set-engines.spec.ts`. **Next:** the
  Russian course uses it for exercises 6 ("Reconstruct the text") and 7 ("Set
  expressions"), and every other tabbed exercise (2–5 and 8, template issue 97), with its next update. Merged as `64b878f`. **Found while building, fixed by E58:** the LO
  envelope dropped engine-only options such as flashcards' `srs`, so a set of such decks
  could not say so in its box; it now does, and a loader test proves it.
- **E58 — a lesson's flashcards keep their own options. DONE 2026-11-11** (PR 100, branch
  `fix/lo-engine-options`, rebase-merged as `221f364`; found while building E57). The LO envelope's `options` was a
  plain `z.object`, so Zod stripped every key it did not know, and what `assembleLo` hands
  the page is the envelope's parse: a lesson's flashcards deck lost `srs`, `direction` and
  `lockDirection` before its engine saw them. It neither saved progress nor kept its
  direction, and the saved-progress line never showed. The showcase was unaffected (it
  passes raw configs). Fixed in the LO envelope, not in `assembleLo`:
  `LoExerciseConfigSchema`'s `options` is now loose, as its `content` is, so shared
  options are still checked and defaulted there and the rest kept for the engine that owns
  them, whose schema checks them (at load in the Node reader, at render in the engine).
  Returning the engine's parse instead would have split the readers, since the browser
  reader has no engine schemas, and the prerender would no longer match the first client
  render. `ExerciseConfigSchema`, which every engine schema extends, stays closed, so a
  fixture's option typo still fails to compile. Since any exercise can now carry a stray
  `srs`, `savesProgress` also asks that the exercise be a deck. Every other engine was
  checked: none adds options or top-level keys, and `labels` is shared and strict, so
  nothing else was lost. A key no engine knows was kept and ignored, as it was dropped
  before; E59 now refuses it at load. **Verify:** the gate in AGENTS.md; the tests are in
  `src/config/lo-schema.test.ts`, `src/lo/assemble-lo.test.ts`,
  `src/lo/lo-page-sections.test.tsx` and `src/exercises/lib/instructions.test.ts`. Unit
  tests only: `lo-00-example` has no deck, so no browser test opens a lesson's deck.
  **Next:** each course takes it with its next update; a lesson with a deck that sets
  `srs` or a direction starts behaving as written, with no change to its files.
- **E59 — a typo in an exercise's options fails the build. DONE 2026-11-11** (PR 101,
  branch `fix/strict-exercise-options`, built on E58; rebase-merged as `40419ee`).
  **Decision (maintainer, 2026-11-11): refuse unknown option keys at load.** Until now an
  options key the engine does not know (`shufle`, `lockDirecton`, a deck's `srs` copied
  onto a select) was ignored without a word. Courses take template updates by merge, so
  the risk was a course's build failing on merge over a stray key; it was weighed first.
  Every `exercise.json` on every branch of the four course repos (277 files) and the
  example lesson was run through the new check: none fails. The keys in use are `shuffle`,
  and `srs` on the Russian course's decks. The fix: `exerciseConfigSchema`
  (`src/exercises/exercise-schemas.ts`), the check the Node reader runs at load, is each
  engine's schema with its own `options` closed (the shared block, or flashcards'
  extension of it), so the build and the dev page fail naming the file and the key. Only
  at load: each engine's own schema, re-parsed at render, stays tolerant, and the LO
  envelope stays loose so both readers still agree. `safeExtend`, not `extend`: some
  engines refine the whole config, and Zod refuses to overwrite a key there. **Verify:**
  the gate in AGENTS.md; the tests are in `src/exercises/exercise-schemas.test.ts` and
  `src/lo/assemble-lo.test.ts`. **Next:** each course takes it with its next update; a
  lesson written since, with a stray key, fails that update's build naming the file, and
  the fix is the one line. Top-level keys of `exercise.json` are still stripped silently;
  no one has asked for that to change.
- **E60 — guard i: no invisible text mistakes in lesson content. DONE 2026-11-12** (PR 109,
  branch `feat/text-integrity-guard`; rebase-merged at 13:56 UTC as `ca923c4`, `ec95330`
  and `1e201e8` once its five checks were green). The Russian course's author
  wrote a course-only script, `check-learning-object` (course PR 8), after lesson 2
  shipped `(на ‹U+0301› Acc)` for `(на + Acc)` 33 times; it is manual, untested and
  Russian-only, and its missing-file check repeats guard d. **Decision (maintainer,
  2026-11-12): a generic guard in the template, keyed on `course.json`'s `languageCode`.**
  `src/guards/text-integrity.ts` checks every string in `lo-config/**/*.json` and
  `course.json`: NFC, a combining mark with a letter under it, one word in one of Latin,
  Cyrillic and Greek, and a per-language profile (only `ru`: U+0301 on a Cyrillic vowel,
  `ё` included). Spec: `docs/specs/2026-11-12-text-integrity-guard-design.md`. **Run
  before turning it on:** the example lesson (190 strings), Spanish's pilot lesson (318)
  and every Russian branch (`lo-04-2015-shape`, 2,867 strings and 1,098 stress marks;
  `main`, `lo-04-festivals`, `restructure-lessons-1-3`) have no hit; the two Russian
  commits before the plus-sign fix (`8a61dc5`, `6308ce9`) have exactly the 33 stray marks
  and nothing else. French and German have no lesson of their own yet. Asset paths are not
  swept (guard d owns them, and a Finder file name is NFD by design). A review before the
  pull request added three cases: a stress mark NFC composes onto к or г (Macedonian ќ,
  ѓ) now fails under `ru`; modifier letters such as `ʲ` (`[дʲ]`) pass; a mark shown alone
  may sit on a no-break space as well as `◌`. Known limits are in the spec's §4.
  `loConfigFiles()` is now exported from `asset-existence.ts`, unchanged, so both guards
  read the same files. **Verify:** the gate
  in AGENTS.md; the tests are in `src/guards/text-integrity.test.ts`. **Next:** each course
  takes it with its next update; once Russian has it, its author can drop the
  script's accent and Latin-letter checks and its missing-file check, keeping the
  card-and-banner rule.
- **E61 — a team-status skill for the maintainer. DONE 2026-11-12** (PR 111, rebase-merged as `15fb48f` once its five checks were green). Checking each course repo by hand for issues, pull requests and merges was a recurring job, so it is a recipe like the others. Courses are found as forks of the template on GitHub, never listed in the skill, and people are named from their GitHub profiles, so no names are written into the repo; the register stays outside it. Drift is compared by the two `main` commits inside the course repo, because a cross-fork compare by branch name (`main...owner:repo:main`) reported 0 and 0 for every course. It runs only in the template (the shared "Where am I" rule). **Verify:** `src/docs/claude-skills.test.ts` lists it among the shipped skills. **Next:** none; a weekly scheduled run that publishes the table is possible if the maintainer wants it.
- **E62 — tap anywhere on a row to hear it. DONE 2026-11-12** (PR 114, rebase-merged as `b7fbdf0`). Only the vocabulary block played a row's clip from the whole row; six exercise types played it only from the speaker, which is small on a phone. One helper, `src/audio/row-clip.ts`, now decides whether a click on a row should play and clicks the row's own speaker; each clip row sets `onClick={playRowClip}`, `data-row-clip` and `ROW_CLIP_CLASSES`. Flashcards and memory match are the exception. Deviations are listed in the spec. **Verify:** `row-clip.test.ts`, `row-clip-engines.test.tsx`, `VocabularyBlock.row-clip.test.tsx`, and the browser test "on a phone" in `e2e/debug/showcase-audio.spec.ts`. **Next:** none; the courses take it with the next template update.
- **E63 — one word bank per lesson, shown by topic and A–Z. DONE 2026-11-12** (PR 115, `0d0a8f3`; template issue 108 closed as completed 2026-11-13, after a reply explaining what was built). **Fixed 2026-11-13** (PR 116, `7a15d2f`): hiding a side no longer moves the other column; a hidden word stays as an invisible, `aria-hidden` placeholder holding its width (spec §11), and `e2e/vocabulary-word-bank.spec.ts` checks that neither column moves. The vocabulary block holds one list per lesson, each entry written and recorded once, shown in a topic view and an A–Z view, with optional letter headings and an optional self-test. New block envelope field `options`, checked per block type (`src/lo/blocks/block-options-schemas.ts`); `LoBlock` passes `options` and `labels` to renderers. Deviations are listed in the spec (§11). **Amended 2026-11-13:** rule 5 only for a word bank; `topic` may be a list (spec §11). **Verify:** `vocabulary-block-schema.test.ts`, `vocabulary-views.test.ts`, `vocabulary-letters.test.ts`, `vocabulary-self-test.test.ts`, `VocabularyBlock.word-bank.test.tsx`, and `e2e/vocabulary-word-bank.spec.ts`. **Next:** a template update for the four courses, Russian first; then the Russian lesson 1 worked example in `lc-russian-basic-vocabulary` (spec §7).
- **E64 — a pressed toggle button's hover contrast. OPEN, not started.** A pressed (filled) toggle button under the mouse measures 3.54:1 in light mode, below the 4.5:1 text bar: `buttonVariants`' default variant hovers to `hover:bg-primary/80` (`src/components/ui/button.tsx`). It affects every such button, including the vocabulary block's Semantic and Alphabetical toggles, so it is a theme change rather than a block fix (`change-theme` skill). Found while building E63 (2026-11-12); proposed to the maintainer as its own task. **Verify:** a contrast check of a pressed toggle on hover, light and dark.
- **E65 — GitHub Pages previews and an organisation landing page. PARTLY DONE.** Every course publishes `main` to `https://lc-elearn.github.io/<repo>/` (`.github/workflows/pages.yml`, debug pages on the template only, `scripts/check-no-debug-pages.ts` stops a course build that has one); the public repo `lc-elearn/lc-elearn.github.io` lists every course hourly from its `course.json`. Spec `docs/specs/2026-11-13-github-pages-previews-design.md`, plan `docs/process/2026-11-13-github-pages-previews-plan.md`. **Done 2026-11-13:** the template's preview (PR 122, `3371438`) and the landing repo, both live. **Done 2026-11-16:** the organisation page https://github.com/lc-elearn now links the previews: a profile README (`profile/README.md` in the new public repo `lc-elearn/.github`) points to https://lc-elearn.github.io/, the published site and this template, and says a preview is not the published course. Edit it on GitHub; deleting that repo removes it. **Open:** each course gets `pages.yml` with its template update, then the organisation Owner switches Pages on (**Settings → Pages → Source: GitHub Actions**) without asking the author (decided 2026-11-16): French is deferred until Russian is complete (decided 2026-11-17): no checks on it until the maintainer restarts French work, then its author merges the update from issue 5 and Pages is switched on. **Done 2026-11-16:** Spanish and Russian previews live (switched on after their updates, PRs 6 and 25; `pages.yml` run once by hand, since the merge's own run had skipped). **Done 2026-11-17:** German's preview live (switched on after its update, PR 2; `pages.yml` run 44164671631 and `publish.yml` run 44164850737 by hand). **Verify:** each course's preview opens at `/<repo>/` with no debug pages, and its card is on https://lc-elearn.github.io/ with the right lesson count.
- **E66 — the listen-along list block. DONE 2026-11-20** (PR 154; spec `cc2a2f5`, build `be0d526`). One recording above rows of cells, each row with a hidden `start`; the row being heard is lit, a row click or its speaker plays only that row's slice, 8 rows or more split into two tables; a block type `listen-along` and a tab's `listenAlong`. Spec `docs/specs/2026-11-20-listen-along-design.md` (deviations D1–D4 in its header), plan `docs/process/2026-11-20-listen-along-plan.md`, CONTRIBUTING "Listen-along list". **Changed 2026-11-30 (D5, PR 190):** a row press plays on to the end instead of only its slice. **Open:** the start-time helper (DEBUG-only page proposing starts from the pauses, a second PR); German lesson 1's Alphabet tab, converted by its author from the snippet in German issue 25 (posted 2026-11-30). **Verify:** `listen-along-timing.test.ts`, `listen-along-schema.test.ts`, `ListenAlong.test.tsx`, `listen-along-block.test.tsx`, `tabs-block.test.tsx`, and `DEBUG=1` `e2e/debug/listen-along.spec.ts`.
- **E67 — right-to-left support, Arabic first. OPEN: PRs 1–5 merged; PR 6 in
  progress.** Spec
  [`docs/specs/2026-12-08-rtl-design.md`](../specs/2026-12-08-rtl-design.md), architecture
  approved in principle (Ped, 2026-12-09); entry point
  [`RIGHT-TO-LEFT.md`](RIGHT-TO-LEFT.md). Milestones (spec §1): **M1** the template
  renders right to left, shown by an Arabic starter built as a second profile; **M2**
  each language's acceptance (Arabic first); **M3** the old lessons migrated. The PR
  sequence and waves are in spec §10 and §14.
  - **PR 1 — language resolver and generated language map. DONE 2026-12-10**:
    [PR 204](https://github.com/lc-elearn/lc-base-template/pull/204), squash-merged as `16d1356`; plan
    [`2026-12-08-rtl-pr1-plan.md`](2026-12-08-rtl-pr1-plan.md). No visible change. All
    five CI checks green on its last head `bbcdaf7`.
  - **PR 2 — segments, rich-text spans and direction context. DONE 2026-12-11**:
    [PR 209](https://github.com/lc-elearn/lc-base-template/pull/209), rebase-merged as seven commits ending `a105840`; branch `claude/rtl-segments-d10926` on `0ac0427`; plan revision 3
    [`2026-12-10-rtl-pr2-plan.md`](2026-12-10-rtl-pr2-plan.md) (`a6046b9`). Every title field takes a string or language segments
    (spec §4.3); rich text gains `<span lang>` (§4.4); one renderer, `src/components/lang/`;
    `plainText` and `displayText` (§4.5); exercise sets named by their heading; the title
    audit (`bun scripts/title-audit.ts`, §8.2) lists plain-string titles for review, and
    a person's review of its list identified the template's `Bienvenido`, now tagged
    Spanish. The audit only lists titles for a person to review; it decides nothing, and a
    hover title with no `lang` is reported as inherited from its usages. **Validated 2026-12-11** on the reviewed tree, on baseline `0ac0427`: full debug suite
    183 passed; required gate green (format, lint, CSS lint, 256 test files with 3172
    passed and 1 skipped, build, browser tests 210 passed and 9 skipped). **Source review:**
    Codex reviewed the Tasks 4–6 checkpoint, review packet 2 and its follow-up, and found
    no remaining blocking issue. **LTR regression:** `dist-diff` against `0ac0427`
    exits 1, for the default base and `/course/`. The reviewed differences are the
    planned HTML changes (the landing heading's span; `aria-labelledby` on the exercise
    set's tab row and dropdown) and one accepted, bounded exception (Codex, packet 2
    review): the shared chunk `assets/lang-*.js` is named `assets/lo-schema-*.js`, with
    the matching `modulepreload` line on `index.html` and `example.html`. The Vite
    configuration and `dist-diff` are unchanged. **Pull request:** pushed and
    opened 2026-12-11 with Ped's go-ahead; all five CI checks green on `493ad53a`; Codex's
    corrections to its description applied. **Bundle budget:** PR 2 takes `main-*.js` to
    140.11 kB (+0.35; +0.64 with the shared preloaded chunk), over the < 140 kB budget;
    Ped accepted raising it to < 141 kB on 2026-12-11 (`docs/TOOLING.md`, "Bundle
    budget"), with the earlier unlogged +2.30 kB recorded separately. **Follow-up:** an
    automated budget check, since nothing tests it. **Merged 2026-12-11** with Ped's go-ahead:
    rebased onto `0c5afab` (PR 208), all five CI checks green on `329b684a`, rebase-merged
    as `a105840` (14:46 UTC). The Pages deploy of `a105840` succeeded; the live front
    page's `Bienvenido` carries `lang="es"`, and `exercise-showcase.html` shows the
    mixed-language set's tabs as "Part N الجزء", the tab row named by its heading.
  - **PR 3 — guard i additions and the span's `data-example`. DONE 2026-12-12**:
    [PR 211](https://github.com/lc-elearn/lc-base-template/pull/211), rebase-merged on
    12 December 2026 with Ped's go-ahead after Codex's final review, as 13 commits ending
    `8860339` on `main` (the merged tree equals the reviewed head `214bc1e`'s, `193091a`);
    all five required CI checks green on `214bc1e`. Plan revision 4
    [`2026-12-12-rtl-pr3-plan.md`](2026-12-12-rtl-pr3-plan.md). Merging it completes PR 3
    only: it does not make RTL acceptance (M1, M2) complete, and the follow-ups below stay
    open. What it does is in the guard spec's §7
    ([`2026-11-12-text-integrity-guard-design.md`](../specs/2026-11-12-text-integrity-guard-design.md)).
    **Maintainer decisions following independent review** (Codex reviewed each
    checkpoint; Ped is the approval authority): the guard-side text-field map (R1); a
    render-agreement test (R2); `RU_LEGACY_RULE_4` with clause 3 (R3, R6); unused hover
    cards unresolved (R4); four gated checkpoints (R5); the bidi rule on asset paths (R7);
    D7 below; the teaching-examples register, matched by file, field, `lang`, exact text
    and occurrence, exempting only `wrong-letter` in the span's own language, maintainer-
    owned through CODEOWNERS.
    - **D7, approved 2026-12-12 after Codex's review: Russian backwards compatibility on
      values that are not text.** In a course whose `languageCode` is Russian, rule 4 (the stress
      mark) keeps reading ids, enums, `lang` values and other non-asset values the map
      calls `none`, as it did before PR 3. It gives them no rendered language, the Arabic
      and Persian letter rules never read them, and direct asset paths stay excluded.
      It leaves with `RU_LEGACY_RULE_4`, by the same recorded decision.
    - **Follow-up: the Russian course's 79 stressed strings in implicitly English fields
      (retires `RU_LEGACY_RULE_4`).** Guard i reads them through `RU_LEGACY_RULE_4`'s
      clause 2: 69 vocabulary topic headings, 9 intro `content.text` paragraphs and 1
      gloss, none with explicit language markup (PR 3's scan of the Russian course at
      `8862d96`). Each is reviewed in the Russian course: Russian text gets a `lang='ru'`
      span or segment, and English text loses its stray stress mark. No course content
      changes as part of PR 3. **Retiring the exception:** once that review is done and
      the template's plain-string engine fields that cannot carry a language (spec §11)
      have been reviewed, check whether strict effective language alone keeps the
      protection the course needs (a rescan shows nothing read only by clause 2 or 3, and
      D7's metadata values no longer need rule 4). Then remove `RU_LEGACY_RULE_4` and D7
      together, by a recorded maintainer decision after review.
    - **Accessibility: course-language text inside English accessible text.** Found by
      PR 3's render agreement (`src/guards/text-fields.render.test.tsx`) and left as it
      renders. Each is checked in markup only; no screen reader has been tried, so how a
      screen reader speaks them is **not confirmed**.
      - **line-match word label** (`LineMatchExercise.tsx`, "Word {label}: select to
        connect", an English `aria-label`). **PR 10.** Acceptance: the label's word sits
        in its own language (an accessible name built from a `lang` element, e.g.
        `aria-labelledby`), the render-agreement allowance is removed, and a screen-reader
        check is recorded.
      - **vocabulary Listen button** (`VocabularyRow.tsx`, "Listen: {term}" as `title`
        and `aria-label`). **PR 9.** Acceptance: the term in the accessible name and the
        tooltip carries the course language, the allowance is removed, and a screen-reader
        check is recorded.
      - **modal screen-reader description** (`ModalProvider.tsx`, "Extra information
        about {title}", which ignores `modal.lang`). **PR 9.** Acceptance: the title inside
        the description renders in the modal's language, the allowance is removed, and a
        screen-reader check is recorded.
      - **conjugation screen-reader label** (`ConjugationExercise.tsx`, "Conjugated form
        for {person}"). **Release 2** (typed-answer engines). Acceptance as above.
      - **Also found, not caught by a probe, left as they render:** the vocabulary
        self-test's hidden-word span and its A–Z letter headings show the term with no
        `lang`; AnswerFeedback's screen-reader key lists the differing segments with no
        `lang`; drag-fill-gaps' `labels.blank` is an English string used as an
        `aria-label` inside the sentence's course-language `<p lang>` (mapped as course
        language for that reason). Each goes with its engine or block PR (9–13).
  - **PR 4 — logical properties in course-content code, and guard j. MERGED
    2026-12-13** as [PR 213](https://github.com/lc-elearn/lc-base-template/pull/213), rebase-merged with Ped's go-ahead after Codex's
    independent review. Built on branch `claude/rtl-logical-properties` from `main`
    `0b39510`; plan revision 2
    [`2026-12-12-rtl-pr4-plan.md`](2026-12-12-rtl-pr4-plan.md), approved by Ped on
    2026-12-13 after Codex's review, with decisions P4-1 to P4-12 in principle and binding
    conditions C1–C6; inventory
    [`2026-12-12-rtl-pr4-inventory.md`](2026-12-12-rtl-pr4-inventory.md). It adds no `dir`
    anywhere: nothing renders right to left yet, and RTL acceptance (M1, M2) and the
    keyboard checks (spec §6.6) are not met by it. Four checkpoints, each gated and stopped
    for review before the next, all four closed by Ped (the hashes below are the reviewed
    branch's; their `main` equivalents are under "The merge"):
    - **Checkpoint 1, `50e34de`: the seven conversions** (C9 and T1–T6 in phrase-reorder,
      inline-gap, line-match and select) to start and end. Each resolves to the same side
      in LTR. The browser comparison (widths, themes, portals, focus rings, keyboard
      order) found no difference caused by them; the two it showed were the baseline's
      own rendering variation, shown in an evidence addendum. Ped closed that evidence;
      Codex's later review of the addendum recommended the same closure.
    - **Checkpoint 2, `32754af`: `src/guards/` leaves Tailwind's scan** in `index.css`
      and `debug.css` (P4-12), so guard literals never reach the stylesheet. Main CSS lost
      four stray utilities the guard tests had been shipping, an empty media wrapper, and
      the unused generated `--color-border` declaration; its source definition in
      `app.css` and its debug consumer (`sandbox.css`, through the debug sheet) are
      unchanged. Accepted by Codex and Ped.
    - **Checkpoint 3, `2fe31b8`, `5957cd7` and the correction `ef40eb4`: guard j.**
      The CSS reader (`css-source.ts`) gains each declaration's selector and full at-rule
      context, and `@apply` statements; a syntax-only TypeScript reader (`ts-source.ts`,
      the existing `typescript` parser, no program, no new dependency) finds strings,
      template parts, object keys and style writes with their owners, and a file that does
      not parse fails naming it. Codex's review of `5957cd7` found five gaps (R1–R5), all
      closed in `ef40eb4`, which Codex accepted: theme colours and opacities on side borders, and
      arbitrary positions (checked against Tailwind 4.3.1 with this theme); asymmetric
      style writes; inherited object names such as `constructor`; the keys of `cn()` and
      `clsx()`; style variables resolved by scope. Ped closed Checkpoint 3 on 2026-12-13,
      keeping the colour grammar and its theme-wide test, keeping `perspective-origin` out
      of scope, and accepting `ts-source.ts`'s coverage with the follow-up below.
    - **Checkpoint 4, `dcc23cf`: this documentation.** Codex's review found five
      documentation corrections (guard counts, timings, build attribution, this
      chronology, test claims), made in `6c079bd`, which Codex accepted; Ped closed
      Checkpoint 4.
    - **Guard j's scope:** the `.css`, `.ts` and `.tsx` under `src/exercises/` and
      `src/lo/`, outside tests, test helpers and fixtures: 158 files (18 CSS, 140 TS/TSX).
      **It fails** a physical property or side value, an asymmetric four-value shorthand or
      radius, a side utility (with variants, arbitrary values, theme colours and
      opacities), a class root built at run time, an inline style (a style object, resolved
      by scope in the same file, or a style write), and a `cn()` or `clsx()` key. **It does
      not read**, each limit pinned by a passing test unless said otherwise: transforms, shadows, gradients and
      clip-paths; percentage positions; a single `var()`; a dynamic root shared with
      colours and sizes; style objects from another file, spread or computed; JavaScript
      geometry and arrow keys; classes passed in as props; `perspective-origin` (outside
      the approved properties). **Documented, no test of its own:** a `var` hoisted out of
      a nested block is not followed (`ts-source.ts`'s header); and because colour names
      are a grammar, not a theme lookup, an unknown colour-shaped name fails too (checked
      by hand on 2026-12-13).
    - **The eleven exceptions** (`src/guards/logical-properties-allowlist.ts`, each by
      structural identity, with a category and reason): C1 `centring` (flashcards);
      C2–C7 `chrome` (flashcards and the flip cue); C8 `deferred` until **PR 13**
      (memory-match's audio badge); T7 (two tokens) and T8 `primitive-override` on the
      Select primitive, which **PR 10** reviews whole. An exception cannot move: a stale or
      over-matching entry fails, and so does one moved to another element, sibling,
      selector or condition.
    - **Cost and coverage:** the sweep takes about 63 ms (the TypeScript reader 48 ms of
      it); `bun run guards` went from about 9.1 s to about 10 s of wall time (487 to 872
      tests, test time 1.22 to 1.60 s). Line coverage: the rule table, the sweep and the
      allowlist 100%, `css-source.ts` 96.3%, `ts-source.ts` 95.9%.
    - **Build:** against `0b39510`, every production difference at both bases is one of
      Checkpoint 1's or Checkpoint 2's accepted changes: five intended assets (the
      `InlineTypedGapExercise`, `LineMatchExercise` and `SelectExercise` chunks,
      `PhraseReorderExercise.css` and `main.css`) and 23 that change only through the
      hashed names they reference, `main.js` among them. Checkpoints 3 and 4 change no
      built file. Budget in `docs/TOOLING.md`, "Bundle budget".
    - **Follow-up, non-blocking (Ped, 2026-12-13):** tests for `ts-source.ts`'s scope
      lookup through `for` initialisers, catch bindings and same-named function or class
      declarations, and for the two documented behaviours above that have none. Also
      non-blocking: `CONTRIBUTING.md`'s link to `docs/TOOLING.md`'s coverage heading is
      broken, and was already at `0b39510`.
    - **Routed, not PR 4's:** G1 (the hover card's overflow on the left edge) to **PR 9**;
      G5 (arrow keys in a radio group) to **PR 13**; X1 (line-match's "on the left"
      instruction) to **PR 10**; L1 (chrome a `dir` could reach) to **PR 7**; S1 (the
      pill row's separator hairline) to whoever brings inline-choice to RTL; G4
      (inline-gap's hangs) to release 2. Also outside it: excluding test files elsewhere
      in `src/` from Tailwind's scan.
    - **For investigation only, not PR 4's (found by the Lighthouse comparison below;
      already in `0b39510`, on the debug exercise showcase only):** memory-match's
      face-down cards, whose accessible name does not contain their visible text
      (`label-content-name-mismatch`, 8 nodes); and word-spot's short tokens, under the
      24 px target size (`target-size`, 4 nodes). No fix and no issue yet.
    - **The pull request:** opened 2026-12-13 at head `6c079bd` (tree `153fa1e`); five CI
      checks green. After Codex's review on GitHub its description was corrected without
      a new commit: the change type, `main.css`'s attribution to both checkpoints, and the
      accessibility and visual evidence. Lighthouse 13.6.0 accessibility, `0b39510`
      against the head: `index.html` and `example.html`, desktop and mobile, and
      `example.html` with every section open, 100 in both builds; the debug exercise
      showcase 97 in both, the same nodes; no new finding. Before/after screenshots of the
      four engines, from Checkpoint 1's evidence, were verified independently by Codex
      but **not attached** to the pull request. **No manual screen-reader check was
      performed**; what was checked instead is semantic inspection of the diff, axe in
      the browser suite (three browsers) and the Lighthouse comparison.
    - **The merge:** rebase-merged 2026-12-13 at 19:01 UTC, pinned to `6c079bd`, giving
      `main` `8113740` with tree `153fa1e`, the approved tree. GitHub rebased the nine
      commits; each keeps its tree, its patch (`git patch-id`) and its message:
      `cbc7f50` → `25bee40`, `b7021a5` → `27b7409`, `50e34de` → `d05da64`, `32754af` →
      `a11f781`, `2fe31b8` → `0b55909`, `5957cd7` → `fe832ee`, `ef40eb4` → `f3fb56b`,
      `dcc23cf` → `f067699`, `6c079bd` → `8113740`. After it, `main`'s CI (five jobs) and
      Pages (which deploys on every push to `main`) both succeeded. GitHub deleted the
      remote branch itself (`delete_branch_on_merge`); the local branch and worktree are
      kept.
  - **PR 5 — `RTL_SUPPORTED` and the load-time gate. MERGED 2026-12-14** as [PR 217](https://github.com/lc-elearn/lc-base-template/pull/217),
    rebase-merged with Ped's go-ahead after Codex's final review: `main` `c951a41` →
    `00b62c4`, tree `d5f43c9` (the approved head `be9ce61`'s tree); every reviewed commit
    landed with the same patch, and the branch's synchronising merge commit was left out,
    as linear history requires. All five CI jobs and the Pages build and publish passed on
    `main`, the live site loads, and Codex's post-merge review passed. GitHub deleted the
    remote branch on merge. Plan revision 2
    [`2026-12-13-rtl-pr5-plan.md`](2026-12-13-rtl-pr5-plan.md), approved by Ped on
    2026-12-13 after Codex's independent review, with Codex's corrections incorporated
    and decisions P5-1 to P5-4. Branch `claude/rtl-pr5-gate` from `main` `0ec120b`
    (deleted on merge). Three checkpoints, each stopped for review. **Handover, now a
    historical record:** [`rtl-pr5-handover.md`](rtl-pr5-handover.md).
    - **CP0, the plan: closed** by Ped on 2026-12-13 after Codex's review (`6d42764`).
    - **CP1, the supported-engine list: closed** by Ped on 2026-12-13 after Codex's
      review of the corrective commit (`d349418`, then `7bba194`). `RTL_SUPPORTED` (empty) and
      `RTL_SUPPORTED_DOC` in `src/config/exercise-types.ts`; the
      [`RIGHT-TO-LEFT.md` "Supported engines"](RIGHT-TO-LEFT.md#supported-engines)
      section, whose marked region `bun run docs:rtl-engines` writes from the list
      (`src/docs/rtl-engines.ts`, `scripts/rtl-engines-doc.ts`); tests R0 and D1–D5. No
      load-time check yet. Codex's review of `d349418` held it on one defect (B1: the
      section boundary missed indented, tab and Setext headings and fenced examples);
      the corrective commit reads boundaries through markdown-it's parse, with regression
      tests and a file-safety check, and Codex accepted it.
    - **CP2, the gate in `loadExercise`: closed** by Ped on 2026-12-14 after Codex's PASS
      (`951f331`). Pre-PR verification (V1 build classification, V2 WebKit
      palette-board, full gate) run on 2026-12-14 and passed Codex's final pre-PR review;
      `main` (`c951a41`) then merged into the branch with Ped's approval; details in the
      handover. `src/lo/rtl-gate.ts` (`rtlGateMessage`, `RtlPolicy`); `assembleLo` takes a
      trailing policy whose default is the course's `TARGET_DIR` and `RTL_SUPPORTED`, and
      both readers pass none; the check runs after the envelope and before the engine
      schema. Synthetic `ar`, `fa` and `es` courses in `src/lo/fixtures/`; tests W, M, S,
      O, X, L and H. **Follow-up, separate:** the stale comment on `TARGET_DIR` in
      `src/lib/lang.ts` ("Nothing renders it yet"), which predates PR 5.
      **Follow-up, separate docs PR after PR 5 (Ped, 2026-12-14): document the
      Claude–Codex workflow in the repo** — roles, the checkpoint loop (gate, docs drift
      check, commit, push to the feature branch, SHA check, handover, stop), corrective
      commits, Git guardrails and the handover template, in one CONTRIBUTING section with
      a pointer from AGENTS.md and the `before-pr` skill, so sessions inherit it without
      conversation handovers.
      **Follow-up, separate PR after PR 5 (Ped, 2026-12-14): CULP notes checked by
      meaning, not bytes.** A tool outside the repo's commands ran Prettier over
      `docs/culp-syllabi/` (excluded in `.prettierignore`): quotes, emphasis and table
      padding changed, and `culp-syllabi.test.ts` failed on a single-quoted
      `document_date`. Plan: read frontmatter with the `yaml` dev dependency, format the
      folder once and drop it from `.prettierignore`, reword the README rule; details in
      [`rtl-pr5-handover.md`](rtl-pr5-handover.md).
      **Follow-up, separate docs PR:** spec §1 says an Arabic course "cannot use the
      other ten" and §3 lists "text-entry", while the registry has fifteen engine keys,
      so nine would stay unsupported after the six M1 engines.
    - `RTL_SUPPORTED` ships empty; the showcase's handling of unsupported engines is PR 6's
      (spec §5.7). Pushing, the PR and the merge each had Ped's go-ahead. **Follow-up, a separate
      docs PR after PR 5** (Ped, 2026-12-13): thirteen drifts found by a read-only audit of
      the Markdown docs on 2026-12-13, none caused by PR 5 — the listen-along spec's status
      (merged as PR 154); ROADMAP item 1's status, its "no `dir`" claim, its importer count
      and its second copy of the bundle headroom; DESIGNER's "nine" guards; TOOLING's single
      happy-dom file (16 opt in; `vite.config.ts`'s comment says the same) and its plugin
      list without `langMapPlugin()`; STRUCTURE's `scripts/` table and `.github/` row;
      ORGANIZATION's CODEOWNERS excerpt and CONTRIBUTING's owned-paths list without
      `text-integrity-examples.json`; and the pre-push hook's "~1s".
  - **Keyboard order and input direction — SPECIFIED 2026-12-11, not implemented, not
    verified**: spec
    [§6.6](../specs/2026-12-08-rtl-design.md#66-keyboard-order-and-input-direction).
    Binds every engine and block PR (10–13, and the typed-answer engines in release 2);
    its checks 1–6 are for the typed-answer engines and sit in spec §9.5's acceptance
    table. PR 2's language spans do not satisfy them.
  - **PR 6 — profiles and isolated builds. IN PROGRESS, not merged**: branch
    `claude/rtl-pr6-profiles` (pushed, last commit 2026-12-18, no pull request yet). Its plan,
    `docs/process/2026-12-14-rtl-pr6-plan.md`, is on that branch only and holds the
    checkpoint status; each later checkpoint, the pull request and the merge need Ped's
    go-ahead.
  - **Not started, each needs Ped's go-ahead** (spec §10 table, dependencies in §14.3):
    PR 7 the Arabic starter content; PR 8 fonts and tokens; PR 9 content
    blocks; PRs 10–13 the engines wave by wave; PR 14 author guidance. Then publishing the
    RTL site (spec §5.6), M2 and M3.
  - **Visible on GitHub Pages:** not before PR 6 (profile), PR 7 (starter content) and
    Ped's publishing go-ahead; from PR 7, a local build of the starter only.
- **E68 — lesson presentation fixes from the Reading Baudelaire review. DONE 2026-12-21** ([PR 225](https://github.com/lc-elearn/lc-base-template/pull/225)). Spec [`docs/specs/2026-12-21-lesson-presentation-design.md`](../specs/2026-12-21-lesson-presentation-design.md). P1 `--emphasis` (Cambridge purple, 4.5:1 or better on the page, card, popover and muted, both themes) for `<em>` and `<strong>` in paragraphs, lists and table cells, not inside controls or on bold control names; P2 a hover card with a title and one line reads on one row, with an arrow; P3 an intro image `caption` and a text block `caption` (inline rich text, UI language; guard i and the target sweep know them); P4 the ☰ panel shows "navLabel: label", or the label alone when it starts with the navLabel; P5 an information icon before popup links; P6 more than five sections keep the ☰ menu to 1024px. The example lesson shows P2, P3 and P5 (`e2e/lesson-presentation.spec.ts`). **Not in scope:** proposal 224, E64, `<sup>` in rich text. **Follow-up:** the hover card's nudge is not RTL-aware (pre-existing); since 2026-12-22 a popup long enough to scroll clips such a card, so an RTL reader has to scroll sideways to it. **Next:** the French template update.
- **E69 — a text with its questions, glossary and translation (`annotated-reading`). DONE 2026-12-23** ([PR 229](https://github.com/lc-elearn/lc-base-template/pull/229)). Spec [`docs/specs/2026-12-22-annotated-reading-design.md`](../specs/2026-12-22-annotated-reading-design.md), plan [`2026-12-22-annotated-reading-plan.md`](2026-12-22-annotated-reading-plan.md). Closed issue 224. **Next:** the French template update. Optional, from the review: keep the text when the engine fails to load; print a long text in full; say in the hint error that a space before a note counts. The JavaScript cap is raised to 145 kB for it (2026-12-22). **Verify:** the tests in spec §9 pass.
- **Long popups were cut off and did not scroll. DONE 2026-12-22** ([PR 228](https://github.com/lc-elearn/lc-base-template/pull/228)). `src/components/ui/dialog.tsx` sets no maximum height, so a popup taller than the window lost its title, close button and last lines (seen at 1280 × 900 on French's **Au lecteur** translation, 1084px tall). `ModalProvider` now caps the height and `ModalBody` scrolls the text; popups that fit are unchanged (rich-text spec §8). A hover card inside a scrolling popup keeps to the popup's width. **Verify:** `e2e/long-popup.spec.ts`, and `e2e/debug/long-popup-hover.spec.ts` on a `DEBUG=1` build. **Next:** the course template updates carry it.
- **Keyboard focus in the shared exercise parts. DONE 2026-12-23** ([PR 230](https://github.com/lc-elearn/lc-base-template/pull/230)). From the keyboard pass on pull request 229, which left these out. Show answers and Reset remove themselves, and a completed Check disables itself, so keyboard focus dropped to the page: the footer row now takes it (`src/exercises/lib/useKeptFocus.ts`), for a keyboard press only. `TabsContent` draws the shared focus outline by default (`TabSet` already added it; a bare one, as in `annotated-reading`, did not). A stacked answer on two lines starts at the start edge. New label `exerciseActions`. **Verify:** `e2e/exercise-footer-focus.spec.ts`, and its namesake in `e2e/debug/` on a `DEBUG=1` build. **Not checked:** a real screen reader. **Next:** the course template updates carry it.
- **WebKit undid a keyboard seek in the sequence player. FIXED 2026-12-23.** With the scrubber focused, a key such as PageUp moved the audio, and WebKit (Safari's engine) could then put it back. The seek waits for its clip to load; meanwhile React restored the scrubber to the old time, and the `change` event WebKit fires after the key could ask for that old time again. `SequenceAudioController` now shows where a keyboard seek is going until the clip is ready (`seekTarget`), so there is no old time to ask for. Found during RTL PR 6 (E67), which it was blocking. **Verify:** `src/components/audio/SequenceAudioController.keyboard-seek.test.tsx`, and the K1 test in `e2e/debug/sequence-scrub.spec.ts` on a `DEBUG=1` build; the fault was intermittent, so repeat K1 in WebKit. **Not checked:** Safari itself, or a screen reader. **Next:** the course template updates carry it.
- **Issue 223 — course language inside lesson prose. Already supported; confirmed 2026-12-21** ([PR 227](https://github.com/lc-elearn/lc-base-template/pull/227); issue closed). `<span lang>` (RTL work) works in `prose`, `intro` and tabs text, round a whole stanza with hover terms, popup links and `<br>` (test in `src/lo/blocks/block-renderers.test.tsx`; `fr` added to `src/build/lang-baseline.json` for it). No block-level `lang` added: one mechanism, and `grammar` already marks a whole block. Author note in `CONTRIBUTING.md`. **Next:** the French template update carries it.
- **E16 — after the organisation move, file `ORGANIZATION.md` under `docs/process/`.**
  Once steps 1–9 are done it is a record, not a guide; course repos inherit the file,
  so moving it keeps their top-level docs to what a course needs. Fix the links that
  point to it (`md-links` will name them).

Tracked elsewhere from the same check, both since done: the coverage rule in CI
(E8, done 2026-10-14) and E1 (done 2026-10-21). **CC BY-NC 4.0 confirmed** as the content
licence by the maintainer, 2026-10-14 (handover §4). The same day, CONTRIBUTING gained a
bold rule (pointed to from LICENSE and AGENTS.md): only media we made or may share —
no textbook-CD audio, no web images without an open licence. E4's guide leads with it.

**Lighthouse, 2026-10-13 (`6290f20`)** — the first audit since `a6e11a4` (2026-07-11).
Built site under `vite preview` (gzip on), Lighthouse 12.8, mobile = simulated slow 4G
with 4× CPU, three runs averaged. Accessibility, Best Practices and SEO **100** on
`index.html` and `example.html`, mobile and desktop; desktop Performance 100.

| Mobile         | before F3 (`a2c468f`)        | now (`6290f20`)              |
| -------------- | ---------------------------- | ---------------------------- |
| `index.html`   | 98 · LCP 2.16 s · FCP 1.77 s | 97 · LCP 2.31 s · FCP 1.96 s |
| `example.html` | 97 · LCP 2.25 s · FCP 1.80 s | 96 · LCP 2.40 s · FCP 1.95 s |

CLS ≈ 0 and TBT < 40 ms throughout. LCP passes < 2.5 s, by 0.1 s on `example.html`;
FCP misses < 1.5 s, and already did before F3, which cost ~0.15 s and one point. The
hero is preloaded with `fetchpriority="high"`: 85% of its LCP is render delay. Levers,
none a handover blocker: the one render-blocking stylesheet (~300 ms estimated), and
41% (~55 KiB) of `main-*.js` unused at load — the tabs Select and every LO's JSON, so
lazy-loading the Select or per-LO chunking (Deferred) both cut it. A single run once
read 92 / LCP 2.9 s: noise, so average several. **Re-run on the first real course**:
`example.html` has placeholder content and an SVG hero, and a photo hero weighs more.

---

## F. Composite UI blocks — F1, F2a, F3, F4 and F5 done

Reusable components authors drop into LO pages through config. Brainstorm decisions,
the slice-1 scope and the open list live in
[`docs/specs/2026-10-07-tabs-block-design.md`](../specs/2026-10-07-tabs-block-design.md) §2.

- **F1 — `tabs` block, text only. DONE 2026-10-07** (`feat/tabs-block`). Plan:
  `2026-10-07-tabs-block-plan.md`.
- **F2a — media in a tab. DONE 2026-10-07** (`feat/tabs-media`). Portrait or figure
  image, audio player, Show/Hide transcript (`<details>`). Spec
  `2026-10-07-tabs-media-design.md`, plan `2026-10-07-tabs-media-plan.md`.
- **F2 — remaining panel entries:** callout; transcript in the popup
  (`{ "modal": id }`); media as a standalone block. Verify: each entry in the example LO,
  guards b–h green. (The exercise by folder ref was built instead as the exercise set,
  E57: [`2026-11-11-tab-exercises-design.md`](../specs/2026-11-11-tab-exercises-design.md).)
- **F3 — phones. DONE 2026-10-13** (`22b637d`, docs `d72cd02`, `2d6f10c`). Below the block's
  `@3xl` container width (48rem) the tab row is hidden and the vendored shadcn `Select`
  stands in, sharing one `value` with the tabs; the narrow stack is gone. First built at
  `@xl` (36rem), where the example's four tabs wrapped between 36rem and ~43rem, so the
  switch moved up (maintainer); a lesson whose tabs outgrow 48rem wraps again, and the
  fix then is to measure the row (`TabSet.tsx` header, `TabsBlock.tsx` before E57). JS 113.63 → 135.45
  kB (Base UI Select and Floating UI join `main-*.js`; the select exercise had them
  only lazily), so the maintainer raised the JS cap 120 → 140 kB. CSS 18.09 → 18.03 kB.
  Browser: 320, 375, 768, 820, 840, 880, 1024 and 1440, light and dark: no sideways
  scroll (popup open included), dropdown up to 820 and the row, on one line, from 840; mouse and keyboard-only choice,
  focus back on the trigger, state kept across a resize both ways, axe clean on the
  block, no console errors. The wide row's computed styles match `main` exactly.
- **F4 — `ui-showcase.html`. DONE 2026-10-13** (`feat/ui-showcase`). Behind
  `DEBUG_ENTRY_FILES`; absent from `bun run build`, present under `DEBUG=1`, base-aware
  under `BASE_URL=/course/`. One section per registered block type, each shown both
  `plain` and as a `card`: the example LO's own blocks first, an authored fixture only
  for a type the example lacks (`prose`), then the missing presentation as a flipped
  copy (`src/ui-showcase/block-groups.ts`). Every item renders through `LoBlock`, now
  extracted from `lo-page-sections.tsx` so the course page and the showcase share one
  path. `src/ui-showcase/` is kept out of `main-*.css` like the other debug folders (CSS
  unchanged at 18.09 kB). Browser: 375 and 1440, light and dark, no sideways scroll, no
  console errors, axe clean. (It first reported `landmark-unique`: the grammar table's
  scroll `region` appeared twice under one caption. Fixed at the source, 2026-10-13: a
  rich-text table's scroll container is now `role="group"`, which is not a landmark.)
- **F5 — `sources` block. DONE 2026-10-12** (references list: grouped, print/web
  icon, rich-text citation, optional note), for the legacy LOs' "Sources" pages. Plan
  `2026-10-12-sources-block-plan.md`. Gate green, CSS unchanged, JS +0.91 kB. Browser:
  320, 375, 768, 1024 and 1440 in both themes, axe clean (see "Next" above).
- **F6 — further components** (tabs spec §2, "Further components"): word gloss and
  reveal box; slider and resizable wait for a lesson that needs them. **Decision
  needed** before any build: the word gloss may already be covered by the §D17 hover
  cards. Verify: each one built in the example LO, guards b–h green.
- **Budget:** headroom is in `docs/TOOLING.md`; the next F2 entry likely needs per-LO
  chunking or build-time rich-text parsing first.

---

## Deferred on purpose — each with a wake-up trigger

Not forgotten. Decided.

| Item                           | Trigger to pick it up                                                                                                                                                                                                                                                                                                                               |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Per-LO chunking (§5.4)         | **~a dozen LOs.** Eager `import.meta.glob` means every page bundles every LO's JSON. Harmless at one. Measure each new LO against the JS budget (`docs/TOOLING.md`, "Bundle budget") — headroom at one LO is small (current figure in that section), so this may wake before a dozen. Parsing rich text at build time is the other lever (TOOLING). |
| Rich text: §12 leftovers       | Someone actually needs it. Inline rich text + popups shipped 2026-08-04; block entries (lists, tables, the audio player) in prose AND popups shipped 2026-10-06 (spec §14). Still unbuilt from §12: rich text in exercise content, deep-linking a popup, nested popups.                                                                             |
| Conjugation v2 choice mode     | Someone wants tap-to-answer verb tables. View path unbuilt; refused at load since E42, so a learner never sees the notice.                                                                                                                                                                                                                          |
| Reading short-answer questions | Someone wants typed answers in a reading passage. v1 shipped MCQ + true/false only; short-answer parked (`2026-07-03-exercise-engines-buildlist.md` §3).                                                                                                                                                                                            |

Exercise types not yet in any queue are parked, tiered by the infrastructure each
needs, in [`FUTURE_EXERCISE_IDEAS.md`](FUTURE_EXERCISE_IDEAS.md). Larger work beyond this
queue, right-to-left languages first, is in [`docs/ROADMAP.md`](../ROADMAP.md).

### Two small known edges (§5.7)

The footer-placeholder edge is **CLOSED** (2026-09-09, `d863465`): `Footer.tsx` no longer
ships the "later Phase C part" note, the whole `FOOTER_LINKS` array is gone — all three
rows, not only the two dead ones — and `footer.config.ts` makes `href: '#'` fail the
build, so it cannot return. Two remain:

- A **typo'd slug in dev** (`/greetigns.html`) renders the landing page rather than 404ing.
  Deliberate: owning that means owning Vite's dev 404 behaviour. Recorded in `TOOLING.md`.
- Landing-page chrome words ("Lessons", "Start learning") are hardcoded in the components,
  not in `ui-strings.ts`, because that schema requires every key and adding landing keys
  is a contract change nobody has needed.

---

## Done recently (so a new session does not redo it)

| Date       | Commit    | What                                                                                                                                                                                             |
| ---------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2026-09-03 | `6c62d6d` | LICENSE added — MIT code + CC-BY-4.0 content (buildlist 28)                                                                                                                                      |
| 2026-09-03 | `2104d13` | content licence changed to **CC BY-NC 4.0**, swept through every doc                                                                                                                             |
| 2026-09-03 | `f3f432e` | `main` stays open by decision; protection reframed as a pre-share gate                                                                                                                           |
| 2026-09-03 | `ef9ec8f` | exercise showcase **opt-in per build** — no longer ships (buildlist 17b)                                                                                                                         |
| 2026-09-03 | `2e3e4bd` | this TODO.md added as the live worklist; stale claims corrected                                                                                                                                  |
| 2026-09-03 | `c239fa8` | **guard c — asset-path** (buildlist 21): `src/guards/` created, 21 tests                                                                                                                         |
| 2026-09-03 | `4367d31` | **guard d — asset-existence** (buildlist 22), 11 tests                                                                                                                                           |
| 2026-09-07 | `891511c` | **guard b — naming + render-mirror** (buildlist 20), 17 tests                                                                                                                                    |
| 2026-09-07 | `22757f5` | **guard e — registry completeness** (buildlist 23), 30 tests                                                                                                                                     |
| 2026-09-07 | `0891e27` | guard f **survey** banked in §A-f — the rule, not the guard yet                                                                                                                                  |
| 2026-09-07 | —         | GitHub **template repository** box ticked (buildlist 33), verified                                                                                                                               |
| 2026-09-07 | see A8    | `bun run guards` fast subset added (buildlist 31 closed)                                                                                                                                         |
| 2026-09-07 | `df6c987` | **guard f — token integrity** (buildlist 24), 27 tests + shared reader                                                                                                                           |
| 2026-09-07 | `69c254b` | **guard g — CSS layer discipline** (buildlist 25), 21 tests                                                                                                                                      |
| 2026-09-07 | `99cd77d` | **guard h — semantic DOM over rendered output** (buildlist 26), 84 tests                                                                                                                         |
| 2026-09-08 | `8c95085` | **DESIGNER / STRUCTURE / AGENTS** written (buildlist 29); §B closed                                                                                                                              |
| 2026-09-08 | `f06295a` | **`bun run docs:tree`** + freshness test (buildlist 30), 8 tests                                                                                                                                 |
| 2026-09-08 | `99825af` | README + CONTRIBUTING now link the three new books                                                                                                                                               |
| 2026-09-08 | `0bcd7d7` | markdown **link-existence check** added (`src/docs/md-links.ts`)                                                                                                                                 |
| 2026-09-08 | `c5dd291` | **debug sandbox** — palette / type / icons (buildlist 16), 10 tests                                                                                                                              |
| 2026-09-08 | `4029c9a` | **sandbox docs hub** — markdown→HTML (buildlist 18), 26 tests                                                                                                                                    |
| 2026-09-09 | `23f1d15` | §D opened, branch protection renumbered to §E                                                                                                                                                    |
| 2026-09-09 | `d863465` | **footer defect fixed** — schema-validated config; `href: '#'` now fails the build                                                                                                               |
| 2026-09-09 | `4c70955` | footer assets downscaled 264→52 KB, ratio-normalised, sprite marks themeable                                                                                                                     |
| 2026-09-09 | `dad0428` | **preset drift fixed** — `--success` back-ported to all three presets + parity test                                                                                                              |
| 2026-09-09 | `c06a595` | `--footer` surface + six derived crest tokens                                                                                                                                                    |
| 2026-09-09 | `6c6d429` | lockup, imprint marks and social row                                                                                                                                                             |
| 2026-09-09 | `999176c` | `footer.css` — editorial colophon, crest in both themes                                                                                                                                          |
| 2026-09-09 | `52e4ca4` | band kept mint; the two footer columns share a baseline                                                                                                                                          |
| 2026-09-10 | `40f4e1b` | mark and social rows share one width, so both edges flush                                                                                                                                        |
| 2026-09-10 | `8e8ec94` | icon ink flushed; marks get the social hover + a focus ring they lacked                                                                                                                          |
| 2026-09-10 | `eac73fc` | `prefersReducedMotion` extracted to `src/lib/` — BackToTop is consumer two                                                                                                                       |
| 2026-09-10 | `683d1ce` | **`BackToTopButton`** (§D4) — observer deleted, not fixed; unmounted, D2 mounts it                                                                                                               |
| 2026-09-10 | `97a5b4b` | landing page's Lessons heading id now comes from `headingId`, not a literal                                                                                                                      |
| 2026-09-10 | `8e3c49f` | **`BackToTopButton` mounted** (§D2) — one per section + the Lessons grid                                                                                                                         |
| 2026-09-10 | `8b26e36` | in-page nav animates — one `scroll-behavior` on `<html>`, reduce-guarded                                                                                                                         |
| 2026-09-10 | `008b082` | back-to-top fades both ways, 3600ms in / 300ms out, after two wrong mechanisms                                                                                                                   |
| 2026-09-11 | `7e22990` | `presentation: 'plain'` blocks; the **introduction is no longer an accordion**                                                                                                                   |
| 2026-09-11 | `6310dad` | **guard d saw nothing under `image.src`** — nested asset paths now collected                                                                                                                     |
| 2026-09-11 | `2592827` | **`outcomes` block** — ticked outcome list beside an illustration, split at `lg`                                                                                                                 |
| 2026-09-11 | `f90ac40` | **`intro` block type** — rule down the leading edge; the intro's callout dropped                                                                                                                 |
| 2026-09-14 | `d272093` | Header's mobile panel documented as a **disclosure, not a dialog** — no trap owed                                                                                                                |
| 2026-09-14 | `ad627ce` | D5 bundle **attributed by sourcemap** — data recorded, no fix attempted                                                                                                                          |
| 2026-09-14 | `e4b10b4` | **course mark in the header**; guard d now sweeps `course.config.ts`                                                                                                                             |
| 2026-09-14 | `1ca5f3b` | course mark **masked, not `<img>`** — it was invisible in dark                                                                                                                                   |
| 2026-09-14 | see below | **vocabulary before grammar** in the example; per-term audio on the word list                                                                                                                    |
| 2026-09-14 | `7d6216d` | vocabulary row **clickable end to end**, delegating to its speaker button                                                                                                                        |
| 2026-09-14 | see below | page ground is **`--paper`, not white** — off-white for dyslexic readers                                                                                                                         |
| 2026-10-05 | —         | header **scroll-spy deferred** to a later version (§D6 → "Deferred on purpose")                                                                                                                  |
| 2026-10-05 | —         | **JS budget raised to < 100 kB** gzipped; one home in `docs/TOOLING.md` (§D5)                                                                                                                    |
| 2026-10-05 | `e4c9fe0` | **LO hero banner** — full-bleed, holds the `<h1>`, band fallback (§D9)                                                                                                                           |
| 2026-10-05 | —         | header **scroll-spy reopened** — out of "Deferred on purpose", back on §D6 as next                                                                                                               |
| 2026-10-06 | see §D6   | header **scroll-spy** — highlight follows the section on screen; hash-load parity fixed                                                                                                          |
| 2026-10-06 | see §D6   | **header a11y audit** — one forced-colours-safe focus outline, five fixes                                                                                                                        |
| 2026-10-06 | `d72c02f` | **rich-text block entries** — lists, tables, audio player; JS budget < 105 kB                                                                                                                    |
| 2026-10-06 | `a82ef49` | **a11y follow-ups (§D10)** — speaker 24px floor, sandbox outline + code regions, AA pair                                                                                                         |
| 2026-10-06 | `b0c3d42` | **one page frame (§D11)** — 72rem frame, 60ch measure, 48rem exercise track, breakout                                                                                                            |
| 2026-10-06 | —         | **§D6 closed** — sparse one-LO landing page left as is; it fills as LOs are added                                                                                                                |
| 2026-10-07 | see §F    | **`tabs` block (§F1)** — shadcn/Base UI tabs, plain or card; budgets JS < 110, CSS < 18                                                                                                          |
| 2026-10-07 | see git   | **one `Callout`** — tinted info/success/warning/danger; all instruction boxes + sandbox use it                                                                                                   |
| 2026-10-07 | see §F    | **tab media (§F2a)** — portrait/figure image, audio, Show/Hide transcript; JS 109.13 kB                                                                                                          |
| 2026-10-07 | see §D12  | **full-width exercises (§D12)** — instruction box + 8 engines span the column                                                                                                                    |
| 2026-10-07 | `8cc7e2f` | **Reset contrast** — `--destructive-text`, 5.48 / 5.08:1; sandbox Buttons section                                                                                                                |
| 2026-10-08 | `3b8f415` | **amber transcript toggle** with a `::details-content` slide; CSS 17.95 kB                                                                                                                       |
| 2026-10-08 | `0b2eb8f` | **cascade-layer order** declared first in every HTML entry (DEBUG build bug)                                                                                                                     |
| 2026-10-08 | `db4e238` | **conjugation full width** — one column, inputs grow with it (maintainer's call)                                                                                                                 |
| 2026-10-08 | `09945e4` | **reading image** — one grey card, text left / image right, questions full width (§D12)                                                                                                          |
| 2026-10-08 | `81c942c` | **hand cursor** on every enabled button (Tailwind preflight reset it); CSS 17.98 kB                                                                                                              |
| 2026-10-08 | `3679fae` | **flashcards study stage** — centred deck, result circles, direction switch (§D12)                                                                                                               |
| 2026-10-08 | `f6b11ba` | **speakers doubled** — 27 → 54px stand-alone (flashcards 56, memory-match 48); 36px inline in text                                                                                               |
| 2026-10-08 | `035f2d7` | **rows centre on the bigger speakers** — text-entry, vocabulary, rich-text tables, 0px off                                                                                                       |
| 2026-10-08 | `c16e781` | **reading image edge to edge** — 532 × 355 on an LO column, exactly the intro's                                                                                                                  |
| 2026-10-08 | `f6af9b7` | **placeholders print their size** — supply (2×) and largest shown size, per slot                                                                                                                 |
| 2026-10-08 | `47cf9bf` | **size labels restyled** — small top-right plate in the info alert's style, with the path                                                                                                        |
| 2026-10-08 | `c475fe9` | **vocabulary summary + sort** — "You will learn" alert, Semantic / Alphabetical (A→Z, Z→A); JS < 120 kB                                                                                          |
| 2026-10-08 | `378ffa8` | **vocabulary intro quote** — optional `05-intro` block under the heading (list it in lo.json to show it)                                                                                         |
| 2026-10-08 | `8f947a0` | **grammar intro + image** — `06-intro` under the Grammar heading; `intro` takes an optional image (outcomes split, 532 × 355)                                                                    |
| 2026-10-08 | `5376189` | **exercises intro + image** — `07-intro` under the Exercises heading, same split as the grammar intro                                                                                            |
| 2026-10-08 | see git   | **sandbox: every icon and image** — lucide icons under the sprite; new Images section; both kept complete by a scan test                                                                         |
| 2026-10-08 | `54b664b` | **intro image on top on a phone** — `flex-col-reverse` below `lg`, DOM still text-first (§D13)                                                                                                   |
| 2026-10-08 | `5106807` | **accordion bodies 8px top padding** — vocabulary summary and instructions box drop their own margin (§D13)                                                                                      |
| 2026-10-08 | `b2cbb41` | **every engine full width** — last four off the 48rem track; the track removed (§D13)                                                                                                            |
| 2026-10-08 | `1c57985` | **conjugation + answer pills on a phone** — pronoun above input, pills stack below 30rem (§D13)                                                                                                  |
| 2026-10-08 | `9e0de04` | **phrase-reorder on a phone** — phrase under its prompt below 30rem (§D13)                                                                                                                       |
| 2026-10-08 | `181d0e4` | **destructive button contrast** — variant uses `--destructive-text`; Reset's override gone (§D13)                                                                                                |
| 2026-10-08 | `2cac630` | **memory-match card size** — 2 → 4 columns at a 30rem exercise width, deck capped at 65rem; 251px cards at 1440 (§D14)                                                                           |
| 2026-10-08 | `bc2a829` | **typed-answer feedback** — hint naming the error first, the answer on the second wrong Check (§D15)                                                                                             |
| 2026-10-08 | `77199ba` | **feedback highlight colour** — the revealed answer's `<mark>` is Cambridge Light Blue (`bg-callout-info`) (§D15)                                                                                |
| 2026-10-08 | `7960573` | **hero label top-right** — hero.svg fills the banner; the label hangs 12px from its top-right corner (§D14)                                                                                      |
| 2026-10-08 | `2c61379` | **memory-match speaker on small cards** — scales to 36px under a 10rem card, clear of the word (§D14)                                                                                            |
| 2026-10-09 | `d347a79` | **rich-text links** — `<a href>` opens in a new tab with an external icon; the example intro links the debug pages                                                                               |
| 2026-10-09 | `dd14a03` | **hover cards** — `.hover-term` + `hovers/<id>/hover.json`, path drawn as a tree; hover, focus, tap (§D17)                                                                                       |
| 2026-10-09 | `a099070` | **hover card by keyboard** — Enter closes a focus-opened card; open while focus or hover holds it (§D17)                                                                                         |
| 2026-10-09 | `6f165e8` | **revealed-answer mark** — bold, `--primary` underline, opaque tint; lazy `answer-feedback.css` (§D14/§D15)                                                                                      |
| 2026-10-09 | `9ff073e` | **inline-gap feedback hangs** — no longer widens the blank; inside the row, clear of its neighbour (§D14/§D15)                                                                                   |
| 2026-10-09 | `93f0545` | **progress meter** — french's ProgressDots as `ProgressMeter` in nine engines; dot or course icon (§D18)                                                                                         |
| 2026-10-09 | `58c63cb` | **progress meter, the last four** — memory-match, word-order, word-spot, phrase-reorder (§D18)                                                                                                   |
| 2026-10-09 | `511c3cf` | **Show answer and the meter** — the meter counts only the student's own correct answers (§D18)                                                                                                   |
| 2026-10-09 | `acdcb3a` | **reorder meters on Check** — word-order and phrase-reorder no longer count live (§D18)                                                                                                          |
| 2026-10-09 | `b29db0c` | **Check hover contrast** — hover pulls `--success` toward `--foreground`: 6.02 / 6.62:1 (§D14)                                                                                                   |
| 2026-10-09 | `737ab59` | **hover term in the debug pages** — a plain link and a hover term in the showcase and sandbox (§D14)                                                                                             |
| 2026-10-09 | `abc5a3e` | **hero label bottom-right** — below 1024px, clear of the title (§D14)                                                                                                                            |
| 2026-10-09 | `135fc25` | **docs hub tables** — each a focusable, named scroll region (§D14)                                                                                                                               |
| 2026-10-09 | `239d335` | **flashcards flip cue** — 7rem Warm Blue corner triangle (`--flip-cue`), pointer icon and "Tap to flip" inside; faces on Again / Got it                                                          |
| 2026-10-12 | `43f1562` | **flip icon** — 1.75rem, centred over "Tap to flip" (§D19)                                                                                                                                       |
| 2026-10-12 | `ba685e9` | **flashcards Reset and faces** — the shared Reset; faces without rings (§D19)                                                                                                                    |
| 2026-10-12 | `9907be8` | **flashcards circles** — meter-sized, faces centred; the row hops when all Got it (§D19)                                                                                                         |
| 2026-10-12 | `0064c70` | **no Show answer** — the card flips; the rating row is reserved, hidden until the flip (§D19)                                                                                                    |
| 2026-10-12 | `022611c` | **Clear saved progress** — Reset keeps memory; a confirm-first button forgets it (§D19)                                                                                                          |
| 2026-10-12 | `5e930f4` | **flashcards instructions** — tap the card, Reset; saved-progress decks explain it (§D19)                                                                                                        |
| 2026-10-12 | `0c2f2b6` | **sandbox at 320** — the Alerts intro's source path wraps; no sideways scroll (§D14)                                                                                                             |
| 2026-10-12 | `7d9f72e` | **flip cue on memory cards** — the shared FlipCue, scaled to the card (§D20)                                                                                                                     |
| 2026-10-12 | `e53e954` | **Tap to flip in instructions** — flashcards and memory-match name the corner, with its pointer (§D20)                                                                                           |
| 2026-10-12 | `77399b8` | **flip cue, smaller and Light Blue** — quarter-card corner, icon only; plain pointer in the instructions (§D20)                                                                                  |
| 2026-10-12 | `f0019e7` | **memory-match footer** — the shared row: Show answer and Reset with their glyphs (§D20)                                                                                                         |
| 2026-10-12 | `d4e9449` | **memory-match Show answer after two misses** — french-lo-1's rule (§D20)                                                                                                                        |
| 2026-10-12 | `f8b471b` | **memory-match instructions** — name Show answers and when it appears (§D20)                                                                                                                     |
| 2026-10-12 | `3462076` | **Show answers** — the reveal button's default label, as in french-lo-1 (§D21)                                                                                                                   |
| 2026-10-12 | `9a3b226` | **reveal after two failed Checks** — word-order, phrase-reorder, drag-fill-gaps (§D21)                                                                                                           |
| 2026-10-12 | `9e7dac4` | **showAnswersAfter** — one tunable Show answers rule for every engine (§D21)                                                                                                                     |
| 2026-10-12 | `8381a85` | **pre-push hook** — guards then tests before every push; forks start with Actions off (§E2)                                                                                                      |
| 2026-10-12 | `ce9ccf9` | **`docs/ORGANIZATION.md`** — plan for the `lc-elearn` organisation, one repo per course (§E2)                                                                                                    |
| 2026-10-12 | `b09d542` | **team workflow handover** — decisions and the ordered next steps; code-only review in ORGANIZATION (§E2)                                                                                        |
| 2026-10-12 | `d1e301f` | **`sources` block** — grouped references, print/web icon, rich-text citation and note (§F5)                                                                                                      |
| 2026-10-13 | see git   | **docs drift sweep** — stale hashes, figures and links corrected (branch `docs/drift-2026-10-13`)                                                                                                |
| 2026-10-13 | see git   | **GitHub repo link** — both debug pages' nav links the source, new tab, says so                                                                                                                  |
| 2026-10-13 | see git   | **sources redesign** — groups as cards side by side, heading rule, divided entries, icon chip; CSS cap 19 kB (§F5)                                                                               |
| 2026-10-13 | see git   | **outcomes as an info callout** — lead as title, 50:50 beside a framed image, as french-lo-1 (spec 2026-09-11 §3)                                                                                |
| 2026-10-13 | `22b637d` | **tabs on phones** — dropdown below `@3xl`, row above; JS cap 140 kB (§F3)                                                                                                                       |
| 2026-10-14 | `fe43305` | **Node pinned** — `.nvmrc` 22, `engines.node`, setup-node from `.nvmrc` in both CI jobs (E15)                                                                                                    |
| 2026-10-14 | `cbda661` | **browser suite** — Playwright in Chromium, Firefox, WebKit: no console errors, axe clean, in CI at `/` and `/course/` (E12a)                                                                    |
| 2026-10-14 | `ec86eb7` | **choice pills keep focus with the selection** — arrow keys no longer leave focus behind (E9)                                                                                                    |
| 2026-10-15 | `f6b2f87` | **Feijoa only when present** — a Vite plugin declares the font only when its files exist; red `main` at `/course/` fixed (E5)                                                                    |
| 2026-10-15 | `f82ac23` | **WebKit click flake** — the keyboard spec waits for the accordion's open animation before clicking (E9 spec)                                                                                    |
| 2026-10-15 | `fb73545` | **no control inside a control** — rich text rejects a link, popup, hover term or audio icon nested in another (E10)                                                                              |
| 2026-10-16 | `fe57694` | **palette preview** — sandbox drop-down over every `tokens-variant-*.css`, kept per viewer on every DEBUG page; none of it in a normal build (E18)                                               |
| 2026-10-16 | `2e2d828` | **brand board** — sandbox Colour section: proportion bar, a card per colour with live HEX/RGB and contrast, each role in use (E19)                                                               |
| 2026-10-16 | `9498ab1` | **image comparison slider** — sandbox Images section: each light/dark pair as one slider on theme-fixed grounds (E20)                                                                            |
| 2026-10-16 | `1eccb86` | **flip cue retires** — three cards turned, the Tap to flip corners leave with a random exit and the instruction glyph fades (E21)                                                                |
| 2026-10-16 | `5f670b8` | **flashcards done card** — a finished deck keeps a "Deck complete" card in the card's place, so nothing jumps (E22)                                                                              |
| 2026-10-16 | `aa10305` | **debug pages in the browser suite** — specs on a `DEBUG=1` build, run in CI on that build too (E12c)                                                                                            |
| 2026-10-20 | `7295a12` | **debug browser cases** — memory-match reveal under resize, sequence scrub, the brand board's live values and axe (E12d)                                                                         |
| 2026-10-20 | `3e18c52` | **sequence scrubber follows the audio** — Firefox's late input, the two-drag race and a clip-length mix-up after seeks; first happy-dom test (E23)                                               |
| 2026-10-20 | `216fa11` | **one build for any folder** — `./` by default; logo/icon masks inline, saves keyed by the served folder, CI serves a build from `/any/folder/` (E24)                                            |
| 2026-10-21 | `ca73c0c` | **audio controller follows the element** — keyboard seeking, a refused play, an outside pause (E25)                                                                                              |
| 2026-10-21 | `b89a9e4` | **`main` protected** — PR only, five checks green and up to date, admins included, linear history (E1)                                                                                           |
| 2026-10-21 | `467a90d` | **code style guide** — `docs/STYLE.md`: what the tools enforce, links to the rules, and the unenforced habits measured against `src/`, before the organisation move                              |
| 2026-10-21 | `f56d9d0` | **Code style debug page** — `code-style.html` renders `docs/STYLE.md`, with real examples from `src/` (E26)                                                                                      |
| 2026-10-21 | `e573fdd` | **kebab-case module names** — eleven camelCase modules renamed; `file-names.test.ts` enforces the shapes (E27)                                                                                   |
| 2026-10-21 | `35b36d6` | **third review's defects** — exercises checked at load, reserved page names, the playlist's gap; PR 31 (E28)                                                                                     |
| 2026-11-10 | `5662951` | **typed answers accept more than one form** — `\|` means "or" in the four typed engines, the first preferred, the rest "Also accepted"; PR 90 (E54)                                              |
| 2026-11-11 | `cd14265` | **a course of one lesson** — `"home": "lesson"` in `course.json` makes `index.html` the lesson's page; the build refuses it with two lessons; PR 92 (E55)                                        |
| 2026-11-11 | `bf016ac` | **a Credits link in the footer** — `"credits": "<modal id>"` in `lo.json` adds a Credits button to the lesson footer; a popup entry may be one `<h3>`; PR 98 (E56)                               |
| 2026-11-11 | `64b878f` | **exercises in tabs** — a section's `exercises` in `lo.json` may hold a set: one accordion, one instruction box, a tab per exercise, any engine; PR 99 (E57)                                     |
| 2026-11-11 | `221f364` | **a lesson's flashcards keep their own options** — the LO envelope's `options` is loose, so `srs` and a direction reach the deck; PR 100 (E58)                                                   |
| 2026-11-11 | `40419ee` | **a typo in an exercise's options fails the build** — the load check closes each engine's `options`, naming the file and the key; PR 101 (E59)                                                   |
| 2026-11-16 | —         | **a header link lands its section on the first click** — the `hashchange` focus on the heading now uses `preventScroll`, so it no longer cuts the smooth scroll short; `e2e/section-nav.spec.ts` |
| 2026-11-16 | —         | **the active tab has no line beneath it in dark mode** — `TabSet` restates `dark:data-active:border-b-card`, since the `dark:` variant outranked the plain bottom colour; `e2e/tab-set.spec.ts`  |
| 2026-11-24 | `7643cbf` | **the active tab joins its panel with no notched corners** — no bottom border to mitre, 2px of padding instead; read from the pixels; `e2e/tab-set.spec.ts` (issue 156)                          |
| 2026-11-24 | `bdcad1a` | **a rich-text table's corners show its border** — the scroll region's radius clipped them; `e2e/rich-text-table.spec.ts` (issue 156)                                                             |
| 2026-11-24 | `f3656a5` | **an inline-choice sentence explains itself after a wrong Check** — per-item `explanation`, shared `ItemExplanation` with radio-quiz, page language, `aria-describedby` (Russian lesson 1)       |
| 2026-11-25 | —         | **inline-choice's pill row stays inside its card at 320 and 375px** — wraps onto further lines instead of running under the tick/cross; `e2e/debug/inline-choice-narrow.spec.ts`                 |
| 2026-11-26 | `9c0d432` | **pixel-reading tests run in WebKit on Windows** — `pixelsAt` decodes into an `<img>` and a plain `<canvas>`, no `OffscreenCanvas`; `e2e/pixels-at.spec.ts`; PR 171 (Russian PR 41)              |
