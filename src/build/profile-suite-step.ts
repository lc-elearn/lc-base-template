/**
 * profile-suite-step.ts — the suite as a step of a staged run: run, recorded, and passed on
 * only for the exit that run must have (Codex CP2 review, finding 2).
 *
 * A mutation's suite must fail, and the stage tool stops a run at a step that fails, which
 * would leave its error naming every possible cause alike. So this step ends well when the
 * suite exits with exactly the code expected, and the run goes on to be refused for having
 * built nothing: one exact, known error. Any other end makes the step, and the run, fail
 * with an error of their own. Nothing is judged here beyond the exit; the reports are
 * `profile-suite-outcome.ts`'s.
 */
import path from 'node:path';
import type { AuthorisedStage } from './profile-mutation-step';
import { suiteCommand } from './profile-suite';
import { EXPECTED_EXIT, type Expectation, type SuiteExit } from './profile-suite-outcome';
import { SUITE_RUN_VAR } from './profile-suite-reporter';

/** In the run's own `tmp/`: Vitest's report, its record of its end, and its process's. */
export const SUITE_FILES = {
  report: 'profile-suite.json',
  record: 'profile-suite-run.json',
  exit: 'profile-suite-exit.json',
} as const;

/** This step's own exit code when the suite did not end as expected. */
export const UNEXPECTED_SUITE_END = 3;

export interface SuiteProcess {
  command: string;
  args: string[];
  env: Record<string, string>;
}

/**
 * Runs the suite in `stage` through `run` and records its exit; the code this step must
 * end with. The stage is checked again before the record is written, since the suite has
 * run in between.
 */
export function runSuiteStep(
  stage: AuthorisedStage,
  expected: Expectation,
  extraEnv: Readonly<Record<string, string>>,
  run: (suite: SuiteProcess) => SuiteExit,
): number {
  const tmp = path.join(path.dirname(stage.root), 'tmp');
  const [command, ...args] = suiteCommand(path.join(tmp, SUITE_FILES.report), {
    withEnding: true,
  });
  const exit = run({
    command,
    args,
    env: { ...extraEnv, [SUITE_RUN_VAR]: path.join(tmp, SUITE_FILES.record) },
  });
  try {
    stage.record(SUITE_FILES.exit, JSON.stringify(exit));
  } catch (error) {
    const ended = `The suite ended with ${JSON.stringify(exit)}`;
    throw new Error(`${ended}, not recorded: ${(error as Error).message}`, { cause: error });
  }
  const asExpected =
    exit.error === undefined && exit.signal === null && exit.code === EXPECTED_EXIT[expected];
  return asExpected ? 0 : UNEXPECTED_SUITE_END;
}
