import { execFileSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { requiredPackageFiles } from './profile-deps.fixture';
import { processGroupIsAlive, readLock } from './profile-lock';
import { hashTree, readMarker, verifyServable } from './profile-manifest';
import { cleanNamespace, cleaningGuardPath } from './profile-clean';
import {
  gitEnvFree,
  listCheckoutFiles,
  listTreeFiles,
  namespaceFor,
  registryProfileSource,
  runProfile,
  type RunProfileOptions,
} from './profile-run';
import { profileById } from './profiles';

const NODE = process.execPath;

const made: string[] = [];
afterEach(() => {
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

/** A "build" that writes index.html, copies course.json and records the environment it saw. */
const BUILD = [
  NODE,
  '-e',
  "const fs=require('fs');fs.mkdirSync('dist',{recursive:true});" +
    "fs.writeFileSync('dist/index.html','<html>');" +
    "fs.copyFileSync('course.json','dist/course.json');" +
    "fs.writeFileSync('dist/env.json',JSON.stringify(process.env));",
];
const FAIL = [NODE, '-e', "console.error('course.json is invalid');process.exit(3)"];

function fakeCheckout(): string {
  const root = temp('profile-run-checkout-');
  write(root, {
    'course.json': '{"languageCode":"es"}',
    'lo-config/lo-00-example/lo.json': '{}',
    'public/images/lo-00-example/hero.svg': '<svg/>',
    'public/logo.svg': '<svg/>',
    'src/main.tsx': 'export {};',
    'profiles/rtl-ar/course.json': '{"languageCode":"ar"}',
    'profiles/rtl-ar/lo-config/lo-00-example/lo.json': '{}',
    ...requiredPackageFiles(),
    'node_modules/vite/bin/vite.js': '',
    'node_modules/.vite/deps.json': '{}',
  });
  mkdirSync(join(root, 'node_modules/.bin'));
  symlinkSync('../vite/bin/vite.js', join(root, 'node_modules/.bin/vite'));
  return root;
}

const CHECKOUT_FILES = [
  'course.json',
  'lo-config/lo-00-example/lo.json',
  'profiles/rtl-ar/course.json',
  'profiles/rtl-ar/lo-config/lo-00-example/lo.json',
  'public/images/lo-00-example/hero.svg',
  'public/logo.svg',
  'src/main.tsx',
];

/** verifyServable as a new process sees it: nothing carried over from this one. */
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

function setUp(overrides: Partial<RunProfileOptions> = {}): RunProfileOptions {
  const checkoutRoot = fakeCheckout();
  const base = temp('profile-run-base-');
  return {
    checkoutRoot,
    profile: registryProfileSource(checkoutRoot, CHECKOUT_FILES, profileById('ltr-es')),
    env: { PROFILE_BUILD_DIR: base, PATH: process.env.PATH, SHOWCASE: '1' },
    checkoutFiles: CHECKOUT_FILES,
    steps: [BUILD],
    log: () => {},
    ...overrides,
  };
}

describe('runProfile', () => {
  it('stages shared files and the overlay, copies dependencies, builds and marks success', async () => {
    const options = setUp();
    const report = await runProfile(options);
    expect(report.ok).toBe(true);
    const stage = report.stageRoot!;
    expect(readFileSync(join(stage, 'course.json'), 'utf8')).toBe('{"languageCode":"es"}');
    expect(existsSync(join(stage, 'public/images/lo-00-example/hero.svg'))).toBe(true);
    expect(existsSync(join(stage, 'profiles'))).toBe(false);
    expect(readdirSync(join(stage, 'node_modules'))).not.toContain('.vite');
    expect(report.dependencies?.method).toMatch(/^(clone|clone-unverified|full-copy)$/);
    expect(report.layoutProblems).toEqual([]);
    expect(report.files).toEqual({ shared: 2, overlay: 3 });
    const marker = readMarker(report.variantDir);
    expect(marker?.runId).toBe(report.runId);
    expect([...marker!.manifest.keys()]).toEqual(['course.json', 'env.json', 'index.html']);
    expect(readLock(report.lockPath)).toBeNull();
    expect(JSON.parse(readFileSync(join(report.runDir!, 'report.json'), 'utf8')).ok).toBe(true);
  });

  it('gives the build the allow-listed environment: own TMPDIR, explicit DEBUG, no SHOWCASE', async () => {
    const report = await runProfile(setUp());
    const env = JSON.parse(readFileSync(join(report.stageRoot!, 'dist/env.json'), 'utf8'));
    expect(env.TMPDIR).toBe(join(report.runDir!, 'tmp'));
    expect(env.DEBUG).toBe('1');
    expect(env.LC_PROFILE).toBe('ltr-es');
    expect(env.E2E_DIST_DIR).toBe(join(report.stageRoot!, 'dist'));
    expect(env).not.toHaveProperty('SHOWCASE');
    expect(env).not.toHaveProperty('PROFILE_BUILD_DIR');
    expect(report.variant).toMatch(/^ltr-es__base-dot__serve-root__debug__/);
  });

  it('builds another profile from its own folder, with none of the root lessons', async () => {
    const options = setUp();
    const report = await runProfile({
      ...options,
      profile: registryProfileSource(options.checkoutRoot, CHECKOUT_FILES, profileById('rtl-ar')),
    });
    expect(report.ok).toBe(true);
    expect(readFileSync(join(report.stageRoot!, 'course.json'), 'utf8')).toContain('"ar"');
    expect(existsSync(join(report.stageRoot!, 'public/images/lo-00-example'))).toBe(false);
  });

  it('runs the steps after the build only once the marker is verified', async () => {
    const record = [NODE, '-e', "require('fs').writeFileSync('after.txt','ran')"];
    const report = await runProfile(setUp({ afterBuild: [record] }));
    expect(report.ok).toBe(true);
    expect(readFileSync(join(report.stageRoot!, 'after.txt'), 'utf8')).toBe('ran');
  });

  it('keeps a valid marker when every step after the build passes (Codex CP1 F3)', async () => {
    const ok = [NODE, '-e', ''];
    const report = await runProfile(setUp({ afterBuild: [ok, ok] }));
    expect(report.ok).toBe(true);
    const dist = join(report.stageRoot!, 'dist');
    expect(verifyServable(report.variantDir, report.runId!, dist)).toEqual([]);
  });

  it('starts each run fresh: the previous run folder and marker are deleted first', async () => {
    const options = setUp();
    const first = await runProfile(options);
    const second = await runProfile({ ...options, now: () => new Date(Date.now() + 1000) });
    expect(second.ok).toBe(true);
    expect(existsSync(first.runDir!)).toBe(false);
    expect(readdirSync(second.variantDir).sort()).toEqual([
      'BUILD-OK',
      'RELEASED',
      'RUN-COMPLETE',
      second.runId!,
    ]);
  });

  it('leaves no marker and no servable older output when the build fails', async () => {
    const options = setUp();
    const first = await runProfile(options);
    const failed = await runProfile({
      ...options,
      steps: [FAIL],
      now: () => new Date(Date.now() + 1000),
    });
    expect(failed.ok).toBe(false);
    expect(failed.error).toContain('exited with code 3');
    expect(failed.error).toContain('course.json is invalid');
    expect(readMarker(failed.variantDir)).toBeNull();
    expect(existsSync(first.runDir!)).toBe(false);
    expect(readLock(failed.lockPath)).toBeNull();
  });

  it('fails at once when the variant is locked by a live run, and leaves the lock', async () => {
    const options = setUp();
    const { lockPath } = namespaceFor(options);
    mkdirSync(dirname(lockPath), { recursive: true });
    const holder = { pid: process.pid, runId: 'run-holder', startedAt: 'then' };
    writeFileSync(lockPath, JSON.stringify(holder));
    const report = await runProfile(options);
    expect(report.ok).toBe(false);
    expect(report.error).toContain(`is held by pid ${process.pid} (run run-holder`);
    expect(report.runDir).toBeUndefined();
    expect(readLock(lockPath)).toEqual(holder);
  });

  it('reports a stale lock, and reclaims it only with reclaimStale', async () => {
    const options = setUp();
    const { lockPath } = namespaceFor(options);
    mkdirSync(dirname(lockPath), { recursive: true });
    writeFileSync(
      lockPath,
      JSON.stringify({ pid: 2 ** 22 + 7, runId: 'run-dead', startedAt: 'then' }),
    );
    const refused = await runProfile(options);
    expect(refused.error).toContain('is stale');
    const reclaimed = await runProfile({ ...options, reclaimStale: true });
    expect(reclaimed.ok).toBe(true);
    expect(readLock(lockPath)).toBeNull();
  });

  it('stops a running build when aborted: child killed, lock released, no marker', async () => {
    const options = setUp();
    const pidFile = join(options.checkoutRoot, 'step.pid');
    const hang = [
      NODE,
      '-e',
      `require('fs').writeFileSync(${JSON.stringify(pidFile)}, String(process.pid)); setInterval(() => {}, 1000)`,
    ];
    const controller = new AbortController();
    const running = runProfile({ ...options, steps: [hang], signal: controller.signal });
    while (!existsSync(pidFile)) await new Promise((resolve) => setTimeout(resolve, 20));
    controller.abort('SIGTERM');
    const report = await running;
    expect(report.ok).toBe(false);
    expect(report.aborted).toBe('SIGTERM');
    const childPid = Number(readFileSync(pidFile, 'utf8'));
    expect(() => process.kill(childPid, 0)).toThrow();
    expect(readMarker(report.variantDir)).toBeNull();
    expect(readLock(report.lockPath)).toBeNull();
  });

  it('refuses an overlay that would replace a shared file', async () => {
    const options = setUp();
    const report = await runProfile({
      ...options,
      profile: { id: 'clash', dir: options.checkoutRoot, files: ['course.json', 'src/main.tsx'] },
    });
    expect(report.ok).toBe(false);
    expect(report.error).toContain('would replace src/main.tsx');
  });

  it('refuses a stage that would sit inside a repository, or a base inside the checkout', async () => {
    const options = setUp();
    const repoBase = temp('profile-run-repo-');
    mkdirSync(join(repoBase, '.git'));
    const inRepo = await runProfile({
      ...options,
      env: { ...options.env, PROFILE_BUILD_DIR: repoBase },
    });
    expect(inRepo.error).toContain(
      `The staging folder ${repoBase} is inside the repository ${repoBase}`,
    );
    const inCheckout = await runProfile({
      ...options,
      env: { ...options.env, PROFILE_BUILD_DIR: join(options.checkoutRoot, 'stages') },
    });
    expect(inCheckout.error).toContain('must be outside the checkout');
  });

  it("records the running step's process group in the lock, and clears it after (review finding 2)", async () => {
    const options = setUp();
    const seen = join(options.checkoutRoot, 'seen.json');
    const { lockPath } = namespaceFor(options);
    const record = [
      NODE,
      '-e',
      `require('fs').writeFileSync(${JSON.stringify(seen)}, JSON.stringify({ pid: process.pid, lock: require('fs').readFileSync(${JSON.stringify(lockPath)}, 'utf8') }))`,
    ];
    const report = await runProfile({ ...options, steps: [BUILD, record] });
    expect(report.ok).toBe(true);
    const { pid, lock } = JSON.parse(readFileSync(seen, 'utf8'));
    expect(JSON.parse(lock).pgid).toBe(pid);
  });

  it('refuses a namespace planted as a link into the checkout, writing nothing there (review finding 3)', async () => {
    const options = setUp();
    const { namespace } = namespaceFor(options);
    mkdirSync(join(options.checkoutRoot, 'src', 'target'));
    symlinkSync(join(options.checkoutRoot, 'src', 'target'), namespace);
    const report = await runProfile(options);
    expect(report.ok).toBe(false);
    expect(report.error).toContain(`${namespace} is a symbolic link`);
    expect(readdirSync(join(options.checkoutRoot, 'src', 'target'))).toEqual([]);
  });

  it('gives its lock back and stops while a live profile:clean holds the namespace (review finding 4)', async () => {
    const options = setUp();
    const { namespace, lockPath } = namespaceFor(options);
    mkdirSync(namespace, { recursive: true });
    writeFileSync(cleaningGuardPath(namespace), JSON.stringify({ pid: process.pid }));
    const report = await runProfile(options);
    expect(report.ok).toBe(false);
    expect(report.error).toBe(`${namespace} is being cleaned by pid ${process.pid}`);
    expect(existsSync(lockPath)).toBe(false);
    expect(report.runDir).toBeUndefined();
  });

  it('writes no marker when the steps pass but build nothing (review finding 6)', async () => {
    const options = setUp();
    const nothing = [NODE, '-e', ''];
    const report = await runProfile({ ...options, steps: [nothing] });
    expect(report.ok).toBe(false);
    expect(report.error).toBe('The build steps passed but dist/ is empty or missing');
    expect(readMarker(report.variantDir)).toBeNull();
  });

  it('refuses a profile id that would leave the namespace (review finding 7)', async () => {
    const options = setUp();
    const report = await runProfile({
      ...options,
      profile: { ...options.profile, id: '../escape' },
    });
    expect(report.ok).toBe(false);
    expect(report.error).toContain('Invalid profile id "../escape"');
    expect(existsSync(join(options.env.PROFILE_BUILD_DIR!, 'escape'))).toBe(false);
  });

  it('refuses a registry profile whose folder holds no files', () => {
    expect(() => registryProfileSource('/repo', ['course.json'], profileById('rtl-ar'))).toThrow(
      'Profile rtl-ar: profiles/rtl-ar holds no files',
    );
  });
});

describe('a failed step after the build leaves nothing servable (Codex CP1 F3)', () => {
  const EXIT = (code: number) => [NODE, '-e', `process.exit(${code})`];
  const HANG = [NODE, '-e', 'setInterval(() => {}, 1000)'];

  function expectUnservable(report: Awaited<ReturnType<typeof runProfile>>): void {
    expect(report.ok).toBe(false);
    expect(readMarker(report.variantDir)).toBeNull();
    const dist = join(report.stageRoot!, 'dist');
    expect(verifyServable(report.variantDir, report.runId!, dist)).not.toEqual([]);
    expect(readLock(report.lockPath)).toBeNull();
  }

  it('withdraws BUILD-OK when a step after the build exits non-zero', async () => {
    const report = await runProfile(setUp({ afterBuild: [EXIT(5)] }));
    expectUnservable(report);
    expect(report.error).toContain('exited with code 5');
  });

  it.each(['SIGTERM', 'SIGINT'])(
    'withdraws BUILD-OK when %s stops a step after the build',
    async (sig) => {
      const controller = new AbortController();
      const report = await runProfile(
        setUp({
          afterBuild: [HANG],
          signal: controller.signal,
          onStepStart: (kind) => {
            if (kind === 'after') controller.abort(sig);
          },
        }),
      );
      expectUnservable(report);
      expect(report.aborted).toBe(sig);
    },
  );

  it('withdraws BUILD-OK when dist/ fails verification before a later step, which never runs', async () => {
    const options = setUp();
    const tamper = [NODE, '-e', "require('fs').writeFileSync('dist/extra.txt', 'x')"];
    const second = [NODE, '-e', "require('fs').writeFileSync('second.txt', 'ran')"];
    const report = await runProfile({ ...options, afterBuild: [tamper, second] });
    expectUnservable(report);
    expect(report.error).toContain('Refusing to serve');
    expect(report.error).toContain('added extra.txt');
    expect(existsSync(join(report.stageRoot!, 'second.txt'))).toBe(false);
  });

  it('withdraws BUILD-OK when a later step of several fails', async () => {
    const first = [NODE, '-e', "require('fs').writeFileSync('first.txt', 'ran')"];
    const report = await runProfile(setUp({ afterBuild: [first, EXIT(7)] }));
    expectUnservable(report);
    expect(report.error).toContain('exited with code 7');
    expect(readFileSync(join(report.stageRoot!, 'first.txt'), 'utf8')).toBe('ran');
  });

  it('reports, and does not hide, a marker it could not withdraw', async () => {
    const options = setUp();
    const { variantDir } = namespaceFor(options);
    const lockDown = [
      NODE,
      '-e',
      `require('fs').chmodSync(${JSON.stringify(variantDir)}, 0o500); process.exit(1)`,
    ];
    const report = await runProfile({ ...options, afterBuild: [lockDown] });
    chmodSync(variantDir, 0o700);
    // Not servable although the marker could not be withdrawn (Codex CP1 corrective C3):
    // reuse needs positive evidence that the run completed, read afresh by a new process.
    const dist = join(report.stageRoot!, 'dist');
    expect(verifyServable(report.variantDir, report.runId!, dist)).not.toEqual([]);
    expect(freshReader(report.variantDir, report.runId!, dist)).not.toEqual([]);
    expect(report.ok).toBe(false);
    expect(report.error).toContain('exited with code 1');
    expect(report.error).toContain(`could not withdraw ${join(variantDir, 'BUILD-OK')}`);
    expect(readLock(report.lockPath)).toBeNull();
    // The report on disk says the same as the one returned (review R2).
    const onDisk = JSON.parse(readFileSync(join(report.runDir!, 'report.json'), 'utf8'));
    expect(onDisk.ok).toBe(false);
    expect(onDisk.error).toContain(`could not withdraw ${join(variantDir, 'BUILD-OK')}`);
  });
});

describe('lock ownership through the end of a run (Codex CP1 F7)', () => {
  const HANG = [NODE, '-e', 'setInterval(() => {}, 1000)'];

  it('fails, and stops the step, when its process group cannot be recorded in the lock', async () => {
    const options = setUp();
    let pgid: number | undefined;
    const report = await runProfile({
      ...options,
      steps: [HANG],
      lockUpdate: (_path, info) => {
        if (info.pgid !== undefined) {
          pgid = info.pgid;
          throw new Error('disk full');
        }
      },
    });
    expect(report.ok).toBe(false);
    expect(report.error).toContain('could not record its process group in the lock: disk full');
    expect(pgid).toBeDefined();
    expect(processGroupIsAlive(pgid!)).toBe(false);
    expect(readLock(report.lockPath)).toBeNull();
  });

  it('fails when the lock disappears while a step runs', async () => {
    const options = setUp();
    const { lockPath } = namespaceFor(options);
    const removeLock = [NODE, '-e', `require('fs').unlinkSync(${JSON.stringify(lockPath)})`];
    const report = await runProfile({ ...options, steps: [removeLock] });
    expect(report.ok).toBe(false);
    expect(report.error).toContain(`Profile lock ${lockPath} is not held by ${report.runId}`);
  });

  it('writes report.json while it still owns the lock, then releases it', async () => {
    const options = setUp();
    let seen: { reportExists: boolean; holder?: string } | undefined;
    const report = await runProfile({
      ...options,
      onFinalise: () => {
        const { lockPath, variantDir } = namespaceFor(options);
        const runDir = readdirSync(variantDir).find((name) => name.startsWith('run-'))!;
        seen = {
          reportExists: existsSync(join(variantDir, runDir, 'report.json')),
          holder: readLock(lockPath)?.runId,
        };
      },
    });
    expect(report.ok).toBe(true);
    expect(seen).toEqual({ reportExists: true, holder: report.runId });
    expect(readLock(report.lockPath)).toBeNull();
  });

  it('keeps a cleaner out while it finalises', async () => {
    const options = setUp();
    let cleanError: unknown;
    await runProfile({
      ...options,
      onFinalise: () => {
        try {
          cleanNamespace({ checkoutRoot: options.checkoutRoot, env: options.env });
        } catch (error) {
          cleanError = error;
        }
      },
    });
    expect(String(cleanError)).toContain('is in use');
  });

  it("reports a lock replaced by another owner before release, and leaves that owner's lock", async () => {
    const options = setUp();
    const replacement = { pid: process.pid, runId: 'run-replacement', startedAt: 'now' };
    const report = await runProfile({
      ...options,
      onFinalise: () => writeFileSync(namespaceFor(options).lockPath, JSON.stringify(replacement)),
    });
    expect(report.ok).toBe(false);
    expect(report.error).toContain(
      `was not released: it is held by run-replacement, not ${report.runId}`,
    );
    expect(readLock(report.lockPath)).toEqual(replacement);
    // A run that ends failed leaves nothing servable, whatever made it fail (review R1)...
    expect(readMarker(report.variantDir)).toBeNull();
    const dist = join(report.stageRoot!, 'dist');
    expect(verifyServable(report.variantDir, report.runId!, dist)).not.toEqual([]);
    // ...and its report on disk says it failed, and why (review R2).
    const onDisk = JSON.parse(readFileSync(join(report.runDir!, 'report.json'), 'utf8'));
    expect(onDisk.ok).toBe(false);
    expect(onDisk.error).toContain(`was not released: it is held by run-replacement`);
  });

  it('releases the lock even when report.json cannot be written, and says so', async () => {
    const options = setUp();
    const { variantDir } = namespaceFor(options);
    const lockDown = [
      NODE,
      '-e',
      `const fs=require('fs');const p=require('path');const v=${JSON.stringify(variantDir)};` +
        "const run=fs.readdirSync(v).find((n)=>n.startsWith('run-'));fs.chmodSync(p.join(v,run),0o500)",
    ];
    const report = await runProfile({ ...options, steps: [BUILD, lockDown] });
    chmodSync(report.runDir!, 0o700);
    expect(report.ok).toBe(false);
    expect(report.error).toContain(`could not write ${join(report.runDir!, 'report.json')}`);
    expect(readLock(report.lockPath)).toBeNull();
  });
});

describe('the staging location is checked before anything is created or removed (Codex CP1 F2)', () => {
  /** A base whose namespace already holds a variant with a sentinel, as a previous run left it. */
  function seeded(options: RunProfileOptions, base: string): { tree: string; sentinel: string } {
    const env = { ...options.env, PROFILE_BUILD_DIR: base };
    const { variantDir } = namespaceFor({ ...options, env });
    mkdirSync(join(variantDir, 'run-old'), { recursive: true });
    const sentinel = join(variantDir, 'run-old', 'sentinel.txt');
    writeFileSync(sentinel, 'keep');
    return { tree: base, sentinel };
  }

  async function expectRefusedUnchanged(
    options: RunProfileOptions,
    base: string,
    watch: string,
    reason: string,
  ) {
    const before = hashTree(watch, { withDirs: true });
    const report = await runProfile({
      ...options,
      env: { ...options.env, PROFILE_BUILD_DIR: base },
    });
    // Unchanged first: the defect is what was destroyed, not the wording.
    expect(hashTree(watch, { withDirs: true })).toEqual(before);
    expect(report.ok).toBe(false);
    expect(report.error).toContain(reason);
  }

  it('refuses a base inside another repository (.git folder), leaving an older variant intact', async () => {
    const options = setUp();
    const repo = temp('profile-run-repo-');
    mkdirSync(join(repo, '.git'));
    const { sentinel } = seeded(options, join(repo, 'stages'));
    await expectRefusedUnchanged(
      options,
      join(repo, 'stages'),
      repo,
      `inside the repository ${repo}`,
    );
    expect(readFileSync(sentinel, 'utf8')).toBe('keep');
  });

  it('refuses a repository planted inside the namespace before removing the older variant (review R4)', async () => {
    const options = setUp();
    const base = temp('profile-run-base-');
    const { sentinel } = seeded(options, base);
    const env = { ...options.env, PROFILE_BUILD_DIR: base };
    mkdirSync(join(namespaceFor({ ...options, env }).namespace, '.git'));
    await expectRefusedUnchanged(options, base, base, 'is inside the repository');
    expect(readFileSync(sentinel, 'utf8')).toBe('keep');
  });

  it('refuses a repository planted inside the variant folder before removing it (review R4)', async () => {
    const options = setUp();
    const base = temp('profile-run-base-');
    const { sentinel } = seeded(options, base);
    const env = { ...options.env, PROFILE_BUILD_DIR: base };
    writeFileSync(join(namespaceFor({ ...options, env }).variantDir, '.git'), 'gitdir: /x\n');
    await expectRefusedUnchanged(options, base, base, 'is inside the repository');
    expect(readFileSync(sentinel, 'utf8')).toBe('keep');
  });

  it('refuses a repository below the variant folder before removing it (Codex CP1 corrective C2)', async () => {
    const options = setUp();
    const base = temp('profile-run-base-');
    const { sentinel } = seeded(options, base);
    const env = { ...options.env, PROFILE_BUILD_DIR: base };
    mkdirSync(join(namespaceFor({ ...options, env }).variantDir, 'run-old', 'root', '.git'), {
      recursive: true,
    });
    await expectRefusedUnchanged(options, base, base, 'repository');
    expect(readFileSync(sentinel, 'utf8')).toBe('keep');
  });

  it('refuses a base inside a linked worktree (.git file)', async () => {
    const options = setUp();
    const repo = temp('profile-run-worktree-');
    writeFileSync(join(repo, '.git'), 'gitdir: /elsewhere/.git/worktrees/x\n');
    seeded(options, join(repo, 'stages'));
    await expectRefusedUnchanged(
      options,
      join(repo, 'stages'),
      repo,
      `inside the repository ${repo}`,
    );
  });

  it('refuses a base inside the checkout, creating nothing there', async () => {
    const options = setUp();
    await expectRefusedUnchanged(
      options,
      join(options.checkoutRoot, 'stages'),
      options.checkoutRoot,
      'must be outside the checkout',
    );
    expect(existsSync(join(options.checkoutRoot, 'stages'))).toBe(false);
  });

  it('refuses a base whose symlinked parent resolves into a repository', async () => {
    const options = setUp();
    const repo = temp('profile-run-repo-');
    mkdirSync(join(repo, '.git'));
    mkdirSync(join(repo, 'sub'));
    const outside = temp('profile-run-link-');
    symlinkSync(join(repo, 'sub'), join(outside, 'link'));
    await expectRefusedUnchanged(
      options,
      join(outside, 'link', 'stages'),
      repo,
      `inside the repository ${repo}`,
    );
  });

  it('profile:clean refuses an invalid location the same way, removing nothing', () => {
    const options = setUp();
    const repo = temp('profile-run-repo-');
    mkdirSync(join(repo, '.git'));
    const { sentinel } = seeded(options, join(repo, 'stages'));
    const before = hashTree(repo, { withDirs: true });
    expect(() =>
      cleanNamespace({
        checkoutRoot: options.checkoutRoot,
        env: { ...options.env, PROFILE_BUILD_DIR: join(repo, 'stages') },
      }),
    ).toThrow(`inside the repository ${repo}`);
    expect(hashTree(repo, { withDirs: true })).toEqual(before);
    expect(readFileSync(sentinel, 'utf8')).toBe('keep');
  });
});

describe('file lists', () => {
  it('listCheckoutFiles is git ls-files: tracked and untracked, ignored left out', () => {
    const root = temp('profile-run-git-');
    const env = gitEnvFree(process.env);
    execFileSync('git', ['init', '-q', root], { env });
    write(root, { '.gitignore': 'dist\n', 'a.txt': 'a', 'dist/x.js': 'x', 'b/c.txt': 'c' });
    execFileSync('git', ['-C', root, 'add', 'a.txt'], { env });
    expect(listCheckoutFiles(root)).toEqual(['.gitignore', 'a.txt', 'b/c.txt']);
  });

  it('listCheckoutFiles lists the checkout it is given even inside a git hook (GIT_DIR, GIT_INDEX_FILE set)', () => {
    const env = gitEnvFree(process.env);
    const root = temp('profile-run-git-');
    execFileSync('git', ['init', '-q', root], { env });
    // z.txt exists in root but root ignores it; only the other repository tracks it. Read
    // through the other repository's index, z.txt would wrongly be listed.
    write(root, { '.gitignore': 'z.txt\n', 'a.txt': 'a', 'z.txt': 'z' });
    const other = temp('profile-run-other-');
    execFileSync('git', ['init', '-q', other], { env });
    write(other, { 'z.txt': 'z' });
    execFileSync('git', ['-C', other, 'add', 'z.txt'], { env });
    const saved = { dir: process.env.GIT_DIR, index: process.env.GIT_INDEX_FILE };
    process.env.GIT_DIR = join(other, '.git');
    process.env.GIT_INDEX_FILE = join(other, '.git', 'index');
    try {
      expect(listCheckoutFiles(root)).toEqual(['.gitignore', 'a.txt']);
    } finally {
      if (saved.dir === undefined) delete process.env.GIT_DIR;
      else process.env.GIT_DIR = saved.dir;
      if (saved.index === undefined) delete process.env.GIT_INDEX_FILE;
      else process.env.GIT_INDEX_FILE = saved.index;
    }
  });

  it('gitEnvFree drops every GIT_ variable and keeps the rest', () => {
    expect(gitEnvFree({ GIT_DIR: '/x', GIT_WORK_TREE: '/y', PATH: '/bin', HOME: '/h' })).toEqual({
      PATH: '/bin',
      HOME: '/h',
    });
  });

  it('listTreeFiles lists a folder outside any repository, relative, sorted', () => {
    const root = temp('profile-run-tree-');
    write(root, { 'course.json': '{}', 'lo-config/lo-00-example/lo.json': '{}' });
    expect(listTreeFiles(root)).toEqual(['course.json', 'lo-config/lo-00-example/lo.json']);
  });
});
