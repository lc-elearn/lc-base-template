/**
 * profile-isolation.ts — `bun run profile:isolation [--report <file>]`: the isolation
 * checks of RTL PR 6 plan §3.7 that need real builds, in the mode and base the
 * environment selects (`DEBUG`, `BASE_URL`), read exactly as `bun run build` reads them.
 *
 * Prints a JSON report (one entry per check, `ok` overall) and exits 1 if any check
 * fails. CP6 runs it in CI; locally, run it once per mode × base. The leakage checks use
 * synthetic profiles in a temporary folder; the real-profile ones build `profiles/rtl-ar/`.
 *
 * WHAT IT DOES TO THE CHECKOUT. Equivalence needs ordinary builds, so it runs
 * `bun run build` in the checkout twice, each clean (removing `dist/`,
 * `node_modules/.vite` and `node_modules/.tmp` first, as CP0 did), and leaves `dist/` as
 * that build, as `bun run build` would. Everything after those two builds must leave the
 * checkout unchanged, and two checks prove it: a SHA-256 manifest of the root's state,
 * and `find node_modules -newer <sentinel>`.
 *
 * WHAT IT LEAVES BEHIND. Nothing: every stage lives under this run's own temporary
 * `PROFILE_BUILD_DIR`, which `profile:clean` itself removes, and the rest of the work
 * folder is removed at the end. With `--report <file>`, the manifests it compared are
 * kept in `<file>.manifests/` beside the report. SIGINT, SIGTERM and SIGHUP stop the
 * running stage's build (its process group) before the script exits.
 *
 * A thin driver: each check's decision is a tested function in
 * `src/build/profile-isolation-verdicts.ts` or `profile-isolation-real.ts`, and its
 * measurements come from the latter, `profile-isolation.ts` and the stage tool's modules.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { buildBase } from '../src/build/build-base';
import { isDebugRequested } from '../src/build/build-entries';
import { compareDist } from '../src/build/dist-compare';
import { collectLangTags } from '../src/build/lang-collect';
import {
  ordinaryCleanupTargets,
  deliverReport,
  prepareEvidenceDir,
  runIsolationLifecycle,
  writeEvidenceFile,
  writeReportFile,
} from '../src/build/profile-isolation-safety';
import {
  expectedLangMapText,
  langMapTags,
  leakageFindings,
  rootStateManifest,
  sharedSourceManifest,
  writeSyntheticProfile,
  type SyntheticProfileSpec,
} from '../src/build/profile-isolation';
import {
  alternatingVerdict,
  courseFindings,
  courseFragments,
  fileSetsVerdict,
  onlyIn,
  realMapVerdict,
} from '../src/build/profile-isolation-real';
import {
  DEFERRED_CHECKS,
  cleanupVerdict,
  concurrentVerdict,
  dependencyWritesVerdict,
  equivalenceVerdict,
  failedBuildVerdict,
  generatedDataVerdict,
  generatedProfileVerdict,
  interruptedVerdict,
  killedRunnerVerdict,
  layoutVerdict,
  leakageVerdict,
  nextRunVerdict,
  ordinaryReproducibleVerdict,
  overallVerdict,
  parallelVerdict,
  rootUnchangedVerdict,
  sharedSourceVerdict,
  staleLockVerdict,
  tailwindVerdict,
  type Verdict,
} from '../src/build/profile-isolation-verdicts';
import { sharedFiles } from '../src/build/profile-copy-plan';
import { processGroupIsAlive, readLock } from '../src/build/profile-lock';
import {
  distManifest,
  formatManifest,
  hashTree,
  readMarker,
  verifyServable,
  type Manifest,
} from '../src/build/profile-manifest';
import {
  listCheckoutFiles,
  listTreeFiles,
  gitEnvFree,
  namespaceFor,
  registryProfileSource,
  runProfile,
  type ProfileSource,
  type RunProfileOptions,
  type RunReport,
} from '../src/build/profile-run';
import { profileById } from '../src/build/profiles';
import { runTailwindProbe } from '../src/build/profile-tailwind-probe';

interface CheckResult extends Verdict {
  name: string;
}

interface Staged {
  report: RunReport;
  dist: Manifest;
}

const checkoutRoot = realpathSync(process.cwd());
const reportArg = process.argv.indexOf('--report');
const reportFile = reportArg >= 0 ? process.argv[reportArg + 1] : undefined;
// Checked before any work: the report target, then the evidence folder; a folder this
// tool did not make is never touched, and evidence is never deleted (F5; corrective C5).
let evidenceDir: string | undefined;
try {
  evidenceDir = reportFile ? prepareEvidenceDir(reportFile) : undefined;
} catch (error) {
  console.error(`profile:isolation: ${(error as Error).message}`);
  process.exit(2);
}
const work = realpathSync(mkdtempSync(path.join(tmpdir(), 'lc-profile-isolation-')));
const stagesBase = path.join(work, 'stages');
const env: Record<string, string | undefined> = { ...process.env, PROFILE_BUILD_DIR: stagesBase };
const results: CheckResult[] = [];
const started = performance.now();
const log = (line: string) => console.error(`profile:isolation ${line}`);
// Read inside main, so a failure here still runs the final clean (Codex CP1 corrective C5).
let checkoutFiles: string[] = [];
let ltrEs: ProfileSource;

// A signal stops the stage being built (its process group) before this script exits.
const controller = new AbortController();
const cliChildren = new Set<ReturnType<typeof spawn>>();
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
  process.on(signal, () => {
    log(`stopping on ${signal}`);
    controller.abort(signal);
    for (const child of cliChildren) child.kill('SIGTERM');
  });
}

function record(name: string, verdict: Verdict): void {
  results.push({ name, ...verdict });
  log(`${verdict.ok ? 'PASS' : 'FAIL'} ${name}`);
}

function seconds(since: number): number {
  return Math.round((performance.now() - since) / 100) / 10;
}

/** Keeps a compared manifest in the evidence folder (written as it is taken, so nothing is lost on failure). */
function save(name: string, manifest: Manifest): void {
  // Through writeEvidenceFile: no link in the evidence folder is followed (review R9).
  if (evidenceDir) writeEvidenceFile(evidenceDir, `${name}.txt`, formatManifest(manifest));
}

function ordinaryBuild(label: string): { manifest: Manifest; seconds: number; copy: string } {
  // Each target is checked first: node_modules/ must be the checkout's own folder (F5).
  for (const target of ordinaryCleanupTargets(checkoutRoot)) {
    rmSync(target, { recursive: true, force: true });
  }
  const t = performance.now();
  const result = spawnSync('bun', ['run', 'build'], {
    cwd: checkoutRoot,
    env: process.env,
    encoding: 'utf8',
  });
  if (result.status !== 0) {
    throw new Error(`ordinary build ${label} failed:\n${result.stdout}${result.stderr}`);
  }
  const took = seconds(t);
  const copy = path.join(work, 'ordinary', label);
  mkdirSync(path.dirname(copy), { recursive: true });
  execFileSync('cp', ['-R', path.join(checkoutRoot, 'dist'), copy]);
  const manifest = distManifest(path.join(checkoutRoot, 'dist'));
  save(`ordinary-${label}`, manifest);
  return { manifest, seconds: took, copy };
}

let clock = Date.now();
/** A distinct, increasing start time per run, so two runs never share a folder name. */
function nextNow(): Date {
  clock = Math.max(clock + 1, Date.now());
  return new Date(clock);
}

function runOptions(
  profile: ProfileSource,
  extra: Partial<RunProfileOptions> = {},
): RunProfileOptions {
  return {
    checkoutRoot,
    profile,
    env,
    checkoutFiles,
    log,
    now: nextNow,
    signal: controller.signal,
    ...extra,
  };
}

async function stage(
  profile: ProfileSource,
  label: string,
  extra: Partial<RunProfileOptions> = {},
): Promise<Staged> {
  const report = await runProfile(runOptions(profile, extra));
  if (!report.ok) throw new Error(`${label}: staged run failed: ${report.error}`);
  const dist = distManifest(path.join(report.stageRoot!, 'dist'));
  save(`staged-${label}`, dist);
  return { report, dist };
}

const SPECS: Record<'a' | 'b' | 'f', SyntheticProfileSpec> = {
  a: { marker: 'ZQXSYNTHA', languageCode: 'fr', spanLang: 'it', lesson: 'alpha' },
  b: { marker: 'ZQXSYNTHB', languageCode: 'de', spanLang: 'pt', lesson: 'beta' },
  f: { marker: 'ZQXSYNTHF', languageCode: 'nl', spanLang: 'sv', lesson: 'gamma' },
};

function synthetic(spec: SyntheticProfileSpec): ProfileSource {
  const dir = path.join(work, 'fixtures', spec.lesson);
  writeSyntheticProfile(dir, spec);
  return { id: `synthetic-${spec.lesson}`, dir, files: listTreeFiles(dir) };
}

/** Runs `bun scripts/<script>` in its own process, as `bun run` does. */
function cli(script: string, args: string[]) {
  const child = spawn('bun', [`scripts/${script}`, ...args], {
    cwd: checkoutRoot,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  cliChildren.add(child);
  child.on('close', () => cliChildren.delete(child));
  return child;
}

interface Finished {
  code: number | null;
  stdout: string;
  stderr: string;
}

function finished(child: ReturnType<typeof cli>): Promise<Finished> {
  let stdout = '';
  let stderr = '';
  child.stdout?.on('data', (chunk) => (stdout += chunk));
  child.stderr?.on('data', (chunk) => (stderr += chunk));
  return new Promise((resolve) => child.on('close', (code) => resolve({ code, stdout, stderr })));
}

async function waitFor(
  predicate: () => boolean,
  label: string,
  timeoutMs = 180_000,
): Promise<void> {
  const until = Date.now() + timeoutMs;
  while (!predicate()) {
    controller.signal.throwIfAborted();
    if (Date.now() > until) throw new Error(`timed out waiting for ${label}`);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

function runFolders(variantDir: string): string[] {
  return existsSync(variantDir)
    ? readdirSync(variantDir).filter((name) => name.startsWith('run-'))
    : [];
}

function processesMentioning(fragment: string): string[] {
  const ps = spawnSync('ps', ['-ax', '-o', 'pid=,command='], { encoding: 'utf8' });
  return ps.stdout
    .split('\n')
    .filter((line) => line.includes(fragment) && !line.includes(' ps -ax'));
}

function deadPid(): number {
  const child = spawnSync(process.execPath, ['-e', 'console.log(process.pid)'], {
    encoding: 'utf8',
  });
  return Number(child.stdout.trim());
}

function langMapOf(root: string): string {
  return path.join(root, 'src/generated/lang-map.json');
}

/** Starts `profile:run ltr-es` and waits until its own run is building. */
async function startBuildingRun() {
  const where = namespaceFor({ checkoutRoot, profile: ltrEs, env });
  const holder = cli('profile-run.ts', ['ltr-es']);
  const done = finished(holder);
  // Its run folder ends in its pid; an earlier run's log in the variant must not count.
  const ownRun = () => runFolders(where.variantDir).find((run) => run.endsWith(`-${holder.pid}`));
  await waitFor(() => {
    const run = ownRun();
    return (
      run !== undefined &&
      existsSync(path.join(where.variantDir, run, 'logs', 'build-0.log')) &&
      readLock(where.lockPath)?.pgid !== undefined
    );
  }, 'the run to start building');
  return { where, holder, done, run: ownRun()! };
}

// ---------------------------------------------------------------------------------------
// §3.7: lock, interruption, stale lock (through the command line, as a person runs it).

async function lifecycleChecks(ordinary: Manifest): Promise<void> {
  const { where, holder, done, run } = await startBuildingRun();
  const lockDuringBuild = readLock(where.lockPath);
  const second = await finished(cli('profile-run.ts', ['ltr-es']));
  record(
    'concurrent-identical-variant',
    concurrentVerdict({
      holderPid: holder.pid,
      lockPidDuringBuild: lockDuringBuild?.pid,
      secondExit: second.code,
      secondStderr: second.stderr,
    }),
  );

  // The build's process group, recorded in the lock, is the evidence it was running:
  // the stage path appears on only some of its command lines (vite, not `tsc -b`).
  const pgid = readLock(where.lockPath)?.pgid;
  const groupAlive = () => pgid !== undefined && processGroupIsAlive(pgid);
  const stillBuilding = groupAlive();
  holder.kill('SIGTERM');
  const stopped = await done;
  await new Promise((resolve) => setTimeout(resolve, 1000));
  record(
    'interrupted-build',
    interruptedVerdict({
      signalledWhileBuilding: stillBuilding,
      exit: stopped.code,
      lockReleased: readLock(where.lockPath) === null,
      markerPresent: readMarker(where.variantDir) !== null,
      leftoverProcesses: [
        ...processesMentioning(where.variantDir),
        ...(groupAlive() ? [`process group ${pgid} still running`] : []),
      ],
    }),
  );

  const pid = deadPid();
  const staleLock = JSON.stringify({ pid, runId: 'run-stale-test', startedAt: 'then' });
  writeFileSync(where.lockPath, staleLock);
  const refused = await finished(cli('profile-run.ts', ['ltr-es']));
  const lockKept = readFileSync(where.lockPath, 'utf8') === staleLock;
  const reclaimed = await finished(cli('profile-run.ts', ['ltr-es', '--reclaim-stale']));
  const report = JSON.parse(reclaimed.stdout) as RunReport;
  record(
    'stale-lock',
    staleLockVerdict({
      deadPid: pid,
      refusedExit: refused.code,
      refusedStderr: refused.stderr,
      lockKept,
      reclaimedExit: reclaimed.code,
      reclaimedOk: report.ok,
    }),
  );
  record(
    'next-run-after-interruption',
    nextRunVerdict({
      interruptedRun: run,
      runFolders: runFolders(where.variantDir),
      freshEntries: report.runDir ? readdirSync(report.runDir) : [],
      ordinary,
      dist: report.stageRoot ? distManifest(path.join(report.stageRoot, 'dist')) : new Map(),
    }),
  );
}

// CP1 review, finding 2: a runner killed outright leaves its build running; the lock
// must stay live until that build ends, against a reclaim and against profile:clean.
async function killedRunnerCheck(): Promise<void> {
  const { where, holder, done } = await startBuildingRun();
  const pgid = readLock(where.lockPath)!.pgid!;
  holder.kill('SIGKILL');
  await done;
  const reclaimEarly = await finished(cli('profile-run.ts', ['ltr-es', '--reclaim-stale']));
  const cleanEarly = await finished(cli('profile-clean.ts', []));
  await waitFor(() => !processGroupIsAlive(pgid), 'the orphaned build to end');
  const reclaimLate = await finished(cli('profile-run.ts', ['ltr-es', '--reclaim-stale']));
  record(
    'killed-runner',
    killedRunnerVerdict({
      reclaimWhileBuildRunsExit: reclaimEarly.code,
      reclaimWhileBuildRunsStderr: reclaimEarly.stderr,
      cleanWhileBuildRunsExit: cleanEarly.code,
      reclaimAfterBuildEndsExit: reclaimLate.code,
    }),
  );
}

// ---------------------------------------------------------------------------------------
// §3.7: leakage between two synthetic profiles, alternately and in parallel; parallel
// variants; generated data for a profile that is not the root.

function leakageOf(own: SyntheticProfileSpec, staged: Staged, other: SyntheticProfileSpec) {
  const stageRoot = staged.report.stageRoot!;
  return leakageFindings(
    path.join(stageRoot, 'dist'),
    langMapTags(langMapOf(stageRoot)),
    own,
    other,
  );
}

async function leakageChecks(ordinary: Manifest, rootMapText: string): Promise<void> {
  const a = synthetic(SPECS.a);
  const b = synthetic(SPECS.b);
  const a1 = await stage(a, 'synthetic-a-1');
  const b1 = await stage(b, 'synthetic-b-1');
  record(
    'leakage-alternating',
    leakageVerdict([leakageOf(SPECS.a, a1, SPECS.b), leakageOf(SPECS.b, b1, SPECS.a)]),
  );

  const [a2, b2] = await Promise.all([stage(a, 'synthetic-a-2'), stage(b, 'synthetic-b-2')]);
  record(
    'leakage-parallel',
    leakageVerdict(
      [leakageOf(SPECS.a, a2, SPECS.b), leakageOf(SPECS.b, b2, SPECS.a)],
      [
        [a1.dist, a2.dist],
        [b1.dist, b2.dist],
      ],
    ),
  );

  // The latest run of synthetic A (a2 replaced a1's stage).
  const stageRoot = a2.report.stageRoot!;
  const stageText = readFileSync(langMapOf(stageRoot), 'utf8');
  record(
    'generated-data-profile',
    generatedProfileVerdict({
      stageText,
      regenerated: expectedLangMapText(stageRoot),
      rootTags: (JSON.parse(rootMapText) as { tags: { tag: string }[] }).tags.map((e) => e.tag),
      stageTags: langMapTags(langMapOf(stageRoot)),
      profileTags: [SPECS.a.languageCode, SPECS.a.spanLang],
      // Tags only the root's own content uses (the baseline's are in every map).
      rootContentTags: [...collectLangTags({ root: checkoutRoot, baseline: [] }).keys()],
    }),
  );

  const [ltr, a3] = await Promise.all([
    stage(ltrEs, 'parallel-ltr-es'),
    stage(a, 'parallel-synthetic-a'),
  ]);
  const parallel = parallelVerdict([
    [ordinary, ltr.dist],
    [a1.dist, a3.dist],
  ]);
  record('parallel-variants', {
    ok: parallel.ok,
    details: {
      ...parallel.details,
      variants: [ltr.report.variant, a3.report.variant],
      note: 'build-only: distinct ports are a browser concern (E2E_PORT, CP5)',
    },
  });
}

// ---------------------------------------------------------------------------------------
// §3.7: the two real courses, Spanish and Arabic, built alternately from one src/.

async function realProfileChecks(ordinary: Manifest, rootMapText: string): Promise<void> {
  const arabic = profileById('rtl-ar');
  const rtlAr = registryProfileSource(checkoutRoot, checkoutFiles, arabic);
  const before = await stage(ltrEs, 'alternating-ltr-es-before');
  const rtl = await stage(rtlAr, 'alternating-rtl-ar');
  const after = await stage(ltrEs, 'alternating-ltr-es-after');
  record(
    'alternating-ltr-rtl-ltr',
    alternatingVerdict({ ordinary, ltrBefore: before.dist, rtl: rtl.dist, ltrAfter: after.dist }),
  );

  const shared = sharedFiles(checkoutFiles);
  const sharedTexts = shared.map((file) => readFileSync(path.join(checkoutRoot, file), 'utf8'));
  const [ltrText, rtlText] = [ltrEs, rtlAr].map(courseFragments);
  const ltrOnly = onlyIn(ltrText, [...sharedTexts, ...rtlText]);
  const rtlOnly = onlyIn(rtlText, [...sharedTexts, ...ltrText]);
  const sharedPublic = shared
    .filter((file) => file.startsWith('public/'))
    .map((file) => file.slice('public/'.length));
  const findings = (staged: Staged, own: ProfileSource, other: ProfileSource) =>
    courseFindings({
      distDir: path.join(staged.report.stageRoot!, 'dist'),
      own,
      other,
      ownFragments: own === rtlAr ? rtlOnly : ltrOnly,
      otherFragments: own === rtlAr ? ltrOnly : rtlOnly,
      sharedPublic,
    });
  record(
    'real-profile-file-sets',
    fileSetsVerdict({ ltr: findings(after, ltrEs, rtlAr), rtl: findings(rtl, rtlAr, ltrEs) }),
  );

  const stageRoot = rtl.report.stageRoot!;
  const contentTags = (root: string) => [...collectLangTags({ root, baseline: [] }).keys()];
  record(
    'generated-data-rtl-ar',
    realMapVerdict({
      stageText: readFileSync(langMapOf(stageRoot), 'utf8'),
      regenerated: expectedLangMapText(stageRoot),
      rootBefore: rootMapText,
      rootAfter: readFileSync(langMapOf(checkoutRoot), 'utf8'),
      stageContentTags: contentTags(stageRoot),
      rootContentTags: contentTags(checkoutRoot),
      languageCode: arabic.languageCode,
      direction: arabic.direction,
    }),
  );
  record(
    'shared-source-rtl-ar',
    sharedSourceVerdict(sharedSourceManifest(checkoutRoot), [sharedSourceManifest(stageRoot)]),
  );
}

// ---------------------------------------------------------------------------------------
// §3.7: a failed build leaves no marker and nothing older to serve.

async function failedBuildCheck(): Promise<void> {
  const f = synthetic(SPECS.f);
  const good = await stage(f, 'synthetic-f-good');
  const goodDist = path.join(good.report.stageRoot!, 'dist');
  const servableBefore = verifyServable(good.report.variantDir, good.report.runId!, goodDist);
  writeFileSync(
    path.join(f.dir, 'course.json'),
    '{ "courseTitle": "broken", "languageCode": 5 }\n',
  );
  const bad = await runProfile(runOptions(f));
  record(
    'failed-build',
    failedBuildVerdict({
      servableBefore,
      runOk: bad.ok,
      error: bad.error ?? '',
      markerAfter: readMarker(bad.variantDir) !== null,
      olderRunExists: existsSync(good.report.runDir!),
      servableAfter: verifyServable(good.report.variantDir, good.report.runId!, goodDist),
      lockAfter: readLock(bad.lockPath) !== null,
    }),
  );
}

// ---------------------------------------------------------------------------------------
// §3.5: the build is byte-identical with and without a profiles/ tree, and the check can
// fail: without the exclusion, the same tree changes the CSS.

// Assembled at run time, never written out whole: Tailwind scans scripts/ too, and a
// whole class name here would put the probe into every course's main-*.css.
const PROBE_VALUE = ['7', '77rem'].join('.');
const PROBE = ['mt', `[${PROBE_VALUE}]`].join('-');

async function tailwindCheck(ordinary: Manifest): Promise<void> {
  // Each variant is a live, guarded run of its own: its probe write, stylesheet edit and
  // build are registered steps under the run's lock, and a completed run is only read
  // (Codex CP1 corrective-5, finding 2).
  const result = await runTailwindProbe(
    (_variant, steps) => runProfile(runOptions(ltrEs, { steps })),
    { className: PROBE, value: PROBE_VALUE },
  );
  save('staged-tailwind-with-tree', result.withTree);
  record('tailwind', tailwindVerdict({ ordinary, ...result }));
}

// ---------------------------------------------------------------------------------------
// §3.2 item 10: profile:clean removes this checkout's namespace and no other.

async function cleanupCheck(): Promise<void> {
  const own = namespaceFor({ checkoutRoot, profile: ltrEs, env }).namespace;
  const other = path.join(stagesBase, 'ffffffffffff');
  mkdirSync(path.join(other, 'some-variant'), { recursive: true });
  writeFileSync(path.join(other, 'some-variant', 'keep.txt'), 'another checkout');
  const otherBefore = hashTree(other, { withDirs: true });
  const cleaned = await finished(cli('profile-clean.ts', []));
  record(
    'cleanup-scope',
    cleanupVerdict({
      exit: cleaned.code,
      ownExists: existsSync(own),
      // The clean's guard, recovery guard and aside copies must be gone too (review R11).
      ownLeftovers: readdirSync(stagesBase).filter(
        (name) =>
          name === `${path.basename(own)}.clean` ||
          name === `${path.basename(own)}.clean.recover` ||
          name.startsWith(`${path.basename(own)}.removing-`),
      ),
      otherBefore,
      otherAfter: hashTree(other, { withDirs: true }),
    }),
  );
}

// ---------------------------------------------------------------------------------------

async function main(): Promise<void> {
  log(`work folder ${work}`);
  checkoutFiles = listCheckoutFiles(checkoutRoot);
  ltrEs = registryProfileSource(checkoutRoot, checkoutFiles, profileById('ltr-es'));
  const o1 = ordinaryBuild('1');
  const o2 = ordinaryBuild('2');
  const reproducible = ordinaryReproducibleVerdict(o1.manifest, o2.manifest);
  record('ordinary-reproducible', {
    ok: reproducible.ok,
    details: { ...reproducible.details, seconds: [o1.seconds, o2.seconds] },
  });
  const rootMapText = readFileSync(langMapOf(checkoutRoot), 'utf8');

  // From here on the checkout must not change. The sentinel comes after the ordinary
  // builds' last write and is never back-dated: `-newer` is strict.
  const rootBefore = rootStateManifest(checkoutRoot);
  save('root-before', rootBefore);
  const gitStatus = () =>
    execFileSync('git', ['-C', checkoutRoot, 'status', '--porcelain=v1'], {
      encoding: 'utf8',
      env: gitEnvFree(process.env),
    });
  const gitBefore = gitStatus();
  const sentinel = path.join(work, 'sentinel');
  await new Promise((resolve) => setTimeout(resolve, 1100));
  writeFileSync(sentinel, '');

  // Equivalence: two clean staged builds, one with the automatic copy method (a clone
  // where the file system has one, else a full copy) and one forced to a full copy.
  const auto = await stage(ltrEs, 'ltr-es-automatic');
  const autoShared = sharedSourceManifest(auto.report.stageRoot!);
  const autoMap = readFileSync(langMapOf(auto.report.stageRoot!), 'utf8');
  const autoRegenerated = expectedLangMapText(auto.report.stageRoot!);
  const full = await stage(ltrEs, 'ltr-es-forced-full-copy', { dependencyCopy: 'full-copy' });
  const equivalence = equivalenceVerdict({
    ordinary: o1.manifest,
    automatic: auto.dist,
    forcedFullCopy: full.dist,
  });
  record('equivalence', {
    ok: equivalence.ok,
    details: {
      ...equivalence.details,
      ...(equivalence.ok
        ? {}
        : { diagnosis: compareDist(o1.copy, path.join(full.report.stageRoot!, 'dist')) }),
      timings: {
        automatic: auto.report.timings,
        forcedFullCopy: full.report.timings,
        ordinary: [o1.seconds, o2.seconds],
      },
    },
  });
  const evidence = ({ report }: Staged) =>
    report.dependencies ? { ...report.dependencies, problems: report.layoutProblems } : undefined;
  record(
    'dependency-layout',
    layoutVerdict({ automatic: evidence(auto), forcedFullCopy: evidence(full) }),
  );
  record(
    'shared-source',
    sharedSourceVerdict(sharedSourceManifest(checkoutRoot), [
      autoShared,
      sharedSourceManifest(full.report.stageRoot!),
    ]),
  );
  record(
    'generated-data',
    generatedDataVerdict({ stageMap: autoMap, regenerated: autoRegenerated, rootMap: rootMapText }),
  );

  await lifecycleChecks(o1.manifest);
  await killedRunnerCheck();
  await leakageChecks(o1.manifest, rootMapText);
  await realProfileChecks(o1.manifest, rootMapText);
  await failedBuildCheck();
  await tailwindCheck(o1.manifest);

  const rootAfter = rootStateManifest(checkoutRoot);
  save('root-after', rootAfter);
  record(
    'root-unchanged',
    rootUnchangedVerdict({
      before: rootBefore,
      after: rootAfter,
      gitBefore,
      gitAfter: gitStatus(),
    }),
  );
  const newer = execFileSync(
    'find',
    [path.join(checkoutRoot, 'node_modules'), '-newer', sentinel],
    {
      encoding: 'utf8',
    },
  )
    .split('\n')
    .filter(Boolean);
  record('dependency-writes', dependencyWritesVerdict(newer));

  await cleanupCheck();
}

const outcome = await runIsolationLifecycle({
  main,
  // Stages first, through the stage tool's own clean (it refuses while a run is live).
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
if (outcome.failure) log(`ERROR ${outcome.failure}`);
if (outcome.cleanupProblem) log(`ERROR ${outcome.cleanupProblem}`);
const parentEnv = process.env as Record<string, string | undefined>;
// Every expected check exactly once and passed; an empty or partial list fails (F10).
const overall = overallVerdict(results);
const report = {
  ok: outcome.failure === undefined && outcome.cleanupProblem === undefined && overall.ok,
  inventory: overall.details,
  mode: {
    debug: isDebugRequested(parentEnv),
    base: buildBase(parentEnv),
    platform: process.platform,
  },
  seconds: seconds(started),
  ...(outcome.failure ? { error: outcome.failure } : {}),
  ...(outcome.cleanupProblem ? { cleanupProblem: outcome.cleanupProblem } : {}),
  deferred: DEFERRED_CHECKS,
  checks: results,
  ...(evidenceDir ? { manifests: evidenceDir } : {}),
};
const text = `${JSON.stringify(report, null, 2)}\n`;
// Printed first, then written: a failing write loses nothing and still fails (review R8).
const writeProblem = deliverReport(text, reportFile, {
  print: (out) => console.log(out),
  write: writeReportFile,
});
if (writeProblem) log(`ERROR ${writeProblem}`);
process.exit(report.ok && writeProblem === undefined ? 0 : 1);
