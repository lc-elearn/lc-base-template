/**
 * profile-run.ts — `bun run profile:run <id> [--reclaim-stale] [--full-copy] [--e2e]`.
 *
 * Stages the profile outside the repository, builds it there with the environment's
 * `DEBUG` and `BASE_URL`, and writes `BUILD-OK` (RTL PR 6 plan, §3.2). Prints the run's
 * report as JSON (also kept as `report.json` in the run folder) and exits non-zero on
 * any failure. SIGINT, SIGTERM and SIGHUP stop the running step and release the lock.
 *
 * A thin entry point: the logic and its tests are in `src/build/profile-run.ts` and
 * `src/build/profile-run-args.ts`.
 */
import { realpathSync } from 'node:fs';
import { constants } from 'node:os';
import { parseProfileRunArgs } from '../src/build/profile-run-args';
import { listCheckoutFiles, registryProfileSource, runProfile } from '../src/build/profile-run';
import { profileById } from '../src/build/profiles';

let args;
try {
  args = parseProfileRunArgs(process.argv.slice(2));
} catch (error) {
  console.error((error as Error).message);
  process.exit(2);
}

const checkoutRoot = realpathSync(process.cwd());
const checkoutFiles = listCheckoutFiles(checkoutRoot);
let profile;
try {
  profile = registryProfileSource(checkoutRoot, checkoutFiles, profileById(args.profile));
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}

const controller = new AbortController();
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
  process.on(signal, () => controller.abort(signal));
}

const report = await runProfile({
  checkoutRoot,
  profile,
  env: process.env,
  checkoutFiles,
  reclaimStale: args.reclaimStale,
  dependencyCopy: args.dependencyCopy,
  afterBuild: args.e2e ? [['bun', 'run', 'test:e2e']] : [],
  signal: controller.signal,
  log: (line) => console.error(`profile:run ${line}`),
});

console.log(JSON.stringify(report, null, 2));
if (report.aborted) {
  const number = constants.signals[report.aborted as NodeJS.Signals] ?? 15;
  process.exit(128 + number);
}
if (!report.ok) {
  console.error(`profile:run failed: ${report.error}`);
  process.exit(1);
}
