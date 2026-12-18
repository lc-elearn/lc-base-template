/**
 * profile-clean.confirm.test.ts — `profile:clean` reports a removal only once it has
 * confirmed the folder is gone (Codex CP2 corrective-1 review, C1).
 *
 * A recursive removal that returns normally is not proof: Bun's `rmSync` has returned
 * with no error and part of the tree left. So after each removal the clean checks its
 * trusted staging base again and then looks at the exact path, without following a link:
 * only "no such file" (ENOENT) there counts as removed. The same folder still there is
 * residue; anything else in its place, a moved base or an inspection error is an unknown
 * state. None of these is retried, and nothing found in the folder's place is touched.
 *
 * Every case uses disposable folders. The faults are made by the test itself: a
 * `removeTree` that does less than asked, or an `lstatSync` failure injected for one
 * exact path (`faults`), so that nothing outside the fixtures can be harmed.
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
  cleanSummary,
  runCleanCommand,
  type CleanOptions,
  type CleanResult,
} from './profile-clean';
import { checkoutId } from './profile-stage-paths';

/** Paths whose `lstatSync` fails with the given code, as an unreadable entry would. */
const faults = vi.hoisted(() => ({ lstat: new Map<string, string>() }));

vi.mock('node:fs', async (importOriginal) => {
  const fs = await importOriginal<typeof import('node:fs')>();
  const lstatSync = ((target: string, ...rest: unknown[]) => {
    const code = faults.lstat.get(String(target));
    if (code) {
      throw Object.assign(new Error(`${code}: injected, lstat '${String(target)}'`), { code });
    }
    return (fs.lstatSync as (...args: unknown[]) => unknown)(target, ...rest);
  }) as typeof fs.lstatSync;
  return { ...fs, lstatSync, default: { ...fs, lstatSync } };
});

const made: string[] = [];
afterEach(() => {
  faults.lstat.clear();
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function temp(prefix: string): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
  made.push(dir);
  return dir;
}

const SENTINEL = 'not the clean’s: must never be removed';

/** A checkout and a base holding its namespace with a few files in a variant. */
function setUp() {
  const checkout = temp('clean-confirm-checkout-');
  const base = temp('clean-confirm-base-');
  const id = checkoutId(checkout);
  const namespace = join(base, id);
  mkdirSync(join(namespace, 'some-variant', 'run-1'), { recursive: true });
  for (const name of ['a.txt', 'b.txt', 'c.txt']) {
    writeFileSync(join(namespace, 'some-variant', 'run-1', name), name);
  }
  return { checkout, base, id, namespace, env: { PROFILE_BUILD_DIR: base } };
}

/** A dead clean's aside copy that carries its provenance, so a clean may remove it. */
function deadAside(base: string, id: string, token: string): string {
  const dir = join(base, `${id}.removing-${token}`);
  mkdirSync(join(dir, 'left'), { recursive: true });
  writeFileSync(join(dir, 'left', 'file.txt'), 'a dead clean left this');
  writeFileSync(join(dir, ASIDE_PROVENANCE_FILE), `${token}\n`);
  return dir;
}

/** The single `<id>.removing-<token>` folder of this clean's own, or undefined. */
function ownAside(base: string, id: string, except: readonly string[] = []): string | undefined {
  const names = readdirSync(base).filter(
    (name) => name.startsWith(`${id}.removing-`) && !except.includes(join(base, name)),
  );
  return names.length === 1 ? join(base, names[0]) : undefined;
}

/** Runs the clean; returns its result or its error, never both. */
function attempt(options: CleanOptions): { result?: CleanResult; error?: Error } {
  try {
    return { result: cleanNamespace(options) };
  } catch (error) {
    return { error: error as Error };
  }
}

const removeAll = (target: string) => rmSync(target, { recursive: true, force: true });

describe('profile:clean confirms each removal (C1)', () => {
  it('a removal that deletes nothing is residue, not success', () => {
    const { checkout, base, id, namespace, env } = setUp();
    const calls: string[] = [];
    const { result, error } = attempt({
      checkoutRoot: checkout,
      env,
      removeTree: (target) => void calls.push(target),
    });
    const aside = ownAside(base, id);
    expect(result).toBeUndefined();
    expect(aside).toBeDefined();
    expect(existsSync(join(aside!, 'some-variant', 'run-1', 'a.txt'))).toBe(true);
    expect(error?.message).toContain(`Still there: ${aside}`);
    expect(error?.message).toContain('Removed: nothing');
    expect(error?.message).not.toContain(`removed ${namespace}`);
    // Never retried: one call for the one target.
    expect(calls).toEqual([aside]);
    // The guard is its own and the base unchanged, so it is released.
    expect(existsSync(cleaningGuardPath(namespace))).toBe(false);
  });

  it('a removal that deletes part of the tree and returns is residue', () => {
    const { checkout, base, id, env } = setUp();
    const { error } = attempt({
      checkoutRoot: checkout,
      env,
      removeTree: (target) => rmSync(join(target, 'some-variant', 'run-1', 'a.txt')),
    });
    const aside = ownAside(base, id);
    expect(existsSync(join(aside!, 'some-variant', 'run-1', 'b.txt'))).toBe(true);
    expect(error?.message).toContain(`Still there: ${aside}`);
  });

  it('a removal that throws midway names its own error and what is left', () => {
    const { checkout, base, id, env } = setUp();
    const { error } = attempt({
      checkoutRoot: checkout,
      env,
      removeTree: (target) => {
        rmSync(join(target, 'some-variant', 'run-1', 'a.txt'));
        throw new Error('EACCES: permission denied, rmdir (simulated)');
      },
    });
    const aside = ownAside(base, id);
    expect(error?.message).toContain('EACCES: permission denied, rmdir (simulated)');
    expect(error?.message).toContain(`Still there: ${aside}`);
  });

  it('only ENOENT at the exact target counts: an inspection error afterwards is an unknown state', () => {
    const { checkout, env } = setUp();
    let removedPath = '';
    const { result, error } = attempt({
      checkoutRoot: checkout,
      env,
      removeTree: (target) => {
        removeAll(target);
        removedPath = target;
        faults.lstat.set(target, 'EACCES');
      },
    });
    expect(result).toBeUndefined();
    expect(error?.message).toContain(`State unknown: ${removedPath}`);
    expect(error?.message).toContain('EACCES');
    expect(error?.message).toContain('Removed: nothing');
  });

  it('a dangling symbolic link left at the target is not absence, and is not touched', () => {
    const { checkout, env } = setUp();
    let link = '';
    const { error } = attempt({
      checkoutRoot: checkout,
      env,
      removeTree: (target) => {
        removeAll(target);
        symlinkSync(join(tmpdir(), 'clean-confirm-no-such-target'), target);
        link = target;
      },
    });
    expect(lstatSync(link).isSymbolicLink()).toBe(true);
    expect(error?.message).toContain(`State unknown: ${link}`);
    expect(error?.message).toContain('replaced');
  });

  it('a folder put in the target’s place is not the target: unknown, and never removed', () => {
    const { checkout, env } = setUp();
    let replacement = '';
    let calls = 0;
    const { error } = attempt({
      checkoutRoot: checkout,
      env,
      removeTree: (target) => {
        calls += 1;
        removeAll(target);
        mkdirSync(target);
        writeFileSync(join(target, 'sentinel'), SENTINEL);
        replacement = target;
      },
    });
    expect(calls).toBe(1);
    expect(readFileSync(join(replacement, 'sentinel'), 'utf8')).toBe(SENTINEL);
    expect(error?.message).toContain(`State unknown: ${replacement}`);
    expect(error?.message).toContain('replaced');
  });

  it('a base redirected during the removal: absence there proves nothing, and nothing is touched through it', () => {
    const { checkout, base, id, env } = setUp();
    const alternate = temp('clean-confirm-alternate-');
    writeFileSync(join(alternate, 'sentinel'), SENTINEL);
    const movedBase = `${base}.moved`;
    made.push(movedBase);
    let target = '';
    const { error } = attempt({
      checkoutRoot: checkout,
      env,
      removeTree: (path) => {
        target = path;
        removeAll(path);
        renameSync(base, movedBase);
        symlinkSync(alternate, base);
      },
    });
    expect(readdirSync(alternate)).toEqual(['sentinel']);
    expect(error?.message).toContain(`State unknown: ${target}`);
    expect(error?.message).toContain('redirected');
    // The guard, by its last known path only, its location unverified (R1).
    expect(error?.message).toContain('skipped releasing its guard');
    expect(error?.message).toContain(`Last known path of the guard: ${join(base, `${id}.clean`)}`);
    expect(error?.message).toContain('current location and ownership are unverified');
    expect(error?.message).not.toContain('is left in place');
    // The guard is left where the move put it, for a person.
    expect(existsSync(join(movedBase, `${id}.clean`))).toBe(true);
  });

  it('an inspection error at the first look is not "nothing to remove"', () => {
    const { checkout, namespace, env } = setUp();
    faults.lstat.set(namespace, 'EACCES');
    const { result, error } = attempt({ checkoutRoot: checkout, env });
    expect(result).toBeUndefined();
    expect(error?.message).toContain(`${namespace} cannot be inspected`);
    faults.lstat.clear();
    expect(existsSync(join(namespace, 'some-variant', 'run-1', 'a.txt'))).toBe(true);
  });

  it('an inspection error at the look under the guard is not "already removed"', () => {
    const { checkout, namespace, env } = setUp();
    const { result, error } = attempt({
      checkoutRoot: checkout,
      env,
      onPhase: (phase) => {
        if (phase === 'guarded') faults.lstat.set(namespace, 'EACCES');
      },
    });
    expect(result).toBeUndefined();
    expect(error?.message).toContain(`${namespace} cannot be inspected`);
    faults.lstat.clear();
    expect(existsSync(join(namespace, 'some-variant', 'run-1', 'a.txt'))).toBe(true);
  });
});

describe('profile:clean reports what it actually did (C1, items a and b)', () => {
  it('nothing there: nothing removed, nothing kept', () => {
    const checkout = temp('clean-confirm-checkout-');
    const base = temp('clean-confirm-base-');
    expect(cleanNamespace({ checkoutRoot: checkout, env: { PROFILE_BUILD_DIR: base } })).toEqual({
      removed: null,
      asides: [],
      kept: [],
    });
  });

  it('an ordinary clean: the namespace removed, and confirmed gone', () => {
    const { checkout, base, id, namespace, env } = setUp();
    expect(cleanNamespace({ checkoutRoot: checkout, env })).toEqual({
      removed: namespace,
      asides: [],
      kept: [],
    });
    expect(readdirSync(base).filter((name) => name.startsWith(id))).toEqual([]);
  });

  it('only an earlier clean’s leftovers: reported as removed, not as nothing to remove', () => {
    const checkout = temp('clean-confirm-checkout-');
    const base = temp('clean-confirm-base-');
    const leftover = deadAside(base, checkoutId(checkout), '0123456789abcdef');
    const result = cleanNamespace({ checkoutRoot: checkout, env: { PROFILE_BUILD_DIR: base } });
    expect(result).toEqual({ removed: null, asides: [leftover], kept: [] });
    expect(existsSync(leftover)).toBe(false);
  });

  it('its own aside kept after the rename: the namespace is not reported as removed', () => {
    const { checkout, base, id, env } = setUp();
    const result = cleanNamespace({
      checkoutRoot: checkout,
      env,
      onPhase: (phase) => {
        if (phase !== 'moved') return;
        // A repository appears in the renamed copy: it must be kept, not removed.
        mkdirSync(join(ownAside(base, id)!, 'some-variant', '.git'), { recursive: true });
      },
    });
    const aside = ownAside(base, id);
    expect(result).toEqual({ removed: null, asides: [], kept: [aside] });
    expect(existsSync(join(aside!, 'some-variant', '.git'))).toBe(true);
  });

  it('of three targets, the first left behind: one still there, two not attempted', () => {
    const { checkout, base, id, env } = setUp();
    const first = deadAside(base, id, 'aaaaaaaaaaaaaaaa');
    const second = deadAside(base, id, 'bbbbbbbbbbbbbbbb');
    const calls: string[] = [];
    const { error } = attempt({
      checkoutRoot: checkout,
      env,
      removeTree: (target) => void calls.push(target),
    });
    const own = ownAside(base, id, [first, second]);
    expect(calls).toEqual([first]);
    expect(error?.message).toContain(`Still there: ${first}`);
    expect(error?.message).toContain(`Not attempted: ${second}, ${own}`);
    expect(existsSync(second)).toBe(true);
    expect(existsSync(own!)).toBe(true);
  });

  it('a later target left behind: the earlier one is reported as removed', () => {
    const { checkout, base, id, env } = setUp();
    const first = deadAside(base, id, 'aaaaaaaaaaaaaaaa');
    const { error } = attempt({
      checkoutRoot: checkout,
      env,
      removeTree: (target) => {
        if (target === first) removeAll(target);
      },
    });
    const own = ownAside(base, id);
    expect(existsSync(first)).toBe(false);
    expect(error?.message).toContain(`Removed: ${first}`);
    expect(error?.message).toContain(`Still there: ${own}`);
  });

  it('a later clean removes the leftover a failed one could still prove its own', () => {
    const { checkout, base, id, env } = setUp();
    const failed = attempt({ checkoutRoot: checkout, env, removeTree: () => {} });
    const leftover = ownAside(base, id);
    expect(failed.error?.message).toContain(`Still there: ${leftover}`);
    expect(cleanNamespace({ checkoutRoot: checkout, env })).toEqual({
      removed: null,
      asides: [leftover],
      kept: [],
    });
    expect(readdirSync(base)).toEqual([]);
  });
});

describe('profile:clean keeps both errors when releasing its guard also fails (C1, item d)', () => {
  /** Replaces the clean's guard file with a folder, which reading the guard cannot read. */
  const spoilGuard = (namespace: string) => {
    const guard = cleaningGuardPath(namespace);
    unlinkSync(guard);
    mkdirSync(guard);
    return guard;
  };

  it('a failed removal and a failed release: both are reported', () => {
    const { checkout, base, id, namespace, env } = setUp();
    let guard = '';
    const { error } = attempt({
      checkoutRoot: checkout,
      env,
      removeTree: () => {
        guard = spoilGuard(namespace);
      },
    });
    expect(error?.message).toContain(`Still there: ${ownAside(base, id)}`);
    expect(error?.message).toContain(`${guard} cannot be read`);
    // Not the clean's own guard any more: left alone.
    expect(lstatSync(guard).isDirectory()).toBe(true);
  });

  it('a completed removal and a failed release: the error says what was removed', () => {
    const { checkout, namespace, env } = setUp();
    let guard = '';
    const { error } = attempt({
      checkoutRoot: checkout,
      env,
      removeTree: (target) => {
        removeAll(target);
        guard = spoilGuard(namespace);
      },
    });
    expect(error?.message).toContain(`${guard} cannot be read`);
    expect(error?.message).toContain(`Removed: ${namespace}`);
  });
});

describe('cleanSummary: the lines profile:clean prints (C1)', () => {
  it('names the namespace, each earlier leftover and each kept folder', () => {
    expect(
      cleanSummary({ removed: '/b/ns', asides: ['/b/ns.removing-1'], kept: ['/b/ns.removing-2'] }),
    ).toEqual({
      out: [
        'profile:clean — removed /b/ns',
        'profile:clean — removed /b/ns.removing-1, left by an earlier profile:clean',
      ],
      err: [
        'profile:clean — kept /b/ns.removing-2: not provably left by profile:clean; check it by hand',
      ],
    });
  });

  it('says nothing to remove only when there was nothing at all', () => {
    expect(cleanSummary({ removed: null, asides: [], kept: [] }).out).toEqual([
      'profile:clean — nothing to remove',
    ]);
    expect(cleanSummary({ removed: null, asides: [], kept: ['/b/k'] }).out).toEqual([
      'profile:clean — removed nothing',
    ]);
  });
});

describe('runCleanCommand: what the command prints and its exit status (C1)', () => {
  function run(options: CleanOptions) {
    const out: string[] = [];
    const err: string[] = [];
    const exit = runCleanCommand(options, { out: (l) => out.push(l), err: (l) => err.push(l) });
    return { exit, out, err };
  }

  it('exits 0 and prints the summary after a confirmed clean', () => {
    const { checkout, namespace, env } = setUp();
    expect(run({ checkoutRoot: checkout, env })).toEqual({
      exit: 0,
      out: [`profile:clean — removed ${namespace}`],
      err: [],
    });
  });

  it('exits 1 and prints nothing on stdout when a removal cannot be confirmed', () => {
    const { checkout, base, id, env } = setUp();
    const result = run({ checkoutRoot: checkout, env, removeTree: () => {} });
    expect(result.exit).toBe(1);
    expect(result.out).toEqual([]);
    expect(result.err).toHaveLength(1);
    expect(result.err[0]).toMatch(/^profile:clean failed: /);
    expect(result.err[0]).toContain(`Still there: ${ownAside(base, id)}`);
  });
});
