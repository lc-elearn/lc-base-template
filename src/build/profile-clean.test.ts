import { spawn, type ChildProcess } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  asideProblems,
  cleanNamespace,
  cleaningGuardPath,
  cleaningInProgress,
} from './profile-clean';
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

const dead = () => false;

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
    expect(existsSync(cleaningGuardPath(namespace))).toBe(false);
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
    writeFileSync(cleaningGuardPath(namespace), JSON.stringify({ pid: process.pid }));
    expect(() => cleanNamespace({ checkoutRoot: checkout, env })).toThrow(
      `${namespace} is being cleaned by pid ${process.pid}`,
    );
    expect(existsSync(namespace)).toBe(true);
  });

  it("takes over a dead clean's guard", () => {
    const { checkout, env, namespace } = setUp();
    writeFileSync(cleaningGuardPath(namespace), JSON.stringify({ pid: 2 ** 22 + 5 }));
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

describe('cleanNamespace: aside copies and the base (review R6)', () => {
  function setUp() {
    const checkout = temp('clean-checkout-');
    const base = temp('clean-base-');
    const env = { PROFILE_BUILD_DIR: base };
    const id = checkoutId(checkout);
    const aside = join(base, `${id}.removing-deadbeef`);
    mkdirSync(aside);
    writeFileSync(join(aside, 'left.txt'), 'a dead clean left this');
    return { checkout, base, env, aside };
  }

  it("removes a dead clean's aside copy when it is this user's own real folder", () => {
    const { checkout, env, aside } = setUp();
    cleanNamespace({ checkoutRoot: checkout, env });
    expect(existsSync(aside)).toBe(false);
  });

  it('refuses a base owned by another user, leaving its aside copy in place', () => {
    const { checkout, base, env, aside } = setUp();
    const other = (process.getuid?.() ?? 0) + 1;
    expect(() => cleanNamespace({ checkoutRoot: checkout, env, uid: other })).toThrow(
      `${base} is owned by uid`,
    );
    expect(readFileSync(join(aside, 'left.txt'), 'utf8')).toBe('a dead clean left this');
  });

  it("asideProblems refuses another user's aside copy, and one that contains the checkout", () => {
    const { checkout, aside } = setUp();
    const me = process.getuid?.();
    expect(asideProblems(aside, checkout, me)).toEqual([]);
    expect(asideProblems(aside, checkout, (me ?? 0) + 1)).toEqual([
      `${aside} is owned by uid ${me}, not ${(me ?? 0) + 1}`,
    ]);
    const inner = join(aside, 'checkout');
    mkdirSync(inner);
    expect(asideProblems(aside, inner, me)).toEqual([
      `${aside} and the checkout ${inner} must not contain each other`,
    ]);
  });

  it('refuses a base others can write to, touching nothing in it', () => {
    const { checkout, base, env, aside } = setUp();
    chmodSync(base, 0o777);
    try {
      expect(() => cleanNamespace({ checkoutRoot: checkout, env })).toThrow(
        `${base} can be written by other users`,
      );
      expect(existsSync(aside)).toBe(true);
    } finally {
      chmodSync(base, 0o700);
    }
  });
});

describe('cleanNamespace: a dead recoverer (review R5)', () => {
  it("names the recovery guard's holder, and says it is gone, so a person can remove it", () => {
    const checkout = temp('clean-checkout-');
    const base = temp('clean-base-');
    const namespace = join(base, checkoutId(checkout));
    mkdirSync(namespace);
    const guard = cleaningGuardPath(namespace);
    writeFileSync(guard, JSON.stringify({ pid: 2 ** 22 + 5, token: 'dead-clean' }));
    writeFileSync(
      `${guard}.recover`,
      JSON.stringify({ pid: 2 ** 22 + 6, token: 'dead-recoverer' }),
    );
    expect(() =>
      cleanNamespace({ checkoutRoot: checkout, env: { PROFILE_BUILD_DIR: base } }),
    ).toThrow(
      `${guard}.recover is held by pid ${2 ** 22 + 6}, which is not running; remove ${guard}.recover by hand`,
    );
    expect(existsSync(`${guard}.recover`)).toBe(true);
    expect(existsSync(namespace)).toBe(true);
  });
});

describe('cleaningInProgress', () => {
  it("names a live cleaner's pid, and ignores none or a dead one", () => {
    const namespace = join(temp('ns-parent-'), 'ns');
    mkdirSync(namespace);
    expect(cleaningInProgress(namespace)).toBeNull();
    writeFileSync(cleaningGuardPath(namespace), JSON.stringify({ pid: process.pid }));
    expect(cleaningInProgress(namespace)).toBe(process.pid);
    expect(cleaningInProgress(namespace, dead)).toBeNull();
  });
});
