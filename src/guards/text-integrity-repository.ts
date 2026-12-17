/**
 * text-integrity-repository.ts — guard i's repository check, for any course root (RTL PR 6
 * plan, §4.4).
 *
 * Moved unchanged out of `text-integrity.test.ts`, which still asserts it over this repo
 * and over each language policy ("the test below" is that file's), so the per-profile
 * suite can run the same check on a staged course without importing a test file or
 * keeping a second copy of the two rule kinds.
 */
import { authoredStrings, findTextProblems } from './text-integrity';
import { sweepCourse } from './text-sweep';

/** The language rules: read only in each text's effective language, by the sweep. */
const LANGUAGE_RULES: ReadonlySet<string> = new Set(['misplaced-mark', 'wrong-letter']);

/**
 * What the repository test below asserts, for any course root. Rules 1–3 read every
 * authored string `authoredStrings` collects, asset paths excluded, with no language
 * profile: they never depend on language. The language rules (rule 4, wrong letters)
 * are the sweep's alone (text-sweep.ts), in each text's effective language, so this
 * check can never overrule an explicit `lang` (Codex review of Checkpoint 3).
 */
export function repositoryProblems(root: string): string[] {
  const generic = authoredStrings(root).flatMap((entry) =>
    findTextProblems(entry.value).map(
      (problem) => `${entry.source} → ${problem.kind}: ${problem.detail}`,
    ),
  );
  const language = sweepCourse(root)
    .filter((problem) => LANGUAGE_RULES.has(problem.kind))
    .map((problem) => `${problem.source}${problem.pointer} → ${problem.kind}: ${problem.detail}`);
  return [...generic, ...language];
}
