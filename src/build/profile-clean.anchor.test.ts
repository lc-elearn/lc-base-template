/**
 * profile-clean.anchor.test.ts — `profile:clean` removes only the folders it checked, at
 * the staging location it established (Codex CP1 corrective-6, finding 1).
 *
 * Each case substitutes something at one of the clean's own phase boundaries (`checked`,
 * `moved`) and leaves the substitute in place. From then on every changing fs call is
 * recorded, and every target handed to `removeTree` is recorded and NOT deleted, so a
 * wrong target is seen without being lost. A clean that cannot prove it is still acting
 * on what it checked must change nothing more and say what a person must recover.
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ASIDE_PROVENANCE_FILE,
  cleanNamespace,
  cleaningGuardPath,
  type CleanPhase,
} from './profile-clean';
import { checkoutId } from './profile-stage-paths';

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

const SENTINEL = 'not a stage: must never be removed';
const PROVENANCE_TOKEN = 'a1b2c3d4e5f60718';

/** A checkout and a staging base holding this checkout's namespace with one variant. */
function setUp(base = temp('clean-anchor-base-')) {
  const checkout = temp('clean-anchor-checkout-');
  mkdirSync(base, { recursive: true });
  const id = checkoutId(checkout);
  const namespace = join(base, id);
  mkdirSync(join(namespace, 'some-variant'), { recursive: true });
  writeFileSync(join(namespace, 'some-variant', 'BUILD-OK'), 'stage');
  return { checkout, base, id, namespace, env: { PROFILE_BUILD_DIR: base } };
}

/** Moves `folder` to `to` and leaves a link to `target` (default: `to`) in its place. */
function swap(folder: string, to: string, target = to): void {
  renameSync(folder, to);
  symlinkSync(target, folder);
}

/** A removeTree that records each target, its real path and whether it holds the sentinel. */
function recordingRemove() {
  const targets: { target: string; real: string; sentinel: boolean }[] = [];
  const removeTree = (target: string) => {
    let real = target;
    try {
      real = realpathSync(target);
    } catch {
      // gone: recorded as given
    }
    targets.push({ target, real, sentinel: existsSync(join(real, 'sentinel')) });
  };
  return { targets, removeTree };
}

/** Runs `act` at `phase`, then records every changing fs call. */
const at =
  (phase: CleanPhase, act: () => void) =>
  (current: CleanPhase): void => {
    if (current !== phase) return;
    act();
    recorder.on = true;
  };

/** Runs the clean; returns its error message, or null if it returned normally. */
function attempt(clean: () => unknown): string | null {
  try {
    clean();
    return null;
  } catch (error) {
    return (error as Error).message;
  } finally {
    recorder.on = false;
  }
}

/**
 * What every substitution must leave, behaviour first: no changing fs call, no target
 * handed to removeTree, the sentinel intact; and only then a refusal naming recovery.
 */
function expectRefusedUntouched(
  clean: () => unknown,
  targets: readonly unknown[],
  sentinel: () => string,
  allowed: readonly string[] = [],
): void {
  const error = attempt(clean);
  expect({ calls: recorder.calls, removed: targets }).toEqual({ calls: allowed, removed: [] });
  expect(readFileSync(sentinel(), 'utf8')).toBe(SENTINEL);
  expect(error).toContain('a person must recover');
}

describe('profile:clean acts only on the folders it checked (Codex CP1 corrective-6, finding 1)', () => {
  it('control: a normal clean writes its provenance, renames, and removes its own aside', () => {
    const { checkout, namespace, env } = setUp();
    // A control: its removal is real, after recording, since a clean now confirms each
    // target is gone (C1). The shared recorder stays non-destructive for the refusals.
    const { targets, removeTree: record } = recordingRemove();
    const removeTree = (target: string) => {
      record(target);
      rmSync(target, { recursive: true, force: true });
    };
    const result = cleanNamespace({
      checkoutRoot: checkout,
      env,
      removeTree,
      onPhase: at('checked', () => {}),
    });
    recorder.on = false;
    expect(result.removed).toBe(namespace);
    expect(recorder.calls.some((call) => call.startsWith(`renameSync ${namespace} -> `))).toBe(
      true,
    );
    expect(targets).toHaveLength(1);
    expect(targets[0].target).toMatch(/\.removing-[0-9a-f]{16}$/);
    expect(existsSync(cleaningGuardPath(namespace))).toBe(false);
  });

  it('A: base redirected after the checks to a link at an unrelated folder in the checkout', () => {
    const { checkout, base, id, env } = setUp();
    const alternate = join(checkout, 'alternate');
    mkdirSync(join(alternate, id), { recursive: true });
    const sentinel = join(alternate, id, 'sentinel');
    writeFileSync(sentinel, SENTINEL);
    const { targets, removeTree } = recordingRemove();
    const movedBase = `${base}.moved`;
    made.push(movedBase);
    expectRefusedUntouched(
      () =>
        cleanNamespace({
          checkoutRoot: checkout,
          env,
          removeTree,
          onPhase: at('checked', () => swap(base, movedBase, alternate)),
        }),
      targets,
      () => sentinel,
    );
    expect(existsSync(join(alternate, id, ASIDE_PROVENANCE_FILE))).toBe(false);
    // The real namespace and the clean's guard stay where the move put them, for a person.
    expect(existsSync(join(movedBase, id, 'some-variant', 'BUILD-OK'))).toBe(true);
    expect(existsSync(join(movedBase, `${id}.clean`))).toBe(true);
  });

  it('B: base moved into the checkout and linked back after the rename', () => {
    const { checkout, base, id, env } = setUp();
    const movedBase = join(checkout, 'moved-base');
    const { targets, removeTree } = recordingRemove();
    let sentinel = '';
    expectRefusedUntouched(
      () =>
        cleanNamespace({
          checkoutRoot: checkout,
          env,
          removeTree,
          onPhase: at('moved', () => {
            swap(base, movedBase);
            sentinel = join(readdirAside(movedBase, id), 'sentinel');
            writeFileSync(sentinel, SENTINEL);
          }),
        }),
      targets,
      () => sentinel,
    );
  });

  it('a parent of the base redirected after the checks: identities unchanged, still refused', () => {
    const parent = join(temp('clean-anchor-parent-'), 'parent');
    const { checkout, id, env } = setUp(join(parent, 'base'));
    const sentinel = join(parent, 'base', id, 'sentinel');
    writeFileSync(sentinel, SENTINEL);
    const moved = join(temp('clean-anchor-spare-'), 'parent');
    const { targets, removeTree } = recordingRemove();
    expectRefusedUntouched(
      () =>
        cleanNamespace({
          checkoutRoot: checkout,
          env,
          removeTree,
          onPhase: at('checked', () => swap(parent, moved)),
        }),
      targets,
      () => join(moved, 'base', id, 'sentinel'),
    );
    expect(existsSync(sentinel)).toBe(true); // through the link: the same, untouched file
  });

  it('the namespace replaced at the same path by another folder after the checks', () => {
    // The base never moved, so the clean releases its own guard there: that one call only.
    const { checkout, namespace, env } = setUp();
    const { targets, removeTree } = recordingRemove();
    const sentinel = join(namespace, 'sentinel');
    expectRefusedUntouched(
      () =>
        cleanNamespace({
          checkoutRoot: checkout,
          env,
          removeTree,
          onPhase: at('checked', () => {
            renameSync(namespace, `${namespace}.checked-one`);
            mkdirSync(namespace);
            writeFileSync(sentinel, SENTINEL);
          }),
        }),
      targets,
      () => sentinel,
      [`unlinkSync ${cleaningGuardPath(namespace)}`],
    );
    expect(existsSync(join(namespace, ASIDE_PROVENANCE_FILE))).toBe(false);
    expect(existsSync(cleaningGuardPath(namespace))).toBe(false);
  });

  it("a dead clean's aside replaced by a link to the checkout before removal: not removed", () => {
    const { checkout, base, id, env } = setUp();
    const old = join(base, `${id}.removing-${PROVENANCE_TOKEN}`);
    mkdirSync(old);
    writeFileSync(join(old, ASIDE_PROVENANCE_FILE), `${PROVENANCE_TOKEN}\n`);
    const decoy = join(checkout, 'decoy');
    mkdirSync(decoy);
    writeFileSync(join(decoy, ASIDE_PROVENANCE_FILE), `${PROVENANCE_TOKEN}\n`);
    writeFileSync(join(decoy, 'sentinel'), SENTINEL);
    const { targets, removeTree } = recordingRemove();
    expectRefusedUntouched(
      () =>
        cleanNamespace({
          checkoutRoot: checkout,
          env,
          removeTree,
          onPhase: at('moved', () => swap(old, `${old}.elsewhere`, decoy)),
        }),
      targets,
      () => join(decoy, 'sentinel'),
      [`unlinkSync ${cleaningGuardPath(join(base, id))}`],
    );
    // The clean's own aside was renamed before the refusal and is kept for a person.
    expect(readdirSync(base).some((name) => name.startsWith(`${id}.removing-`))).toBe(true);
  });

  it('the guard is not removed through a redirected base, even where a copy of it waits', () => {
    const { checkout, base, id, env } = setUp();
    const alternate = temp('clean-anchor-alternate-');
    const movedBase = `${base}.moved`;
    made.push(movedBase);
    const { removeTree } = recordingRemove();
    const sentinel = join(alternate, 'sentinel');
    writeFileSync(sentinel, SENTINEL);
    const error = attempt(() =>
      cleanNamespace({
        checkoutRoot: checkout,
        env,
        removeTree,
        onPhase: at('moved', () => {
          // A copy of the clean's own guard, so only the base check can tell the two apart.
          writeFileSync(join(alternate, `${id}.clean`), readFileSync(join(base, `${id}.clean`)));
          swap(base, movedBase, alternate);
        }),
      }),
    );
    expect(recorder.calls).toEqual([]);
    expect(existsSync(join(alternate, `${id}.clean`))).toBe(true);
    expect(existsSync(join(movedBase, `${id}.clean`))).toBe(true);
    expect(readFileSync(sentinel, 'utf8')).toBe(SENTINEL);
    expect(error).toContain('a person must recover');
    // The guard, reported by its last known path only, its location unverified (R1).
    expect(error).toContain('skipped releasing its guard');
    expect(error).toContain(`Last known path of the guard: ${join(base, `${id}.clean`)}`);
    expect(error).toContain('current location and ownership are unverified');
    expect(error).not.toContain('is left in place');
  });

  it('control: a new namespace made by a run after the rename is left alone', () => {
    const { checkout, namespace, env } = setUp();
    const result = cleanNamespace({
      checkoutRoot: checkout,
      env,
      onPhase: (phase) => {
        if (phase !== 'moved') return;
        mkdirSync(join(namespace, 'next-run'), { recursive: true });
        writeFileSync(join(namespace, 'next-run', 'sentinel'), SENTINEL);
      },
    });
    expect(result.removed).toBe(namespace);
    expect(readFileSync(join(namespace, 'next-run', 'sentinel'), 'utf8')).toBe(SENTINEL);
    expect(existsSync(cleaningGuardPath(namespace))).toBe(false);
  });
});

/** A dead clean's guard, as a clean that finds it must recover it. */
const DEAD_CLEAN = JSON.stringify({ pid: 2 ** 22 + 21, token: 'dead-clean' });
const DECOY_RECOVERY = 'an unrelated file that happens to have the recovery name';

/** Every entry under `dir`, by relative path, with the bytes of each file. */
function snapshot(dir: string, prefix = ''): Record<string, string> {
  const entries: Record<string, string> = {};
  for (const entry of readdirSync(join(dir, prefix), { withFileTypes: true })) {
    const relative = join(prefix, entry.name);
    if (entry.isDirectory()) {
      entries[`${relative}/`] = '';
      Object.assign(entries, snapshot(dir, relative));
    } else entries[relative] = readFileSync(join(dir, relative), 'utf8');
  }
  return entries;
}

/**
 * A base holding this checkout's namespace and a dead clean's guard, and an unrelated
 * folder in the checkout with a sentinel, which the base will be redirected to.
 */
function setUpStaleGuard() {
  const staged = setUp();
  const guard = cleaningGuardPath(staged.namespace);
  writeFileSync(guard, DEAD_CLEAN);
  const alternate = join(staged.checkout, 'alternate');
  mkdirSync(alternate);
  writeFileSync(join(alternate, 'sentinel'), SENTINEL);
  const movedBase = `${staged.base}.moved`;
  made.push(movedBase);
  // The dead holder is not running; this process is, so nothing else is taken for dead.
  const isAlive = (pid: number) => pid === process.pid;
  return { ...staged, guard, alternate, movedBase, isAlive };
}

describe('recovering a stale guard never creates through a redirected base (Codex CP1 corrective-7, finding 1)', () => {
  it.each([
    ['A: no recovery file waits in the redirect', false],
    ['B: an unrelated file with the recovery name waits in the redirect', true],
  ])('%s', (_name, decoy) => {
    const { checkout, base, id, env, alternate, movedBase, isAlive } = setUpStaleGuard();
    const decoyPath = join(alternate, `${id}.clean.recover`);
    if (decoy) writeFileSync(decoyPath, DECOY_RECOVERY);
    const before = snapshot(alternate);
    const { targets, removeTree } = recordingRemove();
    const error = attempt(() =>
      cleanNamespace({
        checkoutRoot: checkout,
        env,
        removeTree,
        isAlive,
        onPhase: at('stale-guard-observed', () => swap(base, movedBase, alternate)),
      }),
    );
    // Behaviour first: nothing changed through the redirect, not even for a moment. Soft,
    // so a failure shows everything the clean left behind, not only the first difference.
    expect.soft({ calls: recorder.calls, removed: targets }).toEqual({ calls: [], removed: [] });
    expect.soft(snapshot(alternate)).toEqual(before); // no recovery guard, no temporary file
    expect.soft(readFileSync(join(alternate, 'sentinel'), 'utf8')).toBe(SENTINEL);
    if (decoy) expect.soft(readFileSync(decoyPath, 'utf8')).toBe(DECOY_RECOVERY);
    // The dead clean's guard and the namespace stay where the move put them, for a person.
    expect.soft(readFileSync(join(movedBase, `${id}.clean`), 'utf8')).toBe(DEAD_CLEAN);
    expect.soft(existsSync(join(movedBase, `${id}.clean.recover`))).toBe(false);
    expect.soft(existsSync(join(movedBase, id, 'some-variant', 'BUILD-OK'))).toBe(true);
    // The diagnostic names the moved base, and advises removing no path it did not verify.
    expect.soft(error).toContain(`Refusing to clean: ${base}`);
    expect.soft(error).toContain('a person must recover');
    expect.soft(error).not.toContain(`remove ${decoyPath}`);
    expect.soft(error).not.toContain('.clean.recover');
  });

  it('control: a stale guard is recovered, and every change stays in the base', () => {
    const { checkout, base, namespace, env, guard, isAlive } = setUpStaleGuard();
    // A control: its removal is real, after recording, since a clean now confirms each
    // target is gone (C1). The shared recorder stays non-destructive for the refusals.
    const { targets, removeTree: record } = recordingRemove();
    const removeTree = (target: string) => {
      record(target);
      rmSync(target, { recursive: true, force: true });
    };
    const result = cleanNamespace({
      checkoutRoot: checkout,
      env,
      removeTree,
      isAlive,
      onPhase: at('stale-guard-observed', () => {}),
    });
    recorder.on = false;
    expect(result.removed).toBe(namespace);
    expect(
      recorder.calls.some((call) => call.startsWith(`linkSync `) && call.endsWith(guard)),
    ).toBe(true);
    const outside = recorder.calls.filter((call) =>
      call
        .split(' ')
        .slice(1)
        .some((word) => word.startsWith('/') && !word.startsWith(`${base}/`)),
    );
    expect(outside).toEqual([]);
    expect(targets).toHaveLength(1);
    expect(existsSync(guard)).toBe(false);
    expect(existsSync(`${guard}.recover`)).toBe(false);
  });
});

/** The single `<id>.removing-<token>` folder in `base`. */
function readdirAside(base: string, id: string): string {
  const names = readdirSync(base).filter((name) => name.startsWith(`${id}.removing-`));
  expect(names).toHaveLength(1);
  return join(base, names[0]);
}
