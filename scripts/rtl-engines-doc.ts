/**
 * rtl-engines-doc.ts — CLI for `bun run docs:rtl-engines`. Writes the engines a
 * right-to-left course may use (`RTL_SUPPORTED`) into `docs/process/RIGHT-TO-LEFT.md`,
 * between its `rtl-engines` markers (RTL spec §5.5).
 *
 * A thin wrapper, as `docs-tree.ts` is: the logic and its tests are in
 * `src/docs/rtl-engines.ts` and `src/docs/rtl-engines.test.ts`. If the heading or markers
 * are wrong, the splice throws before anything is written, so the file is left as it was.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { RTL_SUPPORTED } from '@/config/exercise-types';
import { RTL_ENGINES_PATH, renderRtlEngines, spliceRtlEngines } from '@/docs/rtl-engines';

const before = readFileSync(RTL_ENGINES_PATH, 'utf8');
const after = spliceRtlEngines(before, renderRtlEngines(RTL_SUPPORTED));

if (before === after) {
  console.log('docs:rtl-engines — RIGHT-TO-LEFT.md already up to date');
} else {
  writeFileSync(RTL_ENGINES_PATH, after);
  console.log(`docs:rtl-engines — wrote ${RTL_ENGINES_PATH}`);
}
