/**
 * profile-css.test.ts — neither stylesheet scans `profiles/` (RTL PR 6 plan, §3.5).
 *
 * Tailwind v4 reads every file under its base off disk, so a profile's lesson JSON in
 * the checkout (`profiles/rtl-ar/…`) would add whatever utilities its text happens to
 * spell to the Spanish `main-*.css`. Both sheets run their own scan, so each needs the
 * exclusion. That the built CSS is byte-identical with and without a `profiles/` tree is
 * proved by a real build in `bun run profile:isolation` (its `tailwind` check); this
 * test pins the two lines that make it so.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { unscannedDirsFrom } from './source-negation';
import { PROFILES_DIR } from './profiles';

const SRC = path.resolve(import.meta.dirname, '..');

describe('profiles/ stays out of the Tailwind scan', () => {
  it.each(['index.css', 'debug.css'])('%s does not scan profiles/', (sheet) => {
    const css = readFileSync(path.join(SRC, sheet), 'utf8');
    expect(unscannedDirsFrom(css)).toContain(`${PROFILES_DIR}/`);
  });
});
