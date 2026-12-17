/**
 * profile-context.ts — which of the three validation contexts a run of the per-profile
 * suite is in (RTL PR 6 plan, §4.1).
 *
 *   - GENERIC, `LC_PROFILE` unset: every repository, every course made from this template
 *     included. Nothing is expected beyond the files being valid: no language, lesson mix,
 *     image, landing page or Arabic span.
 *   - EXPLICIT, `LC_PROFILE=<id>`: the course must be that profile. The expected identity
 *     comes from the registry (`src/build/profiles.ts`), never from the course under test,
 *     which would agree with itself whatever it held.
 *
 * Any other value fails, the empty string included: a misspelt profile that fell back to
 * the generic context would check less and still pass.
 */
import { profileById, type ProfileDefinition } from '../build/profiles';

/** What one profile's content must hold, beyond its identity. */
export interface ProfileExpectations {
  readonly blocks: number;
  readonly exercises: number;
  /** A `<span lang>` in the course language, resolved right to left, must be there. */
  readonly explicitSpan: boolean;
}

export type ValidationContext =
  | { readonly kind: 'generic'; readonly markupMutation?: string }
  | {
      readonly kind: 'explicit';
      readonly profile: ProfileDefinition;
      readonly expects?: ProfileExpectations;
      readonly markupMutation?: string;
    };

/**
 * The Arabic profile is minimal on purpose (plan §3.6), so a build of it that lost its one
 * block or its spans would otherwise prove nothing. Spanish has no row: the root's own
 * guard tests hold its floors.
 */
const EXPECTATIONS: Readonly<Record<string, ProfileExpectations>> = {
  'rtl-ar': { blocks: 1, exercises: 0, explicitSpan: true },
};

type Env = Readonly<Record<string, string | undefined>>;

/** The context `env` asks for. Throws, listing the known ids, for an unknown profile. */
export function validationContext(env: Env): ValidationContext {
  const id = env.LC_PROFILE;
  // Set only by the mutation matrix, to break the rendered markup (profile-checks.ts).
  const markupMutation = env.LC_PROFILE_MARKUP_MUTATION;
  if (id === undefined) return { kind: 'generic', markupMutation };
  return {
    kind: 'explicit',
    profile: profileById(id),
    expects: Object.hasOwn(EXPECTATIONS, id) ? EXPECTATIONS[id] : undefined,
    markupMutation,
  };
}

/** How a test run names its context. */
export function contextLabel(context: ValidationContext): string {
  return context.kind === 'generic' ? 'generic' : `explicit ${context.profile.id}`;
}
