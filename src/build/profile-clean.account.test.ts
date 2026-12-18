/**
 * profile-clean.account.test.ts — every way a clean can fail says what became of every
 * folder it meant to remove, and keeps every error it saw (Codex C1 review, B1 and B2).
 *
 * B1: a folder is in the clean's account from the moment it is validated, or renamed, until
 * it is classified, so an error at any point names it: removed, still there, unknown, kept,
 * or not attempted. After the staging folder changed, a folder never attempted is named by
 * its last known path, and nothing is inspected through the changed folder.
 *
 * B2: a removal that throws while its target is confirmed gone still counts as removed, but
 * its error is kept: first in the message when anything else fails, and as a note when
 * nothing does. A failed release of the guard never replaces it, and the advice promises no
 * recovery the clean cannot know about.
 *
 * Disposable folders only. Faults are the test's own: a removal that does less or throws,
 * and `lstatSync`, `readdirSync` or `realpathSync` failing for one exact path (`faults`).
 */
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ASIDE_PROVENANCE_FILE,
  cleanNamespace,
  cleaningGuardPath,
  runCleanCommand,
  type CleanOptions,
} from './profile-clean';
import { checkoutId } from './profile-stage-paths';

/** Per exact path: which call fails, with which code. */
const faults = vi.hoisted(() => ({
  lstat: new Map<string, string>(),
  readdir: new Map<string, string>(),
  realpath: new Map<string, string>(),
}));

vi.mock('node:fs', async (importOriginal) => {
  const fs = await importOriginal<typeof import('node:fs')>();
  const fail = (call: string, target: unknown, code: string) => {
    throw Object.assign(new Error(`${code}: injected, ${call} '${String(target)}'`), { code });
  };
  const wrap = <F extends (...args: never[]) => unknown>(
    name: string,
    map: Map<string, string>,
    real: F,
  ) =>
    ((target: unknown, ...rest: unknown[]) => {
      const code = map.get(String(target));
      if (code) fail(name, target, code);
      return (real as unknown as (...args: unknown[]) => unknown)(target, ...rest);
    }) as unknown as F;
  const wrapped = {
    lstatSync: wrap('lstat', faults.lstat, fs.lstatSync),
    readdirSync: wrap('scandir', faults.readdir, fs.readdirSync),
    realpathSync: Object.assign(wrap('realpath', faults.realpath, fs.realpathSync), {
      native: fs.realpathSync.native,
    }),
  };
  return { ...fs, ...wrapped, default: { ...fs, ...wrapped } };
});

const made: string[] = [];
afterEach(() => {
  for (const map of Object.values(faults)) map.clear();
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function temp(prefix: string): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
  made.push(dir);
  return dir;
}

const SENTINEL = 'not the clean’s: must never be touched';

function setUp() {
  const checkout = temp('clean-account-checkout-');
  const base = temp('clean-account-base-');
  const id = checkoutId(checkout);
  const namespace = join(base, id);
  makeNamespace(namespace);
  return { checkout, base, id, namespace, env: { PROFILE_BUILD_DIR: base } };
}

function makeNamespace(namespace: string): void {
  mkdirSync(join(namespace, 'some-variant', 'run-1'), { recursive: true });
  writeFileSync(join(namespace, 'some-variant', 'run-1', 'a.txt'), 'a');
}

/** A dead clean's aside copy; with its provenance unless `proven` is false. */
function deadAside(base: string, id: string, token: string, proven = true): string {
  const dir = join(base, `${id}.removing-${token}`);
  mkdirSync(join(dir, 'left'), { recursive: true });
  writeFileSync(join(dir, 'left', 'file.txt'), 'a dead clean left this');
  if (proven) writeFileSync(join(dir, ASIDE_PROVENANCE_FILE), `${token}\n`);
  return dir;
}

/** The aside folders in `folder` other than `except`. */
function asidesIn(folder: string, id: string, except: readonly string[] = []): string[] {
  return readdirSync(folder)
    .filter((name) => name.startsWith(`${id}.removing-`))
    .map((name) => join(folder, name))
    .filter((dir) => !except.includes(dir))
    .sort();
}

function attempt(options: CleanOptions): Error | undefined {
  try {
    cleanNamespace(options);
    return undefined;
  } catch (error) {
    return error as Error;
  }
}

/** A removal that records every target and deletes nothing. */
function recording() {
  const calls: string[] = [];
  return { calls, removeTree: (target: string) => void calls.push(target) };
}

/** Moves the base aside and puts a link to an unrelated folder at its name. */
function redirectBase(base: string, alternate: string): string {
  const moved = `${base}.moved`;
  made.push(moved);
  renameSync(base, moved);
  symlinkSync(alternate, base);
  return moved;
}

describe('B1: a failure after the rename names every folder the clean meant to remove', () => {
  it('base redirected right after the rename: its own copy named by its last known path, nothing removed', () => {
    const { checkout, base, id, env } = setUp();
    const alternate = temp('clean-account-alternate-');
    writeFileSync(join(alternate, 'sentinel'), SENTINEL);
    const { calls, removeTree } = recording();
    let own = '';
    let moved = '';
    const error = attempt({
      checkoutRoot: checkout,
      env,
      removeTree,
      onPhase: (phase) => {
        if (phase !== 'moved') return;
        [own] = asidesIn(base, id);
        moved = redirectBase(base, alternate);
      },
    });
    expect(calls).toEqual([]);
    expect(readdirSync(alternate)).toEqual(['sentinel']);
    expect(readFileSync(join(alternate, 'sentinel'), 'utf8')).toBe(SENTINEL);
    expect(asidesIn(moved, id)).toHaveLength(1);
    expect(error?.message).toContain('Removed: nothing');
    expect(error?.message).toContain(`Not attempted: ${own} (last known path`);
    expect(error?.message).toContain('a person must recover');
    // The guard, by its last known path only, its location unverified (R1).
    expect(error?.message).toContain('skipped releasing its guard');
    expect(error?.message).toContain(`Last known path of the guard: ${join(base, `${id}.clean`)}`);
    expect(error?.message).toContain('current location and ownership are unverified');
    expect(error?.message).not.toContain('is left in place');
  });

  it('Codex’s reproduction: an earlier proven aside and the new copy, both named, neither removed', () => {
    const { checkout, base, id, namespace, env } = setUp();
    // A first clean leaves a proven aside behind (its removal deletes nothing).
    expect(attempt({ checkoutRoot: checkout, env, removeTree: () => {} })?.message).toContain(
      'Still there',
    );
    const [earlier] = asidesIn(base, id);
    makeNamespace(namespace);
    const alternate = temp('clean-account-alternate-');
    writeFileSync(join(alternate, 'sentinel'), SENTINEL);
    const { calls, removeTree } = recording();
    let own = '';
    const error = attempt({
      checkoutRoot: checkout,
      env,
      removeTree,
      onPhase: (phase) => {
        if (phase !== 'moved') return;
        [own] = asidesIn(base, id, [earlier]);
        redirectBase(base, alternate);
      },
    });
    expect(calls).toEqual([]);
    expect(readdirSync(alternate)).toEqual(['sentinel']);
    expect(error?.message).toContain(`Not attempted: ${earlier} (last known path`);
    expect(error?.message).toContain(`${own} (last known path`);
  });

  it('a failure after the rename and before its copy is queued: the copy is named, untouched', () => {
    const { checkout, base, id, env } = setUp();
    const { calls, removeTree } = recording();
    let own = '';
    const error = attempt({
      checkoutRoot: checkout,
      env,
      removeTree,
      onPhase: (phase) => {
        if (phase !== 'moved') return;
        [own] = asidesIn(base, id);
        // Looking for a repository in the copy fails: its provenance cannot be judged.
        faults.readdir.set(own, 'EACCES');
      },
    });
    faults.readdir.clear();
    expect(calls).toEqual([]);
    expect(existsSync(join(own, 'some-variant', 'run-1', 'a.txt'))).toBe(true);
    expect(error?.message).toContain('EACCES: injected');
    expect(error?.message).toContain(`Not attempted: ${own}`);
    expect(error?.message).not.toContain('last known path');
  });

  it('an inspection failure before a later removal: the earlier one removed, the rest not attempted', () => {
    const { checkout, base, id, env } = setUp();
    const first = deadAside(base, id, 'aaaaaaaaaaaaaaaa');
    const second = deadAside(base, id, 'bbbbbbbbbbbbbbbb');
    const calls: string[] = [];
    const error = attempt({
      checkoutRoot: checkout,
      env,
      removeTree: (target) => {
        calls.push(target);
        rmSync(target, { recursive: true, force: true });
        // Before the next removal, its target can no longer be resolved.
        if (target === first) faults.realpath.set(second, 'EIO');
      },
    });
    const [own] = asidesIn(base, id, [first, second]);
    expect(calls).toEqual([first]);
    expect(existsSync(second)).toBe(true);
    expect(existsSync(own)).toBe(true);
    expect(error?.message).toContain('EIO: injected');
    expect(error?.message).toContain(`Removed: ${first}`);
    expect(error?.message).toContain(`Not attempted: ${second}, ${own}`);
  });

  it('a folder kept earlier and a later failure: both reported', () => {
    const { checkout, base, id, env } = setUp();
    const unproven = deadAside(base, id, 'cccccccccccccccc', false);
    const { removeTree } = recording();
    const error = attempt({ checkoutRoot: checkout, env, removeTree });
    const [own] = asidesIn(base, id, [unproven]);
    expect(existsSync(join(unproven, 'left', 'file.txt'))).toBe(true);
    expect(error?.message).toContain(`Kept: ${unproven}`);
    expect(error?.message).toContain(`Still there: ${own}`);
  });

  it('a residue whose entries cannot be listed is still reported as still there', () => {
    const { checkout, base, id, env } = setUp();
    let own = '';
    const error = attempt({
      checkoutRoot: checkout,
      env,
      removeTree: (target) => {
        own = target;
        faults.readdir.set(target, 'EACCES');
      },
    });
    faults.readdir.clear();
    expect(asidesIn(base, id)).toEqual([own]);
    expect(error?.message).toContain(`Still there: ${own} (its entries cannot be listed`);
  });
});

describe('B2: a removal error is kept, and a failed guard release never replaces it', () => {
  /** Replaces the clean's guard with a folder, which cannot be read as a guard. */
  const spoilGuard = (namespace: string) => {
    const guard = cleaningGuardPath(namespace);
    unlinkSync(guard);
    mkdirSync(guard);
    return guard;
  };

  function command(options: CleanOptions) {
    const out: string[] = [];
    const err: string[] = [];
    const exit = runCleanCommand(options, { out: (l) => out.push(l), err: (l) => err.push(l) });
    return { exit, out, err, text: err.join('\n') };
  }

  it('throws with its target confirmed gone, and nothing else fails: removed, exit 0, the error noted', () => {
    const { checkout, namespace, env } = setUp();
    let target = '';
    const result = command({
      checkoutRoot: checkout,
      env,
      removeTree: (path) => {
        target = path;
        rmSync(path, { recursive: true, force: true });
        throw new Error('injected removal error after deleting');
      },
    });
    expect(result.exit).toBe(0);
    expect(result.out).toEqual([`profile:clean — removed ${namespace}`]);
    expect(result.err).toEqual([
      `profile:clean — note: removing ${target} raised an error, but it is confirmed gone: injected removal error after deleting`,
    ]);
  });

  it('throws with its target confirmed gone, then the release fails: both errors, the removal first', () => {
    const { checkout, namespace, env } = setUp();
    let guard = '';
    const result = command({
      checkoutRoot: checkout,
      env,
      removeTree: (path) => {
        rmSync(path, { recursive: true, force: true });
        guard = spoilGuard(namespace);
        throw new Error('injected removal error after deleting');
      },
    });
    expect(result.exit).toBe(1);
    expect(result.out).toEqual([]);
    const removal = result.text.indexOf('injected removal error after deleting');
    const release = result.text.indexOf(`${guard} cannot be read`);
    expect(removal).toBeGreaterThan(-1);
    expect(release).toBeGreaterThan(removal);
    expect(result.text).toContain(`Removed: ${namespace}`);
    expect(result.text).not.toContain('recovers it');
    expect(result.text).not.toContain('is left in place');
    expect(lstatSync(guard).isDirectory()).toBe(true);
  });

  it('throws leaving residue, then the release fails: both errors, the removal first', () => {
    const { checkout, base, id, namespace, env } = setUp();
    let guard = '';
    const result = command({
      checkoutRoot: checkout,
      env,
      removeTree: () => {
        guard = spoilGuard(namespace);
        throw new Error('injected removal error, nothing deleted');
      },
    });
    const removal = result.text.indexOf('injected removal error, nothing deleted');
    const release = result.text.indexOf(`${guard} cannot be read`);
    expect(result.exit).toBe(1);
    expect(removal).toBeGreaterThan(-1);
    expect(release).toBeGreaterThan(removal);
    expect(result.text).toContain(`Still there: ${asidesIn(base, id)[0]}`);
    expect(result.text).not.toContain('recovers it');
  });

  it('removes everything, then the release fails: the release error, no promise of recovery', () => {
    const { checkout, namespace, env } = setUp();
    let guard = '';
    const result = command({
      checkoutRoot: checkout,
      env,
      removeTree: (path) => {
        rmSync(path, { recursive: true, force: true });
        guard = spoilGuard(namespace);
      },
    });
    expect(result.exit).toBe(1);
    expect(result.text).toContain(`${guard} cannot be read`);
    expect(result.text).toContain(`Removed: ${namespace}`);
    expect(result.text).not.toContain('recovers it');
    expect(result.text).not.toContain('is left in place');
    expect(lstatSync(guard).isDirectory()).toBe(true);
  });

  it('a guard already gone at release: nothing claimed about it, the clean succeeds', () => {
    const { checkout, namespace, env } = setUp();
    const result = command({
      checkoutRoot: checkout,
      env,
      removeTree: (path) => {
        rmSync(path, { recursive: true, force: true });
        unlinkSync(cleaningGuardPath(namespace));
      },
    });
    expect(result).toMatchObject({ exit: 0, err: [] });
    expect(existsSync(cleaningGuardPath(namespace))).toBe(false);
  });

  it('a guard replaced by another clean’s at release: left exactly as it is', () => {
    const { checkout, namespace, env } = setUp();
    const theirs = JSON.stringify({ pid: process.pid, token: 'another clean' });
    const result = command({
      checkoutRoot: checkout,
      env,
      removeTree: (path) => {
        rmSync(path, { recursive: true, force: true });
        writeFileSync(cleaningGuardPath(namespace), theirs);
      },
    });
    expect(result.exit).toBe(0);
    expect(readFileSync(cleaningGuardPath(namespace), 'utf8')).toBe(theirs);
  });
});
