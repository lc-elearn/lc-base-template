/**
 * profile-mutations.ts — `bun run profile:mutations [--report <file>]`: the guard mutation
 * matrix on the Arabic profile (RTL PR 6 plan, §4.5).
 *
 * First the control: the unchanged profile is staged, checked by guards a–j and built,
 * and must pass. Then, for each mutation, a fresh stage: the language map, the one change
 * (this script again, as `--apply <id> --stage <path>`, run by the stage), and the same suite, which must
 * fail in exactly the listed tests for exactly the listed reasons. Each is a live run of
 * the stage tool under its own lock; a finished stage is only read.
 *
 * Every stage lives under this command's own temporary `PROFILE_BUILD_DIR`, which
 * `profile:clean` removes at the end. Prints a JSON report; with `--report <file>` it is
 * also written there, with each run's suite report and step logs in a folder beside it.
 * Exits 1 unless the whole matrix passed.
 *
 * A thin driver: the changes and the verdicts are `src/build/profile-mutations.ts`.
 */
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  deliverReport,
  prepareEvidenceDir,
  runIsolationLifecycle,
  writeEvidenceFile,
  writeReportFile,
} from '../src/build/profile-isolation-safety';
import {
  controlVerdict,
  matrixProblems,
  mutationById,
  mutationVerdict,
  PROFILE_MUTATIONS,
  type MatrixVerdict,
  type ProfileMutation,
} from '../src/build/profile-mutations';
import { authoriseMutationStep } from '../src/build/profile-mutation-step';
import {
  listCheckoutFiles,
  namespaceFor,
  registryProfileSource,
  runProfile,
} from '../src/build/profile-run';
import { runDirName } from '../src/build/profile-stage-paths';
import { readSuiteReport, suiteCommand, type SuiteTest } from '../src/build/profile-suite';
import { profileById } from '../src/build/profiles';

/** The run's own `tmp/`, beside the stage's root, where every step runs. */
const SUITE_REPORT = '../tmp/profile-suite.json';
const LANG_MAP = ['bun', 'run', 'lang:map'];

const args = process.argv.slice(2);

// ------------------------------------------------------ the step a stage runs on itself

if (args[0] === '--apply') {
  // Only as the running step of its own live stage: everything is checked before anything
  // is read for the change, and again before each write (profile-mutation-step.ts).
  try {
    const [, id, flag, named] = args;
    const { apply } = mutationById(id);
    if (!apply || flag !== '--stage' || args.length !== 4) {
      throw new Error('Usage, by a stage only: --apply <mutation> --stage <its full path>');
    }
    const { cwd, pid, ppid, env } = process;
    const stage = authoriseMutationStep(named, { cwd: cwd(), pid, ppid, env });
    // Loaded here: the reader needs the stage's generated language map.
    const { loadLo } = await import('../src/lo/load-lo-disk');
    console.log(JSON.stringify(apply(stage.root, { stage, loadLesson: loadLo }), null, 2));
    process.exit(0);
  } catch (error) {
    console.error((error as Error).message);
    process.exit(2);
  }
}

// --------------------------------------------------------------------------- the matrix

interface MatrixResult extends MatrixVerdict {
  id: string;
  change: string;
  /** What the change established (`--apply`'s output), for a change made to files. */
  facts?: unknown;
  seconds: number;
}

if (args.length > 0 && (args[0] !== '--report' || args.length !== 2)) {
  console.error('Usage: bun run profile:mutations [--report <file>]');
  process.exit(2);
}
const reportFile = args[1];
let evidenceDir: string | undefined;
try {
  evidenceDir = reportFile ? prepareEvidenceDir(reportFile) : undefined;
} catch (error) {
  console.error(`profile:mutations: ${(error as Error).message}`);
  process.exit(2);
}

const checkoutRoot = realpathSync(process.cwd());
const work = realpathSync(mkdtempSync(path.join(tmpdir(), 'lc-profile-mutations-')));
const stages = path.join(work, 'stages');
mkdirSync(stages);
const env = { ...process.env, PROFILE_BUILD_DIR: stages };
const log = (line: string) => console.error(`profile:mutations ${line}`);
const controller = new AbortController();
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
  process.on(signal, () => controller.abort(signal));
}
const results: MatrixResult[] = [];

/** Keeps a finished run's suite report and logs; the next run removes them. */
function keepEvidence(id: string, runDir: string): void {
  if (!evidenceDir) return;
  const suite = path.join(runDir, 'tmp', path.basename(SUITE_REPORT));
  if (existsSync(suite)) {
    writeEvidenceFile(evidenceDir, `${id}.suite.json`, readFileSync(suite, 'utf8'));
  }
  for (const name of readdirSync(path.join(runDir, 'logs'))) {
    const logText = readFileSync(path.join(runDir, 'logs', name), 'utf8');
    writeEvidenceFile(evidenceDir, `${id}.${name}`, logText);
  }
}

interface StagedSuite {
  tests: SuiteTest[];
  runOk: boolean;
  error: string;
  facts?: unknown;
  seconds: number;
}

async function runInStage(mutation?: ProfileMutation): Promise<StagedSuite> {
  const started = performance.now();
  controller.signal.throwIfAborted();
  const checkoutFiles = listCheckoutFiles(checkoutRoot);
  // The stage's path is settled before the run, so the step can be told which is its own.
  const now = new Date();
  const profile = registryProfileSource(checkoutRoot, checkoutFiles, profileById('rtl-ar'));
  const { variantDir } = namespaceFor({ checkoutRoot, profile, env });
  const stage = path.join(variantDir, runDirName(now, process.pid), 'root');
  const suite = suiteCommand(SUITE_REPORT);
  const variables = Object.entries(mutation?.env ?? {}).map(([name, value]) => `${name}=${value}`);
  const steps = mutation
    ? [
        LANG_MAP,
        ...(mutation.apply
          ? [['bun', 'scripts/profile-mutations.ts', '--apply', mutation.id, '--stage', stage]]
          : []),
        variables.length > 0 ? ['env', ...variables, ...suite] : suite,
      ]
    : [LANG_MAP, suite, ['bun', 'run', 'build']];
  const report = await runProfile({
    checkoutRoot,
    profile,
    env,
    now: () => now,
    checkoutFiles,
    steps,
    signal: controller.signal,
  });
  controller.signal.throwIfAborted();
  const id = mutation?.id ?? 'control';
  if (!report.runDir || !report.stageRoot) throw new Error(`${id}: no stage: ${report.error}`);
  keepEvidence(id, report.runDir);
  const output = path.join(report.stageRoot, SUITE_REPORT);
  if (!existsSync(output)) throw new Error(`${id}: the suite did not run: ${report.error}`);
  const factsLog = path.join(report.runDir, 'logs', 'build-1.log');
  return {
    tests: readSuiteReport(readFileSync(output, 'utf8'), report.stageRoot),
    runOk: report.ok,
    error: report.error ?? '',
    ...(mutation?.apply ? { facts: JSON.parse(readFileSync(factsLog, 'utf8')) } : {}),
    seconds: Math.round((performance.now() - started) / 100) / 10,
  };
}

function record(id: string, change: string, run: StagedSuite, verdict: MatrixVerdict): void {
  const { facts, seconds } = run;
  results.push({ id, change, ...verdict, ...(facts ? { facts } : {}), seconds });
  log(`${verdict.ok ? 'PASS' : 'FAIL'} ${id}`);
  for (const problem of verdict.problems) log(`  ${problem}`);
}

/** A verdict with one more reason it does not hold. */
const refused = (verdict: MatrixVerdict, reason: string): MatrixVerdict => ({
  ...verdict,
  ok: false,
  problems: [...verdict.problems, reason],
});

async function main(): Promise<void> {
  const control = await runInStage();
  const passed = controlVerdict(control.tests);
  record(
    'control',
    'none: the profile as it is, then built',
    control,
    control.runOk ? passed : refused(passed, `the run failed: ${control.error}`),
  );
  if (!results[0].ok) throw new Error('the control failed, so no mutation would prove anything');
  for (const mutation of PROFILE_MUTATIONS) {
    const run = await runInStage(mutation);
    const verdict = mutationVerdict(mutation, run.tests, control.tests);
    record(
      mutation.id,
      mutation.change,
      run,
      run.runOk ? refused(verdict, 'the stage tool accepted the run') : verdict,
    );
  }
}

const started = performance.now();
const outcome = await runIsolationLifecycle({
  main,
  clean: () => {
    const cleaned = spawnSync('bun', ['scripts/profile-clean.ts'], {
      cwd: checkoutRoot,
      env,
      encoding: 'utf8',
    });
    return { exit: cleaned.status, stderr: cleaned.stderr ?? String(cleaned.error ?? '') };
  },
  removeWork: () => rmSync(work, { recursive: true, force: true }),
  work,
});
const problems = [
  ...matrixProblems(results),
  ...[outcome.failure, outcome.cleanupProblem].filter((problem) => problem !== undefined),
];
const report = {
  ok: problems.length === 0,
  problems,
  platform: process.platform,
  seconds: Math.round((performance.now() - started) / 100) / 10,
  results,
  ...(evidenceDir ? { evidence: evidenceDir } : {}),
};
const writeProblem = deliverReport(`${JSON.stringify(report, null, 2)}\n`, reportFile, {
  print: (out) => console.log(out),
  write: writeReportFile,
});
for (const problem of [...problems, ...(writeProblem ? [writeProblem] : [])])
  log(`ERROR ${problem}`);
process.exit(report.ok && writeProblem === undefined ? 0 : 1);
