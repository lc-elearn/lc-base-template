/**
 * profile-tailwind-probe.test.ts — the isolation command's Tailwind probe, exercised with
 * real profile runs (Codex CP1 corrective-5, finding 2).
 *
 * The build is a stand-in for Tailwind that behaves like the exclusion: the probe class
 * reaches the CSS only when the probe lesson exists and `src/index.css` no longer has the
 * `@source not "../profiles"` line. Everything else is the real probe and the real runner:
 * the probe's own steps, run as registered children of a run holding its lock.
 */
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanNamespace } from './profile-clean';
import { requiredPackageFiles } from './profile-deps.fixture';
import { readLock } from './profile-lock';
import { distManifest, hashTree } from './profile-manifest';
import {
  namespaceFor,
  registryProfileSource,
  runProfile,
  type RunProfileOptions,
  type RunReport,
} from './profile-run';
import {
  PROBE_BLOCK,
  PROFILES_EXCLUSION,
  runTailwindProbe,
  type ProbeRun,
  type ProbeVariant,
} from './profile-tailwind-probe';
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

// Assembled here, as in the isolation command, so no source file holds the whole class.
const PROBE = { value: ['7', '77rem'].join('.'), className: ['mt', '[7.77rem]'].join('-') };
const SHEET = `@import "tailwindcss";\n${PROFILES_EXCLUSION}\n`;
const FILES = [
  'course.json',
  'lo-config/lo-00-example/lo.json',
  'src/main.tsx',
  'src/index.css',
  'src/debug.css',
];

/** A step, run in the stage, that does `body` with fs in scope. */
const step = (body: string) => [NODE, '-e', `const fs=require('fs');${body}`];

/** Tailwind's exclusion, in small: the probe reaches main.css only without the exclusion. */
const BUILD = step(
  "fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html','<html>');" +
    `const excluded=fs.readFileSync('src/index.css','utf8').split('\\n').includes(${JSON.stringify(PROFILES_EXCLUSION)});` +
    `const probe=fs.existsSync(${JSON.stringify(PROBE_BLOCK)})&&fs.readFileSync(${JSON.stringify(PROBE_BLOCK)},'utf8').includes('mt-[');` +
    `fs.writeFileSync('dist/main.css','body{}'+(!excluded&&probe?'.p{margin-top:${PROBE.value}}':''))`,
);

function setUp(sheet = SHEET): RunProfileOptions {
  const checkoutRoot = temp('probe-checkout-');
  write(checkoutRoot, {
    'course.json': '{"languageCode":"es"}',
    'lo-config/lo-00-example/lo.json': '{}',
    'src/main.tsx': 'export {};',
    'src/index.css': sheet,
    'src/debug.css': sheet,
    ...requiredPackageFiles(),
  });
  return {
    checkoutRoot,
    profile: registryProfileSource(checkoutRoot, FILES, profileById('ltr-es')),
    env: { PROFILE_BUILD_DIR: temp('probe-base-'), PATH: process.env.PATH },
    checkoutFiles: FILES,
    dependencyCopy: 'full-copy',
    log: () => {},
  };
}

const tree = (dir: string) => [...hashTree(dir, { withDirs: true })];

/** The isolation command's own wiring: each variant is one runProfile run with its steps. */
function runner(
  options: RunProfileOptions,
  extra: (variant: ProbeVariant, steps: string[][]) => Partial<RunProfileOptions> = () => ({}),
): { run: ProbeRun; reports: RunReport[] } {
  const reports: RunReport[] = [];
  const run: ProbeRun = async (variant, steps) => {
    const report = await runProfile({ ...options, steps, ...extra(variant, steps) });
    reports.push(report);
    return report;
  };
  return { run, reports };
}

/** Puts `insert` before the step of `steps` that `which` picks. */
function before(
  steps: string[][],
  which: (step: string[]) => boolean,
  insert: string[],
): string[][] {
  const at = steps.findIndex(which);
  expect(at).toBeGreaterThanOrEqual(0);
  return [...steps.slice(0, at), insert, ...steps.slice(at)];
}

/** A step that moves the stage's root aside and links the checkout in its place. */
const redirectRootTo = (checkoutRoot: string) =>
  step(
    `fs.renameSync('../root','../root.aside');fs.symlinkSync(${JSON.stringify(checkoutRoot)},'../root')`,
  );

const isWrite = (s: string[]) => s[3] === 'probe-write';
const isEdit = (s: string[]) => s[3] === 'probe-control';

describe('the Tailwind probe runs only inside live, guarded runs (Codex CP1 corrective-5, finding 2)', () => {
  it('positive control: the tree changes nothing, and without the exclusion it reaches the CSS', async () => {
    const options = setUp();
    const checkout = tree(options.checkoutRoot);
    const plain = await runProfile({ ...options, steps: [BUILD] });
    expect(plain.ok).toBe(true);
    const plainDist = [...distManifest(join(plain.stageRoot!, 'dist'))];
    const { run } = runner(options);
    const result = await runTailwindProbe(run, PROBE, [BUILD]);
    expect(result.probeWithTree).toEqual([]);
    expect(result.probeControl).toEqual(['main.css']);
    expect([...result.withTree]).toEqual(plainDist);
    expect(tree(options.checkoutRoot)).toEqual(checkout);
  });

  it('a completed run is only read: the first stage is unchanged when the control starts', async () => {
    const options = setUp();
    let firstStage: [string, string][] | undefined;
    const { run, reports } = runner(options, (variant) => {
      if (variant === 'control') {
        // The control is about to start: the with-tree run must be exactly as it ended.
        expect(tree(reports[0].runDir!)).toEqual(firstStage);
      }
      return {};
    });
    const wrapped: ProbeRun = async (variant, steps) => {
      const report = await run(variant, steps);
      if (variant === 'with-tree') firstStage = tree(report.runDir!);
      return report;
    };
    await runTailwindProbe(wrapped, PROBE, [BUILD]);
    expect(reports.map((report) => report.ok)).toEqual([true, true]);
  });

  it('the control fails rather than pass without its edit, when a sheet has no exclusion line', async () => {
    const options = setUp('@import "tailwindcss";\n');
    const { run, reports } = runner(options);
    await expect(runTailwindProbe(run, PROBE, [BUILD])).rejects.toThrow('control');
    expect(reports[1].error).toContain('probe-control');
  });

  it.each([['with-tree' as const], ['control' as const]])(
    'a clean during the %s build is refused, and the run completes',
    async (during) => {
      const options = setUp();
      const refusals: string[] = [];
      const { run } = runner(options, (variant, steps) => ({
        onStepStart: (_kind, index) => {
          if (variant !== during || index !== steps.length - 1) return;
          try {
            cleanNamespace({ checkoutRoot: options.checkoutRoot, env: options.env });
          } catch (error) {
            refusals.push((error as Error).message);
          }
        },
      }));
      const result = await runTailwindProbe(run, PROBE, [BUILD]);
      expect(refusals).toHaveLength(1);
      expect(result.probeControl).toEqual(['main.css']);
    },
  );

  it.each([
    ['the probe write', 'with-tree' as const, isWrite],
    ['the probe write of the control', 'control' as const, isWrite],
    ['the control edit', 'control' as const, isEdit],
  ])(
    'root redirected into the checkout before %s: the checkout is untouched',
    async (_name, at, which) => {
      const options = setUp();
      const checkout = tree(options.checkoutRoot);
      const { run, reports } = runner(options);
      const redirecting: ProbeRun = (variant, steps) =>
        run(
          variant,
          variant === at ? before(steps, which, redirectRootTo(options.checkoutRoot)) : steps,
        );
      await expect(runTailwindProbe(redirecting, PROBE, [BUILD])).rejects.toThrow(
        'staged run failed',
      );
      expect(tree(options.checkoutRoot)).toEqual(checkout);
      expect(existsSync(join(options.checkoutRoot, 'profiles'))).toBe(false);
      expect(existsSync(join(options.checkoutRoot, 'dist'))).toBe(false);
      const failed = reports.at(-1)!;
      expect(failed.error).toContain('was replaced');
      // Failed and released: nothing is left live, and the namespace cleans up.
      expect(readLock(namespaceFor(options).lockPath)).toBeNull();
      expect(
        cleanNamespace({ checkoutRoot: options.checkoutRoot, env: options.env }).removed,
      ).not.toBeNull();
    },
  );

  it('interrupted during its build: the probe fails, nothing stays live, and it cleans up', async () => {
    const options = setUp();
    const controller = new AbortController();
    const { run } = runner(options, (_variant, steps) => ({
      signal: controller.signal,
      onStepStart: (_kind, index) => {
        if (index === steps.length - 1) controller.abort('SIGTERM');
      },
    }));
    const hold = step('setTimeout(()=>{},60000)');
    await expect(runTailwindProbe(run, PROBE, [hold])).rejects.toThrow('staged run failed');
    expect(readLock(namespaceFor(options).lockPath)).toBeNull();
    expect(
      cleanNamespace({ checkoutRoot: options.checkoutRoot, env: options.env }).removed,
    ).not.toBeNull();
  });

  it('a step that redirects the root before the next probe step: that step never runs', async () => {
    const options = setUp();
    const ran = join(temp('probe-ran-'), 'ran');
    const { run } = runner(options);
    const marked: ProbeRun = (variant, steps) =>
      run(variant, [
        redirectRootTo(options.checkoutRoot),
        step(`fs.writeFileSync(${JSON.stringify(ran)},'yes')`),
        ...steps,
      ]);
    await expect(runTailwindProbe(marked, PROBE, [BUILD])).rejects.toThrow();
    expect(existsSync(ran)).toBe(false);
    expect(existsSync(join(options.checkoutRoot, 'profiles'))).toBe(false);
  });
});
