/**
 * rtl-gate.ts — which exercise engines a right-to-left course may load (RTL spec §5.5;
 * plan `docs/process/2026-12-13-rtl-pr5-plan.md`).
 *
 * `assembleLo` asks this for every exercise a lesson references, after the envelope has
 * parsed and before the engine's own schema, so an unsupported engine is reported as such
 * and not as a content error in an engine the course cannot use. The message names the
 * engine, the file and the doc that lists the supported engines; that doc's list is
 * written from the same `RTL_SUPPORTED` (`bun run docs:rtl-engines`).
 *
 * Pure: the direction and the list come in as a policy. Production callers pass none, and
 * `assembleLo` defaults it to the course's `TARGET_DIR` and the shipped `RTL_SUPPORTED`.
 */
import { RTL_SUPPORTED_DOC, type ExerciseType } from '@/config/exercise-types';

/** The course's direction and the engines it may use. Explicit only in tests. */
export interface RtlPolicy {
  readonly dir: 'ltr' | 'rtl';
  readonly supported: readonly ExerciseType[];
}

/** The load error for an exercise of `type` at `filePath`, or null when it may load. */
export function rtlGateMessage(
  type: ExerciseType,
  filePath: string,
  policy: RtlPolicy,
): string | null {
  if (policy.dir !== 'rtl' || policy.supported.includes(type)) return null;
  return (
    `${filePath}: the "${type}" engine is not available in right-to-left courses. ` +
    `Supported engines: ${RTL_SUPPORTED_DOC}`
  );
}
