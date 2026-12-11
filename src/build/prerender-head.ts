/**
 * prerender-head.ts — a prerendered page's `<title>` and `<meta name="description">`
 * text (RTL spec §4.5). Plain-text sinks, so a Title goes through `displayText`, which
 * isolates any segment whose direction differs from the page's. Every page is LTR: the
 * interface stays English (spec §2), whatever the course's language.
 *
 * Node only, relative imports only: scripts/prerender.tsx loads this under Bun.
 */
import type { Title } from '../config/title-schema';
import { displayText, type Direction } from '../lib/title-text';

const PAGE_DIR: Direction = 'ltr';

export interface PageHead {
  readonly title: string;
  readonly description: string | undefined;
}

export function lessonHead(lo: { title: Title; description?: Title }): PageHead {
  return {
    title: displayText(lo.title, PAGE_DIR),
    description: lo.description === undefined ? undefined : displayText(lo.description, PAGE_DIR),
  };
}

export function landingHead(course: {
  courseTitle: Title;
  landingCopy: { heading: Title; subheading?: Title };
}): PageHead {
  const { heading, subheading } = course.landingCopy;
  return {
    title: displayText(course.courseTitle, PAGE_DIR),
    description: displayText(subheading ?? heading, PAGE_DIR),
  };
}
