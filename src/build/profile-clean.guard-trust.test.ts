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
 * Nor is anything looked up there (Codex C1 corrective-2 review, N1): once the base has
 * changed, the clean checks only the base itself, by `lstat` and `realpath`, and lists,
 * inspects or reads nothing through it, whether a link or another real folder now has its
 * name, empty or holding entries with the clean's own names.
 *
 * Every case redirects the base to an unrelated folder of the test's own and then records
 * every changing fs call (`recorder.calls`), which must stay empty, and, separately, every
 * read (`recorder.reads`), of which only the two checks of the base itself may reach the
 * base. Disposable folders only.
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

/**
 * Every changing fs call (`calls`) and every read (`reads`) made while `on` is set; and a
 * hook run after every read, recorded or not, to change the tree at an exact point.
 */
const recorder = vi.hoisted(() => ({
  on: false,
  calls: [] as string[],
  reads: [] as { name: string; path: string }[],
  afterRead: undefined as ((name: string, path: string) => void) | undefined,
}));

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
  const reading = [
    'accessSync',
    'existsSync',
    'lstatSync',
    'opendirSync',
    'readdirSync',
    'readFileSync',
    'readlinkSync',
    'realpathSync',
    'statSync',
  ];
  for (const name of reading) {
    const real = (fs as unknown as Record<string, (...args: unknown[]) => unknown>)[name];
    const read = (...args: unknown[]) => {
      if (recorder.on) recorder.reads.push({ name, path: String(args[0]) });
      try {
        return real(...args);
      } finally {
        recorder.afterRead?.(name, String(args[0]));
      }
    };
    wrapped[name] = name === 'realpathSync' ? Object.assign(read, { native: real }) : read;
  }
  wrapped.openSync = (...args: unknown[]) => {
    if (recorder.on && args[1] !== undefined && args[1] !== 'r') {
      recorder.calls.push(`openSync ${String(args[0])}`);
    } else if (recorder.on) recorder.reads.push({ name: 'openSync', path: String(args[0]) });
    return (fs.openSync as (...a: unknown[]) => number)(...args);
  };
  return { ...fs, ...wrapped, default: { ...fs, ...wrapped } };
});

const made: string[] = [];
afterEach(() => {
  recorder.on = false;
  recorder.calls.length = 0;
  recorder.reads.length = 0;
  recorder.afterRead = undefined;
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

/**
 * Moves the base aside and puts `alternate` at its name, as a link to it or (`folder`) by
 * moving that real folder there, then records every change and every read.
 */
function redirect(
  base: string,
  moved: string,
  alternate: string,
  kind: 'link' | 'folder' = 'link',
): void {
  renameSync(base, moved);
  if (kind === 'link') symlinkSync(alternate, base);
  else renameSync(alternate, base);
  recorder.on = true;
}

/**
 * The reads, after the redirect, that reached the base or anything through it, except the
 * two checks of the base itself (`lstat` and `realpath`) that tell the clean it changed.
 */
function readsThroughBase(base: string): string[] {
  return recorder.reads
    .filter(({ path }) => path === base || path.startsWith(`${base}/`))
    .filter(({ name, path }) => !(path === base && ['lstatSync', 'realpathSync'].includes(name)))
    .map(({ name, path }) => `${name} ${path}`);
}

/** Every file below `dir` with its text, to show it unchanged. */
function snapshot(dir: string): Record<string, string> {
  const files: Record<string, string> = {};
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) {
      const at = join(entry.parentPath, entry.name);
      files[at.slice(dir.length)] = readFileSync(at, 'utf8');
    }
  }
  return files;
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
    expect(readsThroughBase(base)).toEqual([]);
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
    expect(readsThroughBase(base)).toEqual([]);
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
    expect(readsThroughBase(base)).toEqual([]);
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
    let checked = false;
    // Redirected right after the last listing the clean could still trust, the base's own
    // once checked: nothing inside it is looked at again, so only finishing notices (N1).
    recorder.afterRead = (name, at) => {
      if (!checked || name !== 'readdirSync' || at !== base) return;
      recorder.afterRead = undefined;
      redirect(base, moved, alternate);
    };
    const result = command({
      checkoutRoot: checkout,
      env,
      removeTree: (target) => void calls.push(target),
      onPhase: (phase) => {
        // Another clean removed the namespace meanwhile.
        if (phase === 'guarded') rmSync(namespace, { recursive: true, force: true });
        if (phase === 'checked') checked = true;
      },
    });
    expect(checked).toBe(true);
    expect(recorder.afterRead).toBeUndefined(); // the redirect happened
    expect(result.exit).toBe(1);
    expect(calls).toEqual([]);
    expect(recorder.calls).toEqual([]);
    expect(readsThroughBase(base)).toEqual([]);
    expect(readFileSync(join(alternate, `${id}.clean`), 'utf8')).toBe(SENTINEL);
    expectRealGuardMoved(moved, id);
    expectTruthfulGuard(result.text, guard);
    expect(result.text).toContain('Refusing to clean:');
    expect(result.text).toContain('Removed: nothing');
  });
});

/** An aside name of this checkout's, as a clean would give it, with a fixed token. */
const TOKEN = '0123456789abcdef';

/**
 * Fills `place`, the folder that will stand at the base's name, with a same-name guard
 * file and, for `with`/`without` provenance, an aside copy carrying this checkout's exact
 * aside name: the entries a clean would act on, were it to look through the base.
 */
function populate(place: string, id: string, contents: 'empty' | 'with' | 'without'): void {
  writeFileSync(join(place, `${id}.clean`), SENTINEL);
  if (contents === 'empty') return;
  const aside = join(place, `${id}.removing-${TOKEN}`);
  mkdirSync(join(aside, 'some-variant'), { recursive: true });
  writeFileSync(join(aside, 'some-variant', 'payload.txt'), 'not the clean’s to touch');
  if (contents === 'with') writeFileSync(join(aside, '.profile-clean-aside'), `${TOKEN}\n`);
}

/** Everything N1 requires once the base changed, whatever stood at its name. */
function expectNothingThrough(
  result: { exit: number; out: string[]; text: string },
  calls: string[],
  { base, guard, moved, id }: { base: string; guard: string; moved: string; id: string },
): void {
  expect(result.exit).toBe(1);
  expect(result.out).toEqual([]);
  expect(calls).toEqual([]);
  expect(recorder.calls).toEqual([]);
  expect(readsThroughBase(base)).toEqual([]);
  expectRealGuardMoved(moved, id);
  expectTruthfulGuard(result.text, guard);
  expect(result.text).toContain('Refusing to clean:');
  expect(result.text).toContain('a person must recover');
  // Nothing found through the base is named: not kept, not pending, not removed.
  expect(result.text).not.toContain(`${id}.removing-${TOKEN}`);
  expect(result.text).not.toContain('Kept:');
}

const KINDS = ['link', 'folder'] as const;
const CONTENTS = ['empty', 'with', 'without'] as const;

describe('N1: once the staging folder changed, nothing is looked up through it', () => {
  for (const kind of KINDS) {
    for (const contents of CONTENTS) {
      it(`redirected once checked (${kind}, ${contents}${contents === 'empty' ? '' : ' provenance'}): the base is checked before anything in it is listed`, () => {
        const { checkout, base, id, namespace, guard, alternate, moved, env } = setUp();
        populate(alternate, id, contents);
        const before = snapshot(alternate);
        const calls: string[] = [];
        const result = command({
          checkoutRoot: checkout,
          env,
          removeTree: (target) => void calls.push(target),
          onPhase: (phase) => {
            // Another clean removed the namespace meanwhile; then the base is redirected.
            if (phase === 'guarded') rmSync(namespace, { recursive: true, force: true });
            if (phase === 'checked') redirect(base, moved, alternate, kind);
          },
        });
        expectNothingThrough(result, calls, { base, guard, moved, id });
        expect(snapshot(kind === 'link' ? alternate : base)).toEqual(before);
      });
    }

    it(`redirected once checked, the namespace still there (${kind}): the base is checked before the namespace it recorded`, () => {
      const { checkout, base, id, guard, alternate, moved, env } = setUp();
      populate(alternate, id, 'with');
      mkdirSync(join(alternate, id, 'some-variant'), { recursive: true });
      const before = snapshot(alternate);
      const calls: string[] = [];
      const result = command({
        checkoutRoot: checkout,
        env,
        removeTree: (target) => void calls.push(target),
        onPhase: (phase) => {
          if (phase === 'checked') redirect(base, moved, alternate, kind);
        },
      });
      expectNothingThrough(result, calls, { base, guard, moved, id });
      expect(snapshot(kind === 'link' ? alternate : base)).toEqual(before);
    });

    it(`redirected once guarded (${kind}): nothing of the namespace's name is inspected through it`, () => {
      const { checkout, base, id, guard, alternate, moved, env } = setUp();
      populate(alternate, id, 'with');
      mkdirSync(join(alternate, id, 'some-variant'), { recursive: true });
      writeFileSync(join(alternate, id, 'some-variant', 'b.txt'), 'b');
      const before = snapshot(alternate);
      const calls: string[] = [];
      const result = command({
        checkoutRoot: checkout,
        env,
        removeTree: (target) => void calls.push(target),
        onPhase: (phase) => {
          if (phase === 'guarded') redirect(base, moved, alternate, kind);
        },
      });
      expectNothingThrough(result, calls, { base, guard, moved, id });
      expect(snapshot(kind === 'link' ? alternate : base)).toEqual(before);
    });

    it(`redirected between removals (${kind}): the next target is not looked at once the base fails`, () => {
      const { checkout, base, id, namespace, guard, alternate, moved, env } = setUp();
      // A first clean leaves a proven aside (its removal deletes nothing); the namespace returns.
      expect(command({ checkoutRoot: checkout, env, removeTree: () => {} }).exit).toBe(1);
      const earlier = join(
        base,
        readdirSync(base).filter((name) => name.startsWith(`${id}.removing-`))[0],
      );
      mkdirSync(join(namespace, 'some-variant'), { recursive: true });
      writeFileSync(join(alternate, `${id}.clean`), SENTINEL);
      let own = '';
      let before: Record<string, string> = {};
      // Redirected right after the earlier aside is confirmed gone, before the next target,
      // the clean's own aside, is checked; a same-name folder stands in for it.
      recorder.afterRead = (name, at) => {
        if (name !== 'lstatSync' || at !== earlier || existsSync(earlier)) return;
        recorder.afterRead = undefined;
        own = readdirSync(base)
          .filter((entry) => entry.startsWith(`${id}.removing-`))
          .map((entry) => join(base, entry))[0];
        const stand = join(alternate, own.slice(base.length + 1));
        mkdirSync(stand);
        writeFileSync(join(stand, '.profile-clean-aside'), `${own.slice(-16)}\n`);
        before = snapshot(alternate);
        redirect(base, moved, alternate, kind);
      };
      const calls: string[] = [];
      const result = command({
        checkoutRoot: checkout,
        env,
        removeTree: (target) => {
          calls.push(target);
          rmSync(target, { recursive: true, force: true });
        },
      });
      expect(own).not.toBe('');
      expect(result.exit).toBe(1);
      expect(result.out).toEqual([]);
      expect(calls).toEqual([earlier]);
      expect(recorder.calls).toEqual([]);
      expect(readsThroughBase(base)).toEqual([]);
      expectRealGuardMoved(moved, id);
      expectTruthfulGuard(result.text, guard);
      expect(result.text).toContain('Refusing to clean:');
      expect(result.text).toContain('a person must recover');
      expect(result.text).toContain(`Removed: ${earlier}`);
      expect(result.text).toContain(`Not attempted: ${own} (last known path`);
      expect(result.text).not.toContain('Kept:');
      expect(snapshot(kind === 'link' ? alternate : base)).toEqual(before);
    });
  }
});
