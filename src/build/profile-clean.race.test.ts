/**
 * profile-clean.race.test.ts — `profile:clean` against runs and other cleans (Codex
 * CP1, F1). Every interleaving is forced through the seams (`onPhase`, `removeTree`,
 * `afterLockAcquired`), never by timing, so each test is deterministic.
 */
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
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { requiredPackageFiles } from './profile-deps.fixture';
import { readLock } from './profile-lock';
import { cleanNamespace, cleaningGuardPath } from './profile-clean';
import {
  namespaceFor,
  registryProfileSource,
  runProfile,
  type RunProfileOptions,
  type RunReport,
} from './profile-run';
import { profileById } from './profiles';

const NODE = process.execPath;
const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function temp(prefix: string): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
  made.push(dir);
  return dir;
}

function write(root: string, files: Record<string, string>): void {
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), body);
  }
}

const BUILD = [
  NODE,
  '-e',
  "const fs=require('fs');fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html','<html>')",
];
const FILES = ['course.json', 'lo-config/lo-00-example/lo.json', 'src/main.tsx'];

/** A checkout and a run of it, staging into `base` (a fresh one unless given). */
function setUp(base = temp('race-base-')): RunProfileOptions {
  const checkoutRoot = temp('race-checkout-');
  write(checkoutRoot, {
    'course.json': '{"languageCode":"es"}',
    'lo-config/lo-00-example/lo.json': '{}',
    'src/main.tsx': 'export {};',
    ...requiredPackageFiles(),
  });
  return {
    checkoutRoot,
    profile: registryProfileSource(checkoutRoot, FILES, profileById('ltr-es')),
    env: { PROFILE_BUILD_DIR: base, PATH: process.env.PATH },
    checkoutFiles: FILES,
    steps: [BUILD],
    log: () => {},
  };
}

function clean(
  options: RunProfileOptions,
  extra: Parameters<typeof cleanNamespace>[0] extends infer T ? Partial<T> : never = {},
) {
  return cleanNamespace({ checkoutRoot: options.checkoutRoot, env: options.env, ...extra });
}

/** A live lock in the namespace, as a run that is staging holds it. */
function liveLock(options: RunProfileOptions, name = 'some-variant'): string {
  const { namespace } = namespaceFor(options);
  mkdirSync(namespace, { recursive: true });
  const lockPath = join(namespace, `${name}.lock`);
  writeFileSync(
    lockPath,
    JSON.stringify({ pid: process.pid, runId: `run-${name}`, startedAt: 'now' }),
  );
  return lockPath;
}

describe('profile:clean against a run (Codex CP1 F1)', () => {
  it('a run that starts while the clean is deleting is refused, and keeps no lock or stage', async () => {
    const options = setUp();
    await runProfile(options); // a previous run left a stage
    const { namespace, variantDir, lockPath } = namespaceFor(options);
    let started: Promise<RunReport> | undefined;
    const removed = clean(options, {
      // Delete entry by entry, as a recursive removal does; a run starts after the first.
      removeTree: (target) => {
        for (const entry of readdirSync(target).sort()) {
          rmSync(join(target, entry), { recursive: true, force: true });
          started ??= runProfile(options);
        }
        rmSync(target, { recursive: true, force: true });
      },
    });
    const report = await started!;
    expect(removed.removed).toBe(namespace);
    expect(report.ok).toBe(false);
    expect(report.error).toContain('is being cleaned by pid');
    expect(report.runDir).toBeUndefined();
    expect(readLock(lockPath)).toBeNull();
    expect(existsSync(variantDir)).toBe(false);
  });

  it('a clean that starts while a run is being admitted refuses, and the run goes on', async () => {
    const options = setUp();
    let cleanError: unknown;
    const report = await runProfile({
      ...options,
      afterLockAcquired: () => {
        try {
          clean(options);
        } catch (error) {
          cleanError = error;
        }
      },
    });
    expect(String(cleanError)).toContain('is in use');
    expect(report.ok).toBe(true);
  });

  it('refuses while a live run, a live build process group or a live reclaim is in the namespace', () => {
    const options = setUp();
    const lockPath = liveLock(options);
    expect(() => clean(options)).toThrow('is in use');
    rmSync(lockPath);
    writeFileSync(
      `${lockPath}.reclaim`,
      JSON.stringify({ pid: process.pid, runId: 'run-reclaimer', startedAt: 'now' }),
    );
    expect(() => clean(options)).toThrow('is in use');
    rmSync(`${lockPath}.reclaim`);
    writeFileSync(
      lockPath,
      JSON.stringify({
        pid: 2 ** 22 + 1,
        runId: 'run-killed',
        startedAt: 'then',
        pgid: process.pid,
      }),
    );
    expect(() => clean(options, { isGroupAlive: (pgid) => pgid === process.pid })).toThrow(
      'is in use',
    );
    expect(existsSync(lockPath)).toBe(true);
  });
});

describe('profile:clean against another clean (Codex CP1 F1)', () => {
  it('a second clean is refused while the first holds the guard', () => {
    const options = setUp();
    mkdirSync(namespaceFor(options).namespace, { recursive: true });
    let second: unknown;
    const first = clean(options, {
      onPhase: (phase) => {
        if (phase === 'guarded') {
          try {
            clean(options);
          } catch (error) {
            second = error;
          }
        }
      },
    });
    expect(String(second)).toContain('is being cleaned by pid');
    expect(first.removed).toBe(namespaceFor(options).namespace);
  });

  it("recovering a dead clean's guard never removes a replacement owner's guard", () => {
    const options = setUp();
    const { namespace } = namespaceFor(options);
    mkdirSync(namespace, { recursive: true });
    const guard = cleaningGuardPath(namespace);
    writeFileSync(guard, JSON.stringify({ pid: 2 ** 22 + 2, token: 'dead' }));
    const replacement = JSON.stringify({ pid: process.pid, token: 'replacement' });
    expect(() =>
      clean(options, {
        onPhase: (phase) => {
          // Another clean recovered the guard first and holds it now.
          if (phase === 'stale-guard-observed') writeFileSync(guard, replacement);
        },
      }),
    ).toThrow();
    expect(readFileSync(guard, 'utf8')).toBe(replacement);
    expect(existsSync(namespace)).toBe(true);
  });

  it('of two cleans recovering one dead guard, the later one removes nothing the winner left', () => {
    const options = setUp();
    const { namespace } = namespaceFor(options);
    mkdirSync(namespace, { recursive: true });
    writeFileSync(
      cleaningGuardPath(namespace),
      JSON.stringify({ pid: 2 ** 22 + 3, token: 'dead' }),
    );
    let laterLock: string | undefined;
    let outcome: unknown;
    try {
      clean(options, {
        onPhase: (phase) => {
          if (phase !== 'stale-guard-observed') return;
          clean(options); // the winner recovers, cleans and finishes
          laterLock = liveLock(options, 'after-the-winner'); // a run starts afterwards
        },
      });
    } catch (error) {
      outcome = error;
    }
    expect(laterLock).toBeDefined();
    expect(readLock(laterLock!)?.runId).toBe('run-after-the-winner');
    // The later clean finds the run's live lock and refuses (review R7: this asserted nothing).
    expect(String(outcome)).toContain('is in use: profile lock');
    expect(String(outcome)).toContain('run-after-the-winner');
  });

  it('a clean whose namespace another clean removed meanwhile ends quietly, not with ENOENT (review R7)', () => {
    const options = setUp();
    const { namespace } = namespaceFor(options);
    mkdirSync(join(namespace, 'some-variant'), { recursive: true });
    writeFileSync(
      cleaningGuardPath(namespace),
      JSON.stringify({ pid: 2 ** 22 + 4, token: 'dead' }),
    );
    let result: ReturnType<typeof clean> | undefined;
    expect(() => {
      result = clean(options, {
        onPhase: (phase) => {
          if (phase === 'stale-guard-observed') clean(options); // the winner removes it all
        },
      });
    }).not.toThrow();
    expect(result?.removed).toBeNull();
    expect(existsSync(namespace)).toBe(false);
    expect(existsSync(cleaningGuardPath(namespace))).toBe(false);
  });
});

describe('profile:clean against another checkout (Codex CP1 F1)', () => {
  it("does not serialise runs of another checkout, nor touch that checkout's namespace", async () => {
    const base = temp('race-shared-base-');
    const mine = setUp(base);
    const other = setUp(base);
    const otherRun = await runProfile(other);
    expect((await runProfile(mine)).ok).toBe(true); // so there is a namespace to clean
    const pending: Promise<RunReport>[] = [];
    clean(mine, {
      onPhase: (phase) => {
        if (phase === 'guarded') pending.push(runProfile(other));
      },
    });
    const otherDuringClean = await pending[0];
    expect(otherRun.ok).toBe(true);
    expect(otherDuringClean.ok).toBe(true);
    expect(existsSync(namespaceFor(other).variantDir)).toBe(true);
  });

  it('keeps runs of other variants of the same checkout parallel', async () => {
    const options = setUp();
    const [a, b] = await Promise.all([
      runProfile(options),
      runProfile({ ...options, env: { ...options.env, BASE_URL: '/course/' } }),
    ]);
    expect([a.ok, b.ok]).toEqual([true, true]);
  });
});
