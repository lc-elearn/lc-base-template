/**
 * dist-diff.ts — `bun scripts/dist-diff.ts <before-dist> <after-dist>`.
 * Compares two builds with Vite's asset hashes dropped (src/build/dist-compare.ts):
 * exits 1 if any page, stylesheet, other text or binary file differs, or a file is
 * missing or added; lists changed scripts without failing.
 */
import { compareDist, isRegression } from '../src/build/dist-compare';

const [before, after] = process.argv.slice(2);
if (!before || !after) {
  console.error('Usage: bun scripts/dist-diff.ts <before-dist> <after-dist>');
  process.exit(2);
}
const c = compareDist(before, after);
const section = (title: string, names: string[]) =>
  names.length > 0 ? `${title}:\n${names.map((n) => `  ${n}`).join('\n')}\n` : '';
console.log(
  section('Missing from the second build', c.missing) +
    section('Added in the second build', c.added) +
    section('Changed', c.changed) +
    section('Scripts changed (expected, not a regression)', c.changedScripts) ||
    'The two builds are identical.',
);
process.exit(isRegression(c) ? 1 : 0);
