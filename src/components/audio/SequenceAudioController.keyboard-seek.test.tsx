// @vitest-environment happy-dom
/**
 * SequenceAudioController.keyboard-seek.test.tsx — a keyboard seek undone by the slider's
 * trailing `change` (WebKit; correction plan revision 4, §6). A key moves the range and fires
 * `input`, and the controller seeks; React then restores the range to the value it renders, and
 * WebKit fires `change`. If the browser reports that value with fewer digits than React wrote,
 * React treats the `change` as a new value and the controller seeks back. `shorter` is a stated
 * model of that shorter string, not WebKit's own rule.
 *
 * Beside SequenceAudioController.test.tsx (the drag and gap cases), which keeps its 31 tests as
 * they were. The mount and the clip mocks below repeat that file's on purpose: a test file is
 * never imported by another, and the two must not drift apart in what they replay.
 *
 * Each case keeps an evidence ledger in its `task.meta`, which the JSON reporter writes out: R
 * checks reproduce the defect (they fail before the fix with a known value), P checks hold before
 * and after, N checks are new behaviour, and O entries are values recorded and never asserted.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi, type RunnerTestCase } from 'vitest';
import {
  SequenceAudioController,
  type SequenceAudioControllerHandle,
} from './SequenceAudioController';

/** Unequal on purpose: a seek that credits one clip with another's length shows up. */
const CLIP_SECONDS: Record<string, number> = { 'q1.wav': 10, 'q2.wav': 20, 'q3.wav': 30 };
const SOURCES = Object.keys(CLIP_SECONDS);

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let created: HTMLAudioElement[];
let loading: Set<HTMLMediaElement>;
let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  created = [];
  const Base = window.Audio;
  vi.stubGlobal(
    'Audio',
    class extends Base {
      constructor() {
        super();
        created.push(this);
      }
    },
  );
  // As in a browser, load() forgets the length until the new clip's metadata arrives.
  loading = new Set();
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    loading.add(this);
  });
  vi.spyOn(HTMLMediaElement.prototype, 'duration', 'get').mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    const clip = SOURCES.find((src) => this.src.endsWith(src));
    return loading.has(this) || !clip ? NaN : CLIP_SECONDS[clip];
  });
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

type ControllerProps = Omit<Parameters<typeof SequenceAudioController>[0], 'sources'>;

/** Mounts the controller and lets the clip lengths load, so the scrubber has a range. */
async function mount(props: ControllerProps = {}) {
  await act(async () => root.render(<SequenceAudioController sources={SOURCES} {...props} />));
  // created[0] is the player; the rest are the preload probes, one per clip.
  await act(async () => {
    for (const probe of created.slice(1)) probe.dispatchEvent(new Event('loadedmetadata'));
  });
  const slider = container.querySelector<HTMLInputElement>('input[type="range"]');
  const readout = container.querySelector('span');
  if (!slider || !readout) throw new Error('the controller rendered no scrubber');
  return { audio: created[0], slider, readout };
}

const setValue = (slider: HTMLInputElement, value: string) =>
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(slider, value);

function pointer(slider: HTMLInputElement, type: 'pointerdown' | 'pointerup') {
  slider.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1 }));
}

/** A drag as Chromium sends it: pointerdown, input, pointerup. */
async function drag(slider: HTMLInputElement, to: number) {
  await act(async () => pointer(slider, 'pointerdown'));
  await act(async () => {
    setValue(slider, String(to));
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(async () => pointer(slider, 'pointerup'));
}

/** The clip a seek loaded has its metadata: the seek waiting on it goes ahead. */
async function metadataArrives(audio: HTMLAudioElement) {
  await act(async () => {
    loading.delete(audio);
    audio.dispatchEvent(new Event('loadedmetadata'));
  });
}

/** The audio reaches `clipTime` in its clip and reports it. */
async function playsTo(audio: HTMLAudioElement, clipTime: number) {
  await act(async () => {
    audio.currentTime = clipTime;
    audio.dispatchEvent(new Event('timeupdate'));
  });
}

const shorter = (value: string) => String(Number(Number(value).toPrecision(15)));

/** The paused start: a fraction whose range string WebKit was seen to shorten (C09). */
const START = 0.0023105000000214204;
const START_TEXT = '0.0023105000000214204';
const START_SHORT = '0.00231050000002142';
/** C09's captured forward `input`: a string the browser itself produced. */
const FORWARD = '0.212310500000021';
/** Seconds within which a corrected media time counts as equal. */
const TIME_TOLERANCE = 1e-9;

type CheckClass = 'R' | 'P' | 'N';
interface EvidenceEntry {
  id: string;
  cls: CheckClass | 'O';
  /** How `pass` was computed, so a reader can recompute it from `expected` and `actual`. */
  cmp?: 'strict' | 'near';
  tolerance?: number;
  expected?: unknown;
  actual: unknown;
  pass?: boolean;
}
interface Evidence {
  caseId: string;
  expected: string[];
  entries: EvidenceEntry[];
  completed: boolean;
}

/**
 * Starts the case's ledger. `check` and `near` record a check, then assert it softly with the
 * same comparison, so a failure is reported and the rest still run; `observe` records a value
 * only; `done` marks the end of the test body (never set on a path that did not get there).
 */
function ledger(task: Readonly<RunnerTestCase>, caseId: string, names: readonly string[]) {
  const evidence: Evidence = {
    caseId,
    expected: names.map((name) => `${caseId}.${name}`),
    entries: [],
    completed: false,
  };
  (task.meta as { evidence?: Evidence }).evidence = evidence;
  const id = (name: string) => `${caseId}.${name}`;
  return {
    check(name: string, cls: CheckClass, expected: unknown, actual: unknown) {
      let pass = true;
      try {
        expect(actual).toStrictEqual(expected);
      } catch {
        pass = false;
      }
      evidence.entries.push({ id: id(name), cls, cmp: 'strict', expected, actual, pass });
      expect.soft(actual, id(name)).toStrictEqual(expected);
    },
    near(name: string, cls: CheckClass, expected: number, actual: number) {
      const pass = Math.abs(actual - expected) <= TIME_TOLERANCE;
      evidence.entries.push({
        id: id(name),
        cls,
        cmp: 'near',
        tolerance: TIME_TOLERANCE,
        expected,
        actual,
        pass,
      });
      expect
        .soft(Math.abs(actual - expected), `${id(name)} (actual ${actual})`)
        .toBeLessThanOrEqual(TIME_TOLERANCE);
    },
    observe(name: string, actual: unknown) {
      evidence.entries.push({ id: id(name), cls: 'O', actual });
    },
    done() {
      evidence.completed = true;
    },
  };
}

describe('SequenceAudioController keyboard seek and the trailing change', () => {
  function playButton() {
    const button = container.querySelector('button');
    if (!button) throw new Error('the controller rendered no play button');
    return button;
  }

  const label = () => playButton().getAttribute('aria-label');
  const playCalls = () => vi.mocked(HTMLMediaElement.prototype.play).mock.calls.length;
  const loadCalls = () => vi.mocked(HTMLMediaElement.prototype.load).mock.calls.length;
  const clipOf = (audio: HTMLAudioElement) => audio.src.split('/').pop();

  async function clickButton() {
    await act(async () => playButton().click());
  }

  /** A key or assistive tech: the browser's own string, then `input`. Returns the loads it made. */
  async function nativeInput(slider: HTMLInputElement, value: string) {
    const before = loadCalls();
    await act(async () => {
      setValue(slider, value);
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    });
    return loadCalls() - before;
  }

  /** The `change` after a key, carrying the value left on the range as a shorter string. */
  async function trailingChange(slider: HTMLInputElement) {
    const before = loadCalls();
    await act(async () => {
      const shortened = shorter(slider.value);
      setValue(slider, shortened);
      expect(slider.value, 'setup: the range reads back the shorter string').toBe(shortened);
      slider.dispatchEvent(new Event('change', { bubbles: true }));
    });
    return loadCalls() - before;
  }

  function expectLongStart(slider: HTMLInputElement) {
    expect(slider.value, 'setup: the range holds the long start').toBe(START_TEXT);
    expect(shorter(slider.value), 'setup: the model shortens it').toBe(START_SHORT);
  }

  /** S0: the first clip played on to the long fraction, then paused. */
  async function pausedAtStart(props: ControllerProps = {}) {
    const mounted = await mount(props);
    await clickButton();
    await metadataArrives(mounted.audio);
    await playsTo(mounted.audio, START);
    await clickButton();
    expect(label(), 'setup: paused').toBe('Play audio');
    expectLongStart(mounted.slider);
    return mounted;
  }

  /** As S0, but still playing. */
  async function playingAtStart(props: ControllerProps = {}) {
    const mounted = await mount(props);
    await clickButton();
    await metadataArrives(mounted.audio);
    await playsTo(mounted.audio, START);
    expect(label(), 'setup: playing').toBe('Pause audio');
    expectLongStart(mounted.slider);
    return mounted;
  }

  it('T1: a paused keyboard seek survives the trailing change', async ({ task }) => {
    const e = ledger(task, 'T1', ['P1', 'R1', 'N1', 'O1', 'P2', 'R2', 'P3']);
    const { audio, slider } = await pausedAtStart();
    const playsBefore = playCalls();

    e.check('P1', 'P', 1, await nativeInput(slider, FORWARD));
    e.check('R1', 'R', 0, await trailingChange(slider));
    e.check('N1', 'N', FORWARD, slider.value);
    e.observe('O1', slider.value);
    await metadataArrives(audio);

    e.check('P2', 'P', 'q1.wav', clipOf(audio));
    e.near('R2', 'R', Number(FORWARD), audio.currentTime);
    e.check(
      'P3',
      'P',
      { label: 'Play audio', playCalls: playsBefore },
      { label: label(), playCalls: playCalls() },
    );
    e.done();
  });

  it('T1eE: End from the long start survives the trailing change', async ({ task }) => {
    const e = ledger(task, 'T1eE', ['P1', 'R1', 'R2', 'R3']);
    const { audio, slider } = await pausedAtStart();

    e.check('P1', 'P', 1, await nativeInput(slider, '60'));
    e.check('R1', 'R', 0, await trailingChange(slider));
    await metadataArrives(audio);

    e.check('R2', 'R', 'q3.wav', clipOf(audio));
    e.near('R3', 'R', 30, audio.currentTime);
    e.done();
  });

  it('T1eH: Home from the long start survives the trailing change', async ({ task }) => {
    const e = ledger(task, 'T1eH', ['P1', 'R1', 'P2', 'R2']);
    const { audio, slider } = await pausedAtStart();

    e.check('P1', 'P', 1, await nativeInput(slider, '0'));
    e.check('R1', 'R', 0, await trailingChange(slider));
    await metadataArrives(audio);

    // A correct Home and the rollback share the first clip: only the offset tells them apart.
    e.check('P2', 'P', 'q1.wav', clipOf(audio));
    e.near('R2', 'R', 0, audio.currentTime);
    e.done();
  });

  it('T2: a playing cross-clip seek survives the trailing change', async ({ task }) => {
    const e = ledger(task, 'T2', ['P1', 'P2', 'R1', 'N1', 'R2', 'R3', 'P3']);
    const { audio, slider } = await playingAtStart();
    const labelBefore = label();

    e.check('P2', 'P', 1, await nativeInput(slider, '12'));
    e.check('R1', 'R', 0, await trailingChange(slider));
    e.check('N1', 'N', '12', slider.value);
    const playsBefore = playCalls();
    await metadataArrives(audio);

    // The label alone cannot show that playback restarted: count the play() calls too.
    e.check('P3', 'P', 1, playCalls() - playsBefore);
    e.check('R2', 'R', 'q2.wav', clipOf(audio));
    e.near('R3', 'R', 2, audio.currentTime);
    e.check(
      'P1',
      'P',
      { before: 'Pause audio', after: 'Pause audio' },
      { before: labelBefore, after: label() },
    );
    e.done();
  });

  it('T3: the pending target stays shown through a timeupdate', async ({ task }) => {
    const e = ledger(task, 'T3', ['O1', 'N1', 'P1', 'N2']);
    const { audio, slider } = await pausedAtStart();

    await nativeInput(slider, FORWARD);
    await playsTo(audio, 7.5);
    expect(audio.currentTime, 'setup: the timeupdate moved the element').toBe(7.5);
    e.observe('O1', slider.value);
    e.check('N1', 'N', FORWARD, slider.value);
    await metadataArrives(audio);

    e.near('P1', 'P', Number(FORWARD), audio.currentTime);
    e.near('N2', 'N', Number(FORWARD), Number(slider.value));
    e.done();
  });

  it('T4: a genuine return while the seek is pending is a request of its own', async ({ task }) => {
    const e = ledger(task, 'T4', ['P1', 'N1', 'O1', 'P2', 'P3', 'P4']);
    const { audio, slider } = await pausedAtStart();
    const playsBefore = playCalls();

    e.check('P1', 'P', 1, await nativeInput(slider, FORWARD));
    e.check('N1', 'N', FORWARD, slider.value);
    e.observe('O1', slider.value);
    // No trailing change here: the return itself must be accepted, before any metadata.
    e.check('P2', 'P', 1, await nativeInput(slider, START_SHORT));
    await metadataArrives(audio);

    e.check(
      'P3',
      'P',
      { src: 'q1.wav', time: Number(START_SHORT) },
      { src: clipOf(audio), time: audio.currentTime },
    );
    // Still paused: the label, and no play() since the pause.
    e.check(
      'P4',
      'P',
      { label: 'Play audio', playCalls: 0 },
      { label: label(), playCalls: playCalls() - playsBefore },
    );
    e.done();
  });

  it('T5: of two keyboard seeks from stopped, the later one wins', async ({ task }) => {
    const e = ledger(task, 'T5', ['P1', 'N1', 'N2', 'O1', 'P2']);
    const { audio, slider } = await mount();
    expect(slider.value, 'setup: stopped at zero').toBe('0');

    const first = await nativeInput(slider, '12');
    const afterFirst = slider.value;
    const second = await nativeInput(slider, '35');
    const afterSecond = slider.value;
    e.check('N1', 'N', '12', afterFirst);
    e.check('N2', 'N', '35', afterSecond);
    e.observe('O1', { afterFirst, afterSecond });
    e.check('P1', 'P', { first: 1, second: 1 }, { first, second });
    await metadataArrives(audio);

    e.check('P2', 'P', { src: 'q3.wav', time: 5 }, { src: clipOf(audio), time: audio.currentTime });
    e.done();
  });

  it('T6: a seek during a cancelled first play leaves no stale target', async ({ task }) => {
    const e = ledger(task, 'T6', ['N1', 'N2', 'P1', 'P2', 'P3', 'O1']);
    const onPlayStateChange = vi.fn();
    const onTrackChange = vi.fn();
    const { audio, slider } = await mount({ onPlayStateChange, onTrackChange });
    const afterMount = slider.value;
    await clickButton();
    expect(label(), 'setup: the first play is loading').toBe('Cancel playback');
    const afterPlay = slider.value;

    await nativeInput(slider, '15');
    const afterSeek = slider.value;
    e.check('N1', 'N', '15', afterSeek);
    await clickButton();
    expect(label(), 'setup: cancelled').toBe('Play audio');
    const afterCancel = slider.value;
    await metadataArrives(audio);
    const afterMetadata = slider.value;

    e.check('N2', 'N', true, afterMetadata !== '15');
    e.check(
      'P1',
      'P',
      { playCalls: 0, playStateCalls: 0, trackCalls: 0, label: 'Play audio' },
      {
        playCalls: playCalls(),
        playStateCalls: onPlayStateChange.mock.calls.length,
        trackCalls: onTrackChange.mock.calls.length,
        label: label(),
      },
    );
    e.check('P2', 'P', 1, await nativeInput(slider, '15'));
    const afterRetry = slider.value;
    await metadataArrives(audio);

    e.check(
      'P3',
      'P',
      { src: 'q2.wav', time: 5, label: 'Play audio' },
      { src: clipOf(audio), time: audio.currentTime, label: label() },
    );
    // The range at every step of the case, in order.
    e.observe('O1', {
      afterMount,
      afterPlay,
      afterSeek,
      afterCancel,
      afterMetadata,
      afterRetry,
      final: slider.value,
    });
    e.done();
  });

  it('T7: another kind of request takes over a pending keyboard seek', async ({ task }) => {
    const e = ledger(task, 'T7', ['N1', 'N2', 'P1', 'O1']);
    const ref = { current: null as SequenceAudioControllerHandle | null };
    const { audio, slider } = await pausedAtStart({ ref });
    const atStart = slider.value;

    await nativeInput(slider, FORWARD);
    const afterSeek = slider.value;
    e.check('N1', 'N', FORWARD, afterSeek);
    await act(async () => ref.current?.playItem(2));
    const afterReplace = slider.value;
    e.check('N2', 'N', true, afterReplace !== FORWARD);
    await metadataArrives(audio);

    e.check('P1', 'P', { src: 'q3.wav', time: 0 }, { src: clipOf(audio), time: audio.currentTime });
    // The range at every step of the case, in order.
    e.observe('O1', { atStart, afterSeek, afterReplace, final: slider.value });
    e.done();
  });

  /** T8a/T8b: an error while a keyboard seek waits, paused (branch 482) or playing (481). */
  async function pendingError(task: Readonly<RunnerTestCase>, caseId: string, playing: boolean) {
    const names = playing ? ['O1', 'N1', 'N2', 'P1', 'P2', 'P3'] : ['O1', 'N1', 'N2', 'P1', 'P3'];
    const e = ledger(task, caseId, names);
    const onPlayStateChange = vi.fn();
    const pausedCalls = () =>
      onPlayStateChange.mock.calls.filter(([value]) => value === 'paused').length;
    const { audio, slider } = playing
      ? await playingAtStart({ onPlayStateChange })
      : await pausedAtStart({ onPlayStateChange });

    await nativeInput(slider, FORWARD);
    await playsTo(audio, 7.5);
    expect(audio.currentTime, 'setup: the timeupdate moved the element').toBe(7.5);
    e.observe('O1', slider.value);
    e.check('N1', 'N', FORWARD, slider.value);
    const pausedBefore = pausedCalls();
    await act(async () => audio.dispatchEvent(new Event('error')));

    // The target goes; the range shows masterTime as the handlers left it (no older time restored).
    e.check('N2', 'N', '7.5', slider.value);
    e.check('P1', 'P', 'Play audio', label());
    if (playing) e.check('P2', 'P', 1, pausedCalls() - pausedBefore);
    const retryLoads = await nativeInput(slider, FORWARD);
    await metadataArrives(audio);
    e.check(
      'P3',
      'P',
      { loads: 1, time: Number(FORWARD) },
      { loads: retryLoads, time: audio.currentTime },
    );
    e.done();
  }

  it('T8a: an error while a paused keyboard seek waits', async ({ task }) => {
    await pendingError(task, 'T8a', false);
  });

  it('T8b: an error while a playing keyboard seek waits', async ({ task }) => {
    await pendingError(task, 'T8b', true);
  });

  it('T9: a drag takes over a pending keyboard seek from where it shows', async ({ task }) => {
    const e = ledger(task, 'T9', ['N1', 'O1', 'P1']);
    const { audio, slider } = await pausedAtStart();

    await nativeInput(slider, FORWARD);
    await act(async () => pointer(slider, 'pointerdown'));
    e.check('N1', 'N', FORWARD, slider.value);
    e.observe('O1', slider.value);
    await nativeInput(slider, '35');
    await act(async () => pointer(slider, 'pointerup'));
    await metadataArrives(audio);

    e.check('P1', 'P', { src: 'q3.wav', time: 5 }, { src: clipOf(audio), time: audio.currentTime });
    e.done();
  });

  it('T10: the drop guard is spent by the next request, whatever its value', async ({ task }) => {
    const e = ledger(task, 'T10', ['P1', 'P2']);
    const { audio, slider } = await mount();
    // A drag to 12 with no late Firefox input: the drop value waits for the next request.
    await drag(slider, 12);
    await metadataArrives(audio);

    const toTwenty = await nativeInput(slider, '20');
    await metadataArrives(audio);
    e.check(
      'P1',
      'P',
      { loads: 1, src: 'q2.wav', time: 10 },
      { loads: toTwenty, src: clipOf(audio), time: audio.currentTime },
    );
    // Back to the drop value: a guard cleared only on a match would still hold 12 and skip it.
    const backToTwelve = await nativeInput(slider, '12');
    await metadataArrives(audio);
    e.check(
      'P2',
      'P',
      { loads: 1, src: 'q2.wav', time: 2 },
      { loads: backToTwelve, src: clipOf(audio), time: audio.currentTime },
    );
    e.done();
  });
});
