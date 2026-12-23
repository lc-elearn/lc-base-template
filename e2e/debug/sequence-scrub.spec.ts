/**
 * sequence-scrub.spec.ts — scrubbing the master audio player while it plays (TODO §E12d,
 * from the second review of §E12c). The inline-gap "master playlist" card plays its three
 * clips as one timeline (src/components/audio/SequenceAudioController.tsx). A drag on the
 * scrubber shows the dragged time and, on release, loads the clip that time falls in and
 * seeks it. Several quick drags start several loads of the one audio element, each with a
 * seek waiting on its metadata; when they all settle, the time the controller shows must
 * be the position the element is really at.
 *
 * The clips are WAV, which every browser decodes. AudioManager plays an off-DOM `Audio`
 * element, so an init script keeps every element that plays (as showcase-audio.spec.ts
 * does for its events). The player is paused through the element before it is read: the
 * pause fires a last `timeupdate`, so the shown time and the position stop moving and can
 * be compared without a sleep.
 *
 * The last test holds the first clip's response (`page.route`) so the first play waits
 * on its metadata for as long as the test needs (TODO §E35).
 */
import { expect, test, type Locator, type Page, type Route } from '@playwright/test';

import { card, openShowcase, requireDebugBuild, showcaseReady } from './debug-support';

const CLIPS = ['q1.wav', 'q2.wav', 'q3.wav'].map(
  (name) => `audio/showcase-demo/inline-gap/${name}`,
);
/** Where each quick drag lets go, as a share of the timeline. The last is early on, so the
 *  clips cannot run out before the player is paused. */
const DRAGS = [0.8, 0.3, 0.9, 0.55, 0.15];
/** How far the audio must play on after the last drop before it is read, in seconds: a
 *  time that stayed where it was dropped agrees with the audio only at the drop itself. */
const PLAYED_ON = 0.2;
/** Seconds the shown time may differ from the position: float rounding, nothing more. */
const TOLERANCE = 0.05;

/** Keeps every element the page plays in `window.playedAudio`. */
async function recordPlayedElements(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const played: HTMLMediaElement[] = [];
    Object.assign(window, { playedAudio: played });
    const { play } = HTMLMediaElement.prototype;
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      if (!played.includes(this)) played.push(this);
      return play.call(this);
    };
  });
}

/**
 * Where the playing element is on the master timeline: the lengths of the clips before
 * its own plus its `currentTime`. Null until a clip with a known length is loaded.
 */
function playingPosition(page: Page, clips: readonly string[]): Promise<number | null> {
  return page.evaluate(async (urls) => {
    const element = (window as unknown as { playedAudio: HTMLMediaElement[] }).playedAudio[0];
    if (!element) return null;
    const lengths = await Promise.all(
      urls.map(
        (url) =>
          new Promise<number>((resolve) => {
            const probe = new Audio(new URL(url, document.baseURI).href);
            probe.preload = 'metadata';
            probe.addEventListener('loadedmetadata', () => resolve(probe.duration), { once: true });
          }),
      ),
    );
    const index = urls.findIndex((url) => element.currentSrc.endsWith(url));
    if (index < 0) return null;
    return lengths.slice(0, index).reduce((sum, length) => sum + length, 0) + element.currentTime;
  }, clips);
}

/**
 * Presses on the scrubber at `share` of its width, wobbles, lets go, and returns the time
 * the scrubber showed at the drop. Pressed where it ends: WebKit's thumb does not follow a
 * mouse that was pressed elsewhere and moved, so every drag would have dropped at the
 * same point there.
 */
async function drag(page: Page, scrubber: Locator, share: number): Promise<number> {
  const box = await scrubber.boundingBox();
  if (!box) throw new Error('the scrubber has no box');
  const y = box.y + box.height / 2;
  const x = box.x + box.width * share;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 2, y);
  await page.mouse.move(x, y);
  const dropped = Number(await scrubber.inputValue());
  await page.mouse.up();
  return dropped;
}

/** m:ss, as the controller writes it (formatTime in SequenceAudioController.tsx). */
function formatTime(seconds: number): string {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

test('after quick drags while playing, the shown time is where the audio is', async ({ page }) => {
  // Firefox fires one more `input` after `pointerup`, which once pinned the readout to
  // the drop point; and drags a few milliseconds apart once left the first drag's time
  // on the scrubber. Both are fixed and replayed event by event in
  // SequenceAudioController.test.tsx (TODO §E23), so the drags here follow each other
  // with nothing between them.
  await recordPlayedElements(page);
  await openShowcase(page);
  const player = card(page, 'inline-gap-master').locator('.sequence-audio-controller');
  const scrubber = player.getByRole('slider', { name: 'Audio progress' });
  // The clips' lengths are loaded: the scrubber has a range to drag over.
  await expect.poll(() => scrubber.getAttribute('max')).not.toBe('0');

  await player.getByRole('button', { name: 'Play audio' }).click();
  await expect(player.getByRole('button', { name: 'Pause audio' })).toBeVisible();

  const length = Number(await scrubber.getAttribute('max'));
  let target = 0;
  for (const share of DRAGS) {
    target = await drag(page, scrubber, share);
  }

  // The last drop took effect, and the audio has played on from it.
  await expect
    .poll(async () => (await playingPosition(page, CLIPS)) ?? 0)
    .toBeGreaterThanOrEqual(target + PLAYED_ON);
  await page.evaluate(() => {
    (window as unknown as { playedAudio: HTMLMediaElement[] }).playedAudio[0]?.pause();
  });

  await expect
    .poll(async () => {
      const position = (await playingPosition(page, CLIPS)) ?? NaN;
      return Math.abs(Number(await scrubber.inputValue()) - position) <= TOLERANCE;
    }, 'the scrubber and the playing position disagree')
    .toBe(true);
  // The written time is the scrubber's own, to the second.
  await expect(player.getByText(/\d:\d\d \/ \d:\d\d/)).toHaveText(
    `${formatTime(Number(await scrubber.inputValue()))} / ${formatTime(length)}`,
  );
});

test('the keyboard seeks the audio: PageUp forward, an arrow back', async ({ page }) => {
  // A key moves the thumb with no pointer down, so the seek cannot wait for a drop; it
  // was once dropped altogether (second review, TODO §E25). Paused, so nothing moves but
  // the keys: each engine picks its own step for `step="any"`, so only the direction is
  // checked.
  await recordPlayedElements(page);
  await openShowcase(page);
  const player = card(page, 'inline-gap-master').locator('.sequence-audio-controller');
  const scrubber = player.getByRole('slider', { name: 'Audio progress' });
  await expect.poll(() => scrubber.getAttribute('max')).not.toBe('0');

  await player.getByRole('button', { name: 'Play audio' }).click();
  await player.getByRole('button', { name: 'Pause audio' }).click();
  await expect(player.getByRole('button', { name: 'Play audio' })).toBeVisible();
  const start = (await playingPosition(page, CLIPS)) ?? NaN;

  /** The playing position once it has caught up with the scrubber. */
  async function settled(): Promise<number> {
    let position = NaN;
    await expect
      .poll(async () => {
        position = (await playingPosition(page, CLIPS)) ?? NaN;
        return Math.abs(Number(await scrubber.inputValue()) - position) <= TOLERANCE;
      }, 'the audio did not move to the scrubber')
      .toBe(true);
    return position;
  }

  await scrubber.focus();
  await page.keyboard.press('PageUp');
  const forward = await settled();
  expect(forward).toBeGreaterThan(start);

  await page.keyboard.press('ArrowLeft');
  expect(await settled()).toBeLessThan(forward);
});

test('a play still loading can be cancelled, and starts nothing when the clip arrives', async ({
  page,
}) => {
  // The first play waits for the first clip's metadata. The button once stayed on Play
  // through the wait, so pressing it again asked for the play a second time instead of
  // cancelling it (TODO §E35). Every element that loads is kept, to know when they are done.
  await recordPlayedElements(page);
  await page.addInitScript(() => {
    const loaded: HTMLMediaElement[] = [];
    Object.assign(window, { loadedAudio: loaded });
    const { load } = HTMLMediaElement.prototype;
    HTMLMediaElement.prototype.load = function (this: HTMLMediaElement) {
      loaded.push(this);
      return load.call(this);
    };
  });
  const held: Route[] = [];
  let holding = true;
  await page.route(`**/${CLIPS[0]}`, (route) => {
    if (holding) held.push(route);
    else void route.continue();
  });
  // Not openShowcase: in Firefox a held clip can hold the page's `load` event too.
  requireDebugBuild();
  await page.goto('exercise-showcase.html', { waitUntil: 'domcontentloaded' });
  await showcaseReady(page);
  const player = card(page, 'inline-gap-master').locator('.sequence-audio-controller');

  await player.getByRole('button', { name: 'Play audio' }).click();
  await player.getByRole('button', { name: 'Cancel playback' }).click();
  await expect(player.getByRole('button', { name: 'Play audio' })).toBeVisible();

  holding = false;
  await Promise.all(held.map((route) => route.continue()));
  // Every element that loaded the clip has its metadata, or gave up on it.
  await expect
    .poll(() =>
      page.evaluate(() =>
        (window as unknown as { loadedAudio: HTMLMediaElement[] }).loadedAudio.every(
          (element) => element.readyState >= HTMLMediaElement.HAVE_METADATA || element.error,
        ),
      ),
    )
    .toBe(true);
  const played = () =>
    page.evaluate(() => (window as unknown as { playedAudio: unknown[] }).playedAudio.length);
  expect(await played()).toBe(0);
  await expect(player.getByRole('button', { name: 'Play audio' })).toBeVisible();

  // Pressed again, it plays, once.
  await player.getByRole('button', { name: 'Play audio' }).click();
  await expect(player.getByRole('button', { name: 'Pause audio' })).toBeVisible();
  expect(await played()).toBe(1);
});

/*
 * K1 (WebKit correction plan revision 4, §7): a keyboard seek after real playback moves the media
 * itself, forward and then back. The paused position comes from playback, so its range string can
 * differ from the position React wrote (the case the keyboard test above rarely meets, since it
 * usually pauses at 0). Each key is observed from before it is pressed: the range's keydown, input
 * and change, and the player's emptied, loadstart, loadedmetadata, seeking and seeked, numbered in
 * order. The baseline is read in the same page turn that starts the log, so nothing can fall
 * between them. The seek is complete when the latest seeked follows every emptied, loadstart and
 * seeking and stays the latest over two polls; the live player, the latest cycle and the log are
 * then read once more, together. The evidence is attached to the report whatever the outcome; a
 * failure to attach it fails the test.
 */

/** Seconds within which two media positions count as equal (a proposed bound, plan §7.3). */
const EPSILON = 0.001;
/** How far playback runs before the pause, in seconds. */
const K1_PLAYED = 0.3;
/** What the startup poll reads before any element has played: below every real position. */
const PENDING = -1;
/** `HTMLMediaElement.HAVE_METADATA`, for checks made outside the page. */
const HAVE_METADATA = 1;
const MASTER_RANGE = 'article#inline-gap-master .sequence-audio-controller input[type="range"]';
const INVALIDATING = ['emptied', 'loadstart', 'seeking'];

interface K1Entry {
  seq: number;
  type: string;
  key?: string;
  trusted?: boolean;
  value?: string;
  src?: string;
  time?: number;
  master?: number | null;
  paused?: boolean;
}

interface K1Sample {
  src: string;
  time: number;
  master: number | null;
  paused: boolean;
  seeking: boolean;
  readyState: number;
  slider: string;
  played: number;
}

/** The sequence numbers the external judgement orders (K < I, I < R < C, I < L < C). */
interface K1Order {
  K: number | null;
  I: number | null;
  C: number | null;
  changes: { seq: number; value?: string }[];
  loads: number[];
}

interface K1Key {
  key: string;
  before: K1Sample | null;
  log: K1Entry[];
  /** `final`: taken in the final read with `live`; `fallback`: collected after an earlier error. */
  logSource: 'final' | 'fallback' | null;
  logError?: string;
  completed: K1Entry | null;
  live: K1Sample | null;
  stillLatest: number | null;
  laterInvalidating: number | null;
  order: K1Order | null;
}

interface K1Evidence {
  urls: string[] | null;
  lengths: number[] | null;
  startPair: K1Sample[];
  start: K1Sample | null;
  vulnerable: boolean | null;
  keys: K1Key[];
}

type K1Window = {
  playedAudio: HTMLMediaElement[];
  k1Urls: string[];
  k1Lengths: number[];
  k1Read: (allowPending: boolean) => K1Sample | null;
  k1?: { log: K1Entry[]; off: () => void };
};

/**
 * Resolves the clips' full URLs, measures their lengths with one set of probes (before anything is
 * observed) and installs the page's one reader. The reader returns null only when asked to and no
 * element has played yet; more than one player, or no master range, is an error.
 */
function prepareK1(page: Page): Promise<{ urls: string[]; lengths: number[] }> {
  return page.evaluate(
    async ({ selector, clips }) => {
      const w = window as unknown as K1Window;
      const urls = clips.map((clip) => new URL(clip, document.baseURI).href);
      const lengths = await Promise.all(
        urls.map(
          (url) =>
            new Promise<number>((resolve) => {
              const probe = new Audio(url);
              probe.preload = 'metadata';
              probe.addEventListener('loadedmetadata', () => resolve(probe.duration), {
                once: true,
              });
            }),
        ),
      );
      w.k1Urls = urls;
      w.k1Lengths = lengths;
      w.k1Read = (allowPending) => {
        const played = w.playedAudio;
        const range = document.querySelector<HTMLInputElement>(selector);
        if (!range) throw new Error('K1: the master range is missing');
        if (played.length === 0 && allowPending) return null;
        if (played.length !== 1) throw new Error(`K1: ${played.length} players, expected one`);
        const element = played[0];
        const index = urls.indexOf(element.currentSrc);
        return {
          src: element.currentSrc,
          time: element.currentTime,
          master:
            index < 0
              ? null
              : lengths.slice(0, index).reduce((sum, length) => sum + length, 0) +
                element.currentTime,
          paused: element.paused,
          seeking: element.seeking,
          readyState: element.readyState,
          slider: range.value,
          played: played.length,
        };
      };
      return { urls, lengths };
    },
    { selector: MASTER_RANGE, clips: CLIPS },
  );
}

/** The one player and the range, strictly: an error unless exactly one element has played. */
async function readPlayer(page: Page): Promise<K1Sample> {
  const sample = await page.evaluate(() => (window as unknown as K1Window).k1Read(false));
  if (!sample) throw new Error('K1: the strict read returned nothing');
  return sample;
}

/** As readPlayer, but null while nothing has played yet (the moment after the Play click). */
function pendingRead(page: Page): Promise<K1Sample | null> {
  return page.evaluate(() => (window as unknown as K1Window).k1Read(true));
}

/** Paused, settled and attributed, with the range agreeing with the media as numbers. */
function validPaused(sample: K1Sample): boolean {
  const slider = Number(sample.slider);
  return (
    sample.played === 1 &&
    sample.paused &&
    !sample.seeking &&
    sample.readyState >= HAVE_METADATA &&
    sample.master !== null &&
    sample.slider !== '' &&
    Number.isFinite(slider) &&
    Math.abs(slider - sample.master) <= EPSILON
  );
}

/** The same position: source and media time exactly, the range as a number. */
function sameStart(a: K1Sample, b: K1Sample): boolean {
  return a.src === b.src && a.master === b.master && Number(a.slider) === Number(b.slider);
}

/**
 * Starts a fresh log for one key (the previous key's listeners are removed first) and returns the
 * player as it is, read in the same page turn, so no event can fall between the two.
 */
async function arm(page: Page): Promise<K1Sample> {
  const before = await page.evaluate((selector) => {
    const w = window as unknown as K1Window;
    w.k1?.off();
    const sample = w.k1Read(false);
    const element = w.playedAudio[0];
    const range = document.querySelector<HTMLInputElement>(selector);
    if (!sample || !range) throw new Error('K1: no player or no range to observe');
    const log: K1Entry[] = [];
    let seq = 0;
    const master = () => {
      const index = w.k1Urls.indexOf(element.currentSrc);
      return index < 0
        ? null
        : w.k1Lengths.slice(0, index).reduce((sum, length) => sum + length, 0) +
            element.currentTime;
    };
    const onRange = (event: Event) => {
      seq += 1;
      log.push({
        seq,
        type: event.type,
        key: event instanceof KeyboardEvent ? event.key : undefined,
        trusted: event.isTrusted,
        value: range.value,
      });
    };
    const onMedia = (event: Event) => {
      seq += 1;
      log.push({
        seq,
        type: event.type,
        src: element.currentSrc,
        time: element.currentTime,
        master: master(),
        paused: element.paused,
      });
    };
    const listeners: [EventTarget, string, (event: Event) => void][] = [
      ...['keydown', 'input', 'change'].map(
        (type) => [range, type, onRange] as [EventTarget, string, (event: Event) => void],
      ),
      ...['emptied', 'loadstart', 'loadedmetadata', 'seeking', 'seeked'].map(
        (type) => [element, type, onMedia] as [EventTarget, string, (event: Event) => void],
      ),
    ];
    for (const [target, type, listener] of listeners) {
      target.addEventListener(type, listener, true);
    }
    w.k1 = {
      log,
      off: () => {
        for (const [target, type, listener] of listeners) {
          target.removeEventListener(type, listener, true);
        }
      },
    };
    return sample;
  }, MASTER_RANGE);
  return before;
}

/** The latest seeked that follows every emptied, loadstart and seeking in the log, if any. */
function latestCycle(page: Page): Promise<{ cycle: K1Entry | null; settled: boolean }> {
  return page.evaluate((invalidating) => {
    const w = window as unknown as K1Window;
    const live = w.k1Read(false);
    const log = w.k1?.log ?? [];
    const last = log
      .filter((entry) => invalidating.includes(entry.type))
      .reduce((latest, entry) => Math.max(latest, entry.seq), 0);
    const completed = log.filter((entry) => entry.type === 'seeked' && entry.seq > last);
    return {
      cycle: completed.at(-1) ?? null,
      settled: !!live && !live.seeking && live.readyState >= HTMLMediaElement.HAVE_METADATA,
    };
  }, INVALIDATING);
}

/** The latest seeked that follows every invalidating event in `log`, if any (as latestCycle). */
function latestSeeked(log: K1Entry[]): number | null {
  const last = log
    .filter((entry) => INVALIDATING.includes(entry.type))
    .reduce((latest, entry) => Math.max(latest, entry.seq), 0);
  return log.filter((entry) => entry.type === 'seeked' && entry.seq > last).at(-1)?.seq ?? null;
}

/**
 * One page read after completion: the live player, the latest cycle's number, how many
 * invalidating events came after the completed one, and the log itself, all from the same turn.
 */
function finalRead(
  page: Page,
  completedSeq: number,
): Promise<{ live: K1Sample; latest: number | null; later: number; log: K1Entry[] }> {
  return page.evaluate(
    ({ invalidating, after }) => {
      const w = window as unknown as K1Window;
      const live = w.k1Read(false);
      if (!live) throw new Error('K1: no player at the final read');
      const log = w.k1?.log ?? [];
      const last = log
        .filter((entry) => invalidating.includes(entry.type))
        .reduce((latest, entry) => Math.max(latest, entry.seq), 0);
      const completed = log.filter((entry) => entry.type === 'seeked' && entry.seq > last);
      return {
        live,
        latest: completed.at(-1)?.seq ?? null,
        later: log.filter((entry) => invalidating.includes(entry.type) && entry.seq > after).length,
        log,
      };
    },
    { invalidating: INVALIDATING, after: completedSeq },
  );
}

/** K, I, C and the changes and loads between, from the collected log (recorded, not judged). */
function orderOf(record: K1Key): K1Order {
  const { key, log, completed } = record;
  const keydown = log.find((entry) => entry.type === 'keydown' && entry.key === key);
  const input = keydown && log.find((entry) => entry.type === 'input' && entry.seq > keydown.seq);
  const C = completed?.seq ?? null;
  const I = input?.seq ?? null;
  const between = (entry: K1Entry) => I !== null && entry.seq > I && (C === null || entry.seq < C);
  return {
    K: keydown?.seq ?? null,
    I,
    C,
    changes: log
      .filter((entry) => entry.type === 'change' && between(entry))
      .map(({ seq, value }) => ({ seq, value })),
    loads: log
      .filter((entry) => ['emptied', 'loadstart'].includes(entry.type) && between(entry))
      .map((entry) => entry.seq),
  };
}

/**
 * Arms, checks the armed baseline, presses one key and waits until one completed cycle stays the
 * latest over two polls. The log comes from the final read; after an earlier failure it is
 * collected in `finally` instead, and marked so.
 */
async function keySeek(
  page: Page,
  scrubber: Locator,
  key: string,
  evidence: K1Evidence,
  checkBaseline: (before: K1Sample) => void,
): Promise<K1Key> {
  await expect(scrubber).toBeFocused();
  await expect(scrubber).toBeEnabled();
  const record: K1Key = {
    key,
    before: null,
    log: [],
    logSource: null,
    completed: null,
    live: null,
    stillLatest: null,
    laterInvalidating: null,
    order: null,
  };
  evidence.keys.push(record);
  try {
    record.before = await arm(page);
    checkBaseline(record.before);
    await page.keyboard.press(key);
    let previous: number | null = null;
    await expect
      .poll(
        async () => {
          const { cycle, settled } = await latestCycle(page);
          const current = cycle && settled ? cycle.seq : null;
          const stable = current !== null && current === previous;
          previous = current;
          if (stable) record.completed = cycle;
          return stable;
        },
        { message: `K1 ${key}: the seek did not complete` },
      )
      .toBe(true);
    const final = await finalRead(page, record.completed?.seq ?? Infinity);
    record.live = final.live;
    record.stillLatest = final.latest;
    record.laterInvalidating = final.later;
    record.log = final.log;
    record.logSource = 'final';
  } finally {
    if (record.logSource !== 'final') {
      record.log = await page
        .evaluate(() => (window as unknown as K1Window).k1?.log ?? [])
        .catch((error: unknown) => {
          record.logError = String(error);
          return [];
        });
      record.logSource = 'fallback';
    }
    record.order = orderOf(record);
  }
  return record;
}

/** The index of the clip a master time falls in, by the measured lengths (the controller's). */
function clipIndexAt(lengths: number[], master: number): number {
  let rest = master;
  for (const [index, length] of lengths.entries()) {
    if (rest <= length || index === lengths.length - 1) return index;
    rest -= length;
  }
  return 0;
}

/** The product checks for one completed key: the media itself moved to the native target. */
function expectMediaSeek(record: K1Key, direction: 1 | -1, urls: string[], lengths: number[]) {
  const { key, log, completed, live } = record;
  const before = record.before?.master ?? NaN;
  const keydown = log.find((entry) => entry.type === 'keydown' && entry.key === key);
  expect(keydown?.trusted, `${key}: a trusted keydown on the range`).toBe(true);
  const input = log.find((entry) => entry.type === 'input' && entry.seq > (keydown?.seq ?? 0));
  expect(input, `${key}: the range fired input after the key`).toBeDefined();
  const target = Number(input?.value);
  const delta = target - before;
  expect(Math.sign(delta), `${key}: the native step's direction`).toBe(direction);
  expect(Math.abs(delta), `${key}: the native step is more than noise`).toBeGreaterThan(
    4 * EPSILON,
  );
  expect(completed, `${key}: a completed seek`).not.toBeNull();
  expect(
    log.find((entry) => entry.seq === completed?.seq),
    `${key}: the collected log holds the completed seek`,
  ).toStrictEqual(completed);
  expect(
    record.order?.loads.length,
    `${key}: a load between the input and the completed seek`,
  ).toBeGreaterThan(0);
  expect(record.stillLatest, `${key}: the completed seek is still the latest`).toBe(completed?.seq);
  expect(record.laterInvalidating, `${key}: nothing invalidated it afterwards`).toBe(0);
  // The same two facts, recomputed from the retained log, which the final read took with `live`.
  expect(record.logSource, `${key}: the log is the final read's`).toBe('final');
  expect(latestSeeked(log), `${key}: the log's latest seek is the completed one`).toBe(
    completed?.seq,
  );
  expect(
    log.filter((entry) => INVALIDATING.includes(entry.type) && entry.seq > (completed?.seq ?? 0))
      .length,
    `${key}: the log shows nothing after the completed seek`,
  ).toBe(0);
  expect(live?.seeking, `${key}: not seeking at the final read`).toBe(false);
  expect(live?.readyState, `${key}: metadata at the final read`).toBeGreaterThanOrEqual(
    HAVE_METADATA,
  );
  expect(live?.src, `${key}: the live source is the completed seek's`).toBe(completed?.src);
  expect(live?.paused, `${key}: still paused`).toBe(true);
  expect(completed?.paused, `${key}: paused at the completed seek`).toBe(true);
  const final = live?.master ?? NaN;
  expect(Math.abs(final - (completed?.master ?? NaN))).toBeLessThanOrEqual(EPSILON);
  expect(Math.abs(final - target), `${key}: the media reached the target`).toBeLessThanOrEqual(
    EPSILON,
  );
  expect(Math.sign(final - before), `${key}: the media moved the key's way`).toBe(direction);
  expect(Math.abs(final - before), `${key}: the media moved the whole step`).toBeGreaterThanOrEqual(
    Math.abs(delta) - EPSILON,
  );
  expect(
    Math.abs(Number(live?.slider) - final),
    `${key}: the range shows the media`,
  ).toBeLessThanOrEqual(EPSILON);
  expect(live?.src, `${key}: the target's clip`).toBe(urls[clipIndexAt(lengths, target)]);
  return final;
}

test('K1: a keyboard seek after real playback moves the media forward, then back', async ({
  page,
}, testInfo) => {
  const evidence: K1Evidence = {
    urls: null,
    lengths: null,
    startPair: [],
    start: null,
    vulnerable: null,
    keys: [],
  };
  const attachment: { error?: string } = {};
  try {
    await recordPlayedElements(page);
    await openShowcase(page);
    const player = card(page, 'inline-gap-master').locator('.sequence-audio-controller');
    const scrubber = player.getByRole('slider', { name: 'Audio progress' });
    await expect.poll(() => scrubber.getAttribute('max')).not.toBe('0');
    const { urls, lengths } = await prepareK1(page);
    evidence.urls = urls;
    evidence.lengths = lengths;

    await player.getByRole('button', { name: 'Play audio' }).click();
    // The click can return before play() is called (the first clip waits for its metadata): until
    // then there is no player, and the poll reads PENDING.
    await expect
      .poll(async () => (await pendingRead(page))?.master ?? PENDING, {
        message: 'K1 setup: playback reached the threshold',
      })
      .toBeGreaterThanOrEqual(K1_PLAYED);
    await player.getByRole('button', { name: 'Pause audio' }).click();
    await expect(player.getByRole('button', { name: 'Play audio' })).toBeVisible();

    // A stable paused start: two valid samples in a row at the same position. An invalid sample
    // starts the pair again. The range's string may differ from the media's: that is the condition.
    let pair: K1Sample[] = [];
    await expect
      .poll(
        async () => {
          const now = await readPlayer(page);
          const previous = pair.at(-1);
          if (!validPaused(now)) pair = [];
          else pair = previous && sameStart(previous, now) ? [previous, now] : [now];
          return pair.length === 2;
        },
        { message: 'K1 setup: two valid paused samples in a row agree' },
      )
      .toBe(true);
    evidence.startPair = pair;
    const start = pair[1];
    evidence.start = start;
    const startMaster = start.master ?? NaN;
    expect(startMaster, 'K1 setup: playback reached the threshold').toBeGreaterThanOrEqual(
      K1_PLAYED,
    );
    const max = Number(await scrubber.getAttribute('max'));
    expect(startMaster, 'K1 setup: room to move forward').toBeLessThanOrEqual(max / 2);
    await expect(player.getByRole('button', { name: 'Play audio' })).toBeVisible();

    await scrubber.focus();
    const pageUp = await keySeek(page, scrubber, 'PageUp', evidence, (before) => {
      expect(validPaused(before), 'K1 setup: the armed baseline is a valid paused start').toBe(
        true,
      );
      expect(sameStart(start, before), 'K1 setup: the armed baseline is the stable start').toBe(
        true,
      );
      // A clue, not proof: the range's string differs from the position's own.
      evidence.vulnerable = before.slider !== String(before.master);
      testInfo.annotations.push({
        type: 'k1-vulnerable',
        description: String(evidence.vulnerable),
      });
    });
    const forward = expectMediaSeek(pageUp, 1, urls, lengths);
    expect(forward).toBeGreaterThan(startMaster);
    await expect(scrubber).toBeFocused();
    await expect(player.getByRole('button', { name: 'Play audio' })).toBeVisible();

    const arrowLeft = await keySeek(page, scrubber, 'ArrowLeft', evidence, (before) => {
      expect(validPaused(before), 'K1: the armed ArrowLeft baseline is a valid paused one').toBe(
        true,
      );
    });
    const back = expectMediaSeek(arrowLeft, -1, urls, lengths);
    expect(back).toBeLessThan(forward);
    await expect(scrubber).toBeFocused();
    await expect(player.getByRole('button', { name: 'Play audio' })).toBeVisible();
  } finally {
    // Never thrown from here: an error from the body stays the test's error.
    await testInfo
      .attach('k1-evidence.json', {
        body: JSON.stringify(evidence, null, 2),
        contentType: 'application/json',
      })
      .catch((error: unknown) => {
        attachment.error = String(error);
        testInfo.annotations.push({ type: 'k1-evidence-attach-error', description: String(error) });
      });
  }
  // Reached only when the body passed: missing evidence is then a failure of its own.
  if (attachment.error !== undefined) {
    throw new Error(`K1 evidence: the attachment failed (${attachment.error})`);
  }
});
