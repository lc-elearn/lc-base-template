/**
 * profile-clean.ts — `bun run profile:clean`: removes this checkout's profile stages and
 * nothing else (RTL PR 6 plan, §3.2 item 10). Another checkout's namespace in the same
 * folder is never touched, and a namespace with a live run's lock is refused.
 *
 * A thin entry point: the logic, what it prints and its exit status are in
 * `src/build/profile-clean.ts` (`runCleanCommand`), with their tests. It exits 1 whenever
 * a removal is not confirmed gone, so the commands that run it keep their work folder.
 */
import { runCleanCommand } from '../src/build/profile-clean';

process.exitCode = runCleanCommand(
  { checkoutRoot: process.cwd(), env: process.env },
  { out: (line) => console.log(line), err: (line) => console.error(line) },
);
