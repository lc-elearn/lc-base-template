/**
 * ChoicePillGroup.tsx — the shared radio-pill widget for the choice engines
 * (spec §8, "ported once"). A `role="radiogroup"` of `role="radio"` pill buttons:
 * pick one, the rest deselect. Owns the fiddly, a11y-critical parts every choice
 * engine needs identically:
 *   - `aria-checked` per pill + a single `aria-label` on the group,
 *   - arrow-key navigation (Left/Right/Up/Down wrap, Home/End jump; Space/Enter
 *     re-commit the focused pill),
 *   - roving tabIndex (only the selected pill is Tab-reachable; with nothing
 *     selected the first pill is the tab stop),
 *   - state → token classes: neutral / selected (--primary) / correct (--success) /
 *     incorrect (--destructive). Existing tokens only — no new --ex-* tokens.
 *
 * Rendered as a CONNECTED segmented control: a single hairline border wraps the
 * whole group, `divide-x` draws thin separators between segments, and only the
 * outer corners are rounded (overflow-hidden clips the inner squared edges). No
 * per-pill border and no outer card/shadow wrapper — selection reads through the
 * fill colour, not a ring of borders. Focus rings are inset so overflow-hidden
 * doesn't clip them.
 *
 * Extracted from inline-choice #2's inlined `renderChoiceGroup` + `handleChoiceKeyDown`
 * when radio-quiz #3 became the second consumer of the exact same widget. Each engine
 * keeps what differs: the OUTER wrapper (inline-choice wraps this in an inline `<span>`
 * for sentence flow; radio-quiz places it block-level beside a stem) and the
 * value/verdict source (passed in as `selectedIndex` + `verdict`).
 *
 * Presentational + self-contained interaction: the group reports a chosen option
 * index via `onSelect`; the caller owns the state and decides what a change means
 * (e.g. clearing a stale verdict after a Check).
 *
 * Spec: docs/specs/2026-06-19-exercise-engines-design.md §5, §7, §8.
 */
import { type KeyboardEvent, useRef } from 'react';
import './choice-pill-group.css';

interface ChoicePillGroupProps {
  /** The option labels, in render order. */
  options: readonly string[];
  /** Currently selected option index, or -1 when nothing is selected. */
  selectedIndex: number;
  /**
   * Grading verdict for the selected option: `undefined` = not graded yet,
   * `true` = the selection is correct (green), `false` = incorrect (red).
   */
  verdict?: boolean;
  /** Stable id prefix for React keys (one group instance per caller blank/question). */
  groupId: string;
  /** Accessible label for the radiogroup (e.g. "Choose answer for question 1"). */
  groupLabel: string;
  /** Called with the chosen option index when a pill is clicked or keyed. */
  onSelect: (optionIndex: number) => void;
  /**
   * `lang` for each pill's option TEXT only (WCAG 3.1.2) — never applied to the
   * radiogroup's `aria-label`, which is course-author English chrome.
   */
  contentLang?: string;
  /**
   * Stack the pills into a vertical list while the group's column is narrower than
   * 30rem (TODO §D13, 2026-10-08): on a phone a row of options is wider than the
   * question's column and each pill wrapped inside itself. For a block-level group
   * only (radio-quiz, reading); inline-choice's group sits inside a sentence and stays
   * a row. Layout in `choice-pill-group.css`.
   */
  stacksWhenNarrow?: boolean;
  /**
   * With `stacksWhenNarrow`: keep the vertical list at every width (2026-11-18).
   * Sentence-length answers in a row each wrapped onto two lines inside their segment
   * (Russian lesson 1's reading). The engine sets it for every question at once, from
   * `hasLongOption` (`long-options.ts`), so one exercise never mixes rows and lists.
   */
  stacked?: boolean;
  /**
   * Id of a note that describes this group (ItemExplanation, shown after a wrong
   * Check), set as the radiogroup's `aria-describedby` so a screen reader reads it on
   * entering the group. Omit while no note shows.
   */
  describedBy?: string;
}

/** One outer border, outer corners rounded; the separators come with the layout. */
const GROUP_BASE =
  'items-stretch overflow-hidden rounded-lg border border-border bg-background align-middle';
/**
 * The connected row (inline-choice). While a line has room it is one row; when it has
 * not (long options at 320 or 375px, 2026-11-25) the pills wrap onto further lines
 * rather than run past the card and under the row's tick/cross. `max-w-full` keeps it
 * inside its line. `divide-x` draws no line between wrapped lines, so each pill draws
 * its own separators (`PILL_ROW`).
 */
const GROUP_ROW = 'inline-flex max-w-full flex-wrap';

/**
 * A row pill's separators: a hairline shadow to its left and above, outside the pill.
 * The group's overflow-hidden clips the ones at its own edge, so only the lines between
 * pills, and between wrapped lines, show. `grow` fills each wrapped line, so no gap is
 * left unlined; a pill still wraps inside itself only when it alone is wider than the
 * line. `px-2.5`, not the list's `px-3`, keeps "безнравственными" whole on a 320px
 * showcase line. A word wider than its line hyphenates by the option's `lang`
 * (`hyphens-auto`), and `overflow-wrap: anywhere` breaks one that cannot.
 */
const PILL_ROW =
  'shadow-[-1px_-1px_0_var(--border)] grow justify-center px-2.5 hyphens-auto [overflow-wrap:anywhere]';

/**
 * Segment base — layout + inset focus ring (--ring). No border/radius of its own;
 * the container owns the single outer border, rounding, and `divide-x` separators.
 * `focus-visible:z-10` lifts the focused segment so its inset ring sits above the
 * neighbouring divider. State colours are appended per segment.
 */
const PILL_BASE =
  'inline-flex min-h-8 cursor-pointer items-center py-1 text-sm font-medium transition-colors duration-200 ease-out select-none focus-visible:relative focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

/** The group's layout classes: utilities for a row, or the stylesheet's own. */
function stackingClasses(stacksWhenNarrow: boolean, stacked: boolean): string {
  if (!stacksWhenNarrow) return GROUP_ROW;
  return stacked ? 'choice-pills-group choice-pills-stacked' : 'choice-pills-group';
}

export function ChoicePillGroup({
  options,
  selectedIndex,
  verdict,
  groupId,
  groupLabel,
  onSelect,
  contentLang,
  stacksWhenNarrow = false,
  stacked = false,
  describedBy,
}: ChoicePillGroupProps) {
  // One button per option, so a key press can move focus along with the selection.
  const pillRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Arrow keys move the selection within the group (roving focus); Space/Enter
  // re-commit the focused pill. Ported from inline-choice's handleChoiceKeyDown.
  // Focus follows the selection (TODO §E9): left on the old pill, the next arrow
  // press started from there again, so Right, Right selected the second pill twice.
  const handleKeyDown = (currentOptionIndex: number, event: KeyboardEvent<HTMLButtonElement>) => {
    const optionsLength = options.length;
    if (optionsLength <= 0) return;
    // Every non-default branch assigns nextIndex; default returns. TS proves it's
    // definitely a number after the switch, so no initializer is needed.
    let nextIndex: number;

    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        nextIndex = (currentOptionIndex + 1) % optionsLength;
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        nextIndex = (currentOptionIndex - 1 + optionsLength) % optionsLength;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = optionsLength - 1;
        break;
      case ' ':
      case 'Enter':
        nextIndex = currentOptionIndex;
        break;
      default:
        return;
    }

    event.preventDefault();
    onSelect(nextIndex);
    pillRefs.current[nextIndex]?.focus();
  };

  // `text-start`: a <button> centres its text, so an answer wrapped onto two lines looked
  // centred in a list of one-line answers at the start edge (2026-12-23).
  const pillLayout = stacksWhenNarrow ? 'px-3 text-start' : PILL_ROW;

  // The row sits inside a sentence (inline-choice), where only phrasing content is
  // allowed, so it is a <span>; it is inline-flex either way. The stacking group is
  // block-level and stays a <div>.
  const Group = stacksWhenNarrow ? 'div' : 'span';
  const group = (
    <Group
      aria-describedby={describedBy}
      aria-label={groupLabel}
      className={`${stackingClasses(stacksWhenNarrow, stacked)} ${GROUP_BASE}`}
      role="radiogroup"
    >
      {options.map((option, optionIndex) => {
        const isSelected = selectedIndex === optionIndex;

        let stateClasses = 'bg-background text-foreground hover:bg-muted';
        if (isSelected && verdict === true) {
          stateClasses = 'bg-success/15 text-foreground';
        } else if (isSelected && verdict === false) {
          stateClasses = 'bg-destructive/15 text-foreground';
        } else if (isSelected) {
          stateClasses = 'bg-primary/10 font-semibold text-primary';
        }

        // Roving tabIndex: the selected pill is tabbable; with nothing selected,
        // the first pill is the tab stop.
        const isTabStop = isSelected || (selectedIndex === -1 && optionIndex === 0);

        return (
          <button
            aria-checked={isSelected}
            className={`${PILL_BASE} ${pillLayout} ${stateClasses}`}
            key={`${groupId}-${optionIndex}`}
            onClick={() => onSelect(optionIndex)}
            onKeyDown={(event) => handleKeyDown(optionIndex, event)}
            ref={(pill) => {
              pillRefs.current[optionIndex] = pill;
            }}
            role="radio"
            tabIndex={isTabStop ? 0 : -1}
            type="button"
          >
            <span lang={contentLang}>{option}</span>
          </button>
        );
      })}
    </Group>
  );

  // The wrapper is the container the group's layout queries (choice-pill-group.css).
  return stacksWhenNarrow ? <div className="choice-pills">{group}</div> : group;
}
