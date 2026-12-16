import { spawn, type ChildProcess } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  acquireLock,
  createExclusive,
  lockIsLive,
  processGroupIsAlive,
  processIsAlive,
  readLock,
  releaseInto,
  releaseLock,
  releaseOwnLock,
  updateLock,
} from './profile-lock';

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

function lockIn(): string {
  const dir = mkdtempSync(join(tmpdir(), 'profile-lock-'));
  made.push(dir);
  return join(dir, 'variant.lock');
}
const info = (pid: number, runId = `run-${pid}`) => ({
  pid,
  runId,
  startedAt: '2026-12-14T20:00:00.000Z',
});
const alive = () => true;
const dead = () => false;
const DEAD = { isAlive: dead, isGroupAlive: dead };

/** A sleeping process that leads its own process group, as a build step does. */
async function liveGroup(): Promise<number> {
  const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], {
    detached: true,
    stdio: 'ignore',
  });
  children.push(child);
  await new Promise((resolve) => child.once('spawn', resolve));
  return child.pid!;
}

describe('acquireLock', () => {
  it('creates the lock holding pid, run id and start time', () => {
    const lock = lockIn();
    acquireLock(lock, info(11), { isAlive: alive });
    expect(readLock(lock)).toEqual(info(11));
    expect(JSON.parse(readFileSync(lock, 'utf8'))).toEqual(info(11));
  });

  it('fails at once while another live run holds it, naming the holder', () => {
    const lock = lockIn();
    acquireLock(lock, info(11), { isAlive: alive });
    expect(() => acquireLock(lock, info(12), { isAlive: alive })).toThrow(
      `Profile lock ${lock} is held by pid 11 (run run-11, started 2026-12-14T20:00:00.000Z)`,
    );
    expect(readLock(lock)).toEqual(info(11));
  });

  it('reports a lock whose process is gone as stale and leaves it alone', () => {
    const lock = lockIn();
    acquireLock(lock, info(11), { isAlive: alive });
    expect(() => acquireLock(lock, info(12), DEAD)).toThrow(
      `Profile lock ${lock} is stale: pid 11 (run run-11, started 2026-12-14T20:00:00.000Z) is not running. ` +
        'Run again with --reclaim-stale to reclaim it.',
    );
    expect(readLock(lock)).toEqual(info(11));
  });

  it('reclaims a stale lock only when asked, and leaves no guard behind', () => {
    const lock = lockIn();
    acquireLock(lock, info(11), { isAlive: alive });
    acquireLock(lock, info(12), { ...DEAD, reclaimStale: true });
    expect(readLock(lock)).toEqual(info(12));
    expect(readdirSync(join(lock, '..'))).toEqual(['variant.lock']);
  });

  it('never reclaims a live lock, even when asked', () => {
    const lock = lockIn();
    acquireLock(lock, info(11), { isAlive: alive });
    expect(() => acquireLock(lock, info(12), { isAlive: alive, reclaimStale: true })).toThrow(
      'is held by pid 11',
    );
  });

  it('fails closed on a lock it cannot read, naming the file', () => {
    const lock = lockIn();
    writeFileSync(lock, 'not json');
    expect(() => acquireLock(lock, info(12), { ...DEAD, reclaimStale: true })).toThrow(
      `Profile lock ${lock} is unreadable`,
    );
  });

  it('leaves no temporary file behind in the lock folder', () => {
    const lock = lockIn();
    acquireLock(lock, info(11), { isAlive: alive });
    expect(() => acquireLock(lock, info(12), { isAlive: alive })).toThrow();
    acquireLock(lock, info(13), { ...DEAD, reclaimStale: true });
    expect(readdirSync(join(lock, '..'))).toEqual(['variant.lock']);
  });
});

describe('reclaiming a stale lock is serialised (review finding 1)', () => {
  it('refuses when the lock changed between the stale check and the reclaim, keeping the new lock', () => {
    const lock = lockIn();
    writeFileSync(lock, JSON.stringify(info(11)));
    const replacement = info(99, 'run-replacement');
    expect(() =>
      acquireLock(lock, info(12), {
        ...DEAD,
        reclaimStale: true,
        // Another run reclaimed it first and now holds it.
        beforeReclaim: () => writeFileSync(lock, JSON.stringify(replacement)),
      }),
    ).toThrow(`Profile lock ${lock} changed while it was being reclaimed`);
    expect(readLock(lock)).toEqual(replacement);
    expect(existsSync(`${lock}.reclaim`)).toBe(false);
  });

  it('refuses while another run holds the reclaim guard, touching neither file', () => {
    const lock = lockIn();
    writeFileSync(lock, JSON.stringify(info(11)));
    writeFileSync(`${lock}.reclaim`, JSON.stringify(info(50, 'run-reclaimer')));
    expect(() => acquireLock(lock, info(12), { ...DEAD, reclaimStale: true })).toThrow(
      `Profile lock ${lock} is being reclaimed by another run (guard ${lock}.reclaim, pid 50)`,
    );
    expect(readLock(lock)).toEqual(info(11));
    expect(readLock(`${lock}.reclaim`)).toEqual(info(50, 'run-reclaimer'));
  });

  it('lets only one of two reclaimers win: the later one finds the lock changed', () => {
    const lock = lockIn();
    writeFileSync(lock, JSON.stringify(info(11)));
    expect(() =>
      acquireLock(lock, info(12), {
        ...DEAD,
        reclaimStale: true,
        // A second reclaimer runs between the first's stale check and its guard.
        beforeReclaim: () => acquireLock(lock, info(13), { ...DEAD, reclaimStale: true }),
      }),
    ).toThrow(`Profile lock ${lock} changed while it was being reclaimed`);
    expect(readLock(lock)).toEqual(info(13));
    expect(readdirSync(join(lock, '..'))).toEqual(['variant.lock']);
  });
});

describe('a running build keeps its lock live (review finding 2)', () => {
  it('treats a lock as live while its process group runs, even when its runner is gone', async () => {
    const lock = lockIn();
    const pgid = await liveGroup();
    writeFileSync(lock, JSON.stringify({ ...info(2 ** 22 + 9), pgid }));
    expect(lockIsLive(readLock(lock)!, { isAlive: dead })).toBe(true);
    expect(() => acquireLock(lock, info(12), { isAlive: dead, reclaimStale: true })).toThrow(
      `is held by pid ${2 ** 22 + 9} (run run-${2 ** 22 + 9}, started 2026-12-14T20:00:00.000Z, process group ${pgid} still running)`,
    );
  });

  it('is stale once both the runner and its process group are gone', () => {
    expect(lockIsLive({ ...info(1), pgid: 2 }, { isAlive: dead, isGroupAlive: dead })).toBe(false);
    expect(lockIsLive({ ...info(1), pgid: 2 }, { isAlive: alive, isGroupAlive: dead })).toBe(true);
    expect(lockIsLive(info(1), { isAlive: dead })).toBe(false);
  });

  it('processGroupIsAlive sees a live group and not a finished one', async () => {
    const pgid = await liveGroup();
    expect(processGroupIsAlive(pgid)).toBe(true);
    process.kill(-pgid, 'SIGKILL');
    await new Promise((resolve) => children[0].once('exit', resolve));
    expect(processGroupIsAlive(pgid)).toBe(false);
  });
});

describe('updateLock', () => {
  it("rewrites this run's own lock in place, e.g. to record the build's process group", () => {
    const lock = lockIn();
    acquireLock(lock, info(11), { isAlive: alive });
    updateLock(lock, { ...info(11), pgid: 4242 });
    expect(readLock(lock)).toEqual({ ...info(11), pgid: 4242 });
    expect(readdirSync(join(lock, '..'))).toEqual(['variant.lock']);
  });

  it("refuses to touch another run's lock", () => {
    const lock = lockIn();
    acquireLock(lock, info(11), { isAlive: alive });
    expect(() => updateLock(lock, info(12))).toThrow(`Profile lock ${lock} is not held by run-12`);
    expect(readLock(lock)).toEqual(info(11));
  });
});

describe('createExclusive', () => {
  it('creates a file with its content atomically, and only once', () => {
    const file = lockIn();
    expect(createExclusive(file, 'one')).toBe(true);
    expect(createExclusive(file, 'two')).toBe(false);
    expect(readFileSync(file, 'utf8')).toBe('one');
  });
});

describe('releaseOwnLock (Codex CP1 F7)', () => {
  it("removes this run's lock and reports nothing", () => {
    const lock = lockIn();
    acquireLock(lock, info(11), { isAlive: alive });
    expect(releaseOwnLock(lock, info(11))).toBeNull();
    expect(existsSync(lock)).toBe(false);
  });

  it('refuses a lock with the same run id and another token, touching it not (D3)', () => {
    const lock = lockIn();
    acquireLock(lock, { ...info(11), token: 'theirs' }, { isAlive: alive });
    expect(releaseOwnLock(lock, { ...info(11), token: 'mine' })).toBe(
      `Profile lock ${lock} was not released: it is held by another run with the same run id run-11 (pid 11, a different token)`,
    );
    expect(readLock(lock)).toEqual({ ...info(11), token: 'theirs' });
    expect(releaseLock(lock, { ...info(11), token: 'mine' })).toBe(false);
    expect(readLock(lock)).toEqual({ ...info(11), token: 'theirs' });
  });

  it('explains a missing lock, another owner, and an unreadable lock, touching none', () => {
    const lock = lockIn();
    expect(releaseOwnLock(lock, info(11))).toBe(
      `Profile lock ${lock} was not released: it was already gone`,
    );
    acquireLock(lock, info(12), { isAlive: alive });
    expect(releaseOwnLock(lock, info(11))).toBe(
      `Profile lock ${lock} was not released: it is held by run-12, not run-11`,
    );
    expect(readLock(lock)).toEqual(info(12));
    writeFileSync(lock, 'garbage');
    expect(releaseOwnLock(lock, info(11))).toContain(
      `Profile lock ${lock} was not released: Profile lock ${lock} is unreadable`,
    );
    expect(readFileSync(lock, 'utf8')).toBe('garbage');
  });
});

describe('releaseLock', () => {
  it("removes the lock only when it is this run's", () => {
    const lock = lockIn();
    acquireLock(lock, info(11), { isAlive: alive });
    expect(releaseLock(lock, info(99, 'run-99'))).toBe(false);
    expect(existsSync(lock)).toBe(true);
    expect(releaseLock(lock, info(11))).toBe(true);
    expect(existsSync(lock)).toBe(false);
    expect(releaseLock(lock, info(11))).toBe(false);
  });
});

describe('processIsAlive', () => {
  it('is true for this process and false for a pid nothing uses', () => {
    expect(processIsAlive(process.pid)).toBe(true);
    expect(processIsAlive(2 ** 22 + 12345)).toBe(false);
  });
});

describe('review follow-ups to Codex CP1 corrective C1 and C7', () => {
  it('updateLock refuses a lock with the same run id but another token', () => {
    const lock = lockIn();
    acquireLock(lock, { ...info(11), token: 'aaaa' }, { isAlive: alive });
    expect(() => updateLock(lock, { ...info(11), token: 'bbbb', pgid: 1 })).toThrow(
      'is not held by',
    );
    expect(readLock(lock)).toEqual({ ...info(11), token: 'aaaa' });
  });

  it('a lock left during an unregistered copy says to recover it by hand, not with --reclaim-stale', () => {
    const lock = lockIn();
    writeFileSync(
      lock,
      JSON.stringify({ ...info(2 ** 22 + 9), unregisteredChild: 'the dependency copy' }),
    );
    let message = '';
    try {
      acquireLock(lock, info(12), { isAlive: (pid) => pid === 12 });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).not.toContain('--reclaim-stale');
    expect(message).toContain('remove');
    expect(message).toContain('by hand');
  });
});

describe('releaseInto: a completed run releases its lock as its proof (Codex CP1 corrective-2 D1)', () => {
  it("moves this run's lock to the proof, and nothing else", () => {
    const lock = lockIn();
    const proof = join(lock, '..', 'RELEASED');
    acquireLock(lock, { ...info(11), token: 't' }, { isAlive: alive });
    expect(releaseInto(lock, { ...info(11), token: 't' }, proof)).toBeNull();
    expect(existsSync(lock)).toBe(false);
    expect(readLock(proof)).toEqual({ ...info(11), token: 't' });
  });

  it("leaves no proof when the lock is gone, or is another run's", () => {
    const lock = lockIn();
    const proof = join(lock, '..', 'RELEASED');
    expect(releaseInto(lock, info(11), proof)).toContain('it was already gone');
    acquireLock(lock, { ...info(11), token: 'theirs' }, { isAlive: alive });
    expect(releaseInto(lock, { ...info(11), token: 'mine' }, proof)).toContain(
      'another run with the same run id',
    );
    expect(existsSync(proof)).toBe(false);
    expect(readLock(lock)).toEqual({ ...info(11), token: 'theirs' });
  });
});

describe('releaseInto after the move (Codex CP1 corrective-3 E1)', () => {
  it("leaves a moved lock that turns out to be another run's where it is, and fails", () => {
    const lock = lockIn();
    const proof = join(lock, '..', 'RELEASED');
    const theirs = JSON.stringify({ ...info(12), token: 'theirs' });
    acquireLock(lock, { ...info(11), token: 'mine' }, { isAlive: alive });
    // As if another run's lock had replaced ours in the instant before the rename.
    const result = releaseInto(lock, { ...info(11), token: 'mine' }, proof, () =>
      writeFileSync(proof, theirs),
    );
    expect(result).toContain("was run-12's, not this run's");
    expect(readFileSync(proof, 'utf8')).toBe(theirs);
    expect(existsSync(lock)).toBe(false);
  });

  it('counts a proof removed by a later run or clean as a release that happened, and throws nothing', () => {
    const lock = lockIn();
    const proof = join(lock, '..', 'RELEASED');
    acquireLock(lock, { ...info(11), token: 'mine' }, { isAlive: alive });
    expect(
      releaseInto(lock, { ...info(11), token: 'mine' }, proof, () => rmSync(proof)),
    ).toBeNull();
    expect(existsSync(lock)).toBe(false);
  });
});

describe('releaseInto when its proof cannot be read back (Codex CP1 corrective-4, finding 2)', () => {
  it('counts the release as done, says why it could not confirm it, and changes nothing', () => {
    const lock = lockIn();
    const proof = join(lock, '..', 'RELEASED');
    acquireLock(lock, { ...info(11), token: 'mine' }, { isAlive: alive });
    const notes: string[] = [];
    const result = releaseInto(
      lock,
      { ...info(11), token: 'mine' },
      proof,
      () => chmodSync(proof, 0o000),
      (message) => notes.push(message),
    );
    chmodSync(proof, 0o644);
    expect(result).toBeNull();
    expect(notes[0]).toContain('could not be read back');
    expect(readLock(proof)).toEqual({ ...info(11), token: 'mine' });
    expect(existsSync(lock)).toBe(false);
  });
});
