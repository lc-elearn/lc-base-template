/**
 * title-audit.ts — every plain-string title, with the language it is read as
 * (RTL spec §8.2).
 *
 * A plain string is read as English, except a popup's title, which keeps its popup's
 * `lang` (title-schema.ts), and a hover card's title with no `lang` of its own: the card
 * renders inline, inside whatever language span holds its term, so its title takes the
 * language of each usage, which the audit cannot know. A modal opens in a portal, outside
 * every span, so its plain title stays English. The audit lists every plain-string title
 * for a person to review; what it lists never fails it, but a file it cannot read or
 * parse does.
 *
 * Fields by schema position, not by key name: engine content has its own `title` and
 * `label` keys, which are not title fields. TITLE_FIELDS mirrors the users of
 * `TitleSchema` in src/config/course.config.ts and src/config/lo-schema.ts; a new title
 * field is added to both. Node only; relative imports only (AGENTS.md, hard constraint 1).
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

export interface AuditEntry {
  /** Path from the course root, with forward slashes. */
  file: string;
  /** Dotted path to the field inside the file. */
  field: string;
  text: string;
  /** The language the plain string is read as; `null` where it depends on each usage. */
  readAs: string | null;
  /**
   * `popup`: a popup's plain-string title, read as its popup's `lang`. `inherited`: a
   * hover card with no `lang`, read in the language of each place its term is used.
   */
  rule: 'default' | 'popup' | 'inherited';
}

type Json = unknown;
type FieldReader = (json: Json) => [field: string, value: Json][];

const at =
  (...paths: string[]): FieldReader =>
  (json) =>
    paths.map((path) => [path, path.split('.').reduce<Json>((v, k) => record(v)?.[k], json)]);

function record(value: Json): Record<string, Json> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, Json>)
    : undefined;
}

/** `title`, `description`, each section's `label` and `navLabel`, and each exercise set's `title`. */
const loManifest: FieldReader = (json) => {
  const sections = record(json)?.sections;
  const perSection = (Array.isArray(sections) ? sections : []).flatMap((section, s) => {
    const exercises = record(section)?.exercises;
    const sets = (Array.isArray(exercises) ? exercises : []).flatMap(
      (entry, e): [string, Json][] =>
        record(entry) ? [[`sections.${s}.exercises.${e}.title`, record(entry)?.title]] : [],
    );
    return [
      [`sections.${s}.label`, record(section)?.label] as [string, Json],
      [`sections.${s}.navLabel`, record(section)?.navLabel] as [string, Json],
      ...sets,
    ];
  });
  return [...at('title', 'description')(json), ...perSection];
};

/** File pattern (from the course root) → its title fields. `*` is one path segment. */
export const TITLE_FIELDS: readonly (readonly [pattern: string, read: FieldReader])[] = [
  ['course.json', at('courseTitle', 'landingCopy.heading', 'landingCopy.subheading')],
  ['lo-config/*/lo.json', loManifest],
  ['lo-config/*/blocks/*/block.json', at('title')],
  ['lo-config/*/exercises/*/exercise.json', at('title')],
  ['lo-config/*/modals/*/modal.json', at('title')],
  ['lo-config/*/hovers/*/hover.json', at('title')],
];

const POPUP_FILES = new Set(['modal.json', 'hover.json']);

/** How a plain string in `file` is read, given the file's own `lang` (if a popup). */
function readingOf(file: string, popupLang: Json): Pick<AuditEntry, 'readAs' | 'rule'> {
  const name = file.split('/').at(-1) ?? '';
  if (POPUP_FILES.has(name) && typeof popupLang === 'string') {
    return { readAs: popupLang, rule: 'popup' };
  }
  if (name === 'hover.json') return { readAs: null, rule: 'inherited' };
  return { readAs: 'en', rule: 'default' };
}

function matching(root: string, pattern: string): string[] {
  const walk = (dir: string, parts: string[]): string[] => {
    const [head, ...rest] = parts;
    if (head === undefined) return [];
    const names = head === '*' ? (existsSync(dir) ? readdirSync(dir) : []) : [head];
    return names.flatMap((name) => {
      const path = join(dir, name);
      if (!existsSync(path)) return [];
      if (rest.length === 0) return statSync(path).isFile() ? [path] : [];
      return statSync(path).isDirectory() ? walk(path, rest) : [];
    });
  };
  return walk(root, pattern.split('/'));
}

/** Every plain-string title under `root`, sorted by file then field. Throws, naming the file, on bad JSON. */
export function auditTitles(root: string): AuditEntry[] {
  const entries = TITLE_FIELDS.flatMap(([pattern, read]) =>
    matching(root, pattern).flatMap((path) => {
      const file = relative(root, path).split(sep).join('/');
      let json: Json;
      try {
        json = JSON.parse(readFileSync(path, 'utf8'));
      } catch (error) {
        throw new Error(`${file}: ${(error as Error).message}`, { cause: error });
      }
      const reading = readingOf(file, record(json)?.lang);
      return read(json).flatMap(([field, value]): AuditEntry[] =>
        typeof value === 'string' ? [{ file, field, text: value, ...reading }] : [],
      );
    }),
  );
  const order = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  return entries.sort((a, b) => order(a.file, b.file) || order(a.field, b.field));
}

function describeReading(entry: AuditEntry): string {
  if (entry.rule === 'inherited') {
    return 'inherited from each place the term is used: review those usages';
  }
  return `read as ${entry.readAs}` + (entry.rule === 'popup' ? " (its popup's lang)" : '');
}

/** A review list: one line per title, then what to do with it. */
export function formatAudit(entries: readonly AuditEntry[]): string {
  const lines = entries.map(
    (e) => `${e.file}  ${e.field}  ${JSON.stringify(e.text)}  ${describeReading(e)}`,
  );
  const count = (rule: AuditEntry['rule']) => entries.filter((e) => e.rule === rule).length;
  const summary =
    `${entries.length} plain-string titles: ${count('default')} read as English, ` +
    `${count('popup')} as their popup's language, ${count('inherited')} inherited from ` +
    `where it is used. Listing a title is not a failure: a person decides. Tag a title ` +
    `only where the language it is read as is wrong, with a segment: ` +
    `[{ "text": "…", "lang": "…" }] (RTL spec §4.3). A popup title read as its popup's ` +
    `language is right only if its text is in that language; an inherited one is right ` +
    `only if every usage puts it in its own language, or it is given segments.`;
  return [...lines, '', summary].join('\n');
}
