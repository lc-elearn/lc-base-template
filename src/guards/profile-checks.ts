/**
 * profile-checks.ts — guards a, b, d, e, h and i over one course, whatever its language
 * or lesson mix (RTL PR 6 plan, §4.2, §4.3).
 *
 * WHY NOT THE EXISTING GUARD TESTS. Those assert the Spanish example's own content (its
 * exact block lists, every kind of part, more than ten asset paths), which protects the
 * template and would reject a valid course in another language or with one lesson. They
 * stay as they are. These run the same collectors and rules, with floors taken from the
 * files present: each check that uses a collector also reads the files for itself and
 * requires the same items, so a collector that silently finds nothing still fails. Guard
 * a's other reader, `load-lo-glob`, is Vite's alone and is not used here.
 *
 * Each check returns its problems, worded for the person who has to fix them, and the
 * suite (`profile-suite.test.ts`) fails on any. `root` must be the project the readers
 * belong to: the loaders, the renderer and `courseConfig` resolve their own location, so
 * a second root would be half checked. A stage is a whole project, so that is its own.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { CourseGuard } from '@/build/profile-suite';
import { parseCourseConfig } from '@/config/course.config';
import { EXERCISE_CONFIG_SCHEMAS } from '@/exercises/exercise-schemas';
import { EXERCISE_REGISTRY } from '@/exercises/lazy-registry';
import { langInfo } from '@/lib/lang-dir';
import { BLOCK_RENDERERS } from '@/lo/blocks/block-renderers';
import { listLoSlugs, loadLo } from '@/lo/load-lo-disk';
import { LO_CONFIG_DIR } from '@/lo/lo-folders';
import { loSlug } from '@/lo/lo-slug';
import {
  authoredAssetPaths,
  findMissingAssets,
  isExternal,
  type AuthoredAsset,
} from './asset-existence';
import { parseHtml } from './html-source';
import type { ValidationContext } from './profile-context';
import { authoredTypeRefs, findUnresolvedTypes } from './registry-completeness';
import {
  CONFIG_FILE_BY_KIND,
  findMalformedLoFolders,
  findMirrorViolations,
  PART_KINDS,
  readLoStructures,
} from './render-mirror';
import { renderGuardedPages, type RenderedDocument } from './rendered-markup';
import { auditSemanticDom } from './semantic-dom';
import { repositoryProblems } from './text-integrity-repository';
import { languageRuns } from './text-language';
import { sweepCourse } from './text-sweep';
import { courseFiles, walkCourse } from './text-walk';

export interface ProfileCheck {
  readonly guard: CourseGuard;
  readonly name: string;
  /** Contexts it runs in; every one when absent. */
  readonly appliesTo?: (context: ValidationContext) => boolean;
  readonly problems: (root: string, context: ValidationContext) => string[];
}

const messageOf = (error: unknown): string => (error as Error).message;

/** Repo-relative POSIX paths of every entry under `lo-config/`, read afresh. */
function loConfigEntries(root: string, kind: 'file' | 'folder'): string[] {
  return readdirSync(path.join(root, 'lo-config'), { recursive: true, withFileTypes: true })
    .filter((entry) => (kind === 'file' ? entry.isFile() : entry.isDirectory()))
    .map((entry) => path.relative(root, path.join(entry.parentPath, entry.name)))
    .map((file) => file.split(path.sep).join('/'))
    .sort();
}

/** `checked` must be exactly what is on disk; says which way it differs. */
function coverageProblems(
  what: string,
  checked: readonly string[],
  onDisk: readonly string[],
): string[] {
  return [
    ...onDisk
      .filter((item) => !checked.includes(item))
      .map((item) => `${what} not checked: ${item}`),
    ...checked
      .filter((item) => !onDisk.includes(item))
      .map((item) => `${what} not on disk: ${item}`),
  ];
}

const courseJson = (root: string): unknown =>
  JSON.parse(readFileSync(path.join(root, 'course.json'), 'utf8'));

// ------------------------------------------------------------------------- guard a

function identityProblems(root: string, context: ValidationContext): string[] {
  if (context.kind !== 'explicit') return [];
  const { id, languageCode, direction } = context.profile;
  const found = (courseJson(root) as { languageCode?: unknown }).languageCode;
  if (found !== languageCode) {
    return [
      `profile ${id}: course.json languageCode is ${JSON.stringify(found)}, expected "${languageCode}"`,
    ];
  }
  const { dir } = langInfo(languageCode);
  return dir === direction
    ? []
    : [`profile ${id}: "${languageCode}" resolves to ${dir}, expected ${direction}`];
}

function courseConfigProblems(root: string): string[] {
  try {
    parseCourseConfig(courseJson(root));
    return [];
  } catch (error) {
    return [messageOf(error)];
  }
}

function lessonLoadProblems(root: string): string[] {
  const onDisk = readdirSync(path.join(root, 'lo-config'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  if (onDisk.length === 0) return ['lo-config/ holds no lesson: a course needs at least one'];
  const listed = listLoSlugs();
  const failures = listed.flatMap((folder) => {
    try {
      loadLo(folder);
      return [];
    } catch (error) {
      return [messageOf(error)];
    }
  });
  return [...failures, ...coverageProblems('lesson', listed, onDisk)];
}

// ------------------------------------------------------------------------- guard b

function lessonNameProblems(): string[] {
  return findMalformedLoFolders(listLoSlugs()).map(
    ({ folder, reason }) => `lo-config/${folder}: ${reason}`,
  );
}

function mirrorProblems(root: string): string[] {
  const structures = readLoStructures();
  const violations = structures
    .flatMap(findMirrorViolations)
    .map(({ problem, kind, ref, file }) => `${file}: ${problem} (${kind} ref "${ref}")`);
  const checked = structures.flatMap(({ folder, present }) =>
    PART_KINDS.flatMap((kind) =>
      present[kind].map(({ ref }) => `lo-config/${folder}/${kind}/${ref}`),
    ),
  );
  // Any folder two levels into a lesson is a part, whatever its kind is called: a
  // misspelt `block/` would otherwise be read by nothing and reported by nothing.
  const unread = loConfigEntries(root, 'folder')
    .filter((dir) => dir.split('/').length === 4 && !dir.includes('/.'))
    .filter((dir) => !checked.includes(dir))
    .map((dir) => `${dir}: not in blocks, exercises, modals or hovers, so nothing reads it`);
  return [...violations, ...unread];
}

// ------------------------------------------------------------------------- guard d

const COURSE_CONFIG_SOURCE = 'src/config/course.config.ts';

/** A whole string that is a path to a media file, as `public/` is laid out. */
const MEDIA_PATH = /^\/?(?:images|audio)\/\S.*\.\w+$/;

function stringsIn(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (value === null || typeof value !== 'object') return [];
  return Object.values(value).flatMap(stringsIn);
}

/**
 * The assets the course names, found without guard d's collector, which knows them by key
 * (`ASSET_KEYS`): a key it does not know would otherwise be a path nobody checks. The
 * course's own marks and each lesson's image are read by name, other media by the look of
 * the path.
 */
function namedAssets(root: string): AuthoredAsset[] {
  const { logo, favicon, progressIcon } = parseCourseConfig(courseJson(root));
  const marks = [logo, favicon, ...(progressIcon === undefined ? [] : [progressIcon])];
  const media = loConfigEntries(root, 'file')
    .filter((file) => file.endsWith('.json'))
    .flatMap((source) =>
      stringsIn(JSON.parse(readFileSync(path.join(root, source), 'utf8')))
        .filter((value) => MEDIA_PATH.test(value))
        .map((value) => ({ source, value })),
    );
  const images = listLoSlugs().flatMap((folder) => {
    const source = `lo-config/${folder}/lo.json`;
    const { image } = JSON.parse(readFileSync(path.join(root, source), 'utf8')) as {
      image?: string;
    };
    return image === undefined ? [] : [{ source, value: image }];
  });
  return [...marks.map((value) => ({ source: COURSE_CONFIG_SOURCE, value })), ...images, ...media];
}

function assetProblems(root: string): string[] {
  const { progressIcon } = parseCourseConfig(courseJson(root));
  const collected = [
    ...authoredAssetPaths(root).filter(
      ({ source }) => source === COURSE_CONFIG_SOURCE || source.startsWith('lo-config/'),
    ),
    // Not one of the collector's keys, and added here: that list also says which fields
    // guard i leaves unread, so it is not this check's to change.
    ...(progressIcon === undefined ? [] : [{ source: COURSE_CONFIG_SOURCE, value: progressIcon }]),
  ];
  const missing = collected
    .flatMap(({ source, value }) => findMissingAssets([value], path.join(root, 'public'), source))
    .map(({ source, value }) => `missing asset: ${source} → ${value}`);
  const isCollected = (asset: AuthoredAsset) =>
    collected.some(({ source, value }) => source === asset.source && value === asset.value);
  const unchecked = namedAssets(root)
    .filter((asset) => !isExternal(asset.value) && !isCollected(asset))
    .map(({ source, value }) => `asset not checked: ${source} → ${value}`);
  return [...missing, ...unchecked];
}

// ------------------------------------------------------------------------- guard e

function registryProblems(root: string): string[] {
  const authored = authoredTypeRefs();
  const unresolved = findUnresolvedTypes(authored, {
    // An engine counts only with both: a renderer, and the schema its content must pass.
    exercise: Object.keys(EXERCISE_REGISTRY).filter((type) => type in EXERCISE_CONFIG_SCHEMAS),
    block: Object.keys(BLOCK_RENDERERS),
  }).map(({ source, kind, type }) => `${source}: unregistered ${kind} type "${type}"`);
  const typed: readonly string[] = [CONFIG_FILE_BY_KIND.blocks, CONFIG_FILE_BY_KIND.exercises];
  const onDisk = loConfigEntries(root, 'file').filter((file) =>
    typed.includes(path.basename(file)),
  );
  const checked = authored.map(({ source }) => source);
  return [...unresolved, ...coverageProblems('type', checked, onDisk)];
}

function partCountProblems(_root: string, context: ValidationContext): string[] {
  if (context.kind !== 'explicit' || !context.expects) return [];
  const { profile, expects } = context;
  const authored = authoredTypeRefs();
  return (['block', 'exercise'] as const).flatMap((kind) => {
    const found = authored.filter((ref) => ref.kind === kind).length;
    const expected = kind === 'block' ? expects.blocks : expects.exercises;
    return found === expected
      ? []
      : [`profile ${profile.id}: ${found} authored ${kind}(s), expected ${expected}`];
  });
}

// ------------------------------------------------------------------------- guard h

/**
 * The matrix's broken markup (plan §4.5, guard h): an h4 right after each lesson page's
 * first h2, in memory. Content cannot hold it (the parser refuses a heading in block
 * text), and the pages must reach the check through this same suite. It can only add a
 * violation, and an unknown name fails, so it can never make a run pass.
 */
export function withMarkupMutation(
  pages: readonly RenderedDocument[],
  mutation: string | undefined,
): RenderedDocument[] {
  if (mutation === undefined) return [...pages];
  if (mutation !== 'skipped-heading') throw new Error(`Unknown markup mutation "${mutation}"`);
  return pages.map((page) =>
    page.document === 'index.html'
      ? page
      : { ...page, html: page.html.replace('</h2>', '</h2><h4>Skipped level</h4>') },
  );
}

const PAGE_LANDMARKS = ['header', 'nav', 'main', 'footer'];

function pageProblems(page: RenderedDocument, sectionIds: readonly string[]): string[] {
  const { document, html } = page;
  const { violations } = auditSemanticDom(html, { document, kind: 'page' });
  const { elements } = parseHtml(html);
  const count = (tag: string) => elements.filter((element) => element.tag === tag).length;
  const headed = (id: string) =>
    elements.some((element) => element.tag === 'h2' && element.path.includes(`section#${id} > `));
  return [
    ...violations.map(({ rule, path: at, detail }) => `${document}: ${rule} at ${at}: ${detail}`),
    ...(count('h1') === 1 ? [] : [`${document}: ${count('h1')} h1 elements, expected 1`]),
    ...PAGE_LANDMARKS.filter((tag) => count(tag) === 0).map((tag) => `${document}: no <${tag}>`),
    ...sectionIds.filter((id) => !headed(id)).map((id) => `${document}: section "${id}" has no h2`),
  ];
}

function semanticProblems(_root: string, context: ValidationContext): string[] {
  let pages: RenderedDocument[];
  try {
    pages = withMarkupMutation(renderGuardedPages(), context.markupMutation);
  } catch (error) {
    return [`the pages did not render: ${messageOf(error)}`];
  }
  const lessons = new Map(listLoSlugs().map((folder) => [`${loSlug(folder)}.html`, folder]));
  const expected = ['index.html', ...lessons.keys()];
  const rendered = pages.map((page) => page.document);
  return [
    ...coverageProblems('page', rendered, expected),
    ...pages.flatMap((page) => {
      const folder = lessons.get(page.document);
      const sections = folder === undefined ? [] : loadLo(folder).sections;
      return pageProblems(
        page,
        sections.map((section) => section.id),
      );
    }),
  ];
}

// ------------------------------------------------------------------------- guard i

function sweepProblems(root: string): string[] {
  return sweepCourse(root).map((p) => `${p.source}${p.pointer} → ${p.kind}: ${p.detail}`);
}

function courseFileProblems(root: string): string[] {
  const swept = courseFiles(root).map((file) =>
    path.relative(root, file).split(path.sep).join('/'),
  );
  const onDisk = loConfigEntries(root, 'file').filter((file) => file.endsWith('.json'));
  return coverageProblems('file', swept, ['course.json', ...onDisk]);
}

/**
 * The course language must appear in a `<span lang>`, read as explicit and right to left
 * (plan §4.3). `from.spanLang` is what makes a run a span: in an Arabic course every
 * course-language field is an implicit `ar` run, and a title segment or a popup's `lang`
 * gives an explicit one, so neither alone would do. The language passed in is the
 * registry's, and the direction is `langInfo`'s answer, never worked out here.
 */
function explicitSpanProblems(root: string, context: ValidationContext): string[] {
  if (context.kind !== 'explicit') return [];
  const { id, languageCode } = context.profile;
  const { runs, unknownLangs } = languageRuns(walkCourse(root), languageCode);
  const isPresent = runs.some(
    (run) =>
      run.from?.spanLang === languageCode &&
      run.context.source === 'explicit' &&
      run.context.lang === languageCode &&
      langInfo(run.context.lang).dir === 'rtl',
  );
  return [
    ...unknownLangs.map(({ leaf, message }) => `${leaf.file}: ${message}`),
    ...(isPresent ? [] : [`profile ${id}: no explicit Arabic span resolved to rtl`]),
  ];
}

const isExplicit = (context: ValidationContext): boolean => context.kind === 'explicit';

export const PROFILE_CHECKS: readonly ProfileCheck[] = [
  {
    guard: 'a',
    name: 'the course is the profile asked for',
    appliesTo: isExplicit,
    problems: identityProblems,
  },
  { guard: 'a', name: 'course.json is valid', problems: courseConfigProblems },
  { guard: 'a', name: 'every lesson loads', problems: lessonLoadProblems },
  { guard: 'b', name: 'every lesson folder is named lo-NN-slug', problems: lessonNameProblems },
  { guard: 'b', name: 'every part and its reference match', problems: mirrorProblems },
  { guard: 'd', name: 'every asset the course names exists', problems: assetProblems },
  { guard: 'e', name: 'every authored type is registered', problems: registryProblems },
  {
    guard: 'e',
    name: "the profile's own block and exercise counts",
    appliesTo: (context) => context.kind === 'explicit' && context.expects !== undefined,
    problems: partCountProblems,
  },
  { guard: 'h', name: 'every page is semantic HTML', problems: semanticProblems },
  { guard: 'i', name: 'the full text sweep is clean', problems: sweepProblems },
  { guard: 'i', name: 'the repository text check is clean', problems: repositoryProblems },
  { guard: 'i', name: 'every course file is swept', problems: courseFileProblems },
  {
    guard: 'i',
    name: 'an explicit Arabic span resolves to rtl',
    appliesTo: (context) => context.kind === 'explicit' && context.expects?.explicitSpan === true,
    problems: explicitSpanProblems,
  },
];

/** The root every reader here belongs to; a check asked about another fails. */
export function assertOwnRoot(root: string): void {
  const own = path.dirname(LO_CONFIG_DIR);
  if (root !== own) throw new Error(`profile checks read ${own}, not ${root}`);
}

/** The checks `context` runs, in order. */
export function checksFor(context: ValidationContext): ProfileCheck[] {
  return PROFILE_CHECKS.filter((check) => check.appliesTo?.(context) ?? true);
}
