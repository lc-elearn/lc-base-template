/**
 * Every isolation check's decision, shown passing AND failing (CP1 review, finding 15):
 * a check that cannot fail proves nothing.
 */
import { describe, expect, it } from 'vitest';
import {
  cleanupVerdict,
  concurrentVerdict,
  dependencyWritesVerdict,
  equivalenceVerdict,
  failedBuildVerdict,
  generatedDataVerdict,
  generatedProfileVerdict,
  interruptedVerdict,
  isSameNonEmpty,
  killedRunnerVerdict,
  layoutVerdict,
  leakageVerdict,
  nextRunVerdict,
  ordinaryReproducibleVerdict,
  parallelVerdict,
  rootUnchangedVerdict,
  sharedSourceVerdict,
  staleLockVerdict,
  tailwindVerdict,
} from './profile-isolation-verdicts';

const m = (...entries: [string, string][]) => new Map(entries);
const A = m(['index.html', '1'], ['assets/', 'dir']);
const B = m(['index.html', '2'], ['assets/', 'dir']);
const EMPTY = m();

describe('isSameNonEmpty (review finding 12)', () => {
  it('is true only for two equal, non-empty manifests', () => {
    expect(isSameNonEmpty(A, m(...A))).toBe(true);
    expect(isSameNonEmpty(A, B)).toBe(false);
    expect(isSameNonEmpty(EMPTY, EMPTY)).toBe(false);
  });
});

describe('ordinaryReproducibleVerdict', () => {
  it('passes equal builds and fails different or empty ones', () => {
    expect(ordinaryReproducibleVerdict(A, m(...A)).ok).toBe(true);
    expect(ordinaryReproducibleVerdict(A, B).ok).toBe(false);
    expect(ordinaryReproducibleVerdict(EMPTY, EMPTY).ok).toBe(false);
  });
});

describe('equivalenceVerdict', () => {
  it('passes when both staged builds equal the ordinary one, and fails otherwise', () => {
    expect(equivalenceVerdict({ ordinary: A, clone: m(...A), fullCopy: m(...A) }).ok).toBe(true);
    expect(equivalenceVerdict({ ordinary: A, clone: m(...A), fullCopy: B }).ok).toBe(false);
    expect(equivalenceVerdict({ ordinary: A, clone: B, fullCopy: m(...A) }).ok).toBe(false);
    expect(equivalenceVerdict({ ordinary: EMPTY, clone: EMPTY, fullCopy: EMPTY }).ok).toBe(false);
  });
});

describe('layoutVerdict', () => {
  const clone = { method: 'clone-unverified', problems: [] };
  const full = { method: 'full-copy', problems: [] };
  it('passes when every run has no problem and the forced run really was a full copy', () => {
    expect(layoutVerdict([clone, full]).ok).toBe(true);
  });
  it('fails on any problem, on a missing check, or a forced run that was not a full copy', () => {
    expect(layoutVerdict([{ ...clone, problems: ['link outside'] }, full]).ok).toBe(false);
    expect(layoutVerdict([{ method: 'clone' }, full]).ok).toBe(false);
    expect(layoutVerdict([clone, { ...full, method: 'clone' }]).ok).toBe(false);
    expect(layoutVerdict([]).ok).toBe(false);
  });
});

describe('sharedSourceVerdict', () => {
  it('passes identical sources and fails a difference or an empty set', () => {
    expect(sharedSourceVerdict(A, [m(...A), m(...A)]).ok).toBe(true);
    expect(sharedSourceVerdict(A, [m(...A), B]).ok).toBe(false);
    expect(sharedSourceVerdict(EMPTY, [EMPTY]).ok).toBe(false);
  });
});

describe('generatedDataVerdict', () => {
  it('passes when the stage map is regenerated exactly and equals the root map', () => {
    expect(generatedDataVerdict({ stageMap: 'x', regenerated: 'x', rootMap: 'x' }).ok).toBe(true);
  });
  it('fails when either differs, or the map is empty', () => {
    expect(generatedDataVerdict({ stageMap: 'x', regenerated: 'y', rootMap: 'x' }).ok).toBe(false);
    expect(generatedDataVerdict({ stageMap: 'x', regenerated: 'x', rootMap: 'y' }).ok).toBe(false);
    expect(generatedDataVerdict({ stageMap: '', regenerated: '', rootMap: '' }).ok).toBe(false);
  });
});

describe('concurrentVerdict', () => {
  const pass = {
    holderPid: 7,
    lockPidDuringBuild: 7,
    secondExit: 1,
    secondStderr: 'Profile lock /x.lock is held by pid 7 (run r)',
  };
  it('passes when the second run fails on the lock naming the holder', () => {
    expect(concurrentVerdict(pass).ok).toBe(true);
  });
  it('fails when the second run succeeded, failed otherwise, or the lock was not the holder', () => {
    expect(concurrentVerdict({ ...pass, secondExit: 0 }).ok).toBe(false);
    expect(concurrentVerdict({ ...pass, secondStderr: 'some other error' }).ok).toBe(false);
    expect(concurrentVerdict({ ...pass, lockPidDuringBuild: undefined }).ok).toBe(false);
  });
});

describe('interruptedVerdict', () => {
  const pass = {
    signalledWhileBuilding: true,
    exit: 143,
    lockReleased: true,
    markerPresent: false,
    leftoverProcesses: [],
  };
  it('passes a SIGTERM mid-build that left no lock, marker or process', () => {
    expect(interruptedVerdict(pass).ok).toBe(true);
  });
  it('fails on each leftover, a wrong exit, or a signal that came too late', () => {
    expect(interruptedVerdict({ ...pass, signalledWhileBuilding: false }).ok).toBe(false);
    expect(interruptedVerdict({ ...pass, exit: 0 }).ok).toBe(false);
    expect(interruptedVerdict({ ...pass, lockReleased: false }).ok).toBe(false);
    expect(interruptedVerdict({ ...pass, markerPresent: true }).ok).toBe(false);
    expect(interruptedVerdict({ ...pass, leftoverProcesses: ['123 vite build'] }).ok).toBe(false);
  });
});

describe('staleLockVerdict', () => {
  const pass = {
    deadPid: 9,
    refusedExit: 1,
    refusedStderr: 'Profile lock /x.lock is stale: pid 9 (run r) is not running.',
    lockKept: true,
    reclaimedExit: 0,
    reclaimedOk: true,
  };
  it('passes a refusal without the flag and a reclaim with it', () => {
    expect(staleLockVerdict(pass).ok).toBe(true);
  });
  it('fails when the run proceeded, the lock changed, or the reclaim failed', () => {
    expect(staleLockVerdict({ ...pass, refusedExit: 0 }).ok).toBe(false);
    expect(staleLockVerdict({ ...pass, refusedStderr: 'held by pid 9' }).ok).toBe(false);
    expect(staleLockVerdict({ ...pass, lockKept: false }).ok).toBe(false);
    expect(staleLockVerdict({ ...pass, reclaimedOk: false }).ok).toBe(false);
  });
});

describe('killedRunnerVerdict (review finding 2)', () => {
  const pass = {
    reclaimWhileBuildRunsExit: 1,
    reclaimWhileBuildRunsStderr:
      'is held by pid 5 (run r, started t, process group 6 still running)',
    cleanWhileBuildRunsExit: 1,
    reclaimAfterBuildEndsExit: 0,
  };
  it('passes when the orphaned build keeps the lock live until it ends', () => {
    expect(killedRunnerVerdict(pass).ok).toBe(true);
  });
  it('fails when a reclaim or a clean got through while the build ran', () => {
    expect(killedRunnerVerdict({ ...pass, reclaimWhileBuildRunsExit: 0 }).ok).toBe(false);
    expect(killedRunnerVerdict({ ...pass, reclaimWhileBuildRunsStderr: 'is stale' }).ok).toBe(
      false,
    );
    expect(killedRunnerVerdict({ ...pass, cleanWhileBuildRunsExit: 0 }).ok).toBe(false);
    expect(killedRunnerVerdict({ ...pass, reclaimAfterBuildEndsExit: 1 }).ok).toBe(false);
  });
});

describe('nextRunVerdict', () => {
  const pass = {
    interruptedRun: 'run-1',
    runFolders: ['run-2'],
    freshEntries: ['logs', 'report.json', 'root', 'tmp'],
    ordinary: A,
    dist: m(...A),
  };
  it('passes a fresh run that replaced the interrupted one and built the ordinary output', () => {
    expect(nextRunVerdict(pass).ok).toBe(true);
  });
  it('fails on a leftover run folder, a stray entry, or a different output', () => {
    expect(nextRunVerdict({ ...pass, runFolders: ['run-1', 'run-2'] }).ok).toBe(false);
    expect(nextRunVerdict({ ...pass, freshEntries: [...pass.freshEntries, 'dist'] }).ok).toBe(
      false,
    );
    expect(nextRunVerdict({ ...pass, dist: B }).ok).toBe(false);
  });
});

describe('leakageVerdict', () => {
  const clean = {
    foreign: {},
    foreignTags: [],
    ownMissing: [],
    ownTagsMissing: [],
    rootLessonMediaInDist: [],
  };
  it('passes when neither side holds anything of the other and each holds its own', () => {
    expect(leakageVerdict([clean, clean]).ok).toBe(true);
  });
  it('fails on any foreign trace, any missing own trace, root media, or unequal reruns', () => {
    expect(leakageVerdict([clean, { ...clean, foreign: { ZQX: ['index.html'] } }]).ok).toBe(false);
    expect(leakageVerdict([{ ...clean, foreignTags: ['de'] }, clean]).ok).toBe(false);
    expect(leakageVerdict([{ ...clean, ownMissing: ['ZQX'] }, clean]).ok).toBe(false);
    expect(leakageVerdict([{ ...clean, ownTagsMissing: ['fr'] }, clean]).ok).toBe(false);
    expect(
      leakageVerdict([{ ...clean, rootLessonMediaInDist: ['images/lo-00-example/a.svg'] }]).ok,
    ).toBe(false);
    expect(leakageVerdict([clean, clean], [[A, B]]).ok).toBe(false);
    expect(leakageVerdict([]).ok).toBe(false);
  });
});

describe('generatedProfileVerdict', () => {
  const pass = {
    stageText: 'map',
    regenerated: 'map',
    rootTags: ['en', 'es'],
    stageTags: ['en', 'fr', 'it'],
    profileTags: ['fr', 'it'],
    rootContentTags: ['en', 'es'],
  };
  it('passes when the maps differ only by profile tags', () => {
    expect(generatedProfileVerdict(pass).ok).toBe(true);
  });
  it('fails on a stale map, an extra stage tag, or a root tag lost that is not root content', () => {
    expect(generatedProfileVerdict({ ...pass, regenerated: 'other' }).ok).toBe(false);
    expect(generatedProfileVerdict({ ...pass, stageTags: [...pass.stageTags, 'de'] }).ok).toBe(
      false,
    );
    expect(generatedProfileVerdict({ ...pass, rootTags: [...pass.rootTags, 'el'] }).ok).toBe(false);
  });
});

describe('parallelVerdict', () => {
  it('passes when each parallel output equals its sequential one', () => {
    expect(parallelVerdict([[A, m(...A)]]).ok).toBe(true);
  });
  it('fails on a difference, an empty output, or nothing compared', () => {
    expect(parallelVerdict([[A, B]]).ok).toBe(false);
    expect(parallelVerdict([[EMPTY, EMPTY]]).ok).toBe(false);
    expect(parallelVerdict([]).ok).toBe(false);
  });
});

describe('failedBuildVerdict', () => {
  const pass = {
    servableBefore: [],
    runOk: false,
    error: 'bun run build exited with code 1. Log …',
    markerAfter: false,
    olderRunExists: false,
    servableAfter: ['no BUILD-OK marker: the build did not finish'],
    lockAfter: false,
  };
  it('passes a non-zero build that left no marker, no older output and no lock', () => {
    expect(failedBuildVerdict(pass).ok).toBe(true);
  });
  it('fails on success, a zero exit, a marker, servable older output or a kept lock', () => {
    expect(failedBuildVerdict({ ...pass, runOk: true }).ok).toBe(false);
    expect(failedBuildVerdict({ ...pass, error: 'exited with code 0' }).ok).toBe(false);
    expect(failedBuildVerdict({ ...pass, markerAfter: true }).ok).toBe(false);
    expect(failedBuildVerdict({ ...pass, olderRunExists: true }).ok).toBe(false);
    expect(failedBuildVerdict({ ...pass, servableAfter: [] }).ok).toBe(false);
    expect(failedBuildVerdict({ ...pass, lockAfter: true }).ok).toBe(false);
    expect(failedBuildVerdict({ ...pass, servableBefore: ['x'] }).ok).toBe(false);
  });
});

describe('tailwindVerdict', () => {
  const pass = { ordinary: A, withTree: m(...A), probeWithTree: [], probeControl: ['main.css'] };
  it('passes when the tree changes nothing and the control without the exclusion does', () => {
    expect(tailwindVerdict(pass).ok).toBe(true);
  });
  it('fails when the tree changes the build, the probe is found, or the control sees nothing', () => {
    expect(tailwindVerdict({ ...pass, withTree: B }).ok).toBe(false);
    expect(tailwindVerdict({ ...pass, probeWithTree: ['main.css'] }).ok).toBe(false);
    expect(tailwindVerdict({ ...pass, probeControl: [] }).ok).toBe(false);
  });
});

describe('rootUnchangedVerdict', () => {
  it('passes an unchanged root state and git status', () => {
    expect(
      rootUnchangedVerdict({ before: A, after: m(...A), gitBefore: '', gitAfter: '' }).ok,
    ).toBe(true);
  });
  it('fails on a changed manifest, a changed status, or an empty manifest', () => {
    expect(rootUnchangedVerdict({ before: A, after: B, gitBefore: '', gitAfter: '' }).ok).toBe(
      false,
    );
    expect(rootUnchangedVerdict({ before: A, after: A, gitBefore: '', gitAfter: ' M x' }).ok).toBe(
      false,
    );
    expect(
      rootUnchangedVerdict({ before: EMPTY, after: EMPTY, gitBefore: '', gitAfter: '' }).ok,
    ).toBe(false);
  });
});

describe('dependencyWritesVerdict', () => {
  it('passes nothing newer and fails anything', () => {
    expect(dependencyWritesVerdict([]).ok).toBe(true);
    expect(dependencyWritesVerdict(['/repo/node_modules/.vite-temp']).ok).toBe(false);
  });
});

describe('cleanupVerdict', () => {
  const pass = { exit: 0, ownExists: false, otherBefore: A, otherAfter: m(...A) };
  it('passes when only this namespace went', () => {
    expect(cleanupVerdict(pass).ok).toBe(true);
  });
  it('fails on a failed clean, a kept namespace, or a touched other one', () => {
    expect(cleanupVerdict({ ...pass, exit: 1 }).ok).toBe(false);
    expect(cleanupVerdict({ ...pass, ownExists: true }).ok).toBe(false);
    expect(cleanupVerdict({ ...pass, otherAfter: EMPTY }).ok).toBe(false);
  });
});
