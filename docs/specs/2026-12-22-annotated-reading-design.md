# A text with its questions, glossary and translation: `annotated-reading` (E69)

**Date:** 2026-12-22 · **Status:** approved by the maintainer and built, 2026-12-22, with the deviations D1–D6 listed in the plan · **Plan:** [`2026-12-22-annotated-reading-plan.md`](../process/2026-12-22-annotated-reading-plan.md)
**TODO:** §E69 · **Issue:** 224 (each text together with its own questions)
**Builds on:** [`2026-06-19-exercise-engines-design.md`](2026-06-19-exercise-engines-design.md) (engines),
[`lo-rich-text-modals.md`](lo-rich-text-modals.md) (notes and hover words)

## 1. Why

The Language Centre's 2013 _Reading Baudelaire_ put each poem beside a panel with three
views: comprehension questions, glossary, translation. A Hint button marked the lines of
the poem that answer a question. The rebuilt lesson (French Academic Reading PR 9) keeps
the content but loses the layout:

- the questions sit in their own accordion, under the poem;
- the translation is a popup that covers the poem, so the two cannot be compared;
- hints are gone: the quoted line shows only after a wrong answer;
- glossary words can be read only one at a time;
- the numbered notes cannot be hidden.

The template cannot do better today. A section renders all its blocks, then all its
exercises (`src/lo/lo-page-sections.tsx`), and an exercise holds plain text only.

## 2. Decisions

Asked for by the maintainer, 2026-12-22:

| #   | Decision                                                                                                                                                                                                                                       |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | **One accordion per text.** Open it and the text is on the left, the questions on the right. On a small screen they stack, text first.                                                                                                         |
| R2  | **Three views beside the text:** Comprehension (shown first), Glossary, Translation.                                                                                                                                                           |
| R3  | **Glossary lists every term at once.** Hover cards in the text stay as well.                                                                                                                                                                   |
| R4  | **Translation is side by side** with the text.                                                                                                                                                                                                 |
| R5  | **A button shows and hides the annotations** (the numbered notes).                                                                                                                                                                             |
| R6  | **Each question may have a Hint** that highlights a snippet of the text.                                                                                                                                                                       |
| R7  | **The questions are today's multiple choice, unchanged:** the same answer lists, ticks and crosses, progress circles with "0 correct out of 7", and the same Reset, Check and Show answers buttons. Only their place on the page is different. |
| R8  | **A new exercise type, shown in the exercise showcase.**                                                                                                                                                                                       |

Proposed in this spec, confirmed by the maintainer 2026-12-22:

| #   | Decision                                                                                                                                  |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| P1  | The type is called **`annotated-reading`**, because it suits articles and extracts as well as poems.                                      |
| P2  | Annotations start **hidden**. The button covers the numbered notes only; hover words stay marked.                                         |
| P3  | One hint at a time. It clears when pressed again, on Reset, and on a change of view. Using a hint does not affect the score.              |
| P4  | The text is **in the page without JavaScript**; only the panel beside it needs JavaScript (§6).                                           |
| P5  | The author may state the **language of the questions**, so that English questions in a French course are not read in a French voice (§3). |
| P6  | Questions are multiple choice only. No typed answers, true/false or other engines in the panel.                                           |

**Why not extend `reading`?** Its text is plain and its questions run underneath, by the
maintainer's own decision. Two layouts and two text formats in one engine would put every
existing `reading` exercise at risk. **Why not a general accordion holding any block and any
exercise?** A hint has to reach from a question into the text, so the two must belong to one
component.

## 3. Config

One ordinary exercise folder, `exercises/NN-annotated-reading/exercise.json`:

```json
{
  "type": "annotated-reading",
  "title": "Poem 1: Au lecteur",
  "content": {
    "instructions": "Read the poem, then answer the questions.",
    "text": [
      "La sottise, l’erreur, le péché, <span class=\"hover-term\" data-hover-target=\"la-lesine\">la lésine</span><a class=\"modal-link\" href=\"#content\" data-modal-target=\"au-lecteur-note-1\">[1]</a>,<br>Occupent nos esprits et travaillent nos corps,<br>Et nous alimentons nos aimables remords,<br>Comme les mendiants nourrissent leur vermine."
    ],
    "source": "<em>Les Fleurs du mal</em>, Paris, Poulet-Malassis et de Broise, 1857.",
    "questionsLang": "en",
    "questions": [
      {
        "prompt": "How do we feed our ‘aimable remorse’?",
        "options": [
          "*Like beggars who feed their vermin",
          "Like vermin that feed off religious folk",
          "Like poets who indulge their public"
        ],
        "hint": [
          "Et nous alimentons nos aimables remords,<br>Comme les mendiants nourrissent leur vermine."
        ]
      }
    ],
    "translation": { "modal": "au-lecteur-translation" }
  },
  "options": { "shuffle": true }
}
```

| Field           | Rule                                                                                                                                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `text`          | Required. One entry per stanza or paragraph, in inline rich text. Rendered in the course language. No headings, lists, tables or audio in this version.                                                       |
| `source`        | Optional. One line of inline rich text under the text, in the page language.                                                                                                                                  |
| `questions`     | Required, at least one. Exactly `radio-quiz`'s question (`prompt`, `options` with one `*`, optional `explanation`), plus an optional `hint`. `audio`, which `radio-quiz` accepts but never plays, is refused. |
| `hint`          | Optional. One or more snippets quoted from the text (§4).                                                                                                                                                     |
| `questionsLang` | Optional language code for prompts, options and explanations. Absent: prompts and options are in the course language and explanations in the page language, as in `radio-quiz`.                               |
| `translation`   | Optional. `modal` names a declared popup whose content is the translation.                                                                                                                                    |

An unknown key is refused, so a misspelt `hint` cannot be silently dropped.

**Notes** need no new markup. A popup link whose whole label is a number in square brackets,
such as `[1]`, is a note. Any other popup link is ordinary text and always shows.

**The glossary** is not written anywhere. It is built from the hover words in `text`, in
order of first use, each listed once: the card's `title` (or the word itself, if the card
has none), then the card's lines. A hover card with only a `path` has no definition to list,
so it is refused in this exercise.

**The translation** reuses the popup files because the French course's `LICENSE` names
`modals/*-translation/` as the paths that hold William Aggeler's text. Moving that text into
`exercise.json` would mix it with content under CC BY-NC 4.0. The popup's `title` heads the
view. Its entries pair with `text` by position, and one further entry is allowed: the credit
line. The popup stays an ordinary popup, so a lesson may link to it too.

## 4. Hint matching

A hint is a quotation, not a line number, so the build can check it.

- It is compared with the text as the learner reads it: tags removed, note labels such as
  `[2]` skipped, hover words and emphasis kept as their plain words.
- `<br>` in a hint matches a line break. Runs of spaces count as one space. Everything else,
  including accents, capitals and punctuation, must match exactly.
- One snippet lies inside one entry of `text`. A hint that covers two stanzas lists two
  snippets.
- Each snippet must occur **exactly once** in the whole text. None, or more than one, fails
  the build. The message names the question and the snippet and, for a repeat, says to quote
  more of the line.
- Highlights may start or end inside a line, and may cross a hover word or a note.

The matcher is a pure function: text nodes and snippets in, ranges out. The schema and the
view use the same one.

## 5. Behaviour

### Layout

- The switch between stacked and side by side is a container query at 48rem on the exercise,
  not the viewport. Stacked order is: annotations button, text, view buttons, panel.
- Side by side, the annotations button and the view buttons share one row above the columns.
- The view buttons use the vendored `Tabs` (roles, arrow keys, Home and End). They do **not**
  use `TabSet`, which becomes a dropdown below 48rem and so would always be a dropdown in a
  half-width column.
- A view with nothing to show has no button. With no glossary and no translation there is no
  button row, and with no notes there is no annotations button.
- Every view stays mounted and is hidden when inactive, so answers survive a change of view.

### Comprehension

- Drawn by the code `radio-quiz` uses today (§7), so R7 holds by construction. Answers are
  always a vertical list here, because the column is narrow.
- `shuffle`, `allowShowAnswers` and `showAnswersAfter` behave as in `radio-quiz`.
- An `explanation` still shows after a wrong answer. A question may have a hint, an
  explanation, both or neither.

### Long texts, side by side

- With Comprehension or Glossary open, the text column stays in view under the site header
  while the page scrolls. If it is taller than the window it scrolls inside itself. It is
  then a labelled region that the keyboard can reach.
- Pressing Hint scrolls the text column to the first highlighted line. The page itself does
  not move. The scroll is instant when the learner prefers reduced motion.
- With Translation open, neither column scrolls by itself. Each stanza starts level with its
  translation, however long either one is.

### Stacked

- The text is not sticky and does not scroll inside itself.
- Pressing Hint shows the quoted lines under the question, since the text may be off screen.
  The lines are highlighted in the text as well, and the page does not move.
- The translation follows the whole text.

### Hint for a screen reader

The quoted lines are in the page at every width while a hint is on, visually hidden when the
columns are side by side. They are announced when the hint opens, tied to the question, and
marked as course language. The Hint button exposes its pressed state. In the text the
highlight is a `<mark>`.

### Annotations

The button's label changes between "Show annotations" and "Hide annotations". A hidden note is
removed from the tab order and from what a screen reader reads, not only from sight.

New interface words ("Comprehension", "Glossary", "Translation", "Hint", "Show annotations",
"Hide annotations") go in `ui-strings.ts`, so a course can translate them.

## 6. Without JavaScript, and before it loads

Engines load in the browser only. Until then `ExerciseHost` prints "This exercise needs
JavaScript to run." Today the poem is a block, so it is part of the static page; moved into an
exercise as things stand, it would vanish from there, from search engines and from printing
without scripts.

So an exercise type may register a **static part**, which `ExerciseHost` shows instead of the
bare message. For this type it is the text and its source line, with the existing message
where the panel will be. The same component is the server markup, the first client render and
the fallback while the engine loads, so hydration matches (AGENTS.md, hard constraint 4) and
the text does not flicker. Notes are hidden there, as they start hidden anyway. The other 15
types register nothing and do not change.

## 7. Code

| Part                                             | Job                                                                                                                                                                                                                      |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/exercises/lib/` (moved out of `radio-quiz`) | The question list, its state, progress circles and footer, taken from `RadioQuizExercise.tsx`. It gains an optional slot per question, for the hint, and an optional question language. `radio-quiz` renders through it. |
| `src/exercises/annotated-reading/` schema        | The config in §3, including the hint check.                                                                                                                                                                              |
| `…/hint-ranges.ts`                               | The pure matcher in §4.                                                                                                                                                                                                  |
| `…/AnnotatedText.tsx`                            | The text with notes shown or hidden and ranges highlighted. Used by the static part and the engine.                                                                                                                      |
| `…/AnnotatedReadingExercise.tsx`                 | The view: columns, view buttons, glossary, translation. Thin.                                                                                                                                                            |
| Grading                                          | None of its own: `gradeRadioQuiz` and `fillRadioAnswers`.                                                                                                                                                                |
| `src/lo/assemble-lo.ts`                          | Checks the exercise's links (below).                                                                                                                                                                                     |

The move comes first, in its own commit, with `radio-quiz`'s existing tests passing
**unedited**. That is the proof that R7 changes nothing for current courses.

**Link checks.** Today the loader checks popup links in popups and hover cards, and a
repo-wide test covers blocks. Nothing looks inside exercises. For this type the build must
fail, naming the file, when:

- a note, popup link or hover word in `text` or `source` points at something `lo.json` does
  not declare;
- `translation.modal` is not declared;
- the translation holds anything other than paragraphs, or its number of entries is neither
  the number of `text` entries nor one more.

These run where the engine schemas already run (the Node reader), so they add nothing to the
browser bundle.

### Known layout traps

1. **The accordion defeats `position: sticky`.** `.details-inner` has `overflow: hidden`
   (`src/components/shell/shell.css`), which makes it the scroll container for anything sticky
   inside. An open accordion needs `overflow: clip` instead, and its open and close animation
   must still clip. Prove this first: the text column depends on it.
2. **A column that scrolls would cut off hover cards.** The card is positioned inside the
   paragraph (`src/lo/rich-text/rich-text.css`), so one near the column's edge would be
   clipped. Every card must be fully visible, including on the last visible line and the last
   word of a line.
3. **Long popups are cut off today**, a separate fault in `src/components/ui/dialog.tsx` that
   gets its own pull request. This exercise does not depend on that fix, but its notes are
   popups, so a very long note would show the fault.

### Repo rules it meets

- Add the type to `EXERCISE_TYPE_KEYS`, with default instructions, both registry entries, the
  guards' rendered-markup list and the text-field map. The counts that say 15 become 16,
  including `e2e/debug/exercise-set-engines.spec.ts`.
- Colours are tokens. Highlighted text, and a hover word inside a highlight, must reach 4.5:1
  in light and dark.
- It is **not** added to `RTL_SUPPORTED`, so a right-to-left course is refused at build until
  someone tests it there. Styles still use start and end, as guard j requires.
- It works in an exercise set, as every engine must. Tabs inside tabs are clumsy, so the docs
  advise against it.
- Bundle sizes stay within `docs/TOOLING.md`, "Bundle budget". The engine loads on demand; the
  static part is in the main bundle and must stay small.

## 8. Where it is shown

- **Exercise showcase:** one full example with notes, a glossary, a translation and hints,
  including a hint that spans two stanzas; and one minimal example with text and questions
  only.
- **`lo-00-example`:** one short exercise, because only a real lesson exercises the loader, the
  link checks and the static page.

Both use a Spanish poem that is out of copyright, with a translation written for the template.
Aggeler's translations are never copied into the template: the permission is for the French
course.

## 9. Tests

Written first, each seen to fail.

- **Matcher:** a whole line; part of a line; across `<br>`; across a hover word, a note and
  emphasis; no match; two matches; accents and punctuation differing.
- **Schema:** the example in §3 passes; each refusal in §3 and §4 fails with a message that
  names the question or field.
- **Loader:** each link check in §7 fails naming the file; N and N+1 translation entries pass.
- **View (static render):** the static part holds the whole text and no visible notes; a view
  with no content has no button; languages are tagged as §3 says.
- **`radio-quiz`:** its existing tests, unedited.
- **Browser, in Chromium, Firefox and WebKit:**
  - answer, change view and come back: the answer is still there;
  - Check, Reset and Show answers as in `radio-quiz`;
  - Hint highlights the right words, scrolls the column and not the page, and clears as P3 says;
  - annotations show and hide, and hidden notes cannot be reached with Tab;
  - the text stays in view beside the last question of a long exercise;
  - each stanza is level with its translation;
  - hover cards at the column's edges are fully visible;
  - no sideways scroll at 320, 375, 768, 1024 and 1440 px;
  - axe finds nothing in any view, in light and dark, with a hint on;
  - with JavaScript off, the whole text is on the page.

## 10. Afterwards, in the French course

Not part of this work; it follows in the course repo once the template update arrives.

1. One **Poetry** section holds the three exercises. With Sources removed, as already agreed in
   PR 9, the menu becomes Introduction · Background · Poetry · Extension.
2. Each poem's block and quiz become one exercise. The quotations now in `explanation` ("Look
   again at: …") become `hint`, compared with the 2013 lesson. Where the two differ, for
   example _Le Flacon_ question 3, the old lesson decides.
3. The notes, hover cards and translation files stay as they are. The "Read an English
   translation" links go.

Further poetry lessons should wait for this, so that they are built once.

## 11. Not included

- Typed answers, true/false, or other engines in the panel.
- Audio in the text, or line numbers beside it.
- Saved progress: answers are lost on reload, as in `radio-quiz`.
- Interleaving a text and its translation stanza by stanza on a phone.
- Changing the existing `reading` or `radio-quiz` content format.
