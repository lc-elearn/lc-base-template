/**
 * profile-mutation-step.test.ts — each check on its own, and no attempt to write (Codex CP2
 * review, finding 1). The command itself is in `profile-mutation-step.cli.test.ts`.
 *
 * The stage here is laid out by hand and the lock names this test as the runner, so one
 * fact at a time can be wrong. Every call that could change the file system is recorded:
 * a refusal must make none, not merely leave the files equal.
 */
import * as fs from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LockInfo } from './profile-lock';
import { hashTree } from './profile-manifest';
import {
  authoriseMutationStep,
  type AuthorisedStage,
  type StepProcess,
} from './profile-mutation-step';
import { PROFILE_MUTATIONS } from './profile-mutations';
import { runDirName, variantId } from './profile-stage-paths';
import { profileById } from './profiles';

const { changes } = vi.hoisted(() => ({ changes: [] as string[] }));
vi.mock('node:fs', async (original) => {
  const real = await original<typeof fs>();
  const recorded = [
    ...['appendFileSync', 'chmodSync', 'copyFileSync', 'cpSync', 'linkSync', 'mkdirSync'],
    ...['openSync', 'renameSync', 'rmSync', 'symlinkSync', 'truncateSync', 'unlinkSync'],
    ...['utimesSync', 'writeFileSync', 'writeSync'],
  ] as const;
  const wrapped = recorded.map((name) => {
    const call = real[name] as (...args: unknown[]) => unknown;
    const record = (...args: unknown[]) => {
      changes.push(`${name} ${String(args[0])}`);
      return call(...args);
    };
    return [name, record] as const;
  });
  return { ...real, ...Object.fromEntries(wrapped) };
});

const REPO_ROOT = path.resolve(import.meta.dirname, '../..');
const STEP_PID = 4242;
const STARTED = new Date('2026-12-17T10:00:00.000Z');
const COURSE = 'course.json';

interface Fixture {
  base: string;
  namespace: string;
  variantDir: string;
  runDir: string;
  root: string;
  lockPath: string;
  lock: LockInfo;
  me: StepProcess;
}

let made: string[] = [];
let stage: Fixture;

function temp(): string {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(tmpdir(), 'mutation-step-')));
  made = [...made, dir];
  return dir;
}

/** A stage whose running step is `me`, as the stage tool would have left it. */
function liveStage(base = temp()): Fixture {
  const env = { LC_PROFILE: 'rtl-ar', DEBUG: '' };
  const namespace = path.join(base, '0123456789ab');
  const variantDir = path.join(namespace, variantId('rtl-ar', env));
  const runId = runDirName(STARTED, process.pid);
  const runDir = path.join(variantDir, runId);
  const root = path.join(runDir, 'root');
  fs.cpSync(path.join(REPO_ROOT, profileById('rtl-ar').dir), root, { recursive: true });
  fs.mkdirSync(path.join(runDir, 'tmp'));
  const lock: LockInfo = {
    pid: process.pid,
    runId,
    startedAt: STARTED.toISOString(),
    token: '0123456789abcdef',
    pgid: STEP_PID,
  };
  const lockPath = `${variantDir}.lock`;
  fs.writeFileSync(lockPath, JSON.stringify(lock));
  const me: StepProcess = {
    cwd: root,
    pid: STEP_PID,
    ppid: process.pid,
    env: { ...env, TMPDIR: path.join(runDir, 'tmp') },
  };
  return { base, namespace, variantDir, runDir, root, lockPath, lock, me };
}

const setLock = (change: Partial<LockInfo>): void =>
  fs.writeFileSync(stage.lockPath, JSON.stringify({ ...stage.lock, ...change }));

beforeEach(() => {
  stage = liveStage();
});
afterEach(() => {
  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true });
  made = [];
});

/** Runs `act`, which must throw `reason` having tried no change and made none. */
function expectNoAttempt(act: () => unknown, reason: RegExp | string): void {
  const before = hashTree(stage.base, { withDirs: true });
  changes.length = 0;
  expect(act).toThrow(reason);
  expect(changes).toEqual([]);
  expect(hashTree(stage.base, { withDirs: true })).toEqual(before);
}

const authorise = (
  me: Partial<StepProcess> = {},
  named: string | undefined = stage.root,
): AuthorisedStage => authoriseMutationStep(named, { ...stage.me, ...me });

describe('authoriseMutationStep', () => {
  it('accepts the running step of a live run, having changed nothing', () => {
    changes.length = 0;
    expect(authorise().root).toBe(stage.root);
    expect(changes).toEqual([]);
  });

  it.each<[string, () => void, RegExp]>([
    ['there is no lock', () => fs.rmSync(stage.lockPath), /no lock/],
    ['the lock cannot be read', () => fs.writeFileSync(stage.lockPath, '{'), /unreadable/],
    [
      'the lock is a link to a good one',
      () => {
        fs.renameSync(stage.lockPath, path.join(stage.base, 'elsewhere.lock'));
        fs.symlinkSync(path.join(stage.base, 'elsewhere.lock'), stage.lockPath);
      },
      /not a regular file/,
    ],
    ['the lock names another run', () => setLock({ runId: 'run-other' }), /held by run-other/],
    [
      "the lock's start is not this run's",
      () => setLock({ startedAt: '2026-12-17T10:00:00.001Z' }),
      /not a complete record/,
    ],
    ["the lock's start is no date", () => setLock({ startedAt: 'then' }), /not a complete record/],
    ['the lock has no token', () => setLock({ token: undefined }), /not a complete record/],
    [
      'the step is not registered yet, or has ended',
      () => setLock({ pgid: undefined }),
      /no running step/,
    ],
    ['another step is running', () => setLock({ pgid: 999_999 }), /not the running step/],
    [
      'the run is copying its dependencies',
      () => setLock({ unregisteredChild: 'the dependency copy' }),
      /waiting on the dependency copy/,
    ],
    [
      'the build is marked good',
      () => fs.writeFileSync(path.join(stage.variantDir, 'BUILD-OK'), ''),
      /not being built: .*BUILD-OK/,
    ],
    [
      'the run is marked complete',
      () => fs.writeFileSync(path.join(stage.variantDir, 'RUN-COMPLETE'), ''),
      /RUN-COMPLETE/,
    ],
    [
      'the run has released its lock',
      () => fs.writeFileSync(path.join(stage.runDir, 'RELEASED'), ''),
      /RELEASED/,
    ],
    [
      'a clean holds the namespace',
      () => fs.writeFileSync(`${stage.namespace}.clean`, JSON.stringify({ pid: process.pid })),
      /being cleaned/,
    ],
    [
      'a repository is above the stage',
      () => fs.mkdirSync(path.join(stage.base, '.git')),
      /\.git is above it/,
    ],
  ])('refuses when %s', (_name, change, reason) => {
    change();
    expectNoAttempt(() => authorise(), reason);
  });

  it.each<[string, () => Partial<StepProcess>, RegExp]>([
    ['is not the group’s leader', () => ({ pid: STEP_PID + 1 }), /not the running step/],
    ['is not the runner’s child', () => ({ ppid: 1 }), /not the running step/],
    ['works in another folder', () => ({ cwd: stage.runDir }), /is not the stage named/],
    [
      'is in another profile’s environment',
      () => ({ env: { ...stage.me.env, LC_PROFILE: 'ltr-es' } }),
      /environment/,
    ],
    [
      'has another temporary folder',
      () => ({ env: { ...stage.me.env, TMPDIR: tmpdir() } }),
      /environment/,
    ],
    [
      'is in another mode',
      () => ({ env: { ...stage.me.env, DEBUG: '1' } }),
      /in this mode and base/,
    ],
  ])('refuses a process that %s', (_name, change, reason) => {
    expectNoAttempt(() => authorise(change()), reason);
  });

  it('refuses a run whose runner is gone', () => {
    // A pid far above any a system gives out: the run folder and the lock agree on it.
    const pid = 99_999_999;
    const runId = runDirName(STARTED, pid);
    const runDir = path.join(stage.variantDir, runId);
    fs.renameSync(stage.runDir, runDir);
    setLock({ pid, runId });
    const root = path.join(runDir, 'root');
    const env = { ...stage.me.env, TMPDIR: path.join(runDir, 'tmp') };
    expectNoAttempt(
      () => authorise({ cwd: root, ppid: pid, env }, root),
      /runner, pid \d+, is gone/,
    );
  });

  it.each<[string, () => string | undefined, RegExp]>([
    ['nothing', () => undefined, /no stage was named/],
    ['a relative path', () => 'root', /no stage was named/],
    ['a path with a step back', () => `${stage.runDir}/tmp/../root`, /no stage was named/],
    ['a folder that is not there', () => path.join(stage.base, 'gone'), /is not a stage/],
    ['another real stage', () => liveStage().root, /is not the stage named/],
  ])('refuses to be told %s', (_name, named, reason) => {
    const given = named();
    expectNoAttempt(() => authoriseMutationStep(given, stage.me), reason);
  });

  it('refuses a stage reached through a redirected base', () => {
    const alias = path.join(temp(), 'base');
    fs.symlinkSync(stage.base, alias);
    const root = path.join(alias, path.relative(stage.base, stage.root));
    expectNoAttempt(() => authorise({ cwd: root }, root), /is not the stage itself/);
  });
});

describe('the writer it gives', () => {
  it('writes and renames inside the stage, one call each', () => {
    const writer = authorise();
    changes.length = 0;
    writer.write(COURSE, '{}');
    writer.rename('lo-config', 'lo-renamed');
    expect(changes).toEqual([
      `writeFileSync ${path.join(stage.root, COURSE)}`,
      `renameSync ${path.join(stage.root, 'lo-config')}`,
    ]);
    expect(fs.readFileSync(path.join(stage.root, COURSE), 'utf8')).toBe('{}');
  });

  const both = (writer: AuthorisedStage) => [
    () => writer.write(COURSE, '{}'),
    () => writer.rename('lo-config', 'lo-renamed'),
  ];

  it.each<[string, () => void, RegExp]>([
    ['the step was ended', () => setLock({ pgid: undefined }), /no running step/],
    ['the lock was released', () => fs.rmSync(stage.lockPath), /no lock/],
    ['a later run took the variant', () => setLock({ runId: 'run-later' }), /held by run-later/],
    [
      'the same run id came back with another token',
      () => setLock({ token: 'fedcba9876543210' }),
      /lock changed/,
    ],
    [
      'the build was marked good',
      () => fs.writeFileSync(path.join(stage.variantDir, 'BUILD-OK'), ''),
      /BUILD-OK/,
    ],
    [
      'the variant was replaced by a copy',
      () => {
        fs.renameSync(stage.variantDir, `${stage.variantDir}-moved`);
        fs.cpSync(`${stage.variantDir}-moved`, stage.variantDir, { recursive: true });
      },
      /was replaced after the run made it/,
    ],
    [
      'the variant was replaced by a link',
      () => {
        fs.renameSync(stage.variantDir, `${stage.variantDir}-moved`);
        fs.symlinkSync(`${stage.variantDir}-moved`, stage.variantDir);
      },
      /reached as|is not the stage itself/,
    ],
  ])('tries nothing once %s', (_name, change, reason) => {
    const writer = authorise();
    change();
    for (const act of both(writer)) expectNoAttempt(act, reason);
  });

  it('never writes through a link or into a second hard link', () => {
    const outside = path.join(stage.base, 'outside.json');
    fs.writeFileSync(outside, 'outside');
    const target = path.join(stage.root, COURSE);
    const writer = authorise();
    fs.rmSync(target);
    fs.symlinkSync(outside, target);
    expectNoAttempt(() => writer.write(COURSE, '{}'), /reached as/);
    fs.rmSync(target);
    fs.linkSync(outside, target);
    expectNoAttempt(() => writer.write(COURSE, '{}'), /not a file of the stage’s own/);
  });

  it('never leaves the stage, replaces a name in use, or moves a folder into a link', () => {
    const writer = authorise();
    fs.symlinkSync(stage.base, path.join(stage.root, 'link'));
    expectNoAttempt(() => writer.write('../tmp/x', ''), /not a plain path/);
    expectNoAttempt(() => writer.write(path.join(stage.root, COURSE), ''), /not a plain path/);
    expectNoAttempt(() => writer.rename('lo-config', '../lo-config'), /not a plain path/);
    expectNoAttempt(() => writer.rename('lo-config', COURSE), /Refusing to replace/);
    expectNoAttempt(() => writer.rename('lo-config', 'link/lo-config'), /reached as/);
  });
});

describe('the record it may leave beside the stage', () => {
  const file = () => path.join(stage.runDir, 'tmp', 'x.json');

  it('is a new file in the run’s own tmp, checked like any other write', () => {
    const { record } = authorise();
    changes.length = 0;
    record('x.json', 'text');
    expect(changes).toEqual([`writeFileSync ${file()}`]);
    expect(fs.readFileSync(file(), 'utf8')).toBe('text');
    expect(() => record('x.json', 'again')).toThrow('EEXIST');
    expectNoAttempt(() => record('../x.json', ''), /not a plain file name/);
  });

  it('is not written once the step has ended or the run’s tmp was replaced', () => {
    const { record } = authorise();
    fs.renameSync(path.dirname(file()), `${path.dirname(file())}-moved`);
    fs.symlinkSync(stage.base, path.dirname(file()));
    expectNoAttempt(() => record('x.json', ''), /was replaced after the run made it/);
    setLock({ pgid: undefined });
    expectNoAttempt(() => record('x.json', ''), /no running step/);
  });
});

describe('every mutation that edits files', () => {
  const editing = PROFILE_MUTATIONS.flatMap(({ id, apply }) => (apply ? [{ id, apply }] : []));

  it.each(editing)('$id makes one change, through the writer', ({ apply }) => {
    const writer = authorise();
    changes.length = 0;
    apply(stage.root, { stage: writer, loadLesson: () => {} });
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatch(/^(writeFileSync|renameSync) /);
  });

  it.each(editing)('$id makes none once the step has ended', ({ apply }) => {
    const writer = authorise();
    setLock({ pgid: undefined });
    expectNoAttempt(
      () => apply(stage.root, { stage: writer, loadLesson: () => {} }),
      /no running step/,
    );
  });
});
