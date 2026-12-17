/**
 * profile-suite.test.ts — guards a, b, d, e, h and i over this project's own course, in
 * the context `LC_PROFILE` names (RTL PR 6 plan, §4.1, §4.2).
 *
 * In `bun run test` it is unset, so this runs in the generic context, in every course
 * made from the template. `bun run profile:verify <id>` sets it, with guards c, f, g and
 * j beside it. The checks and their reasons: `profile-checks.ts`.
 */
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { assertOwnRoot, checksFor } from './profile-checks';
import { contextLabel, validationContext } from './profile-context';

const ROOT = path.resolve(import.meta.dirname, '../..');
const context = validationContext(process.env);
assertOwnRoot(ROOT);

describe(`profile suite (${contextLabel(context)})`, () => {
  it.each(checksFor(context).map((check) => [check.guard, check.name, check] as const))(
    'guard %s: %s',
    (_guard, _name, check) => {
      const problems = check.problems(ROOT, context);
      if (problems.length > 0) {
        expect.fail(`${problems.length} problem(s):\n${problems.map((p) => `  ${p}`).join('\n')}`);
      }
    },
  );
});
