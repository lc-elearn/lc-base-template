/**
 * profile-run.anchor.test.ts — a run never acts through a staging base or namespace that
 * was moved or redirected after it began (Codex CP1 corrective-5, finding 1).
 *
 * The run's anchor is the canonical staging base and namespace it established at the
 * start. Moving the whole base keeps every folder below it the same folder (same device
 * and inode), and redirecting a parent of the base changes no identity at all: only the
 * anchor shows either. After such a substitution the run writes, renames and removes
 * nothing, not even a temporary file: the lock and the tree are left for a person.
 *
 * Every filesystem call that changes something is recorded (and still performed) from
 * the moment the substituting step is let go; the substitution itself happens in that
 * step's own process, so nothing the test does is recorded.
 */
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { requiredPackageFiles } from './profile-deps.fixture';
import { readLock } from './profile-lock';
import { verifyServable } from './profile-manifest';
import {
  gitEnvFree,
  namespaceFor,
  registryProfileSource,
  runProfile,
  type RunProfileOptions,
} from './profile-run';
import { profileById } from './profiles';

/** Every changing fs call made while `on` is set: the operation and its path arguments. */
const recorder = vi.hoisted(() => ({ on: false, calls: [] as string[] }));

vi.mock('node:fs', async (importOriginal) => {
  const fs = await importOriginal<typeof import('node:fs')>();
  const changing: Record<string, number> = {
    appendFileSync: 1,
    chmodSync: 1,
    copyFileSync: 2,
    cpSync: 2,
    linkSync: 2,
    mkdirSync: 1,
    renameSync: 2,
    rmSync: 1,
    rmdirSync: 1,
    symlinkSync: 2,
    truncateSync: 1,
    unlinkSync: 1,
    writeFileSync: 1,
  };
  const wrapped: Record<string, unknown> = {};
  for (const [name, paths] of Object.entries(changing)) {
    const real = (fs as unknown as Record<string, (...args: unknown[]) => unknown>)[name];
    wrapped[name] = (...args: unknown[]) => {
      if (recorder.on) recorder.calls.push(`${name} ${args.slice(0, paths).join(' -> ')}`);
      return real(...args);
    };
  }
  wrapped.openSync = (...args: unknown[]) => {
    const flags = args[1];
    if (recorder.on && flags !== undefined && flags !== 'r') {
      recorder.calls.push(`openSync ${String(args[0])} (${String(flags)})`);
    }
    return (fs.openSync as (...a: unknown[]) => number)(...args);
  };
  return { ...fs, ...wrapped, default: { ...fs, ...wrapped } };
});

const NODE = process.execPath;
const made: string[] = [];
afterEach(() => {
  recorder.on = false;
  recorder.calls.length = 0;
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

const FILES = ['course.json', 'lo-config/lo-00-example/lo.json', 'src/main.tsx'];
const BUILD_BODY =
  "fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html','<html>');";
/** A step, run in the stage, that does `body` with fs in scope. */
const step = (body: string) => [NODE, '-e', `const fs=require('fs');${body}`];
const BUILD = step(BUILD_BODY);

function setUp(base: string, overrides: Partial<RunProfileOptions> = {}): RunProfileOptions {
  const checkoutRoot = temp('anchor-checkout-');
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
    dependencyCopy: 'full-copy',
    steps: [BUILD],
    log: () => {},
    ...overrides,
  };
}

/** A step that moves `folder` to `to` and leaves a link to it in its place. */
const moveAndLink = (folder: string, to: string, body = BUILD_BODY) =>
  step(
    `${body}fs.renameSync(${JSON.stringify(folder)}, ${JSON.stringify(to)});` +
      `fs.symlinkSync(${JSON.stringify(to)}, ${JSON.stringify(folder)})`,
  );

/** Starts recording once step `index` of `kind` has been let go. */
const recordFrom =
  (kind: 'build' | 'after', index: number) => (startedKind: 'build' | 'after', at: number) => {
    if (startedKind === kind && at === index) recorder.on = true;
  };

/** verifyServable as a new process sees it. */
function freshReader(variantDir: string, runId: string, dist: string): string[] {
  const module = join(__dirname, 'profile-manifest.ts');
  const script =
    `import { verifyServable } from ${JSON.stringify(module)};` +
    `console.log(JSON.stringify(verifyServable(...JSON.parse(process.argv[1]))));`;
  const out = execFileSync('bun', ['-e', script, JSON.stringify([variantDir, runId, dist])], {
    encoding: 'utf8',
    env: gitEnvFree(process.env),
  });
  return JSON.parse(out) as string[];
}

/** What every substitution must leave: a failed run, nothing changed, both readers refusing. */
function expectUntouchedAndRefused(report: Awaited<ReturnType<typeof runProfile>>): void {
  recorder.on = false;
  expect(recorder.calls).toEqual([]);
  expect(report.ok).toBe(false);
  expect(report.error).toContain('Recovery may be needed');
  const args: [string, string, string] = [
    report.variantDir,
    report.runId!,
    join(report.stageRoot!, 'dist'),
  ];
  expect(verifyServable(...args)).not.toEqual([]);
  expect(freshReader(...args)).not.toEqual([]);
}

describe('a run never acts through a moved or redirected staging location (Codex CP1 corrective-5, finding 1)', () => {
  it('control: a normal run is recorded releasing its lock after its step', async () => {
    const options = setUp(temp('anchor-base-'));
    const report = await runProfile({ ...options, onStepStart: recordFrom('build', 0) });
    recorder.on = false;
    expect(report.ok).toBe(true);
    expect(
      recorder.calls.some((call) => call.startsWith('renameSync') && call.endsWith('RELEASED')),
    ).toBe(true);
    expect(
      verifyServable(report.variantDir, report.runId!, join(report.stageRoot!, 'dist')),
    ).toEqual([]);
  });

  it('control: a base given through a link (an ordinary alias) is resolved once and works', async () => {
    const real = temp('anchor-base-');
    const alias = join(temp('anchor-alias-'), 'base');
    symlinkSync(real, alias);
    const report = await runProfile(setUp(alias));
    expect(report.ok).toBe(true);
    expect(report.namespace.startsWith(`${real}/`)).toBe(true);
  });

  it('the whole base moved into the checkout by the last build step: nothing is touched through it', async () => {
    const base = temp('anchor-base-');
    const options = setUp(base);
    const moved = join(options.checkoutRoot, 'spare', 'base');
    mkdirSync(dirname(moved));
    const { namespace, variant } = namespaceFor(options);
    const report = await runProfile({
      ...options,
      steps: [moveAndLink(base, moved)],
      onStepStart: recordFrom('build', 0),
    });
    expectUntouchedAndRefused(report);
    // The lock is left as it was, for a person: not released, not rewritten.
    const movedLock = join(moved, namespace.slice(base.length + 1), `${variant}.lock`);
    expect(readLock(movedLock)?.pgid).toBeDefined();
    expect(existsSync(join(moved, namespace.slice(base.length + 1), variant, 'BUILD-OK'))).toBe(
      false,
    );
  });

  it('the whole base moved by a build step with a step after it: no later child starts', async () => {
    const base = temp('anchor-base-');
    const options = setUp(base);
    const moved = join(temp('anchor-spare-'), 'base');
    const ran = join(temp('anchor-ran-'), 'later-child-ran');
    const report = await runProfile({
      ...options,
      steps: [moveAndLink(base, moved), step(`fs.writeFileSync(${JSON.stringify(ran)},'yes')`)],
      onStepStart: recordFrom('build', 0),
    });
    expectUntouchedAndRefused(report);
    expect(existsSync(ran)).toBe(false);
  });

  it('the whole base moved by a step after the build: its marker is not withdrawn through the link', async () => {
    const base = temp('anchor-base-');
    const options = setUp(base);
    const moved = join(temp('anchor-spare-'), 'base');
    const { namespace, variant } = namespaceFor(options);
    const report = await runProfile({
      ...options,
      afterBuild: [moveAndLink(base, moved, '')],
      onStepStart: recordFrom('after', 0),
    });
    expectUntouchedAndRefused(report);
    // BUILD-OK stays as it was in the moved tree: a person decides, not the run.
    expect(existsSync(join(moved, namespace.slice(base.length + 1), variant, 'BUILD-OK'))).toBe(
      true,
    );
  });

  it('a parent of the base redirected: no identity changes, and still nothing is touched', async () => {
    const parent = join(temp('anchor-parent-'), 'parent');
    const base = join(parent, 'base');
    mkdirSync(base, { recursive: true });
    const options = setUp(base);
    const moved = join(temp('anchor-spare-'), 'parent');
    const report = await runProfile({
      ...options,
      steps: [moveAndLink(parent, moved)],
      onStepStart: recordFrom('build', 0),
    });
    expectUntouchedAndRefused(report);
  });

  it('only the namespace replaced by a link to itself moved aside: nothing is touched', async () => {
    const options = setUp(temp('anchor-base-'));
    const { namespace } = namespaceFor(options);
    const moved = join(temp('anchor-spare-'), 'namespace');
    const report = await runProfile({
      ...options,
      steps: [moveAndLink(namespace, moved)],
      onStepStart: recordFrom('build', 0),
    });
    expectUntouchedAndRefused(report);
  });

  it('the base moved after the lock is taken: the older output is not invalidated through it', async () => {
    const base = temp('anchor-base-');
    const options = setUp(base);
    const first = await runProfile(options);
    expect(first.ok).toBe(true);
    const moved = join(temp('anchor-spare-'), 'base');
    const movedRun = join(moved, first.runDir!.slice(base.length + 1));
    const report = await runProfile({
      ...options,
      now: () => new Date(Date.now() + 1000),
      afterLockAcquired: () => {
        renameSync(base, moved);
        symlinkSync(moved, base);
        recorder.on = true;
      },
    });
    recorder.on = false;
    expect(recorder.calls).toEqual([]);
    expect(report.ok).toBe(false);
    expect(report.error).toContain('Recovery may be needed');
    expect(readFileSync(join(movedRun, 'RELEASED'), 'utf8')).toContain(first.runId!);
    expect(existsSync(join(movedRun, 'root', 'dist', 'index.html'))).toBe(true);
  });

  it("a run displaced by a clean and a successor: recovery may be needed, the successor's state is left alone", async () => {
    const options = setUp(temp('anchor-base-'));
    const { namespace } = namespaceFor(options);
    const successorLock = join(namespace, 'successor.lock');
    const report = await runProfile({
      ...options,
      afterLockAcquired: () => {
        // A clean took the namespace away; a successor made a new one and holds a lock in it.
        renameSync(namespace, join(temp('anchor-cleaned-'), 'gone'));
        mkdirSync(namespace);
        writeFileSync(successorLock, 'successor');
      },
    });
    expect(report.ok).toBe(false);
    expect(report.error).toContain('no longer holds');
    expect(report.error).toContain('Recovery may be needed');
    expect(report.error).toContain('is theirs and is left alone');
    expect(report.error).not.toContain('left for a person to recover');
    expect(readFileSync(successorLock, 'utf8')).toBe('successor');
  });

  it('control: only the variant (below a trusted namespace) replaced: the lock is still released', async () => {
    const options = setUp(temp('anchor-base-'));
    const { variantDir, lockPath } = namespaceFor(options);
    const report = await runProfile({
      ...options,
      steps: [moveAndLink(variantDir, join(temp('anchor-spare-'), 'variant'))],
    });
    expect(report.ok).toBe(false);
    expect(report.error).toContain('was replaced');
    expect(readLock(lockPath)).toBeNull();
  });
});
