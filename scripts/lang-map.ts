/**
 * lang-map.ts — write src/generated/lang-map.json (RTL spec §14.1).
 *
 * Runs first in dev, build, lint, test, test:coverage, test:watch and guards
 * (package.json). Exits 1, naming every file and tag, on any invalid or ambiguous tag.
 * The logic lives in src/build/lang-map.ts, with its tests; this is only the entry point.
 */
import { LANG_MAP_PATH, regenerateLangMap } from '../src/build/lang-map';

const { changed, errors } = regenerateLangMap(process.cwd());
if (errors.length > 0) {
  console.error(`Language tags need fixing:\n${errors.map((e) => `  ${e}`).join('\n')}`);
  process.exit(1);
}
console.log(changed ? `Wrote ${LANG_MAP_PATH}` : `${LANG_MAP_PATH} is up to date`);
