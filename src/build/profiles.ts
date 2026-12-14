/**
 * profiles.ts — the registry of content profiles a staged build may use (RTL PR 6 plan,
 * §4.1).
 *
 * A profile is a course (its `course.json`, `lo-config/` and lesson media) that is built
 * with the template's one shared `src/`. The Spanish root is the default and is built
 * where it is; any other profile is built only in an isolated stage outside the
 * repository (`src/build/profile-run.ts`), never in the checkout.
 *
 * WHY THE EXPECTED IDENTITY LIVES HERE AND NOT IN THE COURSE. A check that read the
 * language from the course under test would agree with whatever content it was given,
 * so a stage built from the wrong folder would pass. The expected language and direction
 * come from this table, chosen by id, so wrong content fails (plan §4.1, §4.5 second
 * row). An unknown id is an error, never a fallback to the root.
 *
 * Alias-free and Node-free on purpose: the stage tool, the isolation checks and, from
 * CP2, the per-profile suite read it, and nothing here may depend on where it runs.
 */

/** Reading direction a profile's course language is expected to resolve to. */
export type ProfileDirection = 'ltr' | 'rtl';

export interface ProfileDefinition {
  /** Stable name: `profile:run <id>`, `LC_PROFILE`, and part of the stage's variant id. */
  readonly id: string;
  /** Repo-relative POSIX folder holding the course content; '' is the checkout root. */
  readonly dir: string;
  /** The `languageCode` the profile's `course.json` must carry. */
  readonly languageCode: string;
  readonly direction: ProfileDirection;
}

/** The folder every profile but the root lives in. Never copied into a stage. */
export const PROFILES_DIR = 'profiles';

export const PROFILES: readonly ProfileDefinition[] = [
  { id: 'ltr-es', dir: '', languageCode: 'es', direction: 'ltr' },
  // The folder itself arrives with RTL PR 6, CP2; the entry may exist before it does.
  { id: 'rtl-ar', dir: `${PROFILES_DIR}/rtl-ar`, languageCode: 'ar', direction: 'rtl' },
];

export const PROFILE_IDS: readonly string[] = PROFILES.map((profile) => profile.id);

/** The profile named `id`. Throws, listing the known ids, for any other value. */
export function profileById(id: string): ProfileDefinition {
  const profile = PROFILES.find((candidate) => candidate.id === id);
  if (!profile) {
    throw new Error(`Unknown profile "${id}". Known profiles: ${PROFILE_IDS.join(', ')}.`);
  }
  return profile;
}
