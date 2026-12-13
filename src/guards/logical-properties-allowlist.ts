/**
 * logical-properties-allowlist.ts — the physical sides guard j keeps on purpose (RTL PR 4).
 *
 * Maintainer-owned (CODEOWNERS gives src/guards/ to the maintainer). Each entry is one
 * reviewed site: the eleven of the PR 4 inventory (docs/process/2026-12-12-rtl-pr4-
 * inventory.md, IDs C1–C8, T7, T8), every one checked against the code at 0b39510.
 *
 * AN ENTRY NAMES ITS SITE BY STRUCTURE, never by line, so inserting lines above it does
 * not break it and moving it does:
 *   - CSS: the declaration's full context (every enclosing at-rule with its condition,
 *     then the selectors), its property and its value, exactly as written;
 *   - code: the JSX element's tag, attribute and path, and the enclosing declarations,
 *     with the token.
 * `count` is how many sites the entry answers for; the sweep fails if it finds another
 * number. A new physical side is a new entry with its own review, never a wider match.
 *
 * Categories: `centring` (not a direction at all), `chrome` (English interface text, the
 * same side in every course, spec §2), `primitive-override` (an override of a generated
 * shadcn primitive's physical class, which a logical override would lose to),
 * `deferred` (a decision the spec gives a later PR, named in `until`).
 */
import type { AllowlistEntry } from './logical-properties';

const LAYER = '@layer components';
const SELECT = 'src/exercises/select/SelectExercise.tsx';
const SELECT_WITHIN = ['function SelectExercise', 'const renderBlank'];
const TRIGGER = {
  kind: 'jsx',
  tag: 'SelectTrigger',
  attribute: 'className',
  path: 'span>Select>SelectTrigger',
  within: SELECT_WITHIN,
} as const;
const ITEM = {
  kind: 'jsx',
  tag: 'SelectItem',
  attribute: 'className',
  path: 'SelectItem',
  within: SELECT_WITHIN,
} as const;
const CUE_CHROME = 'The "Tap to flip" corner is English chrome, bottom-right in every course';

export const LOGICAL_PROPERTIES_ALLOWLIST: readonly AllowlistEntry[] = [
  // C1
  {
    file: 'src/exercises/flashcards/flashcards.css',
    match: {
      kind: 'css',
      context: [LAYER, '.flashcards-dot:where([data-result]) svg'],
      property: 'left',
      value: '50%',
    },
    count: 1,
    category: 'centring',
    reason:
      'Centres the result icon in its progress circle with `translate: -50% -50%`; not a direction.',
  },
  // C2
  {
    file: 'src/exercises/flashcards/flashcards.css',
    match: {
      kind: 'css',
      context: [LAYER, '.flashcards-lang'],
      property: 'left',
      value: '1.25rem',
    },
    count: 1,
    category: 'chrome',
    reason:
      'The face\'s language name ("English", "Español") is interface text, top-left in every course; PR 11 confirms it when faces get `dir`.',
  },
  // C3
  {
    file: 'src/exercises/lib/flip-cue.css',
    match: { kind: 'css', context: [LAYER, '.flip-cue'], property: 'right', value: '0' },
    count: 1,
    category: 'chrome',
    reason: `${CUE_CHROME}; its gradient and the shards' clip-path are physical too.`,
  },
  // C4
  {
    file: 'src/exercises/lib/flip-cue.css',
    match: {
      kind: 'css',
      context: [LAYER, '.flip-cue'],
      property: 'border-bottom-right-radius',
      value: 'calc(var(--radius) + 3px)',
    },
    count: 1,
    category: 'chrome',
    reason: `${CUE_CHROME}: this rounds that corner, paired with its physical \`linear-gradient(to bottom right…)\`.`,
  },
  // C5
  {
    file: 'src/exercises/lib/flip-cue.css',
    match: {
      kind: 'css',
      context: [LAYER, '.flip-cue-sparks'],
      property: 'right',
      value: 'calc(var(--flip-cue-size, 7rem) / 4)',
    },
    count: 1,
    category: 'chrome',
    reason: `${CUE_CHROME}: this places its spark burst.`,
  },
  // C6
  {
    file: 'src/exercises/lib/flip-cue.css',
    match: { kind: 'css', context: [LAYER, '.flip-cue-shard'], property: 'right', value: '0' },
    count: 1,
    category: 'chrome',
    reason: `${CUE_CHROME}: this places its exit-animation shard.`,
  },
  // C7
  {
    file: 'src/exercises/lib/flip-cue.css',
    match: {
      kind: 'css',
      context: [LAYER, '.flip-cue-shard'],
      property: 'border-bottom-right-radius',
      value: 'calc(var(--radius) + 3px)',
    },
    count: 1,
    category: 'chrome',
    reason: `${CUE_CHROME}: this rounds the shard, cut with a physical \`clip-path: polygon(100% 0, …)\`.`,
  },
  // C8
  {
    file: 'src/exercises/memory-match/memory-match.css',
    match: {
      kind: 'css',
      context: [LAYER, '.memory-card-audio'],
      property: 'right',
      value: '0.4rem',
    },
    count: 1,
    category: 'deferred',
    until: 'PR 13',
    reason:
      "The speaker badge on a face-up card: spec §6.1 gives the memory-match engine's RTL decisions to PR 13.",
  },
  // T7
  {
    file: SELECT,
    match: { kind: 'utility', owner: TRIGGER, token: 'pr-2.5' },
    count: 1,
    category: 'primitive-override',
    reason:
      "Overrides shadcn SelectTrigger's physical `pr-2`; a logical override loses to it (inventory, Tool facts). PR 10 converts the primitive.",
  },
  {
    file: SELECT,
    match: { kind: 'utility', owner: TRIGGER, token: 'pl-3' },
    count: 1,
    category: 'primitive-override',
    reason:
      "Overrides shadcn SelectTrigger's physical `pl-2.5`; a logical override loses to it (inventory, Tool facts). PR 10 converts the primitive.",
  },
  // T8
  {
    file: SELECT,
    match: { kind: 'utility', owner: ITEM, token: 'pl-3' },
    count: 1,
    category: 'primitive-override',
    reason:
      "Overrides shadcn SelectItem's physical `pl-1.5` (its `pr-8` holds the tick); a logical override loses to it. PR 10 converts the primitive.",
  },
];
