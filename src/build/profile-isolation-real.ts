/**
 * profile-isolation-real.ts — the isolation checks that need the real Arabic profile
 * (RTL PR 6 plan, §3.7: alternating builds, file sets, generated data), measurement and
 * verdict both, as functions `scripts/profile-isolation.ts` calls on real builds.
 *
 * HOW TWO REAL COURSES ARE TOLD APART. The synthetic profiles (`profile-isolation.ts`)
 * carry marker strings; a real course does not. So each course's own text is taken from
 * its files, and anything the shared sources or the other course also hold is dropped:
 * a debug build ships this repo's docs, so a phrase they quote would be no evidence. What
 * is left can only have come from that course. Each build must hold all of its own, which
 * shows the search can find it, and none of the other's.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { compared, isSameNonEmpty, type Verdict } from './profile-isolation-verdicts';
import { hashTree, type Manifest } from './profile-manifest';

/** The checks this module decides, added to CP1's list once the profile existed. */
export const REAL_PROFILE_CHECKS = [
  'alternating-ltr-rtl-ltr',
  'real-profile-file-sets',
  'generated-data-rtl-ar',
  'shared-source-rtl-ar',
] as const;

/** One course's content: the folder it is read from, and its files relative to it. */
export interface CourseSource {
  dir: string;
  files: readonly string[];
}

const MIN_LENGTH = 8;

function stringsIn(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (value === null || typeof value !== 'object') return [];
  return Object.values(value).flatMap(stringsIn);
}

/**
 * The pieces of text a course's JSON files hold: each string split at its tags, kept if
 * long enough to mean something and free of characters a build writes differently in HTML
 * and in a script (quotes, `&`, a backslash).
 */
export function courseFragments({ dir, files }: CourseSource): string[] {
  const fragments = files
    .filter((file) => file.endsWith('.json'))
    .flatMap((file) => stringsIn(JSON.parse(readFileSync(path.join(dir, file), 'utf8'))))
    .flatMap((text) => text.split(/<[^>]*>|['"&\\\n]/))
    .map((piece) => piece.trim())
    .filter((piece) => piece.length >= MIN_LENGTH);
  return [...new Set(fragments)].sort();
}

/** `fragments` that occur in none of `texts`. */
export function onlyIn(fragments: readonly string[], texts: readonly string[]): string[] {
  return fragments.filter((fragment) => !texts.some((text) => text.includes(fragment)));
}

/** `text` with every non-ASCII character as a `\u` escape, as a bundler may write it. */
function escaped(text: string): string {
  return text.replace(
    /[^\x20-\x7e]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );
}

/** For each fragment found in a build, the files that hold it, in either spelling. */
export function fragmentsIn(
  distDir: string,
  fragments: readonly string[],
): Record<string, string[]> {
  const texts = [...hashTree(distDir).keys()].map((file) => ({
    file,
    text: readFileSync(path.join(distDir, file), 'utf8').replace(/\\u[0-9a-f]{4}/gi, (escape) =>
      escape.toLowerCase(),
    ),
  }));
  const found = fragments.map((fragment) => {
    const other = escaped(fragment);
    const files = texts
      .filter(({ text }) => text.includes(fragment) || text.includes(other))
      .map(({ file }) => file);
    return [fragment, files] as const;
  });
  return Object.fromEntries(found.filter(([, files]) => files.length > 0));
}

/** Lesson media in a build that its own course does not ship. */
export function foreignLessonMedia(
  distDir: string,
  other: CourseSource,
  own: CourseSource,
): string[] {
  const media = ({ files }: CourseSource) =>
    files.filter((file) => file.startsWith('public/')).map((file) => file.slice('public/'.length));
  const ownMedia = media(own);
  const otherMedia = media(other);
  return [...hashTree(distDir).keys()].filter(
    (file) => otherMedia.includes(file) && !ownMedia.includes(file),
  );
}

/** A build's files that came from `public/`: not a page, not a bundled asset. */
function publicFiles(distDir: string): string[] {
  return [...hashTree(distDir).keys()].filter(
    (file) => !file.endsWith('.html') && !file.startsWith('assets/'),
  );
}

export interface CourseFindings {
  /** How many fragments only this course has: zero would prove nothing. */
  ownFragments: number;
  /** This course's fragments its own build lacks. */
  ownMissing: string[];
  /** The other course's fragments in this build, with the files that hold them. */
  foreignText: Record<string, string[]>;
  foreignMedia: string[];
  /** Files from `public/` beyond the shared ones and this course's own, and any missing. */
  publicUnexpected: string[];
  publicMissing: string[];
}

/** What one course's build holds of its own and of the other's. */
export function courseFindings(input: {
  distDir: string;
  own: CourseSource;
  other: CourseSource;
  ownFragments: readonly string[];
  otherFragments: readonly string[];
  /** The shared `public/` files, relative to `public/`. */
  sharedPublic: readonly string[];
}): CourseFindings {
  const { distDir, own, other, ownFragments, otherFragments } = input;
  const found = fragmentsIn(distDir, ownFragments);
  const ownPublic = own.files
    .filter((file) => file.startsWith('public/'))
    .map((file) => file.slice('public/'.length));
  const expected = [...input.sharedPublic, ...ownPublic];
  const present = publicFiles(distDir);
  return {
    ownFragments: ownFragments.length,
    ownMissing: ownFragments.filter((fragment) => !(fragment in found)),
    foreignText: fragmentsIn(distDir, otherFragments),
    foreignMedia: foreignLessonMedia(distDir, other, own),
    publicUnexpected: present.filter((file) => !expected.includes(file)),
    publicMissing: expected.filter((file) => !present.includes(file)),
  };
}

function isOwnCourseOnly(side: CourseFindings): boolean {
  return (
    side.ownFragments > 0 &&
    side.ownMissing.length === 0 &&
    Object.keys(side.foreignText).length === 0 &&
    side.foreignMedia.length === 0 &&
    side.publicUnexpected.length === 0 &&
    side.publicMissing.length === 0
  );
}

/** Each build holds its own course and nothing of the other's. */
export function fileSetsVerdict(sides: { ltr: CourseFindings; rtl: CourseFindings }): Verdict {
  return { ok: isOwnCourseOnly(sides.ltr) && isOwnCourseOnly(sides.rtl), details: { ...sides } };
}

/** Spanish, Arabic, Spanish: both Spanish builds are the ordinary one, byte for byte. */
export function alternatingVerdict(input: {
  ordinary: Manifest;
  ltrBefore: Manifest;
  rtl: Manifest;
  ltrAfter: Manifest;
}): Verdict {
  const { ordinary, ltrBefore, rtl, ltrAfter } = input;
  // A "different" build that was empty, or the Spanish one again, would prove nothing.
  const rtlIsItsOwn = rtl.size > 0 && !isSameNonEmpty(ordinary, rtl);
  return {
    ok: isSameNonEmpty(ordinary, ltrBefore) && isSameNonEmpty(ordinary, ltrAfter) && rtlIsItsOwn,
    details: {
      ltrBeforeVsOrdinary: compared(ordinary, ltrBefore),
      ltrAfterVsOrdinary: compared(ordinary, ltrAfter),
      rtlEntries: rtl.size,
      rtlIsItsOwn,
    },
  };
}

/**
 * The Arabic stage's language map: what its own content generates, holding its own tags,
 * and differing from the root's only by tags one of the two courses uses. The baseline's
 * tags are in both by design, so an empty difference is a correct answer; that the map is
 * the stage's own rests on the regeneration from the stage's content.
 */
export function realMapVerdict(input: {
  stageText: string;
  regenerated: string;
  rootBefore: string;
  rootAfter: string;
  /** Tags each course's own content uses, the baseline left out. */
  stageContentTags: readonly string[];
  rootContentTags: readonly string[];
  languageCode: string;
  direction: string;
}): Verdict {
  const entries = (text: string) =>
    (JSON.parse(text) as { tags: { tag: string; dir: string }[] }).tags;
  const stage = entries(input.stageText);
  const stageTags = stage.map((entry) => entry.tag);
  const rootTags = entries(input.rootBefore).map((entry) => entry.tag);
  const onlyInStage = stageTags.filter((tag) => !rootTags.includes(tag));
  const onlyInRoot = rootTags.filter((tag) => !stageTags.includes(tag));
  const direction = stage.find((entry) => entry.tag === input.languageCode)?.dir;
  const stageEqualsRegenerated = input.stageText === input.regenerated;
  const rootUnchanged = input.rootBefore === input.rootAfter;
  const ok =
    stageEqualsRegenerated &&
    rootUnchanged &&
    direction === input.direction &&
    input.stageContentTags.includes(input.languageCode) &&
    input.stageContentTags.every((tag) => stageTags.includes(tag)) &&
    onlyInStage.every((tag) => input.stageContentTags.includes(tag)) &&
    onlyInRoot.every((tag) => input.rootContentTags.includes(tag));
  return {
    ok,
    details: {
      stageEqualsRegenerated,
      rootUnchanged,
      languageCode: input.languageCode,
      direction,
      stageContentTags: input.stageContentTags,
      onlyInStage,
      onlyInRoot,
    },
  };
}
