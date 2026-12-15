import { spawn, type ChildProcess } from 'node:child_process';
import {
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
import { cleanNamespace, cleaningGuardPath, cleaningInProgress } from './profile-clean';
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

describe('cleaningInProgress', () => {
  it("names a live cleaner's pid, and ignores none or a dead one", () => {
    const namespace = temp('ns-');
    expect(cleaningInProgress(namespace)).toBeNull();
    writeFileSync(cleaningGuardPath(namespace), JSON.stringify({ pid: process.pid }));
    expect(cleaningInProgress(namespace)).toBe(process.pid);
    expect(cleaningInProgress(namespace, dead)).toBeNull();
  });
});
