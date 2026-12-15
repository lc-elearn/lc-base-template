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
import { hashTree } from './profile-manifest';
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
    // As a clean leaves it: its token in the name and in the provenance file (C2).
    const aside = join(base, `${id}.removing-deadbeefdeadbeef`);
    mkdirSync(aside);
    writeFileSync(join(aside, 'left.txt'), 'a dead clean left this');
    writeFileSync(join(aside, '.profile-clean-aside'), 'deadbeefdeadbeef\n');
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

describe('cleanNamespace: repositories and siblings are never removed (Codex CP1 corrective C2)', () => {
  const TOKEN = '0123456789abcdef';

  function setUp(linkedBase = false) {
    const checkout = temp('clean-checkout-');
    const realBase = temp('clean-base-');
    let base = realBase;
    if (linkedBase) {
      base = join(temp('clean-link-'), 'base');
      symlinkSync(realBase, base);
    }
    const env = { PROFILE_BUILD_DIR: base };
    const id = checkoutId(checkout);
    const namespace = join(realBase, id);
    const run = join(namespace, 'ltr-es', 'run-1');
    mkdirSync(join(run, 'root'), { recursive: true });
    writeFileSync(join(run, 'root', 'index.html'), '<html>');
    return { checkout, realBase, env, id, namespace, run };
  }

  /** Every path and byte below `dir`, so a refusal can be shown to change nothing. */
  const snapshot = (dir: string) => [...hashTree(dir, { withDirs: true })];

  /** A dead clean's aside copy, with the provenance a clean writes before it renames. */
  function aside(base: string, id: string, token = TOKEN, provenance = `${token}\n`): string {
    const dir = join(base, `${id}.removing-${token}`);
    mkdirSync(dir);
    writeFileSync(join(dir, 'left.txt'), 'a dead clean left this');
    if (provenance !== '') writeFileSync(join(dir, '.profile-clean-aside'), provenance);
    return dir;
  }

  it.each([
    ['a .git folder in the namespace', (namespace: string) => join(namespace, '.git')],
    ['a .git folder in a variant', (namespace: string) => join(namespace, 'ltr-es', '.git')],
    ['a .git folder in a run', (_: string, run: string) => join(run, '.git')],
  ])('refuses %s, changing nothing', (_name, where) => {
    const { checkout, realBase, env, namespace, run } = setUp();
    mkdirSync(where(namespace, run));
    writeFileSync(join(where(namespace, run), 'HEAD'), 'ref: refs/heads/main\n');
    const before = snapshot(realBase);
    expect(() => cleanNamespace({ checkoutRoot: checkout, env })).toThrow('repository');
    expect(snapshot(realBase)).toEqual(before);
  });

  it('refuses a .git file (a linked worktree) inside the stage, changing nothing', () => {
    const { checkout, realBase, env, run } = setUp();
    writeFileSync(join(run, 'root', '.git'), 'gitdir: /somewhere/else\n');
    const before = snapshot(realBase);
    expect(() => cleanNamespace({ checkoutRoot: checkout, env })).toThrow('repository');
    expect(snapshot(realBase)).toEqual(before);
  });

  it('refuses a .git that is a symbolic link, without following it', () => {
    const { checkout, realBase, env, namespace } = setUp();
    const elsewhere = temp('clean-repo-');
    writeFileSync(join(elsewhere, 'HEAD'), 'ref: refs/heads/main\n');
    symlinkSync(elsewhere, join(namespace, 'ltr-es', '.git'));
    const before = snapshot(realBase);
    expect(() => cleanNamespace({ checkoutRoot: checkout, env })).toThrow('repository');
    expect(snapshot(realBase)).toEqual(before);
    expect(readFileSync(join(elsewhere, 'HEAD'), 'utf8')).toBe('ref: refs/heads/main\n');
  });

  it('refuses a repository in a namespace reached through a linked staging folder', () => {
    const { checkout, realBase, env, namespace } = setUp(true);
    mkdirSync(join(namespace, '.git'));
    const before = snapshot(realBase);
    expect(() => cleanNamespace({ checkoutRoot: checkout, env })).toThrow('repository');
    expect(snapshot(realBase)).toEqual(before);
  });

  it('keeps a sibling whose name only starts like an aside copy', () => {
    const { checkout, realBase, env, id, namespace } = setUp();
    const notMine = join(realBase, `${id}.removing-not-mine`);
    mkdirSync(notMine);
    writeFileSync(join(notMine, 'keep.txt'), 'not made by profile:clean');
    expect(cleanNamespace({ checkoutRoot: checkout, env }).removed).toBe(namespace);
    expect(readFileSync(join(notMine, 'keep.txt'), 'utf8')).toBe('not made by profile:clean');
  });

  it('keeps an aside copy with a valid name but no provenance, and says so', () => {
    const { checkout, realBase, env, id } = setUp();
    const unproven = aside(realBase, id, TOKEN, '');
    const result = cleanNamespace({ checkoutRoot: checkout, env });
    expect(existsSync(join(unproven, 'left.txt'))).toBe(true);
    expect(result.kept).toEqual([unproven]);
  });

  it("keeps an aside copy whose provenance names another clean's token", () => {
    const { checkout, realBase, env, id } = setUp();
    const forged = aside(realBase, id, TOKEN, 'fedcba9876543210\n');
    cleanNamespace({ checkoutRoot: checkout, env });
    expect(existsSync(join(forged, 'left.txt'))).toBe(true);
  });

  it('keeps an aside copy that holds a repository', () => {
    const { checkout, realBase, env, id } = setUp();
    const proven = aside(realBase, id);
    mkdirSync(join(proven, 'ltr-es', '.git'), { recursive: true });
    const result = cleanNamespace({ checkoutRoot: checkout, env });
    expect(existsSync(join(proven, 'ltr-es', '.git'))).toBe(true);
    expect(result.kept).toEqual([proven]);
  });

  it("removes a dead clean's aside copy that has its provenance", () => {
    const { checkout, realBase, env, id } = setUp();
    const proven = aside(realBase, id);
    expect(cleanNamespace({ checkoutRoot: checkout, env }).kept).toEqual([]);
    expect(existsSync(proven)).toBe(false);
  });

  it('removes only what it validated: a sibling that appears afterwards is kept', () => {
    const { checkout, realBase, env, id } = setUp();
    let late: string | undefined;
    cleanNamespace({
      checkoutRoot: checkout,
      env,
      onPhase: (phase) => {
        if (phase === 'moved') late = aside(realBase, id, 'aaaaaaaaaaaaaaaa');
      },
    });
    expect(readFileSync(join(late!, 'left.txt'), 'utf8')).toBe('a dead clean left this');
  });
});
