/**
 * profile-tailwind-probe.ts — the Tailwind exclusion probe of the isolation checks (RTL PR 6
 * plan §3.5), run only through live, guarded profile runs (Codex CP1 corrective-5,
 * finding 2).
 *
 * The probe asks two things: does a `profiles/` tree leave the build byte-identical (the
 * `@source not "../profiles"` exclusion), and would the same tree change the CSS without
 * the exclusion (the positive control, so the check can fail)? Each is one `runProfile`
 * run of its own, whose steps write the probe, edit the stylesheets and build. Every step
 * is a registered child of a run that holds its lock, inside folders the run checks
 * before each step, so a clean cannot remove it and a replaced folder stops it. A
 * completed run is only read, after its output is verified servable; nothing here ever
 * writes into one or builds in it again.
 */
import path from 'node:path';
import { findNeedles } from './profile-isolation';
import { distManifest, verifyServable, type Manifest } from './profile-manifest';
import type { RunReport } from './profile-run';

/** Where the probe's lesson goes, inside the stage: under `profiles/`, which is excluded. */
export const PROBE_BLOCK = 'profiles/zz-probe/lo-config/lo-00-example/blocks/00-intro/block.json';
/** The line whose removal is the positive control. */
export const PROFILES_EXCLUSION = '@source not "../profiles";';
/** The stylesheets that carry it. */
export const PROBED_SHEETS = ['src/index.css', 'src/debug.css'] as const;

export type ProbeVariant = 'with-tree' | 'control';

/** Runs one probe variant as a profile run with these steps, and returns its report. */
export type ProbeRun = (variant: ProbeVariant, steps: string[][]) => Promise<RunReport>;

export interface ProbeResult {
  /** The with-tree run's dist manifest: must equal the ordinary build's. */
  withTree: Manifest;
  /** CSS files of the with-tree run that hold the probe: must be none. */
  probeWithTree: string[];
  /** CSS files of the control run that hold the probe: must be some. */
  probeControl: string[];
}

/**
 * The step that writes the probe lesson, relative to the stage. `set -C` makes the shell
 * refuse an existing file at the name, so a planted file or link is never written through.
 */
export function probeWriteStep(probeClass: string): string[] {
  const block = JSON.stringify({
    type: 'intro',
    content: { text: [`<p class="${probeClass}">x</p>`] },
  });
  return [
    '/bin/sh',
    '-c',
    'set -C; mkdir -p "$(dirname "$1")" && printf "%s" "$2" > "$1"',
    'probe-write',
    PROBE_BLOCK,
    block,
  ];
}

/**
 * The control's edit: removes the exclusion line from each stylesheet. It fails if a sheet
 * has no such line, so a control that changed nothing cannot pass for one. Each sheet is
 * rewritten through an exclusively created temporary file renamed over it.
 */
export function exclusionRemovalStep(): string[] {
  return [
    '/bin/sh',
    '-c',
    [
      'set -C',
      'line=$1; shift',
      'for f do',
      '  grep -qxF "$line" "$f" || { echo "no exclusion line in $f" >&2; exit 3; }',
      '  grep -vxF "$line" "$f" > "$f.probe-tmp" && mv "$f.probe-tmp" "$f" || exit 4',
      'done',
    ].join('\n'),
    'probe-control',
    PROFILES_EXCLUSION,
    ...PROBED_SHEETS,
  ];
}

/** The steps of each variant, before the build itself. */
export function probeSteps(
  variant: ProbeVariant,
  probeClass: string,
  build: string[][],
): string[][] {
  const prepare = [probeWriteStep(probeClass)];
  if (variant === 'control') prepare.push(exclusionRemovalStep());
  return [...prepare, ...build];
}

/** Reads what `read` reads from a completed run, verified servable before and after. */
function readCompleted<T>(variant: ProbeVariant, report: RunReport, read: (dist: string) => T): T {
  if (!report.ok || !report.runId || !report.stageRoot) {
    throw new Error(`tailwind probe (${variant}): staged run failed: ${report.error}`);
  }
  const dist = path.join(report.stageRoot, 'dist');
  const check = () => {
    const problems = verifyServable(report.variantDir, report.runId!, dist);
    if (problems.length > 0) {
      throw new Error(
        `tailwind probe (${variant}): ${dist} is not servable: ${problems.join('; ')}`,
      );
    }
  };
  check();
  const value = read(dist);
  check(); // what was read is what the run made
  return value;
}

/** The CSS files of `dist` that hold `needle`. */
function cssWith(dist: string, needle: string): string[] {
  return [...findNeedles(dist, [needle]).values()][0].filter((file) => file.endsWith('.css'));
}

/**
 * Runs the with-tree variant, then the control, each as its own guarded run (`run`), and
 * reads each only once it completed. The two never share a stage: the control's run
 * invalidates the first one's, as any later run of a variant does.
 */
export async function runTailwindProbe(
  run: ProbeRun,
  probe: { className: string; value: string },
  build: string[][] = [['bun', 'run', 'build']],
): Promise<ProbeResult> {
  const first = await run('with-tree', probeSteps('with-tree', probe.className, build));
  const { withTree, probeWithTree } = readCompleted('with-tree', first, (dist) => ({
    withTree: distManifest(dist),
    probeWithTree: cssWith(dist, probe.value),
  }));
  const control = await run('control', probeSteps('control', probe.className, build));
  const probeControl = readCompleted('control', control, (dist) => cssWith(dist, probe.value));
  return { withTree, probeWithTree, probeControl };
}
