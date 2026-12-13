/**
 * logical-properties.ts — guard j: course-content code writes start and end, never left
 * and right (RTL PR 4, spec §6.5; the approved plan's "Guard j: the rule").
 *
 * WHY. A later PR gives a lesson's content a `dir`. Anything in src/exercises/ or
 * src/lo/ that says "left" where it means "where the line starts" would then sit on the
 * wrong side in Arabic or Persian, with nothing failing. This guard makes the physical
 * side a test failure the day it is written, unless an allowlist entry names it and says
 * why it is physical by intent (English chrome, centring, a generated primitive's
 * override, or a decision a later PR owns).
 *
 * SCOPE. Shipped `.css`, `.ts` and `.tsx` under src/exercises/ and src/lo/, minus tests,
 * test helpers, fixtures and `fixtures/` folders (guards c and f's precedent). A new
 * engine folder is read the day it exists. Chrome (src/components/, src/styles/) is out of
 * scope by spec §6.5.
 *
 * THE ALLOWLIST NAMES SITES BY STRUCTURE (logical-properties-allowlist.ts). A CSS entry
 * names the declaration's full context — every enclosing at-rule with its condition and
 * every selector — so an exception cannot answer for the same declaration in another
 * rule or under another `@media`. A code entry names the JSX element, attribute and path,
 * or the enclosing declarations, so moving a token to another element fails. Entries are
 * checked both ways: a site no entry names fails, and an entry naming nothing, or another
 * number of sites than its `count`, fails too.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseCss } from './css-source';
import {
  checkDeclaration,
  checkStyleKey,
  checkStyleWrite,
  checkString,
  checkToken,
  type RuleHit,
} from './logical-properties-rules';
import { parseTs, type TsOwner } from './ts-source';

/** What an allowlist entry, and a finding, says the site is. */
export type SiteMatch =
  | {
      readonly kind: 'css';
      readonly context: readonly string[];
      readonly property: string;
      readonly value: string;
    }
  | { readonly kind: 'utility'; readonly owner: TsOwner; readonly token: string }
  | { readonly kind: 'style'; readonly owner: TsOwner; readonly key: string };

export type AllowlistCategory = 'centring' | 'chrome' | 'primitive-override' | 'deferred';
const CATEGORIES: readonly AllowlistCategory[] = [
  'centring',
  'chrome',
  'primitive-override',
  'deferred',
];

/** One reviewed physical side, kept on purpose. */
export interface AllowlistEntry {
  /** Repo-relative POSIX path. */
  readonly file: string;
  readonly match: SiteMatch;
  /** How many sites this entry answers for. Usually 1. */
  readonly count: number;
  readonly category: AllowlistCategory;
  /** Why it is physical by intent. At least 20 characters. */
  readonly reason: string;
  /** For `deferred` only: the PR or release that decides it (`PR 13`). */
  readonly until?: string;
}

/** One physical side found, with where it is and how to fix it. */
export interface Finding extends RuleHit {
  readonly file: string;
  readonly line: number;
  readonly kind: SiteMatch['kind'];
  /** Where, for a person: the CSS context, or the element / declarations around the string. */
  readonly where: string;
  readonly identity: SiteMatch;
}

const SCOPE_DIRS = ['src/exercises', 'src/lo'];
const EXTENSIONS = ['.css', '.ts', '.tsx'];
const EXCLUDED_NAME = /\.(test|test-helpers|fixture)\.[^.]+$/;

/** A repo-relative path guard j reads. */
export function inScope(file: string): boolean {
  const parts = file.split('/');
  return (
    SCOPE_DIRS.some((dir) => file.startsWith(`${dir}/`)) &&
    EXTENSIONS.some((ext) => file.endsWith(ext)) &&
    !EXCLUDED_NAME.test(file) &&
    !parts.includes('fixtures') &&
    !parts.includes('node_modules')
  );
}

/** Every file guard j reads, repo-relative and sorted. */
export function scopeFiles(root: string): string[] {
  const found: string[] = [];
  const walk = (relative: string): void => {
    const absolute = path.join(root, relative);
    if (!existsSync(absolute)) return;
    for (const entry of readdirSync(absolute, { withFileTypes: true })) {
      const child = `${relative}/${entry.name}`;
      if (entry.isDirectory()) walk(child);
      else if (inScope(child)) found.push(child);
    }
  };
  SCOPE_DIRS.forEach(walk);
  return found.sort();
}

const ownerText = (owner: TsOwner): string => {
  const within = owner.within.join(' > ');
  if (owner.kind === 'jsx')
    return `<${owner.tag} ${owner.attribute}> at ${owner.path}${within ? ` in ${within}` : ''}`;
  return within || 'module scope';
};

/** Physical sides in one stylesheet. */
export function findCssSides(file: string, css: string): Finding[] {
  const tree = parseCss(css);
  const findings: Finding[] = [];
  for (const d of tree.declarations) {
    const hit = checkDeclaration(d.property, d.value);
    if (!hit) continue;
    const identity: SiteMatch = {
      kind: 'css',
      context: d.context,
      property: d.property,
      value: d.value,
    };
    findings.push({
      ...hit,
      file,
      line: d.line,
      kind: 'css',
      where: d.context.join(' > '),
      identity,
    });
  }
  for (const s of tree.statements.filter((statement) => statement.name === 'apply')) {
    for (const token of s.params.split(/\s+/)) {
      const hit = checkToken(token);
      if (!hit) continue;
      const identity: SiteMatch = {
        kind: 'css',
        context: s.context,
        property: '@apply',
        value: token,
      };
      findings.push({
        ...hit,
        file,
        line: s.line,
        kind: 'css',
        where: s.context.join(' > '),
        identity,
      });
    }
  }
  return findings;
}

/** Physical sides in one `.ts` / `.tsx` file. Throws if it does not parse. */
export function findTsSides(file: string, text: string): Finding[] {
  const source = parseTs(file, text);
  const findings: Finding[] = [];
  for (const s of source.strings) {
    for (const hit of checkString(s.text, s.openStart, s.openEnd)) {
      const identity: SiteMatch = { kind: 'utility', owner: s.owner, token: hit.detail };
      findings.push({
        ...hit,
        file,
        line: s.line,
        kind: 'utility',
        where: ownerText(s.owner),
        identity,
      });
    }
  }
  for (const k of source.keys) {
    const hit = checkStyleKey(k.key, k.value, k.style);
    if (!hit) continue;
    findings.push({
      ...hit,
      file,
      line: k.line,
      kind: 'style',
      where: ownerText(k.owner),
      identity: { kind: 'style', owner: k.owner, key: k.key },
    });
  }
  for (const w of source.styleWrites) {
    for (const hit of checkStyleWrite(w.kind, w.property, w.value)) {
      findings.push({
        ...hit,
        file,
        line: w.line,
        kind: 'style',
        where: ownerText(w.owner),
        identity: { kind: 'style', owner: w.owner, key: w.property },
      });
    }
  }
  return findings.sort((a, b) => a.line - b.line);
}

/** Stable text of a value, keys sorted, so two structurally equal identities compare equal. */
const stable = (value: unknown): string =>
  JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : 1)),
        )
      : v,
  );

const label = (e: AllowlistEntry): string => {
  const m = e.match;
  const what =
    m.kind === 'css'
      ? `\`${m.property}: ${m.value}\` in \`${m.context.join(' > ')}\``
      : `\`${m.kind === 'utility' ? m.token : m.key}\` in \`${ownerText(m.owner)}\``;
  return `${e.file} ${what}`;
};

/** Checks on an entry itself, before it is matched. */
function entryProblems(root: string, e: AllowlistEntry): string[] {
  const problems: string[] = [];
  if (!inScope(e.file))
    problems.push(
      `${label(e)}: file is outside guard j's scope (src/exercises/ or src/lo/, no tests or fixtures)`,
    );
  else if (!existsSync(path.join(root, e.file))) problems.push(`${label(e)}: file missing`);
  if (!Number.isInteger(e.count) || e.count < 1)
    problems.push(`${label(e)}: count must be a positive integer`);
  if (e.reason.trim().length < 20)
    problems.push(`${label(e)}: reason must say why it is physical, in at least 20 characters`);
  if (!CATEGORIES.includes(e.category))
    problems.push(`${label(e)}: category must be one of ${CATEGORIES.join(', ')}`);
  if (e.category === 'deferred' && !(e.until ?? '').trim())
    problems.push(`${label(e)}: a deferred entry needs \`until\` (the PR that decides it)`);
  if (e.category !== 'deferred' && e.until !== undefined)
    problems.push(`${label(e)}: \`until\` belongs to deferred entries only`);
  return problems;
}

/** Sweep the scope with an allowlist. Throws if a file does not parse. */
export function sweep(
  root: string,
  allowlist: readonly AllowlistEntry[],
): { violations: Finding[]; problems: string[]; matched: number } {
  const findings = scopeFiles(root).flatMap((file) => {
    const text = readFileSync(path.join(root, file), 'utf8');
    return file.endsWith('.css') ? findCssSides(file, text) : findTsSides(file, text);
  });
  const key = (file: string, match: SiteMatch): string => `${file}\n${stable(match)}`;
  const problems: string[] = [];
  const seen = new Map<string, AllowlistEntry>();
  for (const e of allowlist) {
    problems.push(...entryProblems(root, e));
    const k = key(e.file, e.match);
    if (seen.has(k)) problems.push(`${label(e)}: two entries name the same site`);
    seen.set(k, e);
  }
  const counts = new Map<string, number>();
  const violations: Finding[] = [];
  let matched = 0;
  for (const f of findings) {
    const k = key(f.file, f.identity);
    if (seen.has(k)) {
      counts.set(k, (counts.get(k) ?? 0) + 1);
      matched += 1;
    } else violations.push(f);
  }
  for (const [k, e] of seen) {
    const n = counts.get(k) ?? 0;
    if (n === 0) problems.push(`${label(e)}: matches nothing (stale)`);
    else if (n !== e.count)
      problems.push(`${label(e)}: matches ${n} site${n === 1 ? '' : 's'}, count says ${e.count}`);
  }
  return { violations, problems, matched };
}

/** One violation, as the test failure shows it. */
export function formatViolation(f: Finding): string {
  return (
    `${f.file}:${f.line}  ${f.rule}  \`${f.detail}\` in \`${f.where}\`\n` +
    `  → ${f.replacement}, or add an entry to src/guards/logical-properties-allowlist.ts with its reason`
  );
}
