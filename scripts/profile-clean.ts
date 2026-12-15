/**
 * profile-clean.ts — `bun run profile:clean`: removes this checkout's profile stages and
 * nothing else (RTL PR 6 plan, §3.2 item 10). Another checkout's namespace in the same
 * folder is never touched, and a namespace with a live run's lock is refused.
 *
 * A thin entry point: the logic and its tests are in `src/build/profile-clean.ts`.
 */
import { cleanNamespace } from '../src/build/profile-clean';

try {
  const { removed, kept } = cleanNamespace({ checkoutRoot: process.cwd(), env: process.env });
  console.log(removed ? `profile:clean — removed ${removed}` : 'profile:clean — nothing to remove');
  for (const dir of kept) {
    console.error(
      `profile:clean — kept ${dir}: not provably left by profile:clean; check it by hand`,
    );
  }
} catch (error) {
  console.error(`profile:clean failed: ${(error as Error).message}`);
  process.exit(1);
}
