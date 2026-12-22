/**
 * exercise-links.ts — checks, by type, the popups and hover cards an exercise points at (E69).
 * Passed to `assembleLo` by the Node reader only, like exercise-schemas.ts, and for the same
 * reason. A type with no entry has no links to check.
 */
import type { ExerciseType } from '@/config/exercise-types';
import type { ExerciseLinkCheck } from '@/lo/assemble-lo';
import { annotatedReadingLinkProblem } from './annotated-reading/annotated-reading-links';

const LINK_CHECKS: Partial<Record<ExerciseType, ExerciseLinkCheck>> = {
  'annotated-reading': annotatedReadingLinkProblem,
};

export const exerciseLinkProblem: ExerciseLinkCheck = (config, popups) =>
  LINK_CHECKS[config.type]?.(config, popups);
