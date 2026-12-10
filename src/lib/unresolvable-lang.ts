/**
 * unresolvable-lang.ts — the one language tag tests use when they need a tag the
 * generated language map lacks (a schema, parser or renderer rejecting it).
 *
 * Shared, not repeated as a literal, because `src/build/lang-baseline.test.ts` reads
 * every literal language declaration in `src/` and would demand this one in the
 * baseline. Referenced by name, it is never a literal declaration. The `zz` primary
 * subtag is reserved for private use (BCP 47), so no real language will ever take it.
 */
export const UNRESOLVABLE_LANG = 'zz-Fake';
