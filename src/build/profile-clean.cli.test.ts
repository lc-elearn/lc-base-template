/**
 * profile-clean.cli.test.ts — `bun scripts/profile-clean.ts`, the real command under Bun,
 * says what it did and exits non-zero when it cannot confirm it (Codex CP2 corrective-1
 * review, C1).
 *
 * The unit tests run under Node; the command runs under Bun, whose `rmSync` is the one
 * that returned with part of a tree left. So these run Bun itself, in disposable folders,
 * with faults the file system really produces: a folder the clean may not search (so it
 * cannot inspect what is in it) and a folder it may not delete from. Bun cannot replace
 * `node:fs` for a script, so the one fault that needs a removal that silently does less,
 * the residue case, runs the command's own `runCleanCommand` under Bun with that removal.
 *
 * The last group checks what depends on the exit status: the isolation and mutation
 * commands delete their work folder only after a clean that succeeded.
 */
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { REPO_ROOT } from '../docs/docs-tree';
import { ASIDE_PROVENANCE_FILE } from './profile-clean';
import { runIsolationLifecycle } from './profile-isolation-safety';
import { checkoutId } from './profile-stage-paths';

const SCRIPT = path.join(REPO_ROOT, 'scripts/profile-clean.ts');
const MODULE = path.join(REPO_ROOT, 'src/build/profile-clean.ts');
const BUN = 'bun';

const made: string[] = [];
const locked: string[] = [];
afterEach(() => {
  // A locked folder may have been renamed aside by the clean: restore whichever exists.
  for (const dir of locked.splice(0)) if (existsSync(dir)) chmodSync(dir, 0o700);
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function temp(prefix: string): string {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), prefix)));
  made.push(dir);
  return dir;
}

/** Sets a folder's mode for this test; it gets 0700 back before the fixtures go. */
function lock(dir: string, mode: number): void {
  chmodSync(dir, mode);
  locked.push(dir);
}

/** A checkout and a staging base holding its namespace with one stage. */
function setUp() {
  const checkout = temp('clean-cli-checkout-');
  const base = temp('clean-cli-base-');
  const id = checkoutId(checkout);
  const namespace = path.join(base, id);
  mkdirSync(path.join(namespace, 'some-variant', 'run-1'), { recursive: true });
  writeFileSync(path.join(namespace, 'some-variant', 'run-1', 'index.html'), '<html>');
  return { checkout, base, id, namespace };
}

/** Bun running `args` in `cwd`, with only the environment the command needs. */
function bun(args: string[], cwd: string, base: string) {
  const result = spawnSync(BUN, args, {
    cwd,
    encoding: 'utf8',
    env: { PATH: process.env.PATH, HOME: process.env.HOME, PROFILE_BUILD_DIR: base },
  });
  return { exit: result.status, stdout: result.stdout, stderr: result.stderr };
}

const clean = (checkout: string, base: string) => bun([SCRIPT], checkout, base);

/**
 * The command's own entry, `runCleanCommand`, under Bun, with a removal that deletes
 * nothing: the residue a silently incomplete `rmSync` leaves. Written to a fresh folder.
 */
function cleanWithSilentResidue(checkout: string, base: string) {
  const entry = path.join(temp('clean-cli-entry-'), 'entry.ts');
  writeFileSync(
    entry,
    `import { runCleanCommand } from ${JSON.stringify(MODULE)};\n` +
      `process.exitCode = runCleanCommand(\n` +
      `  { checkoutRoot: process.cwd(), env: process.env, removeTree: () => {} },\n` +
      `  { out: (line) => console.log(line), err: (line) => console.error(line) },\n` +
      `);\n`,
  );
  return bun([entry], checkout, base);
}

describe('profile:clean under Bun (C1)', () => {
  it('removes the namespace and says so', () => {
    const { checkout, base, namespace } = setUp();
    const result = clean(checkout, base);
    expect(result).toMatchObject({ exit: 0, stderr: '' });
    expect(result.stdout).toBe(`profile:clean — removed ${namespace}\n`);
    expect(readdirSync(base)).toEqual([]);
  });

  it('says nothing to remove when there is nothing', () => {
    const checkout = temp('clean-cli-checkout-');
    const base = temp('clean-cli-base-');
    expect(clean(checkout, base)).toEqual({
      exit: 0,
      stdout: 'profile:clean — nothing to remove\n',
      stderr: '',
    });
  });

  it('reports an earlier clean’s leftover it removed, not "nothing to remove"', () => {
    const checkout = temp('clean-cli-checkout-');
    const base = temp('clean-cli-base-');
    const token = '0123456789abcdef';
    const leftover = path.join(base, `${checkoutId(checkout)}.removing-${token}`);
    mkdirSync(path.join(leftover, 'stage'), { recursive: true });
    writeFileSync(path.join(leftover, ASIDE_PROVENANCE_FILE), `${token}\n`);
    const result = clean(checkout, base);
    expect(result.exit).toBe(0);
    expect(result.stdout).toBe(
      `profile:clean — removed ${leftover}, left by an earlier profile:clean\n`,
    );
    expect(existsSync(leftover)).toBe(false);
  });

  it('keeps an unproven aside copy with the same "kept" line on stderr', () => {
    const { checkout, base, id, namespace } = setUp();
    const unproven = path.join(base, `${id}.removing-fedcba9876543210`);
    mkdirSync(unproven);
    const result = clean(checkout, base);
    expect(result.exit).toBe(0);
    expect(result.stdout).toBe(`profile:clean — removed ${namespace}\n`);
    expect(result.stderr).toBe(
      `profile:clean — kept ${unproven}: not provably left by profile:clean; check it by hand\n`,
    );
    expect(existsSync(unproven)).toBe(true);
  });

  it('cannot look inside the base: fails, instead of reporting nothing to remove', () => {
    const { checkout, base, namespace } = setUp();
    // Readable but not searchable: the names can be listed, no entry can be inspected.
    lock(base, 0o600);
    expect(() => readdirSync(base)).not.toThrow();
    expect(() => realpathSync(namespace)).toThrow(/EACCES/);
    const result = clean(checkout, base);
    expect(result.exit).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain(`profile:clean failed: ${namespace} cannot be inspected`);
    chmodSync(base, 0o700);
    expect(existsSync(path.join(namespace, 'some-variant', 'run-1', 'index.html'))).toBe(true);
  });

  it('a removal stopped by a folder it may not delete from: fails, naming what is left', () => {
    const { checkout, base, id, namespace } = setUp();
    const stuck = path.join(namespace, 'some-variant', 'run-1');
    lock(stuck, 0o500);
    const result = clean(checkout, base);
    const aside = readdirSync(base).find((name) => name.startsWith(`${id}.removing-`));
    expect(aside).toBeDefined();
    const leftover = path.join(base, aside!);
    locked.push(path.join(leftover, 'some-variant', 'run-1'));
    expect(result.exit).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('profile:clean failed:');
    expect(result.stderr).toContain(`Still there: ${leftover}`);
    expect(result.stderr).not.toContain(`removed ${namespace}`);
  });

  it('a removal that silently leaves the tree: fails, naming what is left', () => {
    const { checkout, base, id } = setUp();
    const result = cleanWithSilentResidue(checkout, base);
    const aside = readdirSync(base).find((name) => name.startsWith(`${id}.removing-`));
    expect(result.exit).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain(`Still there: ${path.join(base, aside!)}`);
  });
});

describe('a clean that cannot confirm its removals keeps the work folder (C1)', () => {
  /** The isolation and mutation commands' own lifecycle, with the real command as its clean. */
  async function lifecycle(run: () => { exit: number | null; stderr: string }) {
    const work = temp('clean-cli-work-');
    writeFileSync(path.join(work, 'evidence.txt'), 'kept for a person');
    let removed = false;
    const outcome = await runIsolationLifecycle({
      main: async () => {},
      clean: run,
      removeWork: () => {
        removed = true;
        rmSync(work, { recursive: true, force: true });
      },
      work,
    });
    return { outcome, removed, work };
  }

  it('when the clean cannot inspect its namespace', async () => {
    const { checkout, base } = setUp();
    lock(base, 0o600);
    const { outcome, removed, work } = await lifecycle(() => clean(checkout, base));
    expect(removed).toBe(false);
    expect(existsSync(path.join(work, 'evidence.txt'))).toBe(true);
    expect(outcome.cleanupProblem).toContain('profile:clean exited 1');
  });

  it('when the removal silently leaves the tree', async () => {
    const { checkout, base } = setUp();
    const { outcome, removed } = await lifecycle(() => cleanWithSilentResidue(checkout, base));
    expect(removed).toBe(false);
    expect(outcome.cleanupProblem).toContain('Still there:');
  });

  it('control: a clean that removed everything lets the work folder go', async () => {
    const { checkout, base } = setUp();
    const { outcome, removed } = await lifecycle(() => clean(checkout, base));
    expect(outcome.cleanupProblem).toBeUndefined();
    expect(removed).toBe(true);
  });
});
