/**
 * text-fields.render.test-helpers.tsx — the machinery of the render-agreement test
 * (text-fields.render.test.tsx): mounting a view, finding every occurrence of a sentinel
 * in every state the field needs, and judging the occurrences against the map and the
 * documented discrepancies. Happy-dom only; imported by that test alone.
 */
import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { vi } from 'vitest';

// React's act() checks this flag: without it every act() call warns that the
// environment is not configured for it (as ListenAlong.test.tsx and others set it).
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/** One place a sentinel appears: where, in which language, and the text around it. */
export interface Occurrence {
  /** `text`, or `@<attribute>` (`@aria-label`, `@title`, `@value`, …). */
  readonly sink: string;
  /** The nearest `lang` up the DOM, by primary subtag (`en` when none). */
  readonly lang: string;
  /**
   * The attribute value, or for text the whole text of the node's parent element (so a
   * title inside "Extra information about …" reads as that sentence), the sentinel
   * written as `{s}`.
   */
  readonly context: string;
}

/**
 * A documented discrepancy: occurrences in `sink`, whose whole text matches `context`,
 * observed in `lang` (primary subtag) rather than the map's language. All three must
 * hold, so an allowance cannot hide a second wrong occurrence, nor the same text turning
 * up in another unexpected language (Codex reviews of Checkpoint 3 and its corrections).
 */
export interface Allowance {
  readonly sink: string;
  readonly context: RegExp;
  /** The language the occurrence was observed in. */
  readonly lang: string;
}

export const primary = (lang: string): string => lang.toLowerCase().split('-')[0] ?? '';

/** The nearest `lang` up from an element; `<html lang="en">` when there is none. */
const langOf = (element: Element | null): string =>
  primary(element?.closest('[lang]')?.getAttribute('lang') ?? 'en');

const contextOf = (value: string, sentinel: string): string =>
  value.replaceAll(sentinel, '{s}').replace(/\s+/g, ' ').trim().slice(0, 160);

/** Every place `sentinel` appears in the document now: text, attributes, input values. */
export function occurrences(sentinel: string): Occurrence[] {
  const found: Occurrence[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const text = node.textContent ?? '';
    if (text.includes(sentinel)) {
      found.push({
        sink: 'text',
        lang: langOf(node.parentElement),
        context: contextOf(node.parentElement?.textContent ?? text, sentinel),
      });
    }
  }
  for (const element of document.body.querySelectorAll('*')) {
    for (const attribute of element.attributes) {
      if (attribute.value.includes(sentinel)) {
        found.push({
          sink: `@${attribute.name}`,
          lang: langOf(element),
          context: contextOf(attribute.value, sentinel),
        });
      }
    }
    if ('value' in element && String(element.value).includes(sentinel)) {
      found.push({
        sink: '@value',
        lang: langOf(element),
        context: contextOf(String(element.value), sentinel),
      });
    }
  }
  return found;
}

/** The seed every probe starts from. Any fixed value; changing it reshuffles every probe. */
const PROBE_SEED = 0x5eed;

/**
 * Give `Math.random` the same fixed sequence at the start of every probe. Engines
 * shuffle items and options with it (prepare-choice-items.ts, flashcards-deck.ts), so
 * without this a probe's layout depends on how many random numbers the probes before
 * it drew. A field action that answers "the first item" wrongly then meets a different
 * first item, and can answer it correctly (the cause of the order dependence Codex
 * found in review). mulberry32: small, fast, deterministic. Returns the restore: the
 * caller undoes the spy in a `finally`, so the real Math.random is back after every
 * probe, whether it returned early or threw.
 */
export function seedRandom(seed: number = PROBE_SEED): () => void {
  let state = seed >>> 0;
  const spy = vi.spyOn(Math, 'random').mockImplementation(() => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  });
  return () => spy.mockRestore();
}

let root: Root | undefined;

export function mount(element: ReactElement): void {
  const container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  act(() => root?.render(element));
}

export function unmountAll(): void {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
  // Saved progress would carry one probe's answers into the next.
  localStorage.clear();
  sessionStorage.clear();
}

/** Type `value` into an input the way a learner would, so React sees the change. */
function typeInto(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  act(() => {
    setter?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

export const buttonNamed = (name: RegExp): HTMLButtonElement | undefined =>
  [...document.querySelectorAll('button')].find((b) => name.test((b.textContent ?? '').trim()));

/**
 * The generic states, each run in turn: open a popup probe's opener; open every
 * disclosure; answer every typed blank wrongly and Check (AnswerFeedback shows the
 * expected answer); Show answers; flip a card.
 */
export const GENERIC_STATES: readonly (() => void)[] = [
  () => {
    const opener = buttonNamed(/^open$/);
    if (opener !== undefined) act(() => opener.click());
  },
  () => {
    for (const details of document.querySelectorAll('details')) details.open = true;
  },
  () => {
    for (const input of document.querySelectorAll<HTMLInputElement>(
      'input[type="text"], input:not([type])',
    )) {
      typeInto(input, 'zzz');
    }
    const check = buttonNamed(/^check/i);
    if (check !== undefined) act(() => check.click());
  },
  () => {
    const show = buttonNamed(/show answers?/i);
    if (show !== undefined) act(() => show.click());
  },
  () => {
    const card = document.querySelector<HTMLElement>('.flashcards-card, [data-flipped]');
    if (card !== null) act(() => card.click());
  },
];

/**
 * Every occurrence of `sentinel` across every state: as mounted, after each of `states`
 * in turn. Every state is visited even when the sentinel already showed, so a field
 * that renders correctly at first and wrongly later is still caught (Codex review of
 * Checkpoint 3). Occurrences are kept once per sink, language and text.
 */
export function observe(sentinel: string, states: readonly (() => void)[]): Occurrence[] {
  const seen = new Map<string, Occurrence>();
  const snapshot = () => {
    for (const occurrence of occurrences(sentinel)) {
      seen.set(`${occurrence.sink}|${occurrence.lang}|${occurrence.context}`, occurrence);
    }
  };
  snapshot();
  for (const state of states) {
    state();
    snapshot();
  }
  return [...seen.values()];
}

/** A probe's verdict: what agrees, what a documented allowance covers, and the rest. */
export interface Judgement {
  /** At least one occurrence in the expected language. */
  readonly rendersExpected: boolean;
  /** Occurrences in another language that an allowance covers. */
  readonly allowed: readonly Occurrence[];
  /** Occurrences in another language that no allowance covers. */
  readonly unexplained: readonly Occurrence[];
  /** Allowances no occurrence needed: stale, and failing like a wrong one. */
  readonly stale: readonly Allowance[];
}

export function judge(
  found: readonly Occurrence[],
  expected: string,
  allowances: readonly Allowance[],
): Judgement {
  const covers = (allowance: Allowance, occurrence: Occurrence) =>
    allowance.sink === occurrence.sink &&
    allowance.lang === occurrence.lang &&
    allowance.context.test(occurrence.context);
  const differing = found.filter((occurrence) => occurrence.lang !== expected);
  return {
    rendersExpected: found.some((occurrence) => occurrence.lang === expected),
    allowed: differing.filter((o) => allowances.some((a) => covers(a, o))),
    unexplained: differing.filter((o) => !allowances.some((a) => covers(a, o))),
    stale: allowances.filter((a) => !differing.some((o) => covers(a, o))),
  };
}

/** Fixture JSON, reached into by path in the seeds and actions. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- test fixtures are untyped JSON reached into by path; each use is checked by the probe that renders it
export type Loose = any;

/** A deep copy of `value`. */
export const copy = <T,>(value: T): T => structuredClone(value);

/**
 * `config` with the field at `pattern` set from `put` in EVERY element of each array on
 * the way (an engine may shuffle or page its items, and only this field holds the
 * sentinel, so all copies answer for it), creating a missing key for an optional field.
 * Undefined when the path runs through an empty or missing array: the fixture cannot
 * carry the field.
 */
export function withField(
  config: unknown,
  pattern: string,
  put: (old: unknown) => string,
): unknown {
  const parts = pattern
    .split('.')
    .flatMap((part) => (part.endsWith('[]') ? [part.slice(0, -2), '[]'] : [part]));
  let reached = false;
  const visit = (at: unknown, index: number): unknown => {
    const part = parts[index];
    if (part === undefined) return at;
    const last = index === parts.length - 1;
    if (part === '[]') {
      if (!Array.isArray(at) || at.length === 0) return at;
      return at.map((entry) => (last ? ((reached = true), put(entry)) : visit(entry, index + 1)));
    }
    const record = (at ?? {}) as Record<string, unknown>;
    if (last) {
      reached = true;
      return { ...record, [part]: put(record[part]) };
    }
    const next = parts[index + 1] === '[]' ? (record[part] ?? undefined) : (record[part] ?? {});
    return { ...record, [part]: visit(next, index + 1) };
  };
  const out = visit(copy(config), 0);
  return reached ? out : undefined;
}

/**
 * The sentinel goes in front, so a field keeps its syntax (`[blanks]`, a citation's
 * link). Rich text that starts with a tag (a list, a table, a player) is replaced, since
 * nothing may stand before a block entry.
 */
export const putFor =
  (sentinel: string) =>
  (old: unknown): string =>
    typeof old === 'string' && old !== '' && !old.startsWith('<') ? `${sentinel} ${old}` : sentinel;
