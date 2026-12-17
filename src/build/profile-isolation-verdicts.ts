/**
 * profile-isolation-verdicts.ts — the pass/fail decision of every isolation check (RTL
 * PR 6 plan, §3.7), as pure functions over what `scripts/profile-isolation.ts` measured.
 *
 * WHY HERE AND NOT IN THE SCRIPT. The script needs real builds, so Vitest never runs it.
 * A decision written inline there could be one that never fails, and nothing would show
 * it. Here each is tested passing and failing (`profile-isolation-verdicts.test.ts`), so
 * every row is known to be able to fail (CP1 review, finding 15). An empty manifest
 * never counts as equal to anything (finding 12): two failed builds are not a match.
 */
import { diffManifests, type Manifest } from './profile-manifest';

export interface Verdict {
  ok: boolean;
  details: Record<string, unknown>;
}

/**
 * Every check a report must hold, each exactly once (Codex CP1, F10). The four after
 * `parallel-variants` need the real Arabic profile (CP2, `profile-isolation-real.ts`).
 */
export const ISOLATION_CHECKS: readonly string[] = [
  'ordinary-reproducible',
  'equivalence',
  'dependency-layout',
  'shared-source',
  'generated-data',
  'concurrent-identical-variant',
  'interrupted-build',
  'stale-lock',
  'next-run-after-interruption',
  'killed-runner',
  'leakage-alternating',
  'leakage-parallel',
  'generated-data-profile',
  'parallel-variants',
  'alternating-ltr-rtl-ltr',
  'real-profile-file-sets',
  'generated-data-rtl-ar',
  'shared-source-rtl-ar',
  'failed-build',
  'tailwind',
  'root-unchanged',
  'dependency-writes',
  'cleanup-scope',
];

/** Plan §3.7 rows this checkpoint does not run, and the checkpoint that does. */
export const DEFERRED_CHECKS: readonly { name: string; until: string; why: string }[] = [
  {
    name: 'parallel-browser-variants',
    until: 'CP5',
    why: 'distinct browser ports need E2E_PORT in the browser config',
  },
];

/**
 * The report's overall result: every expected check present exactly once, nothing
 * unexpected, every one passed. An empty or incomplete list cannot pass (F10).
 */
export function overallVerdict(
  results: readonly { name: string; ok: boolean }[],
  expected: readonly string[] = ISOLATION_CHECKS,
): Verdict {
  const names = results.map((result) => result.name);
  const missing = expected.filter((name) => !names.includes(name));
  const duplicates = [...new Set(names.filter((name, i) => names.indexOf(name) !== i))];
  const unexpected = names.filter((name) => !expected.includes(name));
  const failed = results.filter((result) => !result.ok).map((result) => result.name);
  const ok =
    results.length > 0 &&
    missing.length === 0 &&
    duplicates.length === 0 &&
    unexpected.length === 0 &&
    failed.length === 0;
  return { ok, details: { missing, duplicates, unexpected, failed, checks: names.length } };
}

/** Equal and non-empty: two missing builds are not a match. */
export function isSameNonEmpty(a: Manifest, b: Manifest): boolean {
  return a.size > 0 && b.size > 0 && diffManifests(a, b).identical;
}

/** A comparison's details, for the report. */
export function compared(a: Manifest, b: Manifest): Record<string, unknown> {
  if (a.size === 0 || b.size === 0) return { identical: false, empty: true };
  const diff = diffManifests(a, b);
  return diff.identical ? { identical: true, entries: a.size } : { ...diff };
}

export function ordinaryReproducibleVerdict(first: Manifest, second: Manifest): Verdict {
  return { ok: isSameNonEmpty(first, second), details: compared(first, second) };
}

export function equivalenceVerdict(input: {
  ordinary: Manifest;
  /** The stage built with the automatic copy method (whatever it turned out to be). */
  automatic: Manifest;
  /** The stage built with a forced full copy. */
  forcedFullCopy: Manifest;
}): Verdict {
  return {
    ok:
      isSameNonEmpty(input.ordinary, input.automatic) &&
      isSameNonEmpty(input.ordinary, input.forcedFullCopy),
    details: {
      automaticVsOrdinary: compared(input.ordinary, input.automatic),
      forcedFullCopyVsOrdinary: compared(input.ordinary, input.forcedFullCopy),
    },
  };
}

/** What one staged run recorded about its dependency copy and the checks after it. */
export interface CopyEvidence {
  method?: string;
  command?: string;
  cloneError?: string;
  note?: string;
  seconds?: number;
  diskUsedMb?: number;
  problems?: string[];
}

interface CompleteEvidence extends CopyEvidence {
  method: string;
  command: string;
  seconds: number;
  diskUsedMb: number;
  problems: string[];
}

const COPY_METHODS = ['clone', 'clone-unverified', 'full-copy'];

function isComplete(run: CopyEvidence | undefined): run is CompleteEvidence {
  return (
    run !== undefined &&
    COPY_METHODS.includes(run.method ?? '') &&
    typeof run.command === 'string' &&
    typeof run.seconds === 'number' &&
    typeof run.diskUsedMb === 'number' &&
    Array.isArray(run.problems)
  );
}

function labelled(requested: string, run: CopyEvidence | undefined): Record<string, unknown> {
  if (!run) return { requested, missing: true };
  return {
    requested,
    method: run.method,
    command: run.command,
    ...(run.cloneError ? { fallbackReason: run.cloneError } : {}),
    ...(run.note ? { note: run.note } : {}),
    seconds: run.seconds,
    diskUsedMb: run.diskUsedMb,
    problems: run.problems,
  };
}

const COVERAGE: Record<string, string> = {
  clone: 'a copy-on-write clone was made (the copy command fails rather than copy)',
  'clone-unverified': 'cp -c reported success; a clone is not verifiable, see diskUsedMb',
  'full-copy': 'no copy-on-write clone was made in this run',
};

/**
 * The dependency layout of the two staged runs (Codex CP1, F10). They are named by how
 * they were asked for, "automatic" and "forced full copy", and each records the method
 * actually used, so an automatic run that fell back to a full copy is never reported as
 * a clone. Both need complete evidence and no layout problem, and the forced run must
 * have been a full copy. A clone is not required: where the file system has none, the
 * report says so instead.
 */
export function layoutVerdict(input: {
  automatic: CopyEvidence | undefined;
  forcedFullCopy: CopyEvidence | undefined;
}): Verdict {
  const { automatic, forcedFullCopy } = input;
  const ok =
    isComplete(automatic) &&
    isComplete(forcedFullCopy) &&
    automatic.problems.length === 0 &&
    forcedFullCopy.problems.length === 0 &&
    forcedFullCopy.method === 'full-copy';
  return {
    ok,
    details: {
      automatic: labelled('automatic', automatic),
      forcedFullCopy: labelled('forced full copy', forcedFullCopy),
      coverage: COVERAGE[automatic?.method ?? ''] ?? 'automatic run has no recorded method',
    },
  };
}

export function sharedSourceVerdict(root: Manifest, stages: readonly Manifest[]): Verdict {
  return {
    ok: stages.length > 0 && stages.every((stage) => isSameNonEmpty(root, stage)),
    details: { stages: stages.map((stage) => compared(root, stage)) },
  };
}

export function generatedDataVerdict(input: {
  stageMap: string;
  regenerated: string;
  rootMap: string;
}): Verdict {
  const stageEqualsRegenerated = input.stageMap === input.regenerated;
  const stageEqualsRoot = input.stageMap === input.rootMap;
  return {
    ok: input.stageMap !== '' && stageEqualsRegenerated && stageEqualsRoot,
    details: { stageEqualsRegenerated, stageEqualsRoot },
  };
}

export function concurrentVerdict(input: {
  holderPid: number | undefined;
  lockPidDuringBuild: number | undefined;
  secondExit: number | null;
  secondStderr: string;
}): Verdict {
  const message = input.secondStderr.split('\n').find((line) => line.includes('held by'));
  const ok =
    input.holderPid !== undefined &&
    input.lockPidDuringBuild === input.holderPid &&
    input.secondExit === 1 &&
    input.secondStderr.includes(`is held by pid ${input.holderPid}`);
  return { ok, details: { ...input, secondStderr: undefined, secondMessage: message } };
}

export function interruptedVerdict(input: {
  signalledWhileBuilding: boolean;
  exit: number | null;
  lockReleased: boolean;
  markerPresent: boolean;
  leftoverProcesses: string[];
}): Verdict {
  const ok =
    input.signalledWhileBuilding &&
    input.exit === 143 &&
    input.lockReleased &&
    !input.markerPresent &&
    input.leftoverProcesses.length === 0;
  return { ok, details: input };
}

export function staleLockVerdict(input: {
  deadPid: number;
  refusedExit: number | null;
  refusedStderr: string;
  lockKept: boolean;
  reclaimedExit: number | null;
  reclaimedOk: boolean;
}): Verdict {
  const ok =
    input.refusedExit === 1 &&
    input.refusedStderr.includes(`is stale: pid ${input.deadPid}`) &&
    input.lockKept &&
    input.reclaimedExit === 0 &&
    input.reclaimedOk;
  const refusedMessage = input.refusedStderr.split('\n').find((line) => line.includes('stale'));
  return { ok, details: { ...input, refusedStderr: undefined, refusedMessage } };
}

/** A runner killed outright: its build's process group keeps the lock live (finding 2). */
export function killedRunnerVerdict(input: {
  reclaimWhileBuildRunsExit: number | null;
  reclaimWhileBuildRunsStderr: string;
  cleanWhileBuildRunsExit: number | null;
  reclaimAfterBuildEndsExit: number | null;
}): Verdict {
  const ok =
    input.reclaimWhileBuildRunsExit === 1 &&
    /process group \d+ still running/.test(input.reclaimWhileBuildRunsStderr) &&
    input.cleanWhileBuildRunsExit === 1 &&
    input.reclaimAfterBuildEndsExit === 0;
  const message = input.reclaimWhileBuildRunsStderr
    .split('\n')
    .find((line) => line.includes('held by'));
  return { ok, details: { ...input, reclaimWhileBuildRunsStderr: message } };
}

export function nextRunVerdict(input: {
  interruptedRun: string;
  runFolders: string[];
  freshEntries: string[];
  ordinary: Manifest;
  dist: Manifest;
}): Verdict {
  const ok =
    !input.runFolders.includes(input.interruptedRun) &&
    input.runFolders.length === 1 &&
    // Exactly what a completed run leaves, its release proof included (corrective-3, E1).
    JSON.stringify([...input.freshEntries].sort()) ===
      JSON.stringify(['RELEASED', 'logs', 'report.json', 'root', 'tmp']) &&
    isSameNonEmpty(input.ordinary, input.dist);
  return {
    ok,
    details: {
      interruptedRunRemoved: !input.runFolders.includes(input.interruptedRun),
      runFolders: input.runFolders,
      freshEntries: input.freshEntries,
      distEqualsOrdinary: compared(input.ordinary, input.dist),
    },
  };
}

export interface LeakageFindings {
  /** The other profile's traces found in this one's dist/, by needle. */
  foreign: Record<string, string[]>;
  /** The other profile's tags found in this one's language map. */
  foreignTags: string[];
  /** This profile's own traces missing from its dist/. */
  ownMissing: string[];
  /** This profile's own tags missing from its language map. */
  ownTagsMissing: string[];
  rootLessonMediaInDist: string[];
}

function sideIsClean(side: LeakageFindings): boolean {
  return (
    Object.keys(side.foreign).length === 0 &&
    side.foreignTags.length === 0 &&
    side.ownMissing.length === 0 &&
    side.ownTagsMissing.length === 0 &&
    side.rootLessonMediaInDist.length === 0
  );
}

/** Both sides clean, and each rerun equal to its first build where given. */
export function leakageVerdict(
  sides: readonly LeakageFindings[],
  equalPairs: readonly [Manifest, Manifest][] = [],
): Verdict {
  const ok =
    sides.length > 0 &&
    sides.every(sideIsClean) &&
    equalPairs.every(([a, b]) => isSameNonEmpty(a, b));
  return {
    ok,
    details: { sides, reruns: equalPairs.map(([a, b]) => compared(a, b)) },
  };
}

export function generatedProfileVerdict(input: {
  stageText: string;
  regenerated: string;
  rootTags: readonly string[];
  stageTags: readonly string[];
  profileTags: readonly string[];
  rootContentTags: readonly string[];
}): Verdict {
  const onlyInStage = input.stageTags.filter((tag) => !input.rootTags.includes(tag)).sort();
  const onlyInRoot = input.rootTags.filter((tag) => !input.stageTags.includes(tag)).sort();
  const ok =
    input.stageText !== '' &&
    input.stageText === input.regenerated &&
    JSON.stringify(onlyInStage) === JSON.stringify([...input.profileTags].sort()) &&
    onlyInRoot.every((tag) => input.rootContentTags.includes(tag));
  return {
    ok,
    details: {
      stageEqualsRegenerated: input.stageText === input.regenerated,
      onlyInStage,
      onlyInRoot,
      rootContentTags: input.rootContentTags,
    },
  };
}

export function parallelVerdict(pairs: readonly [Manifest, Manifest][]): Verdict {
  return {
    ok: pairs.length > 0 && pairs.every(([a, b]) => isSameNonEmpty(a, b)),
    details: { pairs: pairs.map(([a, b]) => compared(a, b)) },
  };
}

export function failedBuildVerdict(input: {
  servableBefore: string[];
  runOk: boolean;
  error: string;
  markerAfter: boolean;
  olderRunExists: boolean;
  servableAfter: string[];
  lockAfter: boolean;
}): Verdict {
  const ok =
    input.servableBefore.length === 0 &&
    !input.runOk &&
    /exited with code [1-9]/.test(input.error) &&
    !input.markerAfter &&
    !input.olderRunExists &&
    input.servableAfter.length > 0 &&
    !input.lockAfter;
  return { ok, details: { ...input, error: input.error.split('\n').slice(0, 3).join(' | ') } };
}

export function tailwindVerdict(input: {
  ordinary: Manifest;
  withTree: Manifest;
  probeWithTree: string[];
  probeControl: string[];
}): Verdict {
  const ok =
    isSameNonEmpty(input.ordinary, input.withTree) &&
    input.probeWithTree.length === 0 &&
    input.probeControl.length > 0;
  return {
    ok,
    details: {
      withProfilesTreeEqualsOrdinary: compared(input.ordinary, input.withTree),
      probeWithTree: input.probeWithTree,
      controlWithoutExclusionPicksUpProbe: input.probeControl,
    },
  };
}

export function rootUnchangedVerdict(input: {
  before: Manifest;
  after: Manifest;
  gitBefore: string;
  gitAfter: string;
}): Verdict {
  return {
    ok: isSameNonEmpty(input.before, input.after) && input.gitBefore === input.gitAfter,
    details: {
      ...compared(input.before, input.after),
      gitStatusUnchanged: input.gitBefore === input.gitAfter,
    },
  };
}

export function dependencyWritesVerdict(newer: readonly string[]): Verdict {
  return { ok: newer.length === 0, details: { newer } };
}

export function cleanupVerdict(input: {
  exit: number | null;
  ownExists: boolean;
  otherBefore: Manifest;
  otherAfter: Manifest;
  /** This checkout's `<id>.clean`, `<id>.clean.recover` and `<id>.removing-*` left in the base (R11). */
  ownLeftovers: readonly string[];
}): Verdict {
  return {
    ok:
      input.exit === 0 &&
      !input.ownExists &&
      input.ownLeftovers.length === 0 &&
      isSameNonEmpty(input.otherBefore, input.otherAfter),
    details: {
      exit: input.exit,
      ownNamespaceRemoved: !input.ownExists,
      ownLeftovers: input.ownLeftovers,
      otherNamespaceUntouched: compared(input.otherBefore, input.otherAfter),
    },
  };
}
