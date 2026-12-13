/**
 * InlineTypedGapExercise.test.tsx — the speaker beside each sentence (RTL PR 4, T1–T2,
 * spec §6.5). The gap between a row's speaker and its sentence sits at the speaker's
 * end edge, so it follows the row's direction once a later PR gives it one. Both audio
 * modes are pinned: per-row clips and the master playlist's progress display.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';

import InlineTypedGapExercise from './InlineTypedGapExercise';
import { inlineGapFixtures } from './inline-gap.fixture';

const render = (id: string): string => {
  const fixture = inlineGapFixtures.find((f) => f.id === id);
  if (!fixture) throw new Error(`no fixture ${id}`);
  return renderToStaticMarkup(<InlineTypedGapExercise config={fixture.config} />);
};

const rowsWithAudio = (id: string): number => {
  const fixture = inlineGapFixtures.find((f) => f.id === id);
  const items = (fixture?.config as { content: { items: { audio?: string }[] } }).content.items;
  return items.filter((item) => item.audio).length;
};

const SPEAKER_WRAPPER = '<span class="me-4 inline-flex -translate-y-px align-middle">';

describe('InlineTypedGapExercise speaker gap', () => {
  test('per-row audio: every speaker keeps its gap at its end edge', () => {
    const count = rowsWithAudio('inline-gap-audio');
    expect(count).toBeGreaterThan(0);
    expect(render('inline-gap-audio').split(SPEAKER_WRAPPER)).toHaveLength(count + 1);
  });

  test('master playlist: every progress display keeps its gap at its end edge', () => {
    const count = rowsWithAudio('inline-gap-master');
    expect(count).toBeGreaterThan(0);
    expect(render('inline-gap-master').split(SPEAKER_WRAPPER)).toHaveLength(count + 1);
  });
});
