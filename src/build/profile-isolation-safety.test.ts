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
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  EVIDENCE_OWNER_FILE,
  ordinaryCleanupTargets,
  prepareEvidenceDir,
  deliverReport,
  runIsolationLifecycle,
  writeEvidenceFile,
  writeReportFile,
} from './profile-isolation-safety';

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function temp(prefix: string): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
  made.push(dir);
  return dir;
}

describe('prepareEvidenceDir (Codex CP1 F5)', () => {
  it('creates <report>.manifests with an ownership marker when there is none', () => {
    const dir = temp('evidence-');
    const evidence = prepareEvidenceDir(join(dir, 'report.json'));
    // This invocation's own folder, inside it (Codex CP1 corrective C5).
    expect(dirname(evidence)).toBe(join(dir, 'report.json.manifests'));
    expect(existsSync(join(dir, 'report.json.manifests', EVIDENCE_OWNER_FILE))).toBe(true);
  });

  // Reversed by Codex CP1 corrective C5: this used to assert that reuse emptied the folder.
  it('reuses a folder it owns, removing nothing in it', () => {
    const dir = temp('evidence-');
    const evidence = prepareEvidenceDir(join(dir, 'report.json'));
    writeFileSync(join(evidence, 'old.txt'), 'old');
    expect(prepareEvidenceDir(join(dir, 'report.json'))).not.toBe(evidence);
    expect(readFileSync(join(evidence, 'old.txt'), 'utf8')).toBe('old');
    expect(existsSync(join(dir, 'report.json.manifests', EVIDENCE_OWNER_FILE))).toBe(true);
  });

  it('refuses an existing folder it does not own, leaving it untouched', () => {
    const dir = temp('evidence-');
    mkdirSync(join(dir, 'report.json.manifests'));
    writeFileSync(join(dir, 'report.json.manifests', 'sentinel.txt'), 'unrelated');
    expect(() => prepareEvidenceDir(join(dir, 'report.json'))).toThrow(
      `${join(dir, 'report.json.manifests')} exists and was not made by profile:isolation`,
    );
    expect(readFileSync(join(dir, 'report.json.manifests', 'sentinel.txt'), 'utf8')).toBe(
      'unrelated',
    );
  });

  it('refuses a manifests path that is a link, and a report folder reached through one', () => {
    const dir = temp('evidence-');
    const elsewhere = temp('evidence-elsewhere-');
    symlinkSync(elsewhere, join(dir, 'report.json.manifests'));
    expect(() => prepareEvidenceDir(join(dir, 'report.json'))).toThrow('is a symbolic link');
    const parent = temp('evidence-parent-');
    symlinkSync(elsewhere, join(parent, 'linked'));
    expect(() => prepareEvidenceDir(join(parent, 'linked', 'report.json'))).toThrow(
      'is reached through a symbolic link',
    );
    expect(existsSync(join(elsewhere, 'report.json.manifests'))).toBe(false);
  });
});

describe('evidence is never erased (Codex CP1 corrective C5)', () => {
  const OWNER_TEXT = 'made by bun run profile:isolation\n';

  it('keeps a note a person added to the evidence folder', () => {
    const dir = temp('evidence-c5-');
    const first = prepareEvidenceDir(join(dir, 'report.json'));
    const note = join(dir, 'report.json.manifests', 'NOTES.txt');
    writeFileSync(note, 'mine');
    writeFileSync(join(first, 'iso-production.txt'), 'earlier evidence');
    const second = prepareEvidenceDir(join(dir, 'report.json'));
    expect(readFileSync(note, 'utf8')).toBe('mine');
    expect(readFileSync(join(first, 'iso-production.txt'), 'utf8')).toBe('earlier evidence');
    expect(second).not.toBe(first);
  });

  it('refuses a folder whose ownership marker is not the one it writes, untouched', () => {
    const dir = temp('evidence-c5-');
    const evidence = join(dir, 'report.json.manifests');
    mkdirSync(evidence);
    writeFileSync(join(evidence, EVIDENCE_OWNER_FILE), 'something else\n');
    writeFileSync(join(evidence, 'keep.txt'), 'unrelated');
    expect(() => prepareEvidenceDir(join(dir, 'report.json'))).toThrow('was not made by');
    expect(readFileSync(join(evidence, 'keep.txt'), 'utf8')).toBe('unrelated');
  });

  it('refuses a report path that is a link before touching earlier evidence', () => {
    const dir = temp('evidence-c5-');
    const first = prepareEvidenceDir(join(dir, 'report.json'));
    writeFileSync(join(first, 'iso-production.txt'), 'earlier evidence');
    const target = join(temp('evidence-c5-target-'), 'elsewhere.json');
    writeFileSync(target, 'keep');
    symlinkSync(target, join(dir, 'report.json'));
    expect(() => prepareEvidenceDir(join(dir, 'report.json'))).toThrow('is a symbolic link');
    expect(readFileSync(join(first, 'iso-production.txt'), 'utf8')).toBe('earlier evidence');
    expect(readFileSync(target, 'utf8')).toBe('keep');
  });

  it('refuses a report path that is a folder', () => {
    const dir = temp('evidence-c5-');
    mkdirSync(join(dir, 'report.json'));
    expect(() => prepareEvidenceDir(join(dir, 'report.json'))).toThrow('is not a file');
    expect(existsSync(join(dir, 'report.json.manifests'))).toBe(false);
  });

  it('writes the exact ownership marker when it creates the folder', () => {
    const dir = temp('evidence-c5-');
    prepareEvidenceDir(join(dir, 'report.json'));
    expect(readFileSync(join(dir, 'report.json.manifests', EVIDENCE_OWNER_FILE), 'utf8')).toBe(
      OWNER_TEXT,
    );
  });

  it('a start-up failure inside the checks still runs the clean, then removes the work folder', async () => {
    const calls: string[] = [];
    const outcome = await runIsolationLifecycle({
      main: async () => {
        throw new Error('listing the checkout failed');
      },
      clean: () => (calls.push('clean'), { exit: 0, stderr: '' }),
      removeWork: () => void calls.push('remove'),
      work: '/work',
    });
    expect(calls).toEqual(['clean', 'remove']);
    expect(outcome.failure).toContain('listing the checkout failed');
  });
});

describe('writeReportFile (Codex CP1 F5)', () => {
  it('writes the report', () => {
    const dir = temp('report-');
    writeReportFile(join(dir, 'report.json'), '{}\n');
    expect(readFileSync(join(dir, 'report.json'), 'utf8')).toBe('{}\n');
  });

  it('refuses a report path that is a link, leaving its target untouched', () => {
    const dir = temp('report-');
    const target = join(temp('report-target-'), 'precious.txt');
    writeFileSync(target, 'precious');
    symlinkSync(target, join(dir, 'report.json'));
    expect(() => writeReportFile(join(dir, 'report.json'), '{}')).toThrow('is a symbolic link');
    expect(readFileSync(target, 'utf8')).toBe('precious');
  });
});

describe('ordinaryCleanupTargets (Codex CP1 F5)', () => {
  it('lists dist/, node_modules/.vite and node_modules/.tmp of a real checkout', () => {
    const checkout = temp('cleanup-');
    mkdirSync(join(checkout, 'node_modules/.vite'), { recursive: true });
    expect(ordinaryCleanupTargets(checkout)).toEqual([
      join(checkout, 'dist'),
      join(checkout, 'node_modules/.vite'),
      join(checkout, 'node_modules/.tmp'),
    ]);
  });

  it('refuses a node_modules that is a link, and a cache that is a link, touching neither', () => {
    const checkout = temp('cleanup-');
    const elsewhere = temp('cleanup-elsewhere-');
    mkdirSync(join(elsewhere, '.vite'));
    writeFileSync(join(elsewhere, '.vite', 'keep.txt'), 'keep');
    symlinkSync(elsewhere, join(checkout, 'node_modules'));
    expect(() => ordinaryCleanupTargets(checkout)).toThrow(
      `${join(checkout, 'node_modules')} is a symbolic link`,
    );
    const checkout2 = temp('cleanup-');
    mkdirSync(join(checkout2, 'node_modules'));
    symlinkSync(join(elsewhere, '.vite'), join(checkout2, 'node_modules/.vite'));
    expect(() => ordinaryCleanupTargets(checkout2)).toThrow(
      `${join(checkout2, 'node_modules/.vite')} is a symbolic link`,
    );
    expect(readFileSync(join(elsewhere, '.vite', 'keep.txt'), 'utf8')).toBe('keep');
  });
});

describe('no repository is removed by the isolation command (Codex CP1 corrective-2 D4)', () => {
  function checkoutWith(plant: (dist: string) => void): string {
    const checkout = temp('ordinary-d4-');
    mkdirSync(join(checkout, 'node_modules', '.vite'), { recursive: true });
    mkdirSync(join(checkout, 'dist'));
    writeFileSync(join(checkout, 'dist', 'index.html'), '<html>');
    plant(join(checkout, 'dist'));
    return checkout;
  }

  it.each([
    ['a folder', (dist: string) => mkdirSync(join(dist, '.git'))],
    ['a file', (dist: string) => writeFileSync(join(dist, '.git'), 'gitdir: /x\n')],
    ['a link', (dist: string) => symlinkSync(temp('ordinary-d4-repo-'), join(dist, '.git'))],
  ])('refuses every ordinary target when one holds .git as %s', (_kind, plant) => {
    const checkout = checkoutWith(plant);
    expect(() => ordinaryCleanupTargets(checkout)).toThrow('repository');
  });

  it('keeps the work folder when it holds a repository', async () => {
    const work = temp('work-d4-');
    mkdirSync(join(work, 'stages', 'x', '.git'), { recursive: true });
    let removed = false;
    const outcome = await runIsolationLifecycle({
      main: async () => {},
      clean: () => ({ exit: 0, stderr: '' }),
      removeWork: () => void (removed = true),
      work,
    });
    expect(removed).toBe(false);
    expect(outcome.cleanupProblem).toContain('repository');
  });

  it('keeps the work folder when the clean kept something', async () => {
    let removed = false;
    const outcome = await runIsolationLifecycle({
      main: async () => {},
      clean: () => ({
        exit: 0,
        stderr:
          'profile:clean — kept /w/stages/abc.removing-x: not provably left by profile:clean; check it by hand\n',
      }),
      removeWork: () => void (removed = true),
      work: '/w',
    });
    expect(removed).toBe(false);
    expect(outcome.cleanupProblem).toContain('kept');
  });
});

describe('runIsolationLifecycle (Codex CP1 F5)', () => {
  function fakes(cleanExit: number, cleanStderr = '') {
    const calls: string[] = [];
    return {
      calls,
      clean: () => {
        calls.push('clean');
        return { exit: cleanExit, stderr: cleanStderr };
      },
      removeWork: () => calls.push('remove-work'),
    };
  }

  it('removes its work folder only after a clean that succeeded', async () => {
    const f = fakes(0);
    const outcome = await runIsolationLifecycle({ main: async () => {}, ...f, work: '/w' });
    expect(f.calls).toEqual(['clean', 'remove-work']);
    expect(outcome).toEqual({ failure: undefined, cleanupProblem: undefined });
  });

  it('keeps everything, and fails, when the clean exits non-zero', async () => {
    const f = fakes(
      1,
      'profile:clean failed: /ns is in use: profile lock /ns/v.lock is held by pid 7',
    );
    const outcome = await runIsolationLifecycle({ main: async () => {}, ...f, work: '/w' });
    expect(f.calls).toEqual(['clean']);
    expect(outcome.cleanupProblem).toBe(
      'profile:clean exited 1 (profile:clean failed: /ns is in use: profile lock /ns/v.lock is held by pid 7); the stages and the work folder /w are kept',
    );
  });

  it('still cleans after main fails or is interrupted, and reports why', async () => {
    const f = fakes(0);
    const controller = new AbortController();
    const outcome = await runIsolationLifecycle({
      main: async () => {
        controller.abort('SIGINT');
        controller.signal.throwIfAborted();
      },
      ...f,
      work: '/w',
    });
    expect(f.calls).toEqual(['clean', 'remove-work']);
    expect(outcome.failure).toBe('SIGINT');
  });
});

describe('writing through temporary files never follows a planted link (review R9)', () => {
  it('writeReportFile leaves a file linked at the old predictable temporary name alone', () => {
    const dir = temp('report-');
    const victim = join(temp('victim-'), 'precious.txt');
    writeFileSync(victim, 'precious');
    const report = join(dir, 'report.json');
    symlinkSync(victim, `${report}.${process.pid}.tmp`);
    writeReportFile(report, '{"ok":true}\n');
    expect(readFileSync(victim, 'utf8')).toBe('precious');
    expect(readFileSync(report, 'utf8')).toBe('{"ok":true}\n');
  });

  it('writeEvidenceFile refuses a link at its name and a name with a folder in it', () => {
    const evidence = prepareEvidenceDir(join(temp('evidence-'), 'report.json'));
    const victim = join(temp('victim-'), 'precious.txt');
    writeFileSync(victim, 'precious');
    symlinkSync(victim, join(evidence, 'root-before.txt'));
    expect(() => writeEvidenceFile(evidence, 'root-before.txt', 'x')).toThrow('is a symbolic link');
    expect(() => writeEvidenceFile(evidence, '../escape.txt', 'x')).toThrow(
      'not a plain file name',
    );
    expect(readFileSync(victim, 'utf8')).toBe('precious');
    writeEvidenceFile(evidence, 'equivalence.txt', 'manifest');
    expect(readFileSync(join(evidence, 'equivalence.txt'), 'utf8')).toBe('manifest');
  });
});

describe('a report folder reached through a link (review R10)', () => {
  it('is refused, and the error names the real path to give instead', () => {
    const real = temp('report-real-');
    const parent = temp('report-parent-');
    symlinkSync(real, join(parent, 'linked'));
    expect(() => writeReportFile(join(parent, 'linked', 'report.json'), '{}')).toThrow(
      `give its real path instead: ${real}`,
    );
  });
});

describe('the report survives a failing clean-up or file write (review R8)', () => {
  it('a work folder that cannot be removed becomes a clean-up problem, not a crash', async () => {
    const outcome = await runIsolationLifecycle({
      main: async () => {},
      clean: () => ({ exit: 0, stderr: '' }),
      removeWork: () => {
        throw new Error('EACCES: permission denied');
      },
      work: '/work',
    });
    expect(outcome.cleanupProblem).toBe(
      'could not remove the work folder /work: EACCES: permission denied',
    );
  });

  it('prints the report before writing it, and reports a write failure instead of throwing', () => {
    const order: string[] = [];
    const error = deliverReport('{"ok":true}', '/report.json', {
      print: () => order.push('print'),
      write: () => {
        order.push('write');
        throw new Error('EROFS: read-only file system');
      },
    });
    expect(order).toEqual(['print', 'write']);
    expect(error).toBe('could not write the report /report.json: EROFS: read-only file system');
    expect(deliverReport('{}', undefined, { print: () => {}, write: () => {} })).toBeUndefined();
  });
});
