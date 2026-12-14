import { spawn, type ChildProcess } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  CLEANING_GUARD,
  assertRemovable,
  cleanNamespace,
  cleaningInProgress,
  ensureNamespace,
  namespaceProblems,
} from './profile-namespace';
import { checkoutId } from './profile-stage-paths';

const made: string[] = [];
const children: ChildProcess[] = [];
afterEach(() => {
  for (const child of children.splice(0)) {
    try {
      if (child.pid) process.kill(-child.pid, 'SIGKILL');
    } catch {
      // already gone
    }
  }
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function temp(prefix: string): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
  made.push(dir);
  return dir;
}

const ID = 'a1b2c3d4e5f6';
const dead = () => false;

describe('ensureNamespace', () => {
  it('creates the base and the namespace for this user only (mode 0700)', () => {
    const root = temp('ns-');
    const checkout = temp('ns-checkout-');
    const base = join(root, 'stages');
    const namespace = ensureNamespace(base, ID, checkout);
    expect(namespace).toBe(join(base, ID));
    expect(statSync(base).mode & 0o777).toBe(0o700);
    expect(statSync(namespace).mode & 0o777).toBe(0o700);
  });

  it('refuses a namespace someone planted as a symbolic link, and writes nothing through it', () => {
    const base = temp('ns-');
    const checkout = temp('ns-checkout-');
    mkdirSync(join(checkout, 'src'));
    symlinkSync(join(checkout, 'src'), join(base, ID));
    expect(() => ensureNamespace(base, ID, checkout)).toThrow(
      `${join(base, ID)} is a symbolic link`,
    );
    expect(readdirSync(join(checkout, 'src'))).toEqual([]);
  });
});

describe('namespaceProblems (review finding 5: every check can fail)', () => {
  it('passes a real folder of the right name, owned by this user, outside the checkout', () => {
    const base = temp('ns-');
    mkdirSync(join(base, ID));
    expect(namespaceProblems(join(base, ID), temp('ns-checkout-'))).toEqual([]);
  });

  it('fails a name that is not a checkout id', () => {
    const base = temp('ns-');
    mkdirSync(join(base, 'not-a-checkout'));
    expect(namespaceProblems(join(base, 'not-a-checkout'), temp('ns-checkout-'))).toEqual([
      'namespace name "not-a-checkout" is not 12 hexadecimal characters',
    ]);
  });

  it('fails a missing folder, a file, and a symbolic link', () => {
    const base = temp('ns-');
    const checkout = temp('ns-checkout-');
    expect(namespaceProblems(join(base, ID), checkout)).toEqual([
      `${join(base, ID)} does not exist`,
    ]);
    writeFileSync(join(base, ID), 'x');
    expect(namespaceProblems(join(base, ID), checkout)).toEqual([
      `${join(base, ID)} is not a folder`,
    ]);
    rmSync(join(base, ID));
    symlinkSync(temp('ns-elsewhere-'), join(base, ID));
    expect(namespaceProblems(join(base, ID), checkout)).toContain(
      `${join(base, ID)} is a symbolic link`,
    );
  });

  it('fails a folder reached through a symbolic link above it', () => {
    const real = temp('ns-real-');
    const linkParent = temp('ns-link-');
    symlinkSync(real, join(linkParent, 'base'));
    mkdirSync(join(real, ID));
    const namespace = join(linkParent, 'base', ID);
    expect(namespaceProblems(namespace, temp('ns-checkout-'))).toEqual([
      `${namespace} resolves to ${join(real, ID)}, not itself`,
    ]);
  });

  it('fails a folder owned by another user', () => {
    const base = temp('ns-');
    mkdirSync(join(base, ID));
    const owner = statSync(join(base, ID)).uid;
    expect(namespaceProblems(join(base, ID), temp('ns-checkout-'), { uid: owner + 1 })).toEqual([
      `${join(base, ID)} is owned by uid ${owner}, not ${owner + 1}`,
    ]);
  });

  it('fails a namespace inside the checkout, and a checkout inside the namespace', () => {
    const checkout = temp('ns-checkout-');
    mkdirSync(join(checkout, ID));
    expect(namespaceProblems(join(checkout, ID), checkout)).toEqual([
      `${join(checkout, ID)} and the checkout ${checkout} must not contain each other`,
    ]);
    const base = temp('ns-');
    mkdirSync(join(base, ID, 'repo'), { recursive: true });
    expect(namespaceProblems(join(base, ID), join(base, ID, 'repo'))).toEqual([
      `${join(base, ID)} and the checkout ${join(base, ID, 'repo')} must not contain each other`,
    ]);
  });
});

describe('assertRemovable', () => {
  it('accepts a real folder strictly inside the namespace', () => {
    const namespace = join(temp('ns-'), ID);
    mkdirSync(join(namespace, 'variant'), { recursive: true });
    expect(() => assertRemovable(join(namespace, 'variant'), namespace)).not.toThrow();
  });

  it('refuses the namespace itself, a path outside it, and a symbolic link', () => {
    const namespace = join(temp('ns-'), ID);
    mkdirSync(namespace);
    const outside = temp('ns-outside-');
    symlinkSync(outside, join(namespace, 'variant'));
    expect(() => assertRemovable(namespace, namespace)).toThrow('is not inside');
    expect(() => assertRemovable(join(namespace, '..', 'x'), namespace)).toThrow('is not inside');
    expect(() => assertRemovable(join(namespace, 'variant'), namespace)).toThrow(
      'is a symbolic link',
    );
    expect(existsSync(outside)).toBe(true);
  });
});

describe('cleanNamespace', () => {
  function setUp() {
    const checkout = temp('clean-checkout-');
    const base = temp('clean-base-');
    const env = { PROFILE_BUILD_DIR: base };
    const namespace = join(base, checkoutId(checkout));
    mkdirSync(join(namespace, 'some-variant'), { recursive: true });
    return { checkout, base, env, namespace };
  }

  it("removes only this checkout's namespace", () => {
    const { checkout, base, env, namespace } = setUp();
    mkdirSync(join(base, 'ffffffffffff'));
    writeFileSync(join(base, 'ffffffffffff', 'keep.txt'), 'another checkout');
    expect(cleanNamespace({ checkoutRoot: checkout, env }).removed).toBe(namespace);
    expect(existsSync(namespace)).toBe(false);
    expect(readFileSync(join(base, 'ffffffffffff', 'keep.txt'), 'utf8')).toBe('another checkout');
    expect(cleanNamespace({ checkoutRoot: checkout, env }).removed).toBeNull();
  });

  it('refuses while a live run holds a lock, and takes its own guard away again', () => {
    const { checkout, env, namespace } = setUp();
    const lockPath = join(namespace, 'some-variant.lock');
    writeFileSync(
      lockPath,
      JSON.stringify({ pid: process.pid, runId: 'run-live', startedAt: 'now' }),
    );
    expect(() => cleanNamespace({ checkoutRoot: checkout, env })).toThrow(
      `${namespace} is in use: profile lock ${lockPath} is held by pid ${process.pid} (run run-live)`,
    );
    expect(existsSync(lockPath)).toBe(true);
    expect(existsSync(join(namespace, CLEANING_GUARD))).toBe(false);
  });

  it("refuses while a dead runner's build process group still runs (review finding 2)", async () => {
    const { checkout, env, namespace } = setUp();
    const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], {
      detached: true,
      stdio: 'ignore',
    });
    children.push(child);
    await new Promise((resolve) => child.once('spawn', resolve));
    const lockPath = join(namespace, 'some-variant.lock');
    writeFileSync(
      lockPath,
      JSON.stringify({ pid: 2 ** 22 + 3, runId: 'run-killed', startedAt: 'then', pgid: child.pid }),
    );
    expect(() => cleanNamespace({ checkoutRoot: checkout, env })).toThrow('is in use');
    expect(existsSync(namespace)).toBe(true);
  });

  it('refuses while another live clean holds the guard (review finding 4)', () => {
    const { checkout, env, namespace } = setUp();
    writeFileSync(join(namespace, CLEANING_GUARD), JSON.stringify({ pid: process.pid }));
    expect(() => cleanNamespace({ checkoutRoot: checkout, env })).toThrow(
      `${namespace} is being cleaned by pid ${process.pid}`,
    );
    expect(existsSync(namespace)).toBe(true);
  });

  it("takes over a dead clean's guard", () => {
    const { checkout, env, namespace } = setUp();
    writeFileSync(join(namespace, CLEANING_GUARD), JSON.stringify({ pid: 2 ** 22 + 5 }));
    expect(cleanNamespace({ checkoutRoot: checkout, env }).removed).toBe(namespace);
  });

  it('refuses a namespace that is a symbolic link, leaving its target alone (review finding 3)', () => {
    const checkout = temp('clean-checkout-');
    const base = temp('clean-base-');
    const target = temp('clean-target-');
    writeFileSync(join(target, 'keep.txt'), 'x');
    symlinkSync(target, join(base, checkoutId(checkout)));
    expect(() =>
      cleanNamespace({ checkoutRoot: checkout, env: { PROFILE_BUILD_DIR: base } }),
    ).toThrow('is a symbolic link');
    expect(existsSync(join(target, 'keep.txt'))).toBe(true);
  });
});

describe('cleaningInProgress', () => {
  it("names a live cleaner's pid, and ignores none or a dead one", () => {
    const namespace = temp('ns-');
    expect(cleaningInProgress(namespace)).toBeNull();
    writeFileSync(join(namespace, CLEANING_GUARD), JSON.stringify({ pid: process.pid }));
    expect(cleaningInProgress(namespace)).toBe(process.pid);
    expect(cleaningInProgress(namespace, dead)).toBeNull();
  });
});
