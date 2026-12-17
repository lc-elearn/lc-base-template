/**
 * profile-mutations.ts — `bun run profile:mutations [--report <file>]`: the guard mutation
 * matrix on the Arabic profile (RTL PR 6 plan, §4.5).
 *
 * First the control: the unchanged profile is staged, checked by guards a–j and built,
 * and must pass. Then, for each mutation, a fresh stage: the language map, the one change,
 * and the same suite, which must fail in exactly the listed tests for exactly the listed
 * reasons, in a run that ended as expected at every layer. Each is a live run of the stage
 * tool under its own lock; a finished stage is only read.
 *
 * TWO STEPS ARE THIS SCRIPT AGAIN, run by the stage and refused to anyone else
 * (`src/build/profile-mutation-step.ts`): `--apply <id> --stage <path>` makes the change;
 * `--suite <id> --stage <path>` runs the suite, records how its process ended, and ends
 * well only for the exit code that run must have. A mutated stage is never built, so its
 * run still ends refused, with nothing to reuse.
 *
 * Every stage lives under this command's own temporary `PROFILE_BUILD_DIR`, which
 * `profile:clean` removes at the end. Prints a JSON report; with `--report <file>` it is
 * also written there, with each run's suite report, endings and step logs in a folder
 * beside it. Exits 1 unless the whole matrix passed.
 *
 * A thin driver: the changes are `src/build/profile-mutations.ts`, the decisions
 * `src/build/profile-mutation-matrix.ts`.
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
  COMPLETION_FILE,
  MARKER_FILE,
  RELEASE_FILE,
  verifyServable,
} from '../src/build/profile-manifest';
import {
  matrixReport,
  runMatrix,
  type FinishedRun,
  type MatrixResult,
} from '../src/build/profile-mutation-matrix';
import { mutationById, type ProfileMutation } from '../src/build/profile-mutations';
import { authoriseMutationStep } from '../src/build/profile-mutation-step';
import {
  listCheckoutFiles,
  namespaceFor,
  registryProfileSource,
  runProfile,
} from '../src/build/profile-run';
import { runDirName } from '../src/build/profile-stage-paths';
import type { StagedRun } from '../src/build/profile-suite-outcome';
import { runSuiteStep, SUITE_FILES } from '../src/build/profile-suite-step';
import { profileById } from '../src/build/profiles';

const CONTROL = 'control';

const args = process.argv.slice(2);

// ----------------------------------------------------- the steps a stage runs on itself

/** The stage named, if this process is its running step; throws, changing nothing, if not. */
function ownStage(named: string | undefined) {
  const { cwd, pid, ppid, env } = process;
  return authoriseMutationStep(named, { cwd: cwd(), pid, ppid, env });
}

async function applyStep(id: string, named: string): Promise<number> {
  const { apply } = mutationById(id);
  if (!apply) throw new Error(`${id} changes no file`);
  const stage = ownStage(named);
  // Loaded here: the reader needs the stage's generated language map.
  const { loadLo } = await import('../src/lo/load-lo-disk');
  console.log(JSON.stringify(apply(stage.root, { stage, loadLesson: loadLo }), null, 2));
  return 0;
}

function suiteStep(id: string, named: string): number {
  const mutation = id === CONTROL ? undefined : mutationById(id);
  const expected = mutation ? 'fails' : 'passes';
  return runSuiteStep(ownStage(named), expected, mutation?.env ?? {}, (suite) => {
    // In this step's own process group, so the stage tool stops both together.
    const { status, signal, error } = spawnSync(suite.command, suite.args, {
      stdio: 'inherit',
      env: { ...process.env, ...suite.env },
    });
    return { code: status, signal, ...(error ? { error: error.message } : {}) };
  });
}

if (args[0] === '--apply' || args[0] === '--suite') {
  try {
    const [step, id, flag, named] = args;
    if (flag !== '--stage' || args.length !== 4) {
      throw new Error(`Usage, by a stage only: ${step} <mutation> --stage <its full path>`);
    }
    process.exit(step === '--apply' ? await applyStep(id, named) : suiteStep(id, named));
  } catch (error) {
    console.error((error as Error).message);
    process.exit(2);
  }
}

// --------------------------------------------------------------------------- the matrix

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
let results: MatrixResult[] = [];

/** Keeps a finished run's suite report, endings and logs; the next run removes them. */
function keepEvidence(id: string, runDir: string): void {
  if (!evidenceDir) return;
  for (const name of Object.values(SUITE_FILES)) {
    const kept = path.join(runDir, 'tmp', name);
    const as = `${id}.${name.replace('profile-', '')}`;
    if (existsSync(kept)) writeEvidenceFile(evidenceDir, as, readFileSync(kept, 'utf8'));
  }
  for (const name of readdirSync(path.join(runDir, 'logs'))) {
    const logText = readFileSync(path.join(runDir, 'logs', name), 'utf8');
    writeEvidenceFile(evidenceDir, `${id}.${name}`, logText);
  }
}

/** A JSON file a step wrote: its value, why it cannot be read, or undefined if not there. */
function readRecord<Value extends object>(file: string): Value | string | undefined {
  if (!existsSync(file)) return undefined;
  try {
    const value = JSON.parse(readFileSync(file, 'utf8')) as Value | null;
    return typeof value === 'object' && value !== null ? value : 'not an object';
  } catch (error) {
    return (error as Error).message;
  }
}

async function runStage(mutation?: ProfileMutation): Promise<FinishedRun> {
  const started = performance.now();
  controller.signal.throwIfAborted();
  const checkoutFiles = listCheckoutFiles(checkoutRoot);
  // The stage's path is settled before the run, so its steps can be told which is theirs.
  const now = new Date();
  const profile = registryProfileSource(checkoutRoot, checkoutFiles, profileById('rtl-ar'));
  const { variantDir } = namespaceFor({ checkoutRoot, profile, env });
  const stage = path.join(variantDir, runDirName(now, process.pid), 'root');
  const id = mutation?.id ?? CONTROL;
  const step = (name: string) => [
    'bun',
    'scripts/profile-mutations.ts',
    name,
    id,
    '--stage',
    stage,
  ];
  const steps = [
    ['bun', 'run', 'lang:map'],
    ...(mutation?.apply ? [step('--apply')] : []),
    step('--suite'),
    ...(mutation ? [] : [['bun', 'run', 'build']]),
  ];
  const report = await runProfile({
    checkoutRoot,
    profile,
    env,
    now: () => now,
    checkoutFiles,
    steps,
    signal: controller.signal,
  });
  const { runDir, runId, stageRoot, lockPath } = report;
  // Anything thrown from here on says how the run itself ended as well.
  try {
    if (!runDir || !runId || stageRoot !== stage) throw new Error(`no stage at ${stage}`);
    keepEvidence(id, runDir);
    controller.signal.throwIfAborted();
    const inTmp = (name: string) => path.join(runDir, 'tmp', name);
    const output = inTmp(SUITE_FILES.report);
    const buildRecords = [
      ...[MARKER_FILE, COMPLETION_FILE].map((name) => path.join(variantDir, name)),
      path.join(runDir, RELEASE_FILE),
    ];
    const { ok, error, aborted, releaseNote } = report;
    const staged: StagedRun = {
      run: { ok, error, aborted, releaseNote },
      exit: readRecord(inTmp(SUITE_FILES.exit)),
      vitest: readRecord(inTmp(SUITE_FILES.record)),
      report: existsSync(output) ? readFileSync(output, 'utf8') : undefined,
      buildRecords: buildRecords.filter(existsSync).map((file) => path.basename(file)),
      servable: verifyServable(variantDir, runId, path.join(stage, 'dist')),
      lockLeft: existsSync(lockPath),
    };
    return {
      staged,
      root: stage,
      ...(mutation?.apply ? { facts: readRecord(path.join(runDir, 'logs', 'build-1.log')) } : {}),
      seconds: Math.round((performance.now() - started) / 100) / 10,
    };
  } catch (error) {
    const why = error instanceof Error ? error.message : String(error);
    throw new Error(`${id}: ${why}. The run: ${report.error ?? 'no error'}`, { cause: error });
  }
}

async function main(): Promise<void> {
  await runMatrix(runStage, (result) => {
    results = [...results, result];
    log(`${result.ok ? 'PASS' : 'FAIL'} ${result.id}`);
    for (const problem of result.problems) log(`  ${problem}`);
  });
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
const { ok, problems } = matrixReport(results, outcome);
const report = {
  ok,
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
