/**
 * title-audit.ts — every plain-string title, with the language it is read as
 * (RTL spec §8.2).
 *
 * A plain string is read as English, except a popup's title, which keeps its popup's
 * `lang` (title-schema.ts). The audit lists them all, so an author can tag the ones whose
 * language that gets wrong. It reports and never fails.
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
  /** The language the plain string is read as. */
  readAs: string;
  /** `popup`: a popup's plain-string title, read as its popup's `lang`. */
  rule: 'default' | 'popup';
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
      const popupLang = record(json)?.lang;
      const isPopup =
        POPUP_FILES.has(file.split('/').at(-1) ?? '') && typeof popupLang === 'string';
      return read(json).flatMap(([field, value]): AuditEntry[] =>
        typeof value === 'string'
          ? [
              isPopup
                ? { file, field, text: value, readAs: popupLang as string, rule: 'popup' }
                : { file, field, text: value, readAs: 'en', rule: 'default' },
            ]
          : [],
      );
    }),
  );
  const order = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  return entries.sort((a, b) => order(a.file, b.file) || order(a.field, b.field));
}

/** A review list: one line per title, then what to do with it. */
export function formatAudit(entries: readonly AuditEntry[]): string {
  const lines = entries.map(
    (e) =>
      `${e.file}  ${e.field}  ${JSON.stringify(e.text)}  read as ${e.readAs}` +
      (e.rule === 'popup' ? " (its popup's lang)" : ''),
  );
  const popups = entries.filter((e) => e.rule === 'popup').length;
  const summary =
    `${entries.length} plain-string titles: ${entries.length - popups} read as English, ` +
    `${popups} as their popup's language. Tag a title only where the language it is read ` +
    `as is wrong, with a segment: [{ "text": "…", "lang": "…" }] (RTL spec §4.3). A popup ` +
    `title read as its popup's language is right only if its text is in that language.`;
  return [...lines, '', summary].join('\n');
}
