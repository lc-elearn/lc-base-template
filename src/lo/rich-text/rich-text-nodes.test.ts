import { describe, expect, it } from 'vitest';
import { parseRichText } from './parse-rich-text';
import { collectAudioPaths, collectHoverTargets, collectModalTargets } from './rich-text-nodes';

/** `inner`, two language spans deep: Arabic, then English inside it. */
const nested = (inner: string) =>
  parseRichText(`x <span lang='ar'>ع <span lang='en'>${inner}</span></span>`);

describe('the collectors walk through language spans (review finding 1)', () => {
  it('finds a modal link', () => {
    const nodes = nested("<a class='modal-link' data-modal-target='tuvous'>vous</a>");
    expect(collectModalTargets(nodes)).toEqual(['tuvous']);
  });

  it('finds a hover term', () => {
    const nodes = nested("<span class='hover-term' data-hover-target='lo-json'>JSON</span>");
    expect(collectHoverTargets(nodes)).toEqual(['lo-json']);
  });

  it('finds an audio icon', () => {
    const nodes = nested("<span data-audio='audio/lo-00/tu.mp3'></span>");
    expect(collectAudioPaths(nodes)).toEqual(['audio/lo-00/tu.mp3']);
  });
});
