/**
 * text-course.test-helpers.ts — synthetic courses on disk for guard i's tests
 * (text-sweep.test.ts, text-language.test.ts). Each course is written to its own
 * temporary folder, never the repo root, and removed by `removeCourses`.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

/** The one lesson every synthetic course has. */
export const LO = 'lo-config/lo-01-test';

const created: string[] = [];

/** A course on disk: file path (from the course root) → JSON. Returns its root. */
export function writeCourse(files: Readonly<Record<string, unknown>>): string {
  const root = mkdtempSync(path.join(tmpdir(), 'guard-i-'));
  created.push(root);
  for (const [file, json] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), JSON.stringify(json));
  }
  return root;
}

/** Remove every course `writeCourse` made; call from `afterEach`. */
export function removeCourses(): void {
  for (const root of created.splice(0)) rmSync(root, { recursive: true, force: true });
}

/** A minimal `course.json` in the given language. */
export function courseJson(languageCode: string): Record<string, unknown> {
  return {
    courseTitle: 'T',
    languageCode,
    landingCopy: { heading: 'H' },
    logo: 'images/logo.svg',
    favicon: 'images/icon.svg',
    home: 'landing',
  };
}

/** A minimal `lo.json` declaring the given blocks, modals and hover cards. */
export function loJson(
  blocks: readonly string[],
  extra: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> {
  return { title: 'L', sections: [{ id: 'one', label: 'One', blocks }], ...extra };
}

/** One block file entry, `<LO>/blocks/<folder>/block.json`. */
export function block(folder: string, type: string, content: unknown): Record<string, unknown> {
  return {
    [`${LO}/blocks/${folder}/block.json`]: { type, presentation: 'plain', content },
  };
}
