/**
 * logical-properties-rules.ts — guard j's rule table (RTL PR 4, spec §6.5): which CSS
 * declarations, Tailwind utilities and inline styles name a physical side.
 *
 * Pure functions on text; the readers (css-source.ts, ts-source.ts) find the text and
 * logical-properties.ts walks the folders and applies the allowlist. The tables below are
 * the approved plan's ("Guard j: the rule"), and logical-properties-css.test.ts and
 * logical-properties-markup.test.ts hold every case it lists, failing and passing.
 *
 * WHAT IS DELIBERATELY NOT A SIDE (each pinned by a passing test): transforms and
 * translations (centring and animation), shadows (separator geometry), gradients and
 * clip-paths, a single `var()` standing for several values, shared roots in a dynamic
 * class (`text-${x}` is also colours and sizes), custom properties (judged where read).
 *
 * OWN ENTRIES ONLY. Every table is a `Map` or a `Set`, so `constructor` or `__proto__`
 * never finds `Object.prototype` and passes for a rule (Codex's review, R3).
 */

/** One rule firing on one declaration, token or style. */
export interface RuleHit {
  readonly rule: string;
  readonly detail: string;
  readonly replacement: string;
}

const NO_LOGICAL = 'position it by direction in code';

/** Physical properties and their logical replacement. Any value fails. */
const SIDE_PROPS: ReadonlyMap<string, string> = (() => {
  const map = new Map<string, string>([
    ['left', 'inset-inline-start'],
    ['right', 'inset-inline-end'],
    ['border-top-left-radius', 'border-start-start-radius'],
    ['border-top-right-radius', 'border-start-end-radius'],
    ['border-bottom-left-radius', 'border-end-start-radius'],
    ['border-bottom-right-radius', 'border-end-end-radius'],
  ]);
  const sides = [
    ['left', 'start'],
    ['right', 'end'],
  ] as const;
  for (const [side, logical] of sides) {
    for (const base of ['margin', 'padding', 'scroll-margin', 'scroll-padding', 'border']) {
      map.set(`${base}-${side}`, `${base}-inline-${logical}`);
    }
    for (const part of ['width', 'style', 'color'])
      map.set(`border-${side}-${part}`, `border-inline-${logical}-${part}`);
  }
  return map;
})();

type Side = 'left' | 'right';

/** Properties whose `left` / `right` keyword has a logical one. */
const SIDE_VALUES: ReadonlyMap<string, Readonly<Record<Side, string>>> = new Map([
  ['text-align', { left: 'start', right: 'end' }],
  ['float', { left: 'inline-start', right: 'inline-end' }],
  ['clear', { left: 'inline-start', right: 'inline-end' }],
]);

/** Position properties: a side keyword fails, and there is no logical keyword. */
const POSITION_PROPS: ReadonlySet<string> = new Set([
  'background-position',
  'background-position-x',
  'object-position',
  'mask-position',
  'transform-origin',
]);

/** Four-value shorthands whose second and fourth values are the right and left sides. */
const FOUR_SIDES: ReadonlyMap<string, string> = new Map([
  ['margin', 'margin-inline-start / -end'],
  ['padding', 'padding-inline-start / -end'],
  ['inset', 'inset-inline-start / -end'],
  ['border-width', 'border-inline-start-width / -end-width'],
  ['border-style', 'border-inline-start-style / -end-style'],
  ['border-color', 'border-inline-start-color / -end-color'],
  ['scroll-margin', 'scroll-margin-inline-start / -end'],
  ['scroll-padding', 'scroll-padding-inline-start / -end'],
]);

/** Split at top-level separators: never inside `()`, `[]` or quotes. Empty parts dropped. */
export function splitTop(value: string, separators: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote = '';
  let current = '';
  for (const char of value) {
    if (quote) {
      current += char;
      if (char === quote) quote = '';
      continue;
    }
    if (char === '"' || char === "'") quote = char;
    else if (char === '(' || char === '[') depth += 1;
    else if (char === ')' || char === ']') depth = Math.max(0, depth - 1);
    else if (depth === 0 && separators.includes(char)) {
      if (current.trim() !== '') parts.push(current.trim());
      current = '';
      continue;
    }
    current += char;
  }
  if (current.trim() !== '') parts.push(current.trim());
  return parts;
}

/** `border-radius` per corner, each side of the `/` expanded in CSS order. */
function radiusIsAsymmetric(value: string): boolean {
  const [horizontal = '', vertical] = splitTop(value, '/');
  const expand = (side: string): string[] => {
    const v = splitTop(side, ' \t\n');
    const [a = '', b = a, c = a, d = b] = v;
    return v.length === 1
      ? [a, a, a, a]
      : v.length === 2
        ? [a, b, a, b]
        : v.length === 3
          ? [a, b, c, b]
          : [a, b, c, d];
  };
  // Corners in CSS order: top-left, top-right, bottom-right, bottom-left.
  return [horizontal, vertical ?? horizontal].some((side) => {
    const [tl, tr, br, bl] = expand(side);
    return tl !== tr || bl !== br;
  });
}

/** One CSS declaration: the side it names, if any. */
export function checkDeclaration(property: string, value: string): RuleHit | null {
  const prop = property.trim().toLowerCase();
  if (prop === '' || prop.startsWith('--') || prop.startsWith('@')) return null;
  const v = value.replace(/!\s*important\s*$/i, '').trim();
  const detail = `${property.trim()}: ${value.trim()}`;
  const logicalProp = SIDE_PROPS.get(prop);
  if (logicalProp) return { rule: 'physical-prop', detail, replacement: `use \`${logicalProp}\`` };
  const words = splitTop(v.toLowerCase(), ' \t\n,');
  const side = words.find((w): w is Side => w === 'left' || w === 'right');
  const keywords = SIDE_VALUES.get(prop);
  if (keywords && side)
    return { rule: 'physical-value', detail, replacement: `use \`${prop}: ${keywords[side]}\`` };
  if (POSITION_PROPS.has(prop) && side)
    return { rule: 'physical-value', detail, replacement: NO_LOGICAL };
  const longhands = FOUR_SIDES.get(prop);
  if (longhands) {
    const parts = splitTop(v, ' \t\n');
    if (parts.length === 4 && parts[1] !== parts[3]) {
      return { rule: 'asymmetric-four', detail, replacement: `use \`${longhands}\`` };
    }
  }
  if (prop === 'border-radius' && radiusIsAsymmetric(v)) {
    return {
      rule: 'asymmetric-radius',
      detail,
      replacement: 'use the logical corners (`border-start-start-radius`…)',
    };
  }
  return null;
}

/** Side roots that take a value, longest first, with their logical root. */
const ROOTS: readonly (readonly [string, string, 'space' | 'radius' | 'border'])[] = [
  ['scroll-ml', 'scroll-ms', 'space'],
  ['scroll-mr', 'scroll-me', 'space'],
  ['scroll-pl', 'scroll-ps', 'space'],
  ['scroll-pr', 'scroll-pe', 'space'],
  ['rounded-tl', 'rounded-ss', 'radius'],
  ['rounded-tr', 'rounded-se', 'radius'],
  ['rounded-bl', 'rounded-es', 'radius'],
  ['rounded-br', 'rounded-ee', 'radius'],
  ['rounded-l', 'rounded-s', 'radius'],
  ['rounded-r', 'rounded-e', 'radius'],
  ['border-l', 'border-s', 'border'],
  ['border-r', 'border-e', 'border'],
  ['left', 'start', 'space'],
  ['right', 'end', 'space'],
  ['ml', 'ms', 'space'],
  ['mr', 'me', 'space'],
  ['pl', 'ps', 'space'],
  ['pr', 'pe', 'space'],
];

/**
 * What Tailwind accepts after a root: never prose such as `right-aligned`. `border`: a
 * width (`2`, `[3px]`), or a colour, any theme name (`muted-foreground`, `chart-1`), with
 * an optional opacity (`/60`, `/[0.3]`, `/(--a)`), as Tailwind 4.3.1 compiles this theme
 * (R1). A grammar, not a theme lookup, so this file stays pure.
 */
const OPACITY = String.raw`(\/(\d{1,3}|\[[^\]]+\]|\([^)]+\)))?`;
const VALUE: Readonly<Record<'space' | 'radius' | 'border', RegExp>> = {
  space: /^(\d+(\.\d+)?|\d+\/\d+|px|auto|full)$/,
  radius: /^(none|xs|sm|md|lg|xl|[2-4]xl|full)$/,
  border: new RegExp(
    String.raw`^(\d+|[a-z]+(-[a-z0-9]+)*${OPACITY}|(\[[^\]]+\]|\([^)]+\))${OPACITY})$`,
  ),
};

/** Whole utilities naming a side, with their logical form (`null`: none exists). */
const EXACT: ReadonlyMap<string, string | null> = (() => {
  const map = new Map<string, string | null>([
    ['text-left', 'text-start'],
    ['text-right', 'text-end'],
    ['float-left', 'float-start'],
    ['float-right', 'float-end'],
    ['clear-left', 'clear-start'],
    ['clear-right', 'clear-end'],
  ]);
  for (const [root, logical] of ROOTS)
    if (root.startsWith('rounded-') || root.startsWith('border-')) map.set(root, logical);
  for (const base of ['bg', 'object', 'origin']) {
    for (const side of ['left', 'right']) {
      map.set(`${base}-${side}`, null);
      for (const edge of ['top', 'bottom']) {
        if (base !== 'origin') map.set(`${base}-${side}-${edge}`, null);
        map.set(`${base}-${edge}-${side}`, null);
      }
    }
  }
  return map;
})();

const fromArbitrary = (value: string): string => splitTop(value, '_').join(' ');

/**
 * Roots whose arbitrary value is a position, and the property Tailwind 4.3.1 emits. In
 * `bg-[…]` / `mask-[…]` a top-level side word can only be a position; a hint other than
 * `position:` is another property.
 */
const ARBITRARY_POSITIONS: readonly (readonly [string, string])[] = [
  ['bg-position', 'background-position'],
  ['mask-position', 'mask-position'],
  ['object', 'object-position'],
  ['origin', 'transform-origin'],
  ['bg', 'background-position'],
  ['mask', 'mask-position'],
];

function arbitraryPosition(utility: string): RuleHit | null {
  for (const [root, property] of ARBITRARY_POSITIONS) {
    if (!utility.startsWith(`${root}-[`) || !utility.endsWith(']')) continue;
    const inner = utility.slice(root.length + 2, -1);
    const hint = /^([a-z-]+):/.exec(inner);
    if (hint && hint[1] !== 'position') return null;
    const value = hint ? inner.slice(hint[0].length) : inner;
    return checkDeclaration(property, fromArbitrary(value));
  }
  return null;
}

/** Roots whose arbitrary value is a shorthand to check for asymmetry. */
const ARBITRARY_SHORTHANDS: ReadonlyMap<string, string> = new Map([
  ['p', 'padding'],
  ['m', 'margin'],
  ['inset', 'inset'],
  ['scroll-m', 'scroll-margin'],
  ['scroll-p', 'scroll-padding'],
  ['border', 'border-width'],
  ['rounded', 'border-radius'],
]);

/** One Tailwind class token: the side it names, if any. */
export function checkToken(token: string): RuleHit | null {
  const parts = splitTop(token, ':');
  if (token.endsWith(':') || parts.length === 0) return null;
  const variants = parts
    .slice(0, -1)
    .map((v) => `${v}:`)
    .join('');
  let utility = parts[parts.length - 1] ?? '';
  const lead = utility.startsWith('!') ? '!' : '';
  const trail = !lead && utility.endsWith('!') ? '!' : '';
  utility = utility.slice(lead.length, utility.length - trail.length);
  const negative = utility.startsWith('-') ? '-' : '';
  utility = utility.slice(negative.length);
  const rebuild = (logical: string) => `use \`${variants}${lead}${negative}${logical}${trail}\``;

  if (/^\[[^\]]*\]$/.test(utility)) {
    const inner = utility.slice(1, -1);
    const colon = inner.indexOf(':');
    if (colon <= 0) return null;
    const hit = checkDeclaration(inner.slice(0, colon), fromArbitrary(inner.slice(colon + 1)));
    if (!hit) return null;
    const physical = hit.rule === 'physical-prop' || hit.rule === 'physical-value';
    return {
      rule: physical ? 'physical-arbitrary' : 'asymmetric-arbitrary',
      detail: token,
      replacement: hit.replacement,
    };
  }
  if (EXACT.has(utility)) {
    const logical = EXACT.get(utility);
    return {
      rule: 'physical-utility',
      detail: token,
      replacement: logical ? rebuild(logical) : NO_LOGICAL,
    };
  }
  for (const [root, logical, kind] of ROOTS) {
    if (!utility.startsWith(`${root}-`)) continue;
    const value = utility.slice(root.length + 1);
    if (/^[[(].*[\])]$/.test(value) || VALUE[kind].test(value)) {
      return {
        rule: 'physical-utility',
        detail: token,
        replacement: rebuild(`${logical}-${value}`),
      };
    }
  }
  const position = arbitraryPosition(utility);
  if (position) return { rule: 'physical-arbitrary', detail: token, replacement: NO_LOGICAL };
  for (const [root, property] of ARBITRARY_SHORTHANDS) {
    const value =
      utility.startsWith(`${root}-[`) && utility.endsWith(']')
        ? utility.slice(root.length + 2, -1)
        : null;
    const hit = value === null ? null : checkDeclaration(property, fromArbitrary(value));
    if (hit) return { rule: 'asymmetric-arbitrary', detail: token, replacement: hit.replacement };
  }
  return null;
}

/** Roots that are always a side, for a class built at runtime (`ml-${n}`). */
const DYNAMIC_ROOTS = new Set(ROOTS.map(([root]) => root));

/** A string's class tokens. `openStart` / `openEnd`: the ends run into an interpolation. */
export function checkString(text: string, openStart: boolean, openEnd: boolean): RuleHit[] {
  const tokens = text.split(/\s+/).filter((t) => t !== '');
  const hits: RuleHit[] = [];
  if (openStart && tokens.length > 0 && !/^\s/.test(text)) tokens.shift();
  if (openEnd && tokens.length > 0 && !/\s$/.test(text)) {
    const partial = tokens.pop() ?? '';
    const parts = splitTop(partial, ':');
    const last = (parts[parts.length - 1] ?? '').replace(/^!/, '').replace(/^-/, '');
    if (last.endsWith('-') && DYNAMIC_ROOTS.has(last.slice(0, -1))) {
      hits.push({
        rule: 'dynamic-physical',
        detail: `${partial}\${…}`,
        replacement: 'build the class from a logical root (`ms-`, `ps-`, `start-`…)',
      });
    }
  }
  for (const token of tokens) {
    const hit = checkToken(token);
    if (hit) hits.push(hit);
  }
  return hits;
}

const kebab = (key: string): string => key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const camel = (prop: string): string =>
  prop.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());

/** An object key: a camelCase side key fails anywhere; the rest only in a style. */
export function checkStyleKey(key: string, value: string | null, style: boolean): RuleHit | null {
  const isCamel = !key.includes('-');
  const prop = isCamel ? kebab(key) : key.toLowerCase();
  const logical = SIDE_PROPS.get(prop);
  const detail = value === null ? key : `${key}: '${value}'`;
  // A side key in any object when camelCase (`marginLeft`); `left` / `right` only in a style.
  if (logical && (style || (isCamel && prop !== 'left' && prop !== 'right'))) {
    const replacement = `use \`${isCamel ? camel(logical) : logical}\``;
    return { rule: 'physical-style', detail, replacement };
  }
  if (!style) return null;
  const hit = value === null ? null : checkDeclaration(prop, value);
  return hit ? { rule: 'physical-style', detail, replacement: hit.replacement } : null;
}

/**
 * A write to an inline style: `el.style.x =`, `setProperty`, `cssText`. Every finding
 * the shared declaration checker makes is kept, asymmetric shorthands included, so a
 * write and a style key judge the same declaration alike (Codex's review, R2).
 */
export function checkStyleWrite(
  kind: 'assign' | 'setProperty' | 'cssText',
  property: string,
  value: string | null,
): RuleHit[] {
  if (kind === 'cssText') {
    return splitTop(value ?? '', ';').flatMap((declaration) => {
      const colon = declaration.indexOf(':');
      const hit =
        colon > 0
          ? checkDeclaration(declaration.slice(0, colon), declaration.slice(colon + 1))
          : null;
      return hit
        ? [{ ...hit, rule: 'physical-style', detail: `style.cssText: ${hit.detail}` }]
        : [];
    });
  }
  const prop = property.includes('-') ? property.toLowerCase() : kebab(property);
  const hit = checkDeclaration(prop, value ?? '');
  const detail =
    kind === 'setProperty' ? `style.setProperty('${property}', …)` : `style.${property} =`;
  return hit ? [{ ...hit, rule: 'physical-style', detail }] : [];
}
