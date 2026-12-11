/**
 * TabSet — labelled tabs, one panel showing at a time: the tabs block's UI (TODO §F1, §F3),
 * shared since E57 with the exercise set.
 *
 * BUILT ON THE VENDORED shadcn `Tabs` (Base UI underneath), which supplies the
 * WAI-ARIA tabs pattern: roles, aria-selected / aria-controls, roving tabindex,
 * ←/→ and Home/End. `activateOnFocus` turns on automatic activation — panels are
 * instant, so arrowing to a tab shows it, as the french-lo-1 reference does.
 *
 * `keepMounted` keeps every panel in the DOM, `hidden` when inactive. That puts every
 * panel's text in the prerendered page, and it is what keeps a learner's answers in an
 * exercise set when they switch tabs and back (E57).
 *
 * STYLING IS OVERRIDDEN HERE, NOT IN `src/components/ui/`, which belongs to the shadcn
 * CLI (the `ThemeToggle` precedent); `cn` inside the wrapper merges these over its
 * defaults. Wide: the reference's row of folder tabs, whose active one joins the
 * bordered panel beneath it. Narrow: a dropdown instead (§F3) — the vendored shadcn
 * `Select` the select exercise already ships, so its CSS is already in the main sheet.
 * Both controls are in the markup and share one `value`; a container query shows one
 * and `display: none` takes the other out of the tab order and the accessibility tree.
 * Each panel stays labelled by its tab even while the row is hidden, because
 * `aria-labelledby` resolves through hidden elements. "Wide" is a container query on
 * this tab set, not the viewport, because a card is narrower than a plain block.
 *
 * THE SWITCH IS `@3xl` (48rem), NOT `@xl` (36rem). At `@xl` the example's four tabs
 * wrapped, the last one falling under the other three, between 36rem and ~43rem
 * (maintainer, 2026-10-13). A fixed width is still a guess: a lesson whose tabs
 * outgrow 48rem wraps again, and the cure then is to measure the row and switch when
 * it no longer fits, with this breakpoint as the pre-hydration fallback.
 *
 * THE RULES ARE `primary`, NOT `accent`. The active tab's border is its
 * state indicator, so WCAG 1.4.11 wants 3:1 against the page. Cambridge Blue
 * (`accent`) measured 1.36:1 on the light page; `primary` measured 11.9:1 there and
 * 10.4:1 on the dark one (built-site check, 2026-10-07).
 *
 * Specs: docs/specs/2026-10-07-tabs-block-design.md §4, §5;
 *        docs/specs/2026-11-11-tab-exercises-design.md §5.
 */
import { useId, useState, type ReactNode } from 'react';
import { FOCUS_OUTLINE } from './focus-outline';
import { TitleRun, TitleText } from '@/components/lang/TitleText';
import type { Title } from '@/config/title-schema';
import { plainText } from '@/lib/title-text';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

/** Hidden below @3xl, where the dropdown stands in. Wide: one row on the panel's top rule. */
const LIST_CLASSES = [
  'hidden w-full flex-row flex-wrap items-end justify-start gap-0 rounded-none p-0',
  'border-b-2 border-primary bg-transparent text-foreground group-data-horizontal/tabs:h-auto',
  '@3xl:flex',
].join(' ');

/** A folder tab. Every tab sits 2px down over the list's rule (`-mb-0.5`), with no
 *  bottom border and the 2px given back as padding, so a tab never moves when it is
 *  selected (template issue 193): selection only changes colours, at once
 *  (`transition-none`). The active tab's `bg-card` paints the rule out, joining it to the
 *  panel; an idle tab's transparent borders leave the rule showing through.
 *  No tab has a bottom border (template issue 156). A 2px bottom border met each side at a
 *  mitre, splitting the sides' bottom 2px diagonally, which left a notch where the left
 *  side runs on into the panel's left border and where the right side meets the rule; a
 *  transparent border is mitred the same way.
 *  Hover on an idle tab: its background is clipped to the padding box (`bg-clip-padding`,
 *  so the transparent sides stay see-through) and an inset 2px `primary` shadow redraws the
 *  rule the background would otherwise cover.
 *  `dark:data-active:border-primary` overrides shadcn's `dark:…:border-input`
 *  (e2e/tab-set.spec.ts checks both themes). */
const TRIGGER_CLASSES = [
  'h-auto flex-none cursor-pointer rounded-t-lg rounded-b-none border-2 border-b-0 border-transparent',
  '-mb-0.5 px-5 pt-3 pb-[calc(var(--spacing)*3+2px)] transition-none bg-clip-padding',
  'text-center text-base font-normal whitespace-normal text-foreground dark:text-foreground',
  'not-data-active:hover:bg-card not-data-active:hover:shadow-[inset_0_-2px_0_var(--color-primary)]',
  'data-active:border-primary data-active:bg-card data-active:font-semibold',
  'dark:data-active:border-primary dark:data-active:bg-card',
  'group-data-[variant=default]/tabs-list:data-active:shadow-none focus-visible:ring-0',
  FOCUS_OUTLINE,
].join(' ');

/** The tab's label, with its bold width reserved (see the trigger below). */
const LABEL_CLASSES = [
  'grid justify-items-center',
  'after:invisible after:col-start-1 after:row-start-1 after:font-semibold',
  'after:content-[attr(data-label)]',
].join(' ');

/** The narrow control: full width, a 52px touch target, ruled like the panel below. */
const SELECT_TRIGGER_CLASSES = [
  'w-full cursor-pointer border-2 border-primary bg-card px-4 py-3 data-[size=default]:h-auto',
  'text-base font-semibold text-foreground hover:bg-muted/60 dark:bg-card focus-visible:ring-0',
  FOCUS_OUTLINE,
].join(' ');

/** The panel the active tab opens onto. Wide: no top border — the list's rule is it. */
const PANEL_CLASSES = [
  'mt-2 rounded-lg border-2 border-primary bg-card p-4 text-base',
  FOCUS_OUTLINE,
  '@3xl:mt-0 @3xl:rounded-t-none @3xl:border-t-0',
].join(' ');

/** One tab: a stable key, its visible label (also its name), and its panel. */
export interface TabSetTab {
  readonly key: string;
  readonly label: Title;
  readonly panel: ReactNode;
}

/**
 * The tab row's accessible name (and the narrow dropdown's): a plain `label`, or the id
 * of a visible heading to be `labelledBy`. A name from the DOM keeps a segmented title's
 * language marks (RTL spec §4.5, §6.4); the tabs block passes its own `label`, the
 * exercise set its accordion heading.
 */
type TabSetName = { label: string } | { labelledBy: string };

type TabSetProps = TabSetName & { tabs: readonly TabSetTab[] };

export function TabSet(props: TabSetProps) {
  const { tabs } = props;
  // Values are the tab's index: stable, because tabs are static config.
  const [value, setValue] = useState('0');
  const name =
    'label' in props ? { 'aria-label': props.label } : { 'aria-labelledby': props.labelledBy };
  // Base UI links a tab to its panel only after hydration, so the prerendered page had
  // tabs with no aria-controls (W3C Nu). Stable ids, set on both sides, put the links in
  // the markup from the start; Base UI keeps using these ids once it takes over.
  const uid = useId();
  const tabId = (index: number) => `${uid}-tab-${index}`;
  const panelId = (index: number) => `${uid}-panel-${index}`;

  return (
    // Its own container: "wide" is this set's width, not the viewport's.
    <div className="@container">
      <Tabs value={value} onValueChange={(next: string) => setValue(next)} className="gap-0">
        <div className="@3xl:hidden">
          <Select
            value={value}
            onValueChange={(next: string | null) => {
              if (next !== null) setValue(next);
            }}
          >
            <SelectTrigger {...name} className={SELECT_TRIGGER_CLASSES}>
              <SelectValue>
                {(chosen: string) => {
                  const tab = tabs[Number(chosen)];
                  return tab === undefined ? null : <TitleRun value={tab.label} />;
                }}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {tabs.map((tab, index) => (
                <SelectItem key={tab.key} value={String(index)}>
                  <TitleRun value={tab.label} />
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <TabsList {...name} activateOnFocus className={LIST_CLASSES}>
          {tabs.map((tab, index) => (
            <TabsTrigger
              key={tab.key}
              value={String(index)}
              id={tabId(index)}
              aria-controls={panelId(index)}
              className={TRIGGER_CLASSES}
            >
              {/* An invisible bold copy of the label, drawn by `::after` in the same grid
                  cell, keeps the tab as wide as its bold label, so selecting it does not
                  push its neighbours (issue 193). Generated content, so the label is in
                  the page's text once; `invisible` keeps it out of the accessible name. */}
              <span data-label={plainText(tab.label)} className={LABEL_CLASSES}>
                <span className="col-start-1 row-start-1">
                  <TitleText value={tab.label} />
                </span>
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
        {tabs.map((tab, index) => (
          <TabsContent
            key={tab.key}
            value={String(index)}
            id={panelId(index)}
            aria-labelledby={tabId(index)}
            keepMounted
            className={PANEL_CLASSES}
          >
            {tab.panel}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
