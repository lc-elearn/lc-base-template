/**
 * profile-run-args.ts — the command line of `bun run profile:run` (RTL PR 6 plan, §3.2).
 * Kept apart from `scripts/profile-run.ts` so it is tested: Vitest only collects `src/`.
 *
 *   bun run profile:run <id> [--reclaim-stale] [--full-copy] [--e2e]
 *
 * The build environment (`DEBUG`, `BASE_URL`, `SERVE_PATH`, `PROFILE_BUILD_DIR`) comes
 * from the environment, as it does for `bun run build`, so one command line serves every
 * mode and base. `--full-copy` skips the copy-on-write clone (to measure the full copy,
 * or where a clone is unwanted); it never means links. `--e2e` runs `bun run test:e2e`
 * in the stage after the marker is verified, inside the same lock.
 */
import { PROFILE_IDS, profileById } from './profiles';

export interface ProfileRunArgs {
  profile: string;
  reclaimStale: boolean;
  dependencyCopy: 'auto' | 'full-copy';
  e2e: boolean;
}

const USAGE = `Usage: bun run profile:run <${PROFILE_IDS.join('|')}> [--reclaim-stale] [--full-copy] [--e2e]`;

export function parseProfileRunArgs(argv: readonly string[]): ProfileRunArgs {
  const flags = new Set<string>();
  const ids: string[] = [];
  for (const arg of argv) {
    if (!arg.startsWith('--')) ids.push(arg);
    else if (['--reclaim-stale', '--full-copy', '--e2e'].includes(arg)) flags.add(arg);
    else throw new Error(`Unknown option ${arg}\n${USAGE}`);
  }
  if (ids.length === 0) throw new Error(USAGE);
  if (ids.length > 1) throw new Error(`One profile only, not ${ids.join(', ')}\n${USAGE}`);
  return {
    profile: profileById(ids[0]).id,
    reclaimStale: flags.has('--reclaim-stale'),
    dependencyCopy: flags.has('--full-copy') ? 'full-copy' : 'auto',
    e2e: flags.has('--e2e'),
  };
}
