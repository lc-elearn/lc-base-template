/**
 * profile-verify.ts — `bun run profile:verify <id>`: guards a–j on one content profile, in
 * its explicit context (RTL PR 6 plan, §4.1, §4.2).
 *
 * `ltr-es` is the checkout's own course, so the suite runs where it is. Any other profile
 * is staged and built by the stage tool, and the suite is a step of that run, under its
 * lock, before the run completes. Either way the result is read from Vitest's report:
 * every guard must have run and every test passed. Prints a JSON summary; exits 1 if not.
 *
 * A thin entry point: what runs and how it is judged is `src/build/profile-suite.ts`.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { listCheckoutFiles, registryProfileSource, runProfile } from '../src/build/profile-run';
import {
  guardCounts,
  readSuiteReport,
  suiteCommand,
  suitePassProblems,
  type SuiteTest,
} from '../src/build/profile-suite';
import { profileById, type ProfileDefinition } from '../src/build/profiles';

/** Where a staged suite writes its report: the run's own `tmp/`, beside the stage's root. */
const STAGE_REPORT = '../tmp/profile-suite.json';

interface Verified {
  tests: SuiteTest[];
  /** Set when the run itself failed; the suite's own failures are in `tests`. */
  error?: string;
}

const checkoutRoot = realpathSync(process.cwd());

function verifyInCheckout(profile: ProfileDefinition): Verified {
  const work = mkdtempSync(path.join(tmpdir(), 'lc-profile-verify-'));
  try {
    const output = path.join(work, 'profile-suite.json');
    const env = { ...process.env, LC_PROFILE: profile.id };
    const run = ([command, ...args]: string[]) =>
      spawnSync(command, args, { cwd: checkoutRoot, env, stdio: ['ignore', 2, 2] }).status;
    if (run(['bun', 'run', 'lang:map']) !== 0) return { tests: [], error: 'lang:map failed' };
    const exit = run(suiteCommand(output));
    if (!existsSync(output)) return { tests: [], error: 'the suite wrote no report' };
    const tests = readSuiteReport(readFileSync(output, 'utf8'), checkoutRoot);
    // Vitest also fails for an error outside any test, which its report does not list.
    return { tests, ...(exit === 0 ? {} : { error: `the suite exited with code ${exit}` }) };
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

async function verifyInStage(profile: ProfileDefinition): Promise<Verified> {
  const controller = new AbortController();
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
    process.on(signal, () => controller.abort(signal));
  }
  const checkoutFiles = listCheckoutFiles(checkoutRoot);
  const report = await runProfile({
    checkoutRoot,
    profile: registryProfileSource(checkoutRoot, checkoutFiles, profile),
    env: process.env,
    checkoutFiles,
    steps: [['bun', 'run', 'build'], suiteCommand(STAGE_REPORT)],
    signal: controller.signal,
    log: (line) => console.error(`profile:verify ${line}`),
  });
  const output = report.stageRoot ? path.join(report.stageRoot, STAGE_REPORT) : '';
  const tests = existsSync(output)
    ? readSuiteReport(readFileSync(output, 'utf8'), report.stageRoot!)
    : [];
  return { tests, ...(report.ok ? {} : { error: report.error ?? 'the run failed' }) };
}

try {
  const args = process.argv.slice(2);
  if (args.length !== 1) throw new Error('Usage: bun run profile:verify <profile id>');
  const profile = profileById(args[0]);
  const { tests, error } =
    profile.dir === '' ? verifyInCheckout(profile) : await verifyInStage(profile);
  const problems = [...(error ? [error] : []), ...suitePassProblems(tests)];
  const summary = {
    ok: problems.length === 0,
    profile: profile.id,
    tests: tests.length,
    guards: guardCounts(tests),
    problems,
  };
  console.log(JSON.stringify(summary, null, 2));
  process.exit(summary.ok ? 0 : 1);
} catch (error) {
  console.error(`profile:verify failed: ${(error as Error).message}`);
  process.exit(2);
}
