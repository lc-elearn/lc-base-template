import { describe, expect, it } from 'vitest';
import { displayText, plainText } from './title-text';

const LRI = '⁦';
const RLI = '⁧';
const FSI = '⁨';
const PDI = '⁩';
const mixed = [{ text: 'Introduction ' }, { text: 'مقدمة', lang: 'ar' }];

describe('plainText', () => {
  it('returns a plain string unchanged', () => {
    expect(plainText('Hello')).toBe('Hello');
  });
  it('joins segments with no spaces added and no control characters', () => {
    expect(plainText(mixed)).toBe('Introduction مقدمة');
  });
});

describe('displayText', () => {
  it('isolates an RTL segment in an LTR context', () => {
    expect(displayText(mixed, 'ltr')).toBe(`Introduction ${RLI}مقدمة${PDI}`);
  });
  it('isolates an English segment in an RTL context, and leaves the Arabic bare', () => {
    expect(displayText(mixed, 'rtl')).toBe(`${LRI}Introduction ${PDI}مقدمة`);
  });
  it('isolates a plain string only when the context is RTL', () => {
    expect(displayText('Hello', 'ltr')).toBe('Hello');
    expect(displayText('Hello', 'rtl')).toBe(`${LRI}Hello${PDI}`);
  });
  it('treats a segment without lang as English', () => {
    expect(displayText([{ text: 'Hello' }], 'rtl')).toBe(`${LRI}Hello${PDI}`);
  });
  it('never uses FSI for a known direction', () => {
    expect(displayText(mixed, 'ltr')).not.toContain(FSI);
    expect(displayText(mixed, 'rtl')).not.toContain(FSI);
  });
});
