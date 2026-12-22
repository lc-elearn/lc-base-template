/** The fixtures pass the checks a lesson would get, though no loader reads them. */
import { expect, test } from 'vitest';
import {
  annotatedReadingFixtures,
  annotatedReadingHovers as hovers,
  annotatedReadingModals as modals,
} from './annotated-reading.fixture';
import { annotatedReadingLinkProblem } from './annotated-reading-links';

test.each(annotatedReadingFixtures.map((fixture) => [fixture.id, fixture.config]))(
  '%s links only to what exists',
  (_id, config) => {
    expect(annotatedReadingLinkProblem(config, { modals, hovers })).toBeUndefined();
  },
);
