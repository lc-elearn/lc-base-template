/**
 * profile-isolation.ts — the pieces of the isolation checks (RTL PR 6 plan, §3.7) that
 * need no real build: what "shared source" and "the root's state" cover, synthetic
 * profiles for the leakage checks, and the searches over a build's output.
 *
 * The checks themselves build for real and take minutes, so they are a command,
 * `bun run profile:isolation` (`scripts/profile-isolation.ts`), not part of the Vitest
 * suite: `bun run test` stays fast and runs in every course repository. What can be
 * decided without a build is here, tested beside it.
 *
 * SYNTHETIC PROFILES, NOT THE REAL ONE. CP1 comes before `profiles/rtl-ar/` exists, and
 * a leakage check needs two profiles whose every trace is unique: a marker string in
 * titles, text and a media file's name and bytes, and language tags that no other
 * content and no baseline uses (the baseline's tags are in every map by design, so they
 * could prove nothing). They are written to a temporary folder, never to the checkout.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { loadCldr } from './cldr-data';
import { collectLangTags } from './lang-collect';
import { LANG_BASELINE_PATH, buildLangMap, serialiseLangMap } from './lang-map';
import { DEBUG_ENTRY_FILES } from './page-names';
import type { LeakageFindings } from './profile-isolation-verdicts';
import { hashTree, treeManifest, type Manifest } from './profile-manifest';

/** What must be byte-identical between a stage and the root (§3.7, shared-source row). */
export const SHARED_SOURCE_ENTRIES: readonly string[] = [
  'src',
  'e2e',
  'scripts',
  'docs',
  'package.json',
  'bun.lock',
  'tsconfig.json',
  'tsconfig.app.json',
  'tsconfig.node.json',
  'tsconfig.e2e.json',
  'vite.config.ts',
  'playwright.config.ts',
  'eslint.config.js',
  'prettier.config.mjs',
  'stylelint.config.mjs',
  'lint-staged.config.mjs',
  'components.json',
  'index.html',
  ...Object.values(DEBUG_ENTRY_FILES),
];

/** Profile-specific data, generated in each stage and checked separately. */
const GENERATED_PREFIX = 'src/generated/';

/** The shared sources of a project root, `src/generated/` left out. */
export function sharedSourceManifest(root: string): Manifest {
  const all = treeManifest(root, SHARED_SOURCE_ENTRIES);
  return new Map([...all].filter(([file]) => !file.startsWith(GENERATED_PREFIX)));
}

/** What a staged run must not change in the checkout (§3.7, root-unchanged row). */
export function rootStateManifest(root: string): Manifest {
  const nodeModules = path.join(root, 'node_modules');
  const dotEntries = existsSync(nodeModules)
    ? readdirSync(nodeModules)
        .filter((name) => name.startsWith('.'))
        .map((name) => `node_modules/${name}`)
    : [];
  return treeManifest(root, [
    'course.json',
    'lo-config',
    'public',
    'dist',
    'src/generated',
    ...dotEntries,
  ]);
}

/** The map `bun run lang:map` would write for `root`, as text. Throws on a bad tag. */
export function expectedLangMapText(root: string): string {
  const baseline = JSON.parse(
    readFileSync(path.join(root, LANG_BASELINE_PATH), 'utf8'),
  ) as string[];
  const { map, errors } = buildLangMap(loadCldr(), collectLangTags({ root, baseline }));
  if (errors.length > 0) throw new Error(errors.join('\n'));
  return serialiseLangMap(map);
}

/** The tags in a generated language map file. */
export function langMapTags(file: string): string[] {
  const map = JSON.parse(readFileSync(file, 'utf8')) as { tags: { tag: string }[] };
  return map.tags.map((entry) => entry.tag);
}

/** For each needle, the files below `dir` whose path or bytes contain it. */
export function findNeedles(dir: string, needles: readonly string[]): Map<string, string[]> {
  const found = new Map(needles.map((needle) => [needle, [] as string[]]));
  for (const file of hashTree(dir).keys()) {
    const bytes = readFileSync(path.join(dir, file));
    for (const needle of needles) {
      if (file.includes(needle) || bytes.includes(needle)) found.get(needle)!.push(file);
    }
  }
  return found;
}

/** What only `spec`'s profile may contain: marker, media file name, language attributes. */
export function needlesOf(spec: SyntheticProfileSpec): string[] {
  return [
    spec.marker,
    `${spec.marker.toLowerCase()}-card.svg`,
    `lang="${spec.languageCode}"`,
    `lang="${spec.spanLang}"`,
  ];
}

/**
 * What one profile's build holds of another's (plan §3.7, leakage row): the other's
 * traces in this `dist/` and tags in this map, this profile's own traces missing, and any
 * of the root's lesson media. The decision is `leakageVerdict`.
 */
export function leakageFindings(
  distDir: string,
  mapTags: readonly string[],
  own: SyntheticProfileSpec,
  other: SyntheticProfileSpec,
): LeakageFindings {
  const foreign = [...findNeedles(distDir, needlesOf(other))].filter(
    ([, files]) => files.length > 0,
  );
  const ownFound = findNeedles(distDir, needlesOf(own).slice(0, 2));
  return {
    foreign: Object.fromEntries(foreign),
    foreignTags: [other.languageCode, other.spanLang].filter((tag) => mapTags.includes(tag)),
    ownMissing: [...ownFound].filter(([, files]) => files.length === 0).map(([needle]) => needle),
    ownTagsMissing: [own.languageCode, own.spanLang].filter((tag) => !mapTags.includes(tag)),
    rootLessonMediaInDist: [...hashTree(distDir).keys()].filter((file) =>
      /^(images|audio)\/lo-00-example\//.test(file),
    ),
  };
}

export interface SyntheticProfileSpec {
  /** Unique upper-case string; its lower case names the media file. */
  marker: string;
  /** The course language: a valid tag not in the baseline. */
  languageCode: string;
  /** A second tag, used in one `<span lang>`: valid, not in the baseline. */
  spanLang: string;
  /** The slug of the profile's own lesson (`lo-01-<lesson>`). */
  lesson: string;
}

function json(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function lessonFiles(folder: string, title: string, text: string, image?: string) {
  return {
    [`lo-config/${folder}/lo.json`]: json({
      title,
      ...(image ? { image } : {}),
      sections: [{ id: 'introduction', label: 'Introduction', blocks: ['00-intro'] }],
    }),
    [`lo-config/${folder}/blocks/00-intro/block.json`]: json({
      type: 'intro',
      presentation: 'plain',
      content: { text: [text] },
    }),
  };
}

/** Writes a small valid course into `dir`; returns its files, relative and sorted. */
export function writeSyntheticProfile(dir: string, spec: SyntheticProfileSpec): string[] {
  const { marker, languageCode, spanLang, lesson } = spec;
  const media = `images/lo-01-${lesson}/${marker.toLowerCase()}-card.svg`;
  const files: Record<string, string> = {
    'course.json': json({
      courseTitle: `Synthetic course ${marker}`,
      languageCode,
      landingCopy: { heading: `Course ${marker}`, subheading: `Synthetic profile ${marker}` },
      logo: 'logo.svg',
      favicon: 'favicon.svg',
    }),
    ...lessonFiles('lo-00-example', `Example ${marker}`, `Example text ${marker}.`),
    ...lessonFiles(
      `lo-01-${lesson}`,
      `Lesson ${marker}`,
      `Lesson text ${marker} with <span lang="${spanLang}">${marker} span</span>.`,
      media,
    ),
    [`public/${media}`]: `<svg xmlns="http://www.w3.org/2000/svg"><title>${marker}</title></svg>\n`,
  };
  for (const [file, body] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), body);
  }
  return Object.keys(files).sort();
}
