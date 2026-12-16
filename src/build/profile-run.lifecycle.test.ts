/**
 * profile-run.lifecycle.test.ts — what a run leaves behind when it ends badly (Codex CP1
 * corrective C3, C4 and C7).
 *
 * C3: only a run that completed is servable, even when its marker could not be withdrawn.
 * C4: the run's own report and logs are never written through a link a step planted.
 * C7: a runner that dies (SIGKILL, in a real child process) never leaves a child it had
 * not registered writing into the stage, never lets recovery displace a live writer, and
 * never leaves output that can be reused.
 *
 * Every interleaving is forced by the runner itself at a seam, or by a file the test
 * writes; the only waits are for conditions the test brings about.
 */
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanNamespace } from './profile-clean';
import { requiredPackageFiles } from './profile-deps.fixture';
import { acquireLock, processGroupIsAlive, processIsAlive, readLock } from './profile-lock';
import { hashTree, readMarker, verifyServable } from './profile-manifest';
import { runDirName } from './profile-stage-paths';
import {
  gitEnvFree,
  namespaceFor,
  registryProfileSource,
  runProfile,
  type RunProfileOptions,
} from './profile-run';
import { profileById } from './profiles';

const NODE = process.execPath;
const made: string[] = [];
const releases: string[] = [];
afterEach(() => {
  for (const release of releases.splice(0)) writeFileSync(release, '');
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function temp(prefix: string): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
  made.push(dir);
  return dir;
}

function write(root: string, files: Record<string, string>): void {
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), body);
  }
}

const FILES = ['course.json', 'lo-config/lo-00-example/lo.json', 'src/main.tsx'];
const BUILD = [
  NODE,
  '-e',
  "const fs=require('fs');fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html','<html>')",
];

function setUp(overrides: Partial<RunProfileOptions> = {}): RunProfileOptions {
  const checkoutRoot = temp('lifecycle-checkout-');
  write(checkoutRoot, {
    'course.json': '{"languageCode":"es"}',
    'lo-config/lo-00-example/lo.json': '{}',
    'src/main.tsx': 'export {};',
    ...requiredPackageFiles(),
  });
  return {
    checkoutRoot,
    profile: registryProfileSource(checkoutRoot, FILES, profileById('ltr-es')),
    env: { PROFILE_BUILD_DIR: temp('lifecycle-base-'), PATH: process.env.PATH },
    checkoutFiles: FILES,
    steps: [BUILD],
    log: () => {},
    ...overrides,
  };
}

const sha = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex');

/** A step, run in the stage, that does `body` with fs in scope. */
const step = (body: string) => [NODE, '-e', `const fs=require('fs');${body}`];

/** Waits for a condition the test itself brings about; no fixed delays. */
async function waitFor(condition: () => boolean): Promise<void> {
  while (!condition()) await new Promise((resolve) => setTimeout(resolve, 5));
}

describe('only a completed run is servable (Codex CP1 corrective C3)', () => {
  it('a run whose report.json cannot be written is not servable', async () => {
    const options = setUp({ afterBuild: [step("fs.mkdirSync('../report.json')")] });
    const report = await runProfile(options);
    expect(
      verifyServable(report.variantDir, report.runId!, join(report.stageRoot!, 'dist')),
    ).not.toEqual([]);
    expect(report.ok).toBe(false);
  });

  it('a run that completed is servable, and stays so once its lock is gone', async () => {
    const report = await runProfile(setUp());
    expect(report.ok).toBe(true);
    expect(readLock(report.lockPath)).toBeNull();
    expect(
      verifyServable(report.variantDir, report.runId!, join(report.stageRoot!, 'dist')),
    ).toEqual([]);
  });
});

describe('a failed finalisation never authorises reuse (Codex CP1 corrective-2 D1)', () => {
  /** verifyServable as a new process sees it. */
  function freshReader(variantDir: string, runId: string, dist: string): string[] {
    const module = join(__dirname, 'profile-manifest.ts');
    const script =
      `import { verifyServable } from ${JSON.stringify(module)};` +
      `console.log(JSON.stringify(verifyServable(...JSON.parse(process.argv[1]))));`;
    const out = execFileSync('bun', ['-e', script, JSON.stringify([variantDir, runId, dist])], {
      encoding: 'utf8',
      env: gitEnvFree(process.env),
    });
    return JSON.parse(out) as string[];
  }

  it('lock gone and variant read-only after RUN-COMPLETE: the run fails and is not servable', async () => {
    const options = setUp();
    const { lockPath, variantDir } = namespaceFor(options);
    const report = await runProfile({
      ...options,
      onFinalise: () => {
        rmSync(lockPath);
        chmodSync(variantDir, 0o500);
      },
    });
    chmodSync(variantDir, 0o700);
    const dist = join(report.stageRoot!, 'dist');
    expect(verifyServable(variantDir, report.runId!, dist)).not.toEqual([]);
    expect(freshReader(variantDir, report.runId!, dist)).not.toEqual([]);
    expect(report.ok).toBe(false);
    expect(report.error).toContain('already gone');
  });

  it('control: the same run without the fault is servable, in-process and afresh', async () => {
    const report = await runProfile(setUp());
    const dist = join(report.stageRoot!, 'dist');
    expect(report.ok).toBe(true);
    expect(verifyServable(report.variantDir, report.runId!, dist)).toEqual([]);
    expect(freshReader(report.variantDir, report.runId!, dist)).toEqual([]);
  });
});

describe('a release hands the variant over once, and never touches it again (Codex CP1 corrective-3 E1)', () => {
  /** Runs `runProfile` to completion in a separate, uninstrumented Bun process. */
  function runElsewhere(options: RunProfileOptions): {
    ok: boolean;
    runId: string;
    stageRoot: string;
  } {
    const dir = temp('lifecycle-e1-');
    const script = join(dir, 'b.ts');
    writeFileSync(
      script,
      `import { runProfile } from ${JSON.stringify(join(__dirname, 'profile-run.ts'))};\n` +
        `const report = await runProfile(JSON.parse(process.argv[2]));\n` +
        `process.stdout.write(JSON.stringify(report));\n`,
    );
    const out = execFileSync('bun', [script, JSON.stringify({ ...options, log: undefined })], {
      encoding: 'utf8',
      env: gitEnvFree(process.env),
    });
    return JSON.parse(out) as { ok: boolean; runId: string; stageRoot: string };
  }

  it('a next run that completes while the first is releasing keeps its proof and stays servable', async () => {
    const options = setUp({ dependencyCopy: 'full-copy' });
    const { lockPath, variantDir } = namespaceFor(options);
    let b: { ok: boolean; runId: string; stageRoot: string } | undefined;
    let proofOfB: Buffer[] = [];
    const a = await runProfile({
      ...options,
      afterReleaseMove: () => {
        b = runElsewhere(options); // B acquires normally and runs to completion meanwhile
        proofOfB = readdirSync(variantDir, { recursive: true, withFileTypes: true })
          .filter((entry) => entry.name === 'RELEASED')
          .map((entry) => readFileSync(join(entry.parentPath, entry.name)));
      },
    });
    expect(b?.ok).toBe(true);
    expect(proofOfB.length).toBe(1);
    const after = readdirSync(variantDir, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.name === 'RELEASED')
      .map((entry) => readFileSync(join(entry.parentPath, entry.name)));
    expect(after).toEqual(proofOfB); // byte-identical, and still the only one
    expect(existsSync(lockPath)).toBe(false);
    expect(verifyServable(variantDir, b!.runId, join(b!.stageRoot, 'dist'))).toEqual([]);
    expect(a.error ?? '').not.toContain('replaced');
  });

  it('once its lock has been moved, a failing release changes nothing in the variant', async () => {
    const options = setUp();
    const { variantDir } = namespaceFor(options);
    let before: [string, string][] = [];
    const report = await runProfile({
      ...options,
      afterReleaseMove: () => {
        // The moved file turns out to be another run's lock; the variant is no longer ours.
        const proof = readdirSync(variantDir, { recursive: true, withFileTypes: true }).find(
          (entry) => entry.name === 'RELEASED',
        )!;
        writeFileSync(
          join(proof.parentPath, proof.name),
          JSON.stringify({ pid: 1, runId: 'run-next', startedAt: 'now', token: 'next' }),
        );
        before = [...hashTree(variantDir, { withDirs: true })];
      },
    });
    expect([...hashTree(variantDir, { withDirs: true })]).toEqual(before);
    expect(report.ok).toBe(false);
    expect(report.error).toContain("was run-next's, not this run's");
  });

  it('a clean that succeeds while the first run is releasing leaves the namespace clean, with no exception', async () => {
    const options = setUp({ dependencyCopy: 'full-copy' });
    const { namespace, base } = namespaceFor(options);
    let cleaned: unknown;
    let outcome: unknown;
    try {
      await runProfile({
        ...options,
        afterReleaseMove: () => {
          cleaned = cleanNamespace({
            checkoutRoot: options.checkoutRoot,
            env: options.env,
          }).removed;
        },
      });
      outcome = 'returned a report';
    } catch (error) {
      outcome = error;
    }
    expect(cleaned).toBe(namespace);
    expect(outcome).toBe('returned a report');
    expect(existsSync(namespace)).toBe(false);
    expect(readdirSync(base)).toEqual([]);
  });
});

describe("the run's report and logs never follow a planted link (Codex CP1 corrective C4)", () => {
  it('a symbolic link at report.json into the checkout: checkout unchanged, run failed', async () => {
    const options = setUp();
    const course = join(options.checkoutRoot, 'course.json');
    const before = sha(course);
    const plant = step(`fs.symlinkSync(${JSON.stringify(course)}, '../report.json')`);
    const report = await runProfile({ ...options, afterBuild: [plant] });
    expect(sha(course)).toBe(before);
    expect(report.ok).toBe(false);
    expect(report.error).toContain('report.json');
    expect(
      verifyServable(report.variantDir, report.runId!, join(report.stageRoot!, 'dist')),
    ).not.toEqual([]);
  });

  it('a hard link at report.json to a checkout file: checkout unchanged, report its own file', async () => {
    const options = setUp();
    const course = join(options.checkoutRoot, 'course.json');
    const before = sha(course);
    const plant = step(`fs.linkSync(${JSON.stringify(course)}, '../report.json')`);
    const report = await runProfile({ ...options, afterBuild: [plant] });
    expect(sha(course)).toBe(before);
    const onDisk = join(report.runDir!, 'report.json');
    expect(lstatSync(onDisk).nlink).toBe(1);
    expect(JSON.parse(readFileSync(onDisk, 'utf8')).runId).toBe(report.runId);
  });

  it('a link at report.json and a replaced lock: neither write follows it', async () => {
    const options = setUp();
    const course = join(options.checkoutRoot, 'course.json');
    const before = sha(course);
    const plant = step(`fs.symlinkSync(${JSON.stringify(course)}, '../report.json')`);
    const replacement = { pid: process.pid, runId: 'run-replacement', startedAt: 'now' };
    const report = await runProfile({
      ...options,
      afterBuild: [plant],
      onFinalise: () => writeFileSync(namespaceFor(options).lockPath, JSON.stringify(replacement)),
    });
    expect(sha(course)).toBe(before);
    expect(report.ok).toBe(false);
    expect(report.error).toContain('was not released');
  });

  it("a link at the next step's log file: checkout unchanged, run failed", async () => {
    const options = setUp();
    const course = join(options.checkoutRoot, 'course.json');
    const before = sha(course);
    const plant = step(`fs.symlinkSync(${JSON.stringify(course)}, '../logs/after-1.log')`);
    const report = await runProfile({ ...options, afterBuild: [plant, step("console.log('x')")] });
    expect(sha(course)).toBe(before);
    expect(report.ok).toBe(false);
  });

  it('a logs folder replaced by a link into the checkout: nothing written there', async () => {
    const options = setUp();
    const swap = step(
      `fs.rmSync('../logs',{recursive:true});fs.symlinkSync(${JSON.stringify(options.checkoutRoot)}, '../logs')`,
    );
    const report = await runProfile({ ...options, afterBuild: [swap, step("console.log('x')")] });
    expect(existsSync(join(options.checkoutRoot, 'after-1.log'))).toBe(false);
    expect(report.ok).toBe(false);
  });
});

describe('a failing dependency copy keeps its own error (review follow-up to C7)', () => {
  it('reports why the copy failed even when the lock cannot be updated afterwards', async () => {
    let calls = 0;
    const report = await runProfile(
      setUp({
        dependencyExec: () => ({ status: 1, stderr: 'disk full' }),
        lockUpdate: () => {
          calls += 1;
          if (calls > 1) throw new Error('lock vanished');
        },
      }),
    );
    expect(report.ok).toBe(false);
    expect(report.error).toContain('Copying dependencies failed');
    expect(report.error).toContain('lock vanished');
  });
});

describe('records are never written or withdrawn through a replaced folder (Codex CP1 corrective-2 D2)', () => {
  const AT = new Date('2026-12-15T13:00:00.000Z');
  const RUN_ID = runDirName(AT, process.pid);

  /** A folder laid out like a variant of this run: a BUILD-OK sentinel and a matching dist/. */
  function decoy(dir: string): void {
    write(dir, {
      'BUILD-OK': "sentinel: not the stage tool's",
      [`${RUN_ID}/root/dist/index.html`]: '<html>',
    });
  }

  /** A build step that moves its variant aside and puts a link to `target` in its place. */
  const swapVariantFor = (variantDir: string, target: string) =>
    step(
      `fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html','<html>');` +
        `fs.renameSync(${JSON.stringify(variantDir)}, ${JSON.stringify(`${variantDir}.aside`)});` +
        `fs.symlinkSync(${JSON.stringify(target)}, ${JSON.stringify(variantDir)})`,
    );

  const snapshot = (dir: string) => [...hashTree(dir, { withDirs: true })];

  it('a variant swapped for a link into the checkout: the checkout is unchanged', async () => {
    const options = setUp({ now: () => AT });
    const target = join(options.checkoutRoot, 'decoy-variant');
    decoy(target);
    const before = snapshot(options.checkoutRoot);
    const { variantDir } = namespaceFor(options);
    const report = await runProfile({ ...options, steps: [swapVariantFor(variantDir, target)] });
    expect(snapshot(options.checkoutRoot)).toEqual(before);
    expect(report.ok).toBe(false);
    expect(report.error).toContain('was replaced');
    // The namespace was not replaced, so the run's own lock there is released.
    expect(readLock(namespaceFor(options).lockPath)).toBeNull();
  });

  it('a namespace swapped for a link to a copy holding its lock: the copy is unchanged', async () => {
    const options = setUp({ now: () => AT });
    const { namespace, variant } = namespaceFor(options);
    const target = join(options.checkoutRoot, 'decoy-namespace');
    decoy(join(target, variant));
    const swap = step(
      `fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html','<html>');` +
        `fs.copyFileSync(${JSON.stringify(`${namespace}/${variant}.lock`)}, ${JSON.stringify(`${target}/${variant}.lock`)});` +
        `fs.renameSync(${JSON.stringify(namespace)}, ${JSON.stringify(`${namespace}.aside`)});` +
        `fs.symlinkSync(${JSON.stringify(target)}, ${JSON.stringify(namespace)})`,
    );
    const lockCopy = join(target, `${variant}.lock`);
    const report = await runProfile({ ...options, steps: [swap] });
    // The lock copy is written by the step itself; nothing of the run's may touch it.
    expect(existsSync(lockCopy)).toBe(true);
    expect(readFileSync(join(target, variant, 'BUILD-OK'), 'utf8')).toBe(
      "sentinel: not the stage tool's",
    );
    expect(report.ok).toBe(false);
    expect(report.error).toContain('was replaced');
  });

  it('a variant swapped for a link to a sibling variant: the sibling is unchanged', async () => {
    const options = setUp({ now: () => AT });
    const sibling = await runProfile({
      ...options,
      now: () => new Date('2026-12-15T12:00:00.000Z'),
      env: { ...options.env, BASE_URL: '/course/' },
    });
    expect(sibling.ok).toBe(true);
    decoy(sibling.variantDir);
    const before = snapshot(sibling.variantDir);
    const { variantDir } = namespaceFor(options);
    const report = await runProfile({
      ...options,
      steps: [swapVariantFor(variantDir, sibling.variantDir)],
    });
    expect(snapshot(sibling.variantDir)).toEqual(before);
    expect(report.ok).toBe(false);
    expect(report.error).toContain('was replaced');
  });
});

describe('a stage whose root or tmp is replaced is never used again (Codex CP1 corrective-3 E2)', () => {
  /** verifyServable as a new process sees it. */
  function freshReader(variantDir: string, runId: string, dist: string): string[] {
    const module = join(__dirname, 'profile-manifest.ts');
    const script =
      `import { verifyServable } from ${JSON.stringify(module)};` +
      `console.log(JSON.stringify(verifyServable(...JSON.parse(process.argv[1]))));`;
    const out = execFileSync('bun', ['-e', script, JSON.stringify([variantDir, runId, dist])], {
      encoding: 'utf8',
      env: gitEnvFree(process.env),
    });
    return JSON.parse(out) as string[];
  }

  it.each([['root'], ['tmp']])(
    '%s swapped for a link to the checkout: no later child starts, the checkout is unchanged',
    async (swapped) => {
      const options = setUp();
      // The checkout holds the very bytes the build makes, so only the path can tell.
      write(options.checkoutRoot, { 'dist/index.html': '<html>' });
      const before = [...hashTree(options.checkoutRoot, { withDirs: true })];
      const ran = join(temp('lifecycle-e2-'), 'later-child-ran');
      const swap = step(
        "fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html','<html>');" +
          `fs.renameSync('../${swapped}','../${swapped}.aside');` +
          `fs.symlinkSync(${JSON.stringify(options.checkoutRoot)}, '../${swapped}')`,
      );
      const later = step(
        `fs.writeFileSync(${JSON.stringify(ran)}, 'yes');` +
          "fs.writeFileSync('cwdfile','x');" +
          "fs.writeFileSync(require('path').join(process.env.TMPDIR,'tmpfile'),'x')",
      );
      const report = await runProfile({ ...options, steps: [swap, later], afterBuild: [later] });
      expect([...hashTree(options.checkoutRoot, { withDirs: true })]).toEqual(before);
      expect(existsSync(ran)).toBe(false);
      expect(report.ok).toBe(false);
      expect(report.error).toContain('was replaced');
      const dist = join(report.stageRoot!, 'dist');
      expect(verifyServable(report.variantDir, report.runId!, dist)).not.toEqual([]);
      expect(freshReader(report.variantDir, report.runId!, dist)).not.toEqual([]);
    },
  );

  it('a completed stage whose root is later replaced by a matching copy is refused by a fresh reader', async () => {
    const report = await runProfile(setUp());
    expect(report.ok).toBe(true);
    const root = report.stageRoot!;
    const copy = join(temp('lifecycle-e2-copy-'), 'root');
    write(copy, { 'dist/index.html': '<html>' });
    renameSync(root, `${root}.aside`);
    symlinkSync(copy, root);
    const dist = join(root, 'dist');
    expect(verifyServable(report.variantDir, report.runId!, dist)).not.toEqual([]);
    expect(freshReader(report.variantDir, report.runId!, dist)).not.toEqual([]);
  });
});

describe('a completed stage redirected through an ancestor is never reused (Codex CP1 corrective-4, finding 1)', () => {
  function freshReader(variantDir: string, runId: string, dist: string): string[] {
    const module = join(__dirname, 'profile-manifest.ts');
    const script =
      `import { verifyServable } from ${JSON.stringify(module)};` +
      `console.log(JSON.stringify(verifyServable(...JSON.parse(process.argv[1]))));`;
    const out = execFileSync('bun', ['-e', script, JSON.stringify([variantDir, runId, dist])], {
      encoding: 'utf8',
      env: gitEnvFree(process.env),
    });
    return JSON.parse(out) as string[];
  }

  /** A completed run, its reader arguments saved, and both readers agreeing it is servable. */
  async function completed() {
    const options = setUp({ dependencyCopy: 'full-copy' });
    const report = await runProfile(options);
    expect(report.ok).toBe(true);
    const args: [string, string, string] = [
      report.variantDir,
      report.runId!,
      join(report.stageRoot!, 'dist'),
    ];
    expect(verifyServable(...args)).toEqual([]);
    expect(freshReader(...args)).toEqual([]);
    return { options, report, args };
  }

  /** Moves `folder` into the checkout, byte for byte, and leaves a link in its place. */
  function redirect(folder: string, checkoutRoot: string): string {
    const moved = join(checkoutRoot, `moved-${folder.split('/').pop()}`);
    renameSync(folder, moved);
    symlinkSync(moved, folder);
    return moved;
  }

  it('control: the untouched completed stage stays servable for both readers', async () => {
    const { args } = await completed();
    expect(verifyServable(...args)).toEqual([]);
    expect(freshReader(...args)).toEqual([]);
  });

  it.each([
    ['the variant', (report: { variantDir: string; namespace: string }) => report.variantDir],
    ['the namespace', (report: { variantDir: string; namespace: string }) => report.namespace],
  ])('refuses it after %s is moved into the checkout and linked back', async (_name, which) => {
    const { options, report, args } = await completed();
    redirect(which(report), options.checkoutRoot);
    expect(verifyServable(...args)).not.toEqual([]);
    expect(freshReader(...args)).not.toEqual([]);
  });

  it('refuses it after the staging base is moved into the checkout and linked back', async () => {
    const { options, args } = await completed();
    redirect(options.env.PROFILE_BUILD_DIR!, options.checkoutRoot);
    expect(verifyServable(...args)).not.toEqual([]);
    expect(freshReader(...args)).not.toEqual([]);
  });
});

describe('a release that happened is reported as one, even if its proof cannot be read back (Codex CP1 corrective-4, finding 2)', () => {
  function freshReader(variantDir: string, runId: string, dist: string): string[] {
    const module = join(__dirname, 'profile-manifest.ts');
    const script =
      `import { verifyServable } from ${JSON.stringify(module)};` +
      `console.log(JSON.stringify(verifyServable(...JSON.parse(process.argv[1]))));`;
    const out = execFileSync('bun', ['-e', script, JSON.stringify([variantDir, runId, dist])], {
      encoding: 'utf8',
      env: gitEnvFree(process.env),
    });
    return JSON.parse(out) as string[];
  }

  it('a one-off read failure of the moved proof: success, with a note, and every view agrees', async () => {
    const options = setUp();
    const { lockPath, variantDir } = namespaceFor(options);
    let proof = '';
    let proofBytes: Buffer | undefined;
    const report = await runProfile({
      ...options,
      afterReleaseMove: () => {
        const entry = readdirSync(variantDir, { recursive: true, withFileTypes: true }).find(
          (candidate) => candidate.name === 'RELEASED',
        )!;
        proof = join(entry.parentPath, entry.name);
        proofBytes = readFileSync(proof);
        chmodSync(proof, 0o000); // the read back fails once; the bytes stay as they are
      },
    });
    chmodSync(proof, 0o644); // the fault has passed
    const dist = join(report.stageRoot!, 'dist');
    const onDisk = JSON.parse(readFileSync(join(report.runDir!, 'report.json'), 'utf8'));
    expect(report.ok).toBe(true);
    expect(report.releaseNote).toContain('could not be read back');
    expect(onDisk.ok).toBe(true);
    expect(readFileSync(proof)).toEqual(proofBytes);
    expect(existsSync(lockPath)).toBe(false);
    expect(verifyServable(report.variantDir, report.runId!, dist)).toEqual([]);
    expect(freshReader(report.variantDir, report.runId!, dist)).toEqual([]);
  });
});

describe('a run reported ok is servable: dist/ is checked after the last step too (lifecycle review, within finding 2)', () => {
  it('a last after-build step that changes dist/ fails the run, and nothing is reusable', async () => {
    const options = setUp();
    const tamperLast = step("fs.writeFileSync('dist/extra.txt','late')");
    const report = await runProfile({
      ...options,
      afterBuild: [step("console.log('ok')"), tamperLast],
    });
    const dist = join(report.stageRoot!, 'dist');
    const servable = verifyServable(report.variantDir, report.runId!, dist);
    // The returned outcome and the reader agree: both say no.
    expect(report.ok).toBe(false);
    expect(servable).not.toEqual([]);
    expect(report.error).toContain('added extra.txt');
  });
});

// ---------------------------------------------------------------------------------------
// C7: a real runner, in its own process, killed outright at a chosen point.

const RUN_MODULE = join(__dirname, 'profile-run.ts');

/**
 * Starts `runProfile` in a child Bun process with `options`, and `seams` (TypeScript
 * source of an object literal) mixed in. Resolves when the runner process has exited.
 */
function runnerProcess(options: RunProfileOptions, seams: string): Promise<number | null> {
  return startRunner(options, seams).exited;
}

/** As `runnerProcess`, also giving the runner's process, so the test can kill it itself. */
function startRunner(
  options: RunProfileOptions,
  seams: string,
): { child: ReturnType<typeof spawn>; exited: Promise<number | null> } {
  const dir = temp('lifecycle-runner-');
  const script = join(dir, 'runner.ts');
  const plain = { ...options, log: undefined };
  writeFileSync(
    script,
    `import { spawnSync } from 'node:child_process';
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { runProfile } from ${JSON.stringify(RUN_MODULE)};
const options = JSON.parse(process.argv[2]);
void spawnSync; void writeFileSync; void existsSync; void mkdirSync;
await runProfile({ ...options, ...(${seams}) });
`,
  );
  const child = spawn('bun', [script, JSON.stringify(plain)], {
    stdio: 'ignore',
    env: gitEnvFree(process.env),
  });
  return { child, exited: new Promise((resolve) => child.on('exit', (code) => resolve(code))) };
}

describe('a runner killed outright (Codex CP1 corrective C7)', () => {
  it('before its build step is registered: the step never runs, and recovery is safe', async () => {
    const options = setUp();
    const pgidFile = join(temp('lifecycle-pgid-'), 'pgid');
    const sentinel = join(temp('lifecycle-sentinel-'), 'ran');
    const steps = [step(`fs.writeFileSync(${JSON.stringify(sentinel)}, 'ran')`)];
    // The runner dies at the very point it records the step's process group.
    await runnerProcess(
      { ...options, steps },
      `{ lockUpdate: (_path, info) => { if (info.pgid) { writeFileSync(${JSON.stringify(pgidFile)}, String(info.pgid)); process.kill(process.pid, 'SIGKILL'); } } }`,
    );
    const pgid = Number(readFileSync(pgidFile, 'utf8'));
    await waitFor(() => !processGroupIsAlive(pgid));
    expect(existsSync(sentinel)).toBe(false);
    const { lockPath } = namespaceFor(options);
    const stale = readLock(lockPath)!;
    expect(processIsAlive(stale.pid)).toBe(false);
    expect(stale.pgid).toBeUndefined();
    // Nothing of it can be running, so the ordinary reclaim may take the lock.
    expect(() =>
      acquireLock(
        lockPath,
        { pid: process.pid, runId: 'run-next', startedAt: 'now' },
        {
          reclaimStale: true,
        },
      ),
    ).not.toThrow();
  });

  it('while its dependency copy runs: no recovery displaces the copy, and nothing is reusable', async () => {
    const options = setUp();
    const release = join(temp('lifecycle-release-'), 'go');
    releases.push(release);
    const orphan = join(temp('lifecycle-orphan-'), 'wrote');
    // The copy kills its runner, then goes on writing into the stage until released.
    const copy =
      `kill -9 $PPID; while [ ! -e ${JSON.stringify(release)} ]; do sleep 0.02; done; ` +
      `echo late > "$1/late.txt"; echo done > ${JSON.stringify(orphan)}`;
    await runnerProcess(
      options,
      `{ dependencyExec: (_c, args) => { spawnSync('/bin/sh', ['-c', ${JSON.stringify(copy)}, 'sh', args[args.length - 1]]); return { status: 1, stderr: '' }; } }`,
    );
    const { lockPath, variantDir } = namespaceFor(options);
    const holder = readLock(lockPath)!;
    expect(processIsAlive(holder.pid)).toBe(false);
    // The copy is still writing: neither a clean nor a reclaim may take its stage away.
    expect(() =>
      cleanNamespace({ checkoutRoot: options.checkoutRoot, env: options.env }),
    ).toThrow();
    expect(() =>
      acquireLock(
        lockPath,
        { pid: process.pid, runId: 'run-next', startedAt: 'now' },
        {
          reclaimStale: true,
        },
      ),
    ).toThrow();
    expect(readLock(lockPath)).toEqual(holder);
    writeFileSync(release, '');
    await waitFor(() => existsSync(orphan));
    expect(readMarker(variantDir)).toBeNull();
  });

  it('during a step after the build: the step keeps its lock, and its output is never reusable', async () => {
    const options = setUp();
    const release = join(temp('lifecycle-release-'), 'go');
    releases.push(release);
    const pgidFile = join(temp('lifecycle-pgid-'), 'pgid');
    const started = join(temp('lifecycle-started-'), 'started');
    const hold = step(
      `fs.writeFileSync(${JSON.stringify(started)}, 'running');` +
        `const t=setInterval(()=>{if(fs.existsSync(${JSON.stringify(release)}))clearInterval(t)},10)`,
    );
    // The runner is killed once the step is really running. (Killing it from the seam,
    // straight after it lets the step go, raced the asynchronous write of that go: under
    // load the step sometimes never started, which is safe but not what this tests.)
    const runner = startRunner(
      { ...options, afterBuild: [hold] },
      `{ onStepStart: (kind, _i, pgid) => { if (kind === 'after') writeFileSync(${JSON.stringify(pgidFile)}, String(pgid)); } }`,
    );
    await waitFor(() => existsSync(started));
    runner.child.kill('SIGKILL');
    await runner.exited;
    const pgid = Number(readFileSync(pgidFile, 'utf8'));
    const { lockPath, variantDir } = namespaceFor(options);
    const dist = () => join(variantDir, readLock(lockPath)!.runId, 'root', 'dist');
    expect(readMarker(variantDir)).not.toBeNull(); // the build itself had finished
    // The browser step still runs: its group keeps the lock live, so nothing displaces it.
    expect(processGroupIsAlive(pgid)).toBe(true);
    expect(() => cleanNamespace({ checkoutRoot: options.checkoutRoot, env: options.env })).toThrow(
      'is in use',
    );
    const runId = readLock(lockPath)!.runId;
    const distDir = dist();
    expect(verifyServable(variantDir, runId, distDir)).not.toEqual([]);
    writeFileSync(release, '');
    await waitFor(() => !processGroupIsAlive(pgid));
    // Its runner never finished it: a stale lock does not make it complete.
    expect(verifyServable(variantDir, runId, distDir)).not.toEqual([]);
  });
});
