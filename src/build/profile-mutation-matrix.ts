/**
 * profile-mutation-matrix.ts — the mutation matrix's decisions: which runs to make, and
 * whether each proves its point (RTL PR 6 plan, §4.5; Codex CP2 review, finding 2).
 *
 * Two questions, both of which must be answered well. Did the run end exactly as it should,
 * at every layer (`profile-suite-outcome.ts`)? And did exactly the listed tests fail, with
 * exactly the listed problems (`mutationVerdict`)? The second is only evidence if the first
 * holds, so how each run ended is kept in the result, whatever the answer.
 *
 * Staging and running are the caller's (`scripts/profile-mutations.ts`), so the decisions
 * are tested with runs that end in every wrong way.
 */
import {
  controlVerdict,
  matrixProblems,
  mutationVerdict,
  PROFILE_MUTATIONS,
  type MatrixVerdict,
  type MutationFacts,
  type ProfileMutation,
} from './profile-mutations';
import { readSuiteReport, type SuiteTest } from './profile-suite';
import { outcomeProblems, suiteReportProblems, type StagedRun } from './profile-suite-outcome';

/** One staged run, finished or not, as the caller found it. */
export interface FinishedRun {
  staged: StagedRun;
  /** The stage's root: the report names its files below it. */
  root: string;
  /** What the change established, or why that cannot be read; absent if never written. */
  facts?: MutationFacts | string;
  seconds: number;
}

export interface MatrixResult extends MatrixVerdict {
  id: string;
  change: string;
  facts?: MutationFacts;
  /** How the run really ended; the report's text is kept beside it, not in it. */
  process: Omit<StagedRun, 'report'>;
  seconds: number;
}

/** The tests a report lists; none from one that is not a sound report. */
function testsOf({ staged, root }: FinishedRun): SuiteTest[] {
  const isSound = suiteReportProblems(staged.report).length === 0;
  return isSound ? readSuiteReport(staged.report!, root) : [];
}

function resultOf(
  id: string,
  change: string,
  run: FinishedRun,
  verdict: MatrixVerdict,
  changesFiles = false,
): MatrixResult {
  const { staged, seconds } = run;
  const facts = typeof run.facts === 'object' ? run.facts : undefined;
  const unproved =
    changesFiles && !facts ? [`no account of the change: ${String(run.facts ?? 'none')}`] : [];
  const { run: ended, exit, vitest, buildRecords, servable, lockLeft } = staged;
  const outcome = outcomeProblems(staged, id === CONTROL ? 'passes' : 'fails');
  const problems = [...outcome, ...unproved, ...verdict.problems];
  return {
    id,
    change,
    ...verdict,
    ok: problems.length === 0,
    problems,
    ...(facts ? { facts } : {}),
    process: { run: ended, exit, vitest, buildRecords, servable, lockLeft },
    seconds,
  };
}

const CONTROL = 'control';

/**
 * The control, then every mutation. Throws if the control fails: no mutation would prove
 * anything after that. `onResult` gets each result as it is reached, the control's too.
 */
export async function runMatrix(
  runStage: (mutation?: ProfileMutation) => Promise<FinishedRun>,
  onResult: (result: MatrixResult) => void = () => {},
): Promise<MatrixResult[]> {
  const control = await runStage();
  const controlTests = testsOf(control);
  const first = resultOf(
    CONTROL,
    'none: the profile as it is, then built',
    control,
    controlVerdict(controlTests),
  );
  onResult(first);
  if (!first.ok) throw new Error('the control failed, so no mutation would prove anything');
  let results = [first];
  for (const mutation of PROFILE_MUTATIONS) {
    const run = await runStage(mutation);
    const verdict = mutationVerdict(mutation, testsOf(run), controlTests);
    const changesFiles = mutation.apply !== undefined;
    const result = resultOf(mutation.id, mutation.change, run, verdict, changesFiles);
    onResult(result);
    results = [...results, result];
  }
  return results;
}

/** Whether the matrix as a whole passed: its results, and how the command itself ended. */
export function matrixReport(
  results: readonly MatrixResult[],
  ended: { failure?: string; cleanupProblem?: string },
): { ok: boolean; problems: string[] } {
  const problems = [
    ...matrixProblems(results),
    ...[ended.failure, ended.cleanupProblem].filter((problem) => problem !== undefined),
  ];
  return { ok: problems.length === 0, problems };
}
