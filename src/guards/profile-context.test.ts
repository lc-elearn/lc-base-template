/** profile-context.test.ts — the three validation contexts (RTL PR 6 plan, §4.1). */
import { describe, expect, it } from 'vitest';
import { contextLabel, validationContext } from './profile-context';

describe('validationContext', () => {
  it('is generic, expecting nothing, when LC_PROFILE is unset', () => {
    const context = validationContext({});
    expect(context.kind).toBe('generic');
    expect(contextLabel(context)).toBe('generic');
  });

  it('takes the expected identity from the registry', () => {
    const es = validationContext({ LC_PROFILE: 'ltr-es' });
    expect(es).toMatchObject({
      kind: 'explicit',
      profile: { id: 'ltr-es', languageCode: 'es', direction: 'ltr' },
      expects: undefined,
    });
    expect(contextLabel(es)).toBe('explicit ltr-es');
    expect(validationContext({ LC_PROFILE: 'rtl-ar' })).toMatchObject({
      kind: 'explicit',
      profile: { id: 'rtl-ar', languageCode: 'ar', direction: 'rtl' },
      expects: { blocks: 1, exercises: 0, explicitSpan: true },
    });
  });

  it.each(['rtl-fa', 'RTL-AR', 'es', ' ltr-es', '', 'constructor'])(
    'fails for the unknown profile "%s", never falling back to generic',
    (id) => {
      expect(() => validationContext({ LC_PROFILE: id })).toThrow(
        /Unknown profile .*ltr-es, rtl-ar/,
      );
    },
  );
});
