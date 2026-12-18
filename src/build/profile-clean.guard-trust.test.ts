/**
 * profile-clean.guard-trust.test.ts — once `profile:clean` can no longer verify its
 * staging folder, it skips releasing its guard and says so truthfully (Codex C1
 * corrective-1 review, R1).
 *
 * The guard is named only by its last known path: after the base was moved or redirected,
 * that path may hold nothing, or an unrelated file of the same name, while the real guard
 * moved with the base. So the message says its location and ownership are unverified and
 * that a person first makes sure no clean or run is still going, and never directs anyone
 * to act through that path. Nothing is looked up, released, retried or removed through it.
 *
 * Every case redirects the base to an unrelated folder of the test's own and then records
 * every changing fs call (`recorder`), which must stay empty; reads are not recorded.
 * Disposable folders only.
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runCleanCommand, type CleanOptions } from './profile-clean';
import { checkoutId } from './profile-stage-paths';

/** Every changing fs call made while `on` is set. */
const recorder = vi.hoisted(() => ({ on: false, calls: [] as string[] }));

vi.mock('node:fs', async (importOriginal) => {
  const fs = await importOriginal<typeof import('node:fs')>();
  const changing = [
    'appendFileSync',
    'chmodSync',
    'copyFileSync',
    'cpSync',
    'linkSync',
    'mkdirSync',
    'renameSync',
    'rmSync',
    'rmdirSync',
    'symlinkSync',
    'truncateSync',
    'unlinkSync',
    'writeFileSync',
  ];
  const wrapped: Record<string, unknown> = {};
  for (const name of changing) {
    const real = (fs as unknown as Record<string, (...args: unknown[]) => unknown>)[name];
    wrapped[name] = (...args: unknown[]) => {
      if (recorder.on) recorder.calls.push(`${name} ${String(args[0])}`);
      return real(...args);
    };
  }
  wrapped.openSync = (...args: unknown[]) => {
    if (recorder.on && args[1] !== undefined && args[1] !== 'r') {
      recorder.calls.push(`openSync ${String(args[0])}`);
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

const SENTINEL = 'an unrelated file that happens to have the guard’s name';

function setUp() {
  const checkout = temp('clean-trust-checkout-');
  const base = temp('clean-trust-base-');
  const id = checkoutId(checkout);
  const namespace = join(base, id);
  mkdirSync(join(namespace, 'some-variant', 'run-1'), { recursive: true });
  writeFileSync(join(namespace, 'some-variant', 'run-1', 'a.txt'), 'a');
  const guard = join(base, `${id}.clean`);
  const alternate = temp('clean-trust-alternate-');
  const moved = `${base}.moved`;
  made.push(moved);
  return {
    checkout,
    base,
    id,
    namespace,
    guard,
    alternate,
    moved,
    env: { PROFILE_BUILD_DIR: base },
  };
}

/** Moves the base aside, links its name to `alternate`, then records every change. */
function redirect(base: string, moved: string, alternate: string): void {
  renameSync(base, moved);
  symlinkSync(alternate, base);
  recorder.on = true;
}

function command(options: CleanOptions) {
  const out: string[] = [];
  const err: string[] = [];
  const exit = runCleanCommand(options, { out: (l) => out.push(l), err: (l) => err.push(l) });
  recorder.on = false;
  return { exit, out, text: err.join('\n') };
}

/** Everything R1 requires of the guard's part of the message. */
function expectTruthfulGuard(text: string, guard: string): void {
  expect(text).toContain('could no longer verify its staging folder');
  expect(text).toContain('skipped releasing its guard');
  expect(text).toContain(`Last known path of the guard: ${guard}`);
  expect(text).toContain('current location and ownership are unverified');
  expect(text).toContain('no profile:clean or profile:run of this checkout is still running');
  expect(text).toContain('do not delete or change anything through that path');
  expect(text).not.toContain('is left in place');
}

/** The real guard moved with the base and is still this process's. */
function expectRealGuardMoved(moved: string, id: string): void {
  const real = JSON.parse(readFileSync(join(moved, `${id}.clean`), 'utf8')) as { pid: number };
  expect(real.pid).toBe(process.pid);
}

describe('R1: after the staging folder changed, the guard is named only by its last known path', () => {
  it('redirected right after the rename, nothing at the old guard path: one pending folder', () => {
    const { checkout, base, id, guard, alternate, moved, env } = setUp();
    const calls: string[] = [];
    let own = '';
    const result = command({
      checkoutRoot: checkout,
      env,
      removeTree: (target) => void calls.push(target),
      onPhase: (phase) => {
        if (phase !== 'moved') return;
        own = readdirSync(base)
          .filter((name) => name.startsWith(`${id}.removing-`))
          .map((name) => join(base, name))[0];
        redirect(base, moved, alternate);
      },
    });
    expect(result.exit).toBe(1);
    expect(result.out).toEqual([]);
    expect(calls).toEqual([]);
    expect(recorder.calls).toEqual([]);
    expect(readdirSync(alternate)).toEqual([]);
    expect(existsSync(guard)).toBe(false);
    expectRealGuardMoved(moved, id);
    expectTruthfulGuard(result.text, guard);
    expect(result.text).toContain('Removed: nothing');
    expect(result.text).toContain(`Not attempted: ${own} (last known path`);
    expect(result.text).toContain('a person must recover');
  });

  it('redirected right after the rename, an unrelated same-name file at the old guard path: several pending folders', () => {
    const { checkout, base, id, namespace, guard, alternate, moved, env } = setUp();
    // A first clean leaves a proven aside (its removal deletes nothing); the namespace returns.
    expect(command({ checkoutRoot: checkout, env, removeTree: () => {} }).exit).toBe(1);
    const earlier = readdirSync(base).filter((name) => name.startsWith(`${id}.removing-`))[0];
    mkdirSync(join(namespace, 'some-variant'), { recursive: true });
    writeFileSync(join(alternate, `${id}.clean`), SENTINEL);
    const calls: string[] = [];
    let own = '';
    const result = command({
      checkoutRoot: checkout,
      env,
      removeTree: (target) => void calls.push(target),
      onPhase: (phase) => {
        if (phase !== 'moved') return;
        own = readdirSync(base)
          .filter((name) => name.startsWith(`${id}.removing-`) && name !== earlier)
          .map((name) => join(base, name))[0];
        redirect(base, moved, alternate);
      },
    });
    expect(result.exit).toBe(1);
    expect(calls).toEqual([]);
    expect(recorder.calls).toEqual([]);
    expect(readFileSync(guard, 'utf8')).toBe(SENTINEL); // through the link: the unrelated file
    expect(readdirSync(alternate)).toEqual([`${id}.clean`]);
    expectRealGuardMoved(moved, id);
    expectTruthfulGuard(result.text, guard);
    expect(result.text).toContain(`Not attempted: ${join(base, earlier)} (last known path`);
    expect(result.text).toContain(`${own} (last known path`);
  });

  it('redirected during a removal that throws: its error first, the target unknown, no second removal', () => {
    const { checkout, base, id, guard, alternate, moved, env } = setUp();
    writeFileSync(join(alternate, `${id}.clean`), SENTINEL);
    const calls: string[] = [];
    const result = command({
      checkoutRoot: checkout,
      env,
      removeTree: (target) => {
        calls.push(target);
        redirect(base, moved, alternate);
        throw new Error('injected removal error after the redirect');
      },
    });
    expect(result.exit).toBe(1);
    expect(calls).toHaveLength(1);
    expect(recorder.calls).toEqual([]);
    expect(readFileSync(join(alternate, `${id}.clean`), 'utf8')).toBe(SENTINEL);
    expectRealGuardMoved(moved, id);
    expectTruthfulGuard(result.text, guard);
    const primary = result.text.indexOf('injected removal error after the redirect');
    expect(primary).toBeGreaterThan(-1);
    expect(result.text.indexOf('skipped releasing its guard')).toBeGreaterThan(primary);
    expect(result.text).toContain(
      `State unknown: ${calls[0]} (the staging folder was moved or redirected`,
    );
  });

  it('noticed only when finishing: nothing to remove under the guard, then the base redirected', () => {
    const { checkout, base, id, namespace, guard, alternate, moved, env } = setUp();
    writeFileSync(join(alternate, `${id}.clean`), SENTINEL);
    const calls: string[] = [];
    const result = command({
      checkoutRoot: checkout,
      env,
      removeTree: (target) => void calls.push(target),
      onPhase: (phase) => {
        // Another clean removed the namespace meanwhile; then the base is redirected.
        if (phase === 'guarded') rmSync(namespace, { recursive: true, force: true });
        if (phase === 'checked') redirect(base, moved, alternate);
      },
    });
    expect(result.exit).toBe(1);
    expect(calls).toEqual([]);
    expect(recorder.calls).toEqual([]);
    expect(readFileSync(join(alternate, `${id}.clean`), 'utf8')).toBe(SENTINEL);
    expectRealGuardMoved(moved, id);
    expectTruthfulGuard(result.text, guard);
    expect(result.text).toContain('Refusing to clean:');
    expect(result.text).toContain('Removed: nothing');
  });
});
