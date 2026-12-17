/**
 * profile-mutation-step.cli.test.ts — `profile:mutations --apply` and `--suite`, the real command, in
 * folders that are not its own running stage (Codex CP2 review, finding 1).
 *
 * Every target holds the real Arabic profile, so the change it asks for would succeed if
 * it were let through, and every dependency the command needs is this repository's own: a
 * refusal here is a decision, never a missing file. Each refusal must leave the whole
 * fixture as it was, by content and by modification time. The last test is the control: the
 * same command, as a step of a live run, does change its stage.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { REPO_ROOT } from '../docs/docs-tree';
import { requiredPackageFiles } from './profile-deps.fixture';
import { hashTree } from './profile-manifest';
import {
  gitEnvFree,
  listTreeFiles,
  namespaceFor,
  registryProfileSource,
  runProfile,
  type RunProfileOptions,
  type RunReport,
} from './profile-run';
import { runDirName } from './profile-stage-paths';
import { NOTHING_BUILT } from './profile-suite-outcome';
import { profileById } from './profiles';

const SCRIPT = path.join(REPO_ROOT, 'scripts/profile-mutations.ts');
const ARABIC = profileById('rtl-ar');
const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function temp(prefix: string): string {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), prefix)));
  made.push(dir);
  return dir;
}

/** A repository holding the real Arabic profile at `profiles/rtl-ar`, and little else. */
function checkout(): string {
  const root = temp('mutation-step-checkout-');
  const files = { 'course.json': '{"languageCode":"es"}', ...requiredPackageFiles() };
  for (const [file, body] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), body);
  }
  mkdirSync(path.join(root, 'node_modules/.bin'));
  cpSync(path.join(REPO_ROOT, ARABIC.dir), path.join(root, ARABIC.dir), { recursive: true });
  execFileSync('git', ['init', '-q', root], { env: gitEnvFree(process.env) });
  return root;
}

/** Every entry below `root`: its content, and when it last changed. */
function state(root: string): Map<string, string> {
  return new Map(
    [...hashTree(root, { withDirs: true })].map(([file, digest]) => [
      file,
      `${digest} ${lstatSync(path.join(root, file)).mtimeMs}`,
    ]),
  );
}

/**
 * The command a person (or a script) could run in `cwd`, with everything in a stage's
 * environment that can be imitated, so that a stage's lock is what refuses it.
 */
function runStep(step: '--apply' | '--suite', cwd: string, stage = cwd) {
  const args = [SCRIPT, step, 'a-wrong-language', '--stage', stage];
  const runTmp = path.join(path.dirname(stage), 'tmp');
  const env = {
    ...gitEnvFree(process.env),
    LC_PROFILE: 'rtl-ar',
    ...(existsSync(runTmp) ? { TMPDIR: runTmp } : {}),
  };
  return spawnSync('bun', args, { cwd, env, encoding: 'utf8' });
}

/** Both steps are refused, for a stated reason, and nothing below `whole` changed. */
function expectRefused(whole: string, cwd: string, reason: RegExp, stage?: string): void {
  for (const step of ['--apply', '--suite'] as const) {
    const before = state(whole);
    const result = runStep(step, cwd, stage);
    expect(state(whole)).toEqual(before);
    expect(result.stderr).toMatch(reason);
    expect(result.status).toBe(2);
  }
}

const BUILD = [
  process.execPath,
  '-e',
  "require('fs').mkdirSync('dist');require('fs').writeFileSync('dist/index.html','<html>')",
];

/** Where runs of `root`'s Arabic profile go, and the stage a run starting at `now` gets. */
function runIn(root: string, extra: Partial<RunProfileOptions> = {}) {
  const checkoutFiles = listTreeFiles(root).filter((file) => !/^(node_modules|\.git)\//.test(file));
  const base = path.join(temp('mutation-step-stages-'), 'stages');
  const options: RunProfileOptions = {
    checkoutRoot: root,
    profile: registryProfileSource(root, checkoutFiles, ARABIC),
    env: { ...process.env, PROFILE_BUILD_DIR: base },
    checkoutFiles,
    steps: [BUILD],
    ...extra,
  };
  return { base, options, where: namespaceFor(options) };
}

async function completedRun(): Promise<{ base: string; report: RunReport }> {
  const { base, options } = runIn(checkout());
  const report = await runProfile(options);
  expect(report.error).toBeUndefined();
  return { base, report };
}

/** Each case starts Bun, and most stage a run first. */
const REAL_RUN = { timeout: 60_000 };

describe('profile:mutations --apply and --suite outside their own running stage', REAL_RUN, () => {
  it('refuses a checkout', () => {
    const root = checkout();
    cpSync(path.join(root, ARABIC.dir), root, { recursive: true });
    expectRefused(root, root, /not a stage/);
  });

  it("refuses the profile's own source folder, inside a checkout", () => {
    const root = checkout();
    expectRefused(root, path.join(root, ARABIC.dir), /not a stage/);
  });

  it('refuses an unrelated copy of the profile', () => {
    const copy = temp('mutation-step-copy-');
    cpSync(path.join(REPO_ROOT, ARABIC.dir), copy, { recursive: true });
    expectRefused(copy, copy, /not a stage/);
  });

  it('refuses a completed stage, its markers kept', async () => {
    const { base, report } = await completedRun();
    expect(readdirSync(report.variantDir)).toEqual(
      expect.arrayContaining(['BUILD-OK', 'RUN-COMPLETE']),
    );
    expect(existsSync(path.join(report.runDir!, 'RELEASED'))).toBe(true);
    expectRefused(base, report.stageRoot!, /no lock/);
  });

  it('refuses a stage whose runner is gone, though its lock is still there', async () => {
    const { base, options, where } = runIn(checkout(), {
      steps: [[process.execPath, '-e', 'process.exit(3)']],
    });
    const report = await runProfile(options); // failed: no marker, and the lock is free
    const dead = spawnSync(process.execPath, ['-e', '']).pid;
    const started = new Date();
    const runDir = path.join(where.variantDir, runDirName(started, dead));
    cpSync(report.runDir!, runDir, { recursive: true });
    const lock = {
      pid: dead,
      runId: path.basename(runDir),
      startedAt: started.toISOString(),
      token: '0123456789abcdef',
      pgid: dead,
    };
    writeFileSync(where.lockPath, JSON.stringify(lock));
    expectRefused(base, path.join(runDir, 'root'), /runner, pid \d+, is gone/);
  });

  it('refuses a stage reached through a link', async () => {
    const { base, report } = await completedRun();
    const link = path.join(temp('mutation-step-link-'), 'root');
    symlinkSync(report.stageRoot!, link);
    expectRefused(base, link, /is not the stage/, link);
  });

  it('refuses a live stage to a process that is not its running step', async () => {
    let refusal: ReturnType<typeof runStep> | undefined;
    let before: Map<string, string> | undefined;
    let after: Map<string, string> | undefined;
    const { options, where } = runIn(checkout(), {
      // A step that waits while this test, outside its process group, runs the command.
      steps: [[process.execPath, '-e', 'setTimeout(() => {}, 60000)']],
      onStepStart: (_kind, _index, pgid) => {
        const [run] = readdirSync(where.variantDir).filter((name) => name.startsWith('run-'));
        const root = path.join(where.variantDir, run, 'root');
        before = state(root);
        refusal = runStep('--apply', root);
        after = state(root);
        process.kill(-pgid, 'SIGKILL');
      },
    });
    await runProfile(options);
    expect(after).toEqual(before);
    expect(refusal?.stderr).toMatch(/not the running step/);
    expect(refusal?.status).toBe(2);
  });
});

describe('profile:mutations --apply as a step of a live run', REAL_RUN, () => {
  it('changes its own stage, and no other, and leaves nothing to reuse', async () => {
    const root = checkout();
    const now = new Date();
    const { options, where } = runIn(root, { now: () => now });
    const stage = path.join(where.variantDir, runDirName(now, process.pid), 'root');
    const before = state(root);
    const report = await runProfile({
      ...options,
      steps: [['bun', SCRIPT, '--apply', 'a-wrong-language', '--stage', stage]],
    });
    expect(report.error).toBe(NOTHING_BUILT); // every step passed, and no build followed
    expect(readdirSync(where.variantDir)).toEqual([path.basename(report.runDir!)]);
    const course = JSON.parse(readFileSync(path.join(stage, 'course.json'), 'utf8'));
    expect(course.languageCode).toBe('es');
    expect(state(root)).toEqual(before);
  });
});
